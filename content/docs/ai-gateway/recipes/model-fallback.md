---
title: Model fallback on 429 and 503
subtitle: Retry transient gateway errors, then fall back to another provider with the same credential
summary: >-
  Build a cross-provider fallback chain on Neon AI Gateway. Classify 429 and 5xx
  responses, honor Retry-After, fall back on per-model limits, and stop on
  account-wide blocks with the AI SDK and @neon/ai-sdk-provider.
enableTableOfContents: true
updatedOn: '2027-01-01T14:31:05.984Z'
---

A multi-provider fallback chain usually means managing separate provider API keys, integrating several SDKs, and writing an adapter for each provider. With Neon AI Gateway, one `NEON_AI_GATEWAY_TOKEN` and branch URL give you OpenAI, Anthropic, Google, and open-weight models through [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider). Switch providers by changing the `model` string.

All models in the chain draw from the same prepaid credit balance instead of separate provider accounts. Your fallback loop can retry transient errors and switch providers when a model hits its rate limit or becomes unavailable. It can also stop on account-wide errors that retries can't resolve.

## Setup

Install the AI SDK and the Neon provider:

```bash
npm install ai@7 @neon/ai-sdk-provider
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Design the fallback chain

A fallback chain is an ordered list of models from different providers:

```ts
const CHAIN = ['gpt-6-sol', 'claude-sonnet-5-5', 'gemini-3-8-flash']; // or any catalog models across providers
```

When one model hits a per-model token limit or an upstream provider outage, the loop falls back to the next model in the chain. Use request parameters that every model in your chain supports so the same call works across providers.

With [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider), `neon('<model>')` routes each model to the endpoint its provider expects (`/openai/v1/responses`, `/anthropic/v1/messages`, or `/v1/chat/completions`).

## Classify errors

Use the following table to classify gateway errors and decide whether to retry, fall back, stop, or fail fast:

| Response                                                                                   | What it means                                                                                                                    | Action                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `429` with `AI Gateway input/output token limit for model ...`                             | That model's per-minute token budget is exhausted                                                                                | **Fall back.** Another model has its own budget. Don't wait out this model's window.                                                                                                                                                                 |
| `429` with `model is busy or rate limited` or `model is temporarily rate limited`          | The upstream provider is throttling request volume                                                                               | **Retry** after `Retry-After` (or jittered exponential backoff if absent), then fall back.                                                                                                                                                           |
| `500`, `502`, or `503`                                                                     | Upstream internal error, over capacity, or auth temporarily unavailable                                                          | **Retry** with jittered exponential backoff, then fall back.                                                                                                                                                                                         |
| `429` with `unavailable_reason: "credits_required"`                                        | Prepaid balance is below the $2 minimum                                                                                          | **Stop.** Another model fails the same way. [Top up credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits) or turn on automatic top-up.                                                                                                    |
| `429` with `daily spend limit` or `account input/output token limit ... across all models` | An account-wide spend cap or TPM limit                                                                                           | **Stop.** Wait for the window to reset, or contact [Support](/docs/introduction/support) to raise it.                                                                                                                                                |
| Any status with `X-Should-Retry: false`                                                    | The gateway timed out on a long generation                                                                                       | **Stop.** Don't resend the same prompt. Lower `maxOutputTokens` or the input size, pick a faster model, or stream the response.                                                                                                                      |
| `403` with `unavailable_reason: "billing_country_required"` or `"region_restricted"`       | No billing address on file (`billing_country_required`), or the model isn't offered in the billing country (`region_restricted`) | **Fall back.** Another enabled model may still work. For `billing_country_required`, add a billing address to unlock the model. See [Model restricted by billing country](/docs/ai-gateway/troubleshooting#403-model-restricted-by-billing-country). |
| `403` with `unavailable_reason: "paid_plan_required"`                                      | AI Gateway isn't enabled for the account, usually because it hasn't added a payment card and bought credits                      | **Stop.** Add a payment card and buy credits. Falling back won't help. [Buy credits](/docs/ai-gateway/prepaid-credits#buy-or-top-up-credits).                                                                                                        |
| `400`, `401`, `403`, `404`, or `413`                                                       | Invalid request, bad credential, missing `ai_gateway:invoke` scope, credential branch mismatch, or body over 32 MiB              | **Fail fast.** Fix the request or credential. Falling back won't help.                                                                                                                                                                               |

Disable built-in SDK retries by setting `maxRetries: 0` so they don't stack on top of your loop or retry timeouts and account-wide blocks. The example also caps `Retry-After` waits at `MAX_RETRY_AFTER_MS` (10 seconds) to bound request latency. When the header asks for a longer wait, the loop skips it and falls back to the next model. This cap applies to every retried error, not just `429`. You can raise it if your use case tolerates longer waits.

## Build the fallback loop

The example below classifies failures into `retry`, `fallback`, `stop`, or `fail`. It logs failure details with `x-request-id` and runs up to three attempts per model before moving down the chain.

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { APICallError, StreamProviderError, generateText } from 'ai';

const CHAIN = ['gpt-6-sol', 'claude-sonnet-5-5', 'gemini-3-8-flash'];
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;
const MAX_RETRY_AFTER_MS = 10_000;

type GatewayBody = {
  error?: { message?: string };
  error_code?: string;
  message?: string;
  unavailable_reason?: string;
};

type GatewayFailure = {
  status: number;
  message: string;
  requestId?: string;
  retryAfterMs?: number;
  shouldRetry: boolean;
  body: GatewayBody;
};

type Action = 'retry' | 'fallback' | 'stop' | 'fail';

class GatewayStopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GatewayStopError';
  }
}

function parseRetryAfter(value: string | null | undefined): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function isAccountWideBlock(failure: GatewayFailure): boolean {
  if (failure.status !== 429) return false;
  if (failure.body.unavailable_reason === 'credits_required') return true;
  return (
    failure.message.includes('daily spend limit') ||
    failure.message.includes('account input token limit') ||
    failure.message.includes('account output token limit')
  );
}

function isGatewayNotEnabled(failure: GatewayFailure): boolean {
  return failure.status === 403 && failure.body.unavailable_reason === 'paid_plan_required';
}

function isBillingCountryDenial(failure: GatewayFailure): boolean {
  return (
    failure.status === 403 &&
    (failure.body.unavailable_reason === 'billing_country_required' ||
      failure.body.unavailable_reason === 'region_restricted')
  );
}

function isPerModelLimit(failure: GatewayFailure): boolean {
  return (
    failure.message.includes('AI Gateway input token limit for model') ||
    failure.message.includes('AI Gateway output token limit for model')
  );
}

function classifyFailure(failure: GatewayFailure): Action {
  if (isGatewayNotEnabled(failure)) return 'stop';
  if (isBillingCountryDenial(failure)) return 'fallback';
  if (failure.status >= 400 && failure.status < 500 && failure.status !== 429) return 'fail';
  if (!failure.shouldRetry || isAccountWideBlock(failure)) return 'stop';
  if (isPerModelLimit(failure)) return 'fallback';
  if (
    failure.status === 429 ||
    failure.status === 500 ||
    failure.status === 502 ||
    failure.status === 503
  ) {
    return 'retry';
  }
  return 'fallback';
}

function parseBody(value: string | undefined): GatewayBody {
  try {
    return JSON.parse(value ?? '{}') as GatewayBody;
  } catch {
    return {};
  }
}

function toFailure(error: unknown): GatewayFailure | undefined {
  if (APICallError.isInstance(error)) {
    const headers = Object.fromEntries(
      Object.entries(error.responseHeaders ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
    );
    const body = parseBody(error.responseBody);
    return {
      status: error.statusCode ?? 0,
      message: body.message ?? body.error?.message ?? error.message,
      requestId: headers['x-request-id'],
      retryAfterMs: parseRetryAfter(headers['retry-after']),
      shouldRetry: headers['x-should-retry'] !== 'false',
      body,
    };
  }
  if (StreamProviderError.isInstance(error)) {
    return {
      status: error.statusCode ?? 0,
      message: error.message,
      shouldRetry: true,
      body: {},
    };
  }
  return undefined;
}

function backoffMs(attempt: number): number {
  const ceiling = BASE_DELAY_MS * 2 ** (attempt - 1);
  return Math.round(Math.random() * ceiling);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withFallback<T>(run: (model: string) => Promise<T>): Promise<T> {
  let lastError: unknown;

  for (const model of CHAIN) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await run(model);
      } catch (error) {
        lastError = error;
        const failure = toFailure(error);
        if (!failure) throw error;

        const action = classifyFailure(failure);
        console.warn({
          model,
          attempt,
          status: failure.status,
          action,
          retryAfterMs: failure.retryAfterMs,
          requestId: failure.requestId,
        });

        if (action === 'fail') throw error;
        if (action === 'stop') throw new GatewayStopError(failure.message);
        if (action === 'fallback' || attempt === MAX_ATTEMPTS) break;

        if (failure.retryAfterMs !== undefined && failure.retryAfterMs > MAX_RETRY_AFTER_MS) {
          break;
        }
        await sleep(failure.retryAfterMs ?? backoffMs(attempt));
      }
    }
  }

  throw lastError;
}

async function generateWithFallback(prompt: string): Promise<{ model: string; text: string }> {
  return withFallback(async (model) => {
    const result = await generateText({
      model: neon(model),
      prompt,
      maxOutputTokens: 512,
      maxRetries: 0,
    });
    return { model, text: result.text };
  });
}

try {
  const result = await generateWithFallback('Explain database branching in one sentence.');
  console.log(`${result.model}: ${result.text}`);
} catch (error) {
  if (error instanceof GatewayStopError) {
    console.error(`stop: ${error.message}`);
    process.exit(2);
  }
  throw error;
}
```

