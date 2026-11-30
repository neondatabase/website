---
title: Model fallback on 429 and 503
subtitle: Retry transient gateway errors, then move to a model from another provider with the same credential
summary: >-
  Build a cross-provider fallback chain on Neon AI Gateway. Classify 429 and 5xx
  responses, honor Retry-After, fall back on per-model limits, and stop on
  account-wide blocks in the Vercel AI SDK, the OpenAI SDK, Python, and Mastra.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

A fallback chain usually means a second provider API key, a second SDK, and adapter code for each provider. On Neon AI Gateway, the credential is already cross-provider. One `NEON_AI_GATEWAY_TOKEN` and one base URL, either `/v1/chat/completions` or [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider), reach OpenAI, Anthropic, Google, and open-weight models. Falling back is a change to the `model` string.

Every model in the chain bills to the same prepaid credit balance. You don't need an OpenAI, Anthropic, or Google account to run any of them.

## How fallback works

A fallback chain is an ordered list of models. When a model returns a transient error, you try the next entry. This example uses one model from each of three providers:

```ts
const CHAIN = ['gpt-5-4', 'claude-sonnet-4-6', 'gemini-3-flash'];
```

Cross-provider order matters. A per-model token limit or a provider outage affects one entry, not all three. A chain of three OpenAI models can fail on the same account-wide limit or the same upstream incident.

Keep the request portable so every model in the chain accepts it. Omit parameters that only some models support, such as `temperature` on `gemini-4-argon` or `parallel_tool_calls: false` on Gemini models. See [Switching models](/docs/ai-gateway/chat-completions#switching-models).

With the [Vercel AI SDK provider](/docs/ai-gateway/chat-completions#basic-request), `neon('<model>')` routes each model to the endpoint its provider expects, so a single chain can span `/openai/v1/responses`, `/anthropic/v1/messages`, and `/v1/chat/completions`. The OpenAI SDK uses `/v1/chat/completions` for every model. Both read the same credential.

## Decide what to do with an error

The action depends on the status, the error message, and the response headers. Some `429` responses mean "wait a moment", and others mean "this account is blocked". They need different handling.

| Response                                                                                             | What it means                                                                          | Action                                                                                                                      |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `429` with `You've exceeded your AI Gateway input token limit for model ...` or the `output` variant | That model's per-model token limit for the minute is used up                           | Fall back now. Another provider has its own budget. Don't wait out this model's window.                                     |
| `429` upstream rate limit with `Retry-After` or `X-Ratelimit-*`                                      | The upstream provider is limiting request volume                                       | Retry the same model after `Retry-After`, or after jittered exponential backoff when the header is missing. Then fall back. |
| `502` or `503`                                                                                       | Upstream workspace error, over capacity, gateway busy, or auth temporarily unavailable | Retry with jittered exponential backoff, then fall back.                                                                    |
| `429` with `unavailable_reason: "credits_required"`                                                  | The prepaid balance is below the $2 minimum                                            | Stop. Another model on the same account fails the same way. Top up credits or turn on automatic top-up.                     |
| `429` with `daily spend limit` or `account input/output token limit ... across all models`           | An account-wide spend cap or TPM limit                                                 | Stop. Wait for the cap to reset, or ask Support to raise it.                                                                |
| Any status with `X-Should-Retry: false`                                                              | The gateway timed out on a long generation                                             | Stop. Don't resend the same prompt. Reduce `max_tokens` or the input size, use a faster model, or switch to streaming.      |
| `400`, `401`, or `403`                                                                               | Invalid request, invalid credential, or missing `ai_gateway:invoke` scope              | Fail fast. Fix the request or the credential. Falling back won't help.                                                      |

Two details in that table are easy to miss:

- A per-model limit names the model as `databricks-<model-id>` even when you send the short ID. Match the message text, not the exact model ID.
- `Retry-After` is usually a number of seconds, but the RFC allows an HTTP date. Parse both.

Log the model, attempt number, status, `Retry-After`, and `x-request-id` on every failure. The request ID is what Support needs to trace a gateway error.

## Run the fallback chain

Each example uses the same loop: try a model, classify the failure, retry when the error is transient, and move to the next model when the model itself is the problem. The SDK's own retry is disabled with `maxRetries: 0` / `max_retries=0` so the loop is the only retry layer. Otherwise a single request can become several slow generations.

Install the packages for your language:

```bash
npm install ai @neon/ai-sdk-provider openai @mastra/core dotenv
pip install openai python-dotenv
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { APICallError, generateText } from 'ai';
import 'dotenv/config';

const CHAIN = ['gpt-5-4', 'claude-sonnet-4-6', 'gemini-3-flash'];
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;

type GatewayBody = {
  error?: { message?: string };
  error_code?: string;
  message?: string;
  unavailable_reason?: string;
};

type GatewayFailure = {
  status: number;
  message: string;
  retryAfterMs?: number;
  shouldRetry: boolean;
  body: GatewayBody;
};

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
  const message = failure.body.message ?? '';
  return (
    message.includes('daily spend limit') ||
    message.includes('account input token limit') ||
    message.includes('account output token limit')
  );
}

function isPerModelLimit(failure: GatewayFailure): boolean {
  const message = failure.body.message ?? '';
  return (
    message.includes('AI Gateway input token limit for model') ||
    message.includes('AI Gateway output token limit for model')
  );
}

function isRetryable(failure: GatewayFailure): boolean {
  if (!failure.shouldRetry || isAccountWideBlock(failure) || isPerModelLimit(failure)) return false;
  return failure.status === 429 || failure.status === 502 || failure.status === 503;
}

function parseBody(value: string | undefined): GatewayBody {
  try {
    return JSON.parse(value ?? '{}') as GatewayBody;
  } catch {
    return {};
  }
}

function toFailure(error: unknown): GatewayFailure | undefined {
  if (!APICallError.isInstance(error)) return undefined;
  const headers = Object.fromEntries(
    Object.entries(error.responseHeaders ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
  );
  const body = parseBody(error.responseBody);
  return {
    status: error.statusCode ?? 0,
    message: body.message ?? body.error?.message ?? error.message,
    retryAfterMs: parseRetryAfter(headers['retry-after']),
    shouldRetry: headers['x-should-retry'] !== 'false',
    body,
  };
}

function backoffMs(attempt: number): number {
  const ceiling = BASE_DELAY_MS * 2 ** (attempt - 1);
  return Math.round(Math.random() * ceiling);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithFallback(prompt: string): Promise<{ model: string; text: string }> {
  let lastError: unknown;

  for (const model of CHAIN) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const result = await generateText({
          model: neon(model),
          prompt,
          maxOutputTokens: 512,
          maxRetries: 0,
        });
        return { model, text: result.text };
      } catch (error) {
        const failure = toFailure(error);
        lastError = error;

        if (!failure) throw error;
        if (failure.status >= 400 && failure.status < 500 && failure.status !== 429) throw error;
        if (!failure.shouldRetry || isAccountWideBlock(failure)) {
          throw new GatewayStopError(failure.message);
        }
        if (isPerModelLimit(failure) || !isRetryable(failure)) break;
        if (attempt === MAX_ATTEMPTS) break;

        await sleep(failure.retryAfterMs ?? backoffMs(attempt));
      }
    }
  }

  throw lastError;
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

```typescript shouldWrap
import OpenAI from 'openai';
import 'dotenv/config';

const CHAIN = ['gpt-5-4', 'claude-sonnet-4-6', 'gemini-3-flash'];
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
  maxRetries: 0,
});

type GatewayBody = {
  error?: { message?: string };
  error_code?: string;
  message?: string;
  unavailable_reason?: string;
};

type GatewayFailure = {
  status: number;
  message: string;
  retryAfterMs?: number;
  shouldRetry: boolean;
  body: GatewayBody;
};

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
  const message = failure.body.message ?? '';
  return (
    message.includes('daily spend limit') ||
    message.includes('account input token limit') ||
    message.includes('account output token limit')
  );
}

function isPerModelLimit(failure: GatewayFailure): boolean {
  const message = failure.body.message ?? '';
  return (
    message.includes('AI Gateway input token limit for model') ||
    message.includes('AI Gateway output token limit for model')
  );
}