## Streaming fallback

When streaming responses, you can only fall back before sending the first text chunk to the client. After the client receives part of a response, switching models mixes two answers into the same stream, so your code stops and surfaces the error.

<Admonition type="important">
Track whether you've received the first text chunk rather than relying on an HTTP `200` status. A stream can return `200` and still fail before yielding any text.
</Admonition>

Pass `streamText` to `withFallback` from the example above. `streamText` emits failures as `error` parts on `result.stream` instead of throwing from `textStream`, so the loop throws `part.error` for `withFallback` to handle. After the first text chunk is sent, it throws a plain `Error`. `toFailure` ignores non-API errors, so `withFallback` rethrows immediately instead of switching models.

```typescript shouldWrap
import { streamText } from 'ai';

async function streamWithFallback(
  prompt: string,
  onText: (text: string) => void,
): Promise<string> {
  return withFallback(async (model) => {
    let sentFirstChunk = false;
    try {
      const result = streamText({
        model: neon(model),
        prompt,
        maxOutputTokens: 512,
        maxRetries: 0,
        onError() {},
      });

      for await (const part of result.stream) {
        if (part.type === 'text-delta' && part.text) {
          sentFirstChunk = true;
          onText(part.text);
        } else if (part.type === 'error') {
          throw part.error;
        }
      }
      return model;
    } catch (error) {
      if (sentFirstChunk) {
        throw new Error('Cannot switch models after the first chunk was sent', { cause: error });
      }
      throw error;
    }
  });
}
```

## Next steps

- [AI Gateway troubleshooting](/docs/ai-gateway/troubleshooting): every gateway error message and its fix
- [Rate limits](/docs/ai-gateway/models#rate-limits): current per-minute TPM limits and daily spend cap
- [Switch between OpenAI, Anthropic, and Gemini models with one base URL change](/guides/switch-openai-anthropic-gemini-models-one-base-url): the single-client multi-provider setup behind this chain

<NeedHelp/>