function isRetryable(failure: GatewayFailure): boolean {
  if (!failure.shouldRetry || isAccountWideBlock(failure) || isPerModelLimit(failure)) return false;
  return failure.status === 429 || failure.status === 502 || failure.status === 503;
}

function toFailure(error: unknown): GatewayFailure | undefined {
  if (!(error instanceof OpenAI.APIError)) return undefined;
  const body = (error.error ?? {}) as GatewayBody;
  return {
    status: error.status ?? 0,
    message: body.message ?? body.error?.message ?? error.message,
    retryAfterMs: parseRetryAfter(error.headers?.get('retry-after')),
    shouldRetry: error.headers?.get('x-should-retry') !== 'false',
    body,
  };
}

function backoffMs(attempt: number): number {
  const ceiling = BASE_DELAY_MS * 2 ** (attempt - 1);
  return Math.round(Math.random() * ceiling);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter(
      (block): block is { type: 'text'; text: string } =>
        typeof block === 'object' &&
        block !== null &&
        block.type === 'text' &&
        typeof block.text === 'string',
    )
    .map((block) => block.text)
    .join('');
}

async function completeWithFallback(
  messages: OpenAI.ChatCompletionMessageParam[],
): Promise<{ model: string; text: string }> {
  let lastError: unknown;

  for (const model of CHAIN) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await client.chat.completions.create({
          model,
          messages,
          max_tokens: 512,
        });
        return { model, text: textOf(response.choices[0].message.content) };
      } catch (error) {
        const failure = toFailure(error);
        lastError = error;

        if (!failure) throw error;
        if (failure.status >= 400 && failure.status < 500 && failure.status !== 429) throw error;
        if (!failure.shouldRetry || isAccountWideBlock(failure)) {
          throw new GatewayStopError(failure.message);
        }
        if (isPerModelLimit(failure) || !isRetryable(failure)) break;
        if (attempt === MAX_ATTEMPTS) break;

        await sleep(failure.retryAfterMs ?? backoffMs(attempt));
      }
    }
  }

  throw lastError;
}

const messages: OpenAI.ChatCompletionMessageParam[] = [
  { role: 'user', content: 'Explain database branching in one sentence.' },
];

try {
  const result = await completeWithFallback(messages);
  console.log(`${result.model}: ${result.text}`);
} catch (error) {
  if (error instanceof GatewayStopError) {
    console.error(`stop: ${error.message}`);
    process.exit(2);
  }
  throw error;
}
```

```python shouldWrap
import os
import random
import time
from email.utils import parsedate_to_datetime

from dotenv import load_dotenv
from openai import APIStatusError, OpenAI

load_dotenv()

CHAIN = ["gpt-5-4", "claude-sonnet-4-6", "gemini-3-flash"]
MAX_ATTEMPTS = 3
BASE_DELAY_SECONDS = 0.5

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
    max_retries=0,
)


class GatewayStopError(Exception):
    """The account is blocked or the request should not be sent again."""


def parse_retry_after(value):
    if not value:
        return None
    try:
        return max(0.0, float(value))
    except ValueError:
        pass
    try:
        return max(0.0, parsedate_to_datetime(value).timestamp() - time.time())
    except (TypeError, ValueError):
        return None


def is_account_wide_block(failure):
    if failure["status"] != 429:
        return False
    if failure["body"].get("unavailable_reason") == "credits_required":
        return True
    message = failure["body"].get("message") or ""
    return (
        "daily spend limit" in message
        or "account input token limit" in message
        or "account output token limit" in message
    )


def is_per_model_limit(failure):
    message = failure["body"].get("message") or ""
    return (
        "AI Gateway input token limit for model" in message
        or "AI Gateway output token limit for model" in message
    )


def is_retryable(failure):
    if (
        not failure["should_retry"]
        or is_account_wide_block(failure)
        or is_per_model_limit(failure)
    ):
        return False
    return failure["status"] in (429, 502, 503)


def to_failure(error):
    body = error.body if isinstance(error.body, dict) else {}
    return {
        "status": error.status_code,
        "message": body.get("message")
        or (body.get("error") or {}).get("message")
        or str(error),
        "retry_after": parse_retry_after(error.response.headers.get("retry-after")),
        "should_retry": error.response.headers.get("x-should-retry") != "false",
        "body": body,
    }


def backoff_seconds(attempt):
    ceiling = BASE_DELAY_SECONDS * (2 ** (attempt - 1))
    return random.uniform(0, ceiling)


def text_of(content):
    if isinstance(content, str):
        return content
    if not isinstance(content, list):
        return ""
    parts = []
    for block in content:
        text = block.get("text") if isinstance(block, dict) else getattr(block, "text", None)
        if isinstance(text, str):
            parts.append(text)
    return "".join(parts)


def complete_with_fallback(messages):
    last_error = None

    for model in CHAIN:
        for attempt in range(1, MAX_ATTEMPTS + 1):
            try:
                response = client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=512,
                )
                return model, text_of(response.choices[0].message.content)
            except APIStatusError as error:
                failure = to_failure(error)
                last_error = error

                if 400 <= failure["status"] < 500 and failure["status"] != 429:
                    raise
                if not failure["should_retry"] or is_account_wide_block(failure):
                    raise GatewayStopError(failure["message"]) from error
                if is_per_model_limit(failure) or not is_retryable(failure):
                    break
                if attempt == MAX_ATTEMPTS:
                    break

                delay = failure["retry_after"]
                if delay is None:
                    delay = backoff_seconds(attempt)
                time.sleep(delay)

    raise last_error


messages = [{"role": "user", "content": "Explain database branching in one sentence."}]

try:
    model, text = complete_with_fallback(messages)
    print(f"{model}: {text}")
except GatewayStopError as error:
    print(f"stop: {error}")
    raise SystemExit(2)
```

```typescript shouldWrap
import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';
import { APICallError } from 'ai';
import 'dotenv/config';

const CHAIN = ['gpt-5-4', 'claude-sonnet-4-6', 'gemini-3-flash'];
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 500;

const agent = new Agent({
  name: 'fallback-agent',
  instructions: 'You are a helpful assistant.',
  model: neon(CHAIN[0]),
  maxRetries: 0,
  errorProcessorDefaults: false,
});

type GatewayBody = {
  error?: { message?: string };
  error_code?: string;
  message?: string;
  unavailable_reason?: string;
};

type GatewayFailure = {
  status: number;
  message: string;
  retryAfterMs?: number;
  shouldRetry: boolean;
  body: GatewayBody;
};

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
  const message = failure.body.message ?? '';
  return (
    message.includes('daily spend limit') ||
    message.includes('account input token limit') ||
    message.includes('account output token limit')
  );
}

function isPerModelLimit(failure: GatewayFailure): boolean {
  const message = failure.body.message ?? '';
  return (
    message.includes('AI Gateway input token limit for model') ||
    message.includes('AI Gateway output token limit for model')
  );
}

function isRetryable(failure: GatewayFailure): boolean {
  if (!failure.shouldRetry || isAccountWideBlock(failure) || isPerModelLimit(failure)) return false;
  return failure.status === 429 || failure.status === 502 || failure.status === 503;
}

function parseBody(value: string | undefined): GatewayBody {
  try {
    return JSON.parse(value ?? '{}') as GatewayBody;
  } catch {
    return {};
  }
}

function toFailure(error: unknown): GatewayFailure | undefined {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  if (!APICallError.isInstance(cause)) return undefined;
  const headers = Object.fromEntries(
    Object.entries(cause.responseHeaders ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
  );
  const body = parseBody(cause.responseBody);
  return {
    status: cause.statusCode ?? 0,
    message: body.message ?? body.error?.message ?? cause.message,
    retryAfterMs: parseRetryAfter(headers['retry-after']),
    shouldRetry: headers['x-should-retry'] !== 'false',
    body,
  };
}

function backoffMs(attempt: number): number {
  const ceiling = BASE_DELAY_MS * 2 ** (attempt - 1);
  return Math.round(Math.random() * ceiling);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithFallback(prompt: string): Promise<{ model: string; text: string }> {
  let lastError: unknown;

  for (const model of CHAIN) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const result = await agent.generate(prompt, { model: neon(model) });
        return { model, text: result.text };
      } catch (error) {
        const failure = toFailure(error);
        lastError = error;

        if (!failure) throw error;
        if (failure.status >= 400 && failure.status < 500 && failure.status !== 429) throw error;
        if (!failure.shouldRetry || isAccountWideBlock(failure)) {
          throw new GatewayStopError(failure.message);
        }
        if (isPerModelLimit(failure) || !isRetryable(failure)) break;
        if (attempt === MAX_ATTEMPTS) break;

        await sleep(failure.retryAfterMs ?? backoffMs(attempt));
      }
    }
  }

  throw lastError;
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

</CodeTabs>

Mastra's default error processors retry API errors up to two times before your code sees them. The `errorProcessorDefaults: false` line turns them off so the loop controls every attempt.

Run a TypeScript example with `npx tsx fallback.ts` and the Python example with `python fallback.py`. To test the chain without waiting for a real outage, point `NEON_AI_GATEWAY_BASE_URL` at a local proxy that returns `429` for the first model and `503` for the second, and forwards the third to the real gateway.

## Read the text from any model

Most models return `message.content` as a string. Some don't. `claude-opus-5-5` returns an array of content blocks when it reasons, and `gemini-3-7-flash` can return an array of `text` blocks. A fallback chain can land on one of them without warning, so normalize the content on every response. [Content shape varies by model](/docs/ai-gateway/models#which-endpoint-to-use) has the full list and the block shapes.

The OpenAI SDK examples above include this helper:

```typescript
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter(
      (block): block is { type: 'text'; text: string } =>
        typeof block === 'object' &&
        block !== null &&
        block.type === 'text' &&
        typeof block.text === 'string',
    )
    .map((block) => block.text)
    .join('');
}
```

It joins only `text` blocks, so a `reasoning` block from a Claude model doesn't leak into the answer. The AI SDK and Mastra return `result.text` already joined, so their examples don't need the helper.

## Streaming fallback

Streaming adds one rule: you can fall back only until the first text chunk reaches the client. After that, bytes from the first model are already on the wire, and a second model would append a different answer. Surface the error and stop.

<Admonition type="important">
Check for the first chunk, not for a successful HTTP status. A `200` response can still fail while the stream is open, and a `429` arrives before the stream starts.
</Admonition>

The loop below reuses `toFailure`, the classifier helpers, `sleep`, and `textOf` from the OpenAI SDK example, along with `GatewayStopError`. Keep them in the same file.

```typescript shouldWrap
async function streamWithFallback(
  messages: OpenAI.ChatCompletionMessageParam[],
  onText: (text: string) => void,
): Promise<string> {
  let lastError: unknown;

  for (const model of CHAIN) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      let sentFirstChunk = false;
      try {
        const stream = await client.chat.completions.create({
          model,
          messages,
          stream: true,
        });

        for await (const chunk of stream) {
          const text = textOf(chunk.choices[0]?.delta?.content);
          if (text) {
            sentFirstChunk = true;
            onText(text);
          }
        }
        return model;
      } catch (error) {
        lastError = error;
        if (sentFirstChunk) {
          throw new Error('Cannot switch models after the first chunk was sent', { cause: error });
        }

        const failure = toFailure(error);
        if (!failure) throw error;
        if (failure.status >= 400 && failure.status < 500 && failure.status !== 429) throw error;
        if (!failure.shouldRetry || isAccountWideBlock(failure)) {
          throw new GatewayStopError(failure.message);
        }
        if (isPerModelLimit(failure) || !isRetryable(failure) || attempt === MAX_ATTEMPTS) break;

        await sleep(failure.retryAfterMs ?? backoffMs(attempt));
      }
    }
  }

  throw lastError;
}
```

With the AI SDK, `streamText` doesn't throw from `textStream`. It reports the failure through `onError` and ends the stream, so drive the fallback from `result.fullStream` instead: a `text-delta` part means the client has seen text, and an `error` part is the signal to classify.

## Next steps

- [Task recipes](/docs/ai-gateway/recipes): more recipes for common tasks
- [AI Gateway troubleshooting](/docs/ai-gateway/troubleshooting): every error message and its fix
- [Rate limits](/docs/ai-gateway/models#rate-limits): current TPM limits and the daily spend cap
- [Switch between OpenAI, Anthropic, and Gemini models with one base URL](/guides/switch-openai-anthropic-gemini-models-one-base-url): the single-client setup behind this chain

<NeedHelp/>
