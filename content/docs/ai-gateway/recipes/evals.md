---
title: Evals
subtitle: Compare models with LLM judges, System One decision models, and Promptfoo
summary: >-
  Run repeatable evaluations across models on Neon AI Gateway. Compare providers
  with an LLM judge, swap in a System One decision model on input-only token
  billing, or point Promptfoo at the gateway.
enableTableOfContents: true
updatedOn: '2026-12-04T12:16:30.911Z'
---

An eval runs a **dataset** of test cases through a model-agnostic **runner**, then grades each output with a **scorer**. Because every model in the [model catalog](https://neon.com/ai-gateway#models) answers through the same credential, you can compare providers side by side by changing the `model` string.

Use deterministic checks (exact match, regex, or schema validation) when outputs have one right answer. When you need to grade open-ended answers or reasoning against a rubric, use an LLM judge or a [System One decision model](/docs/ai-gateway/decisions).

This recipe covers three workflows:

- Comparing models with a TypeScript runner and an LLM judge
- Swapping the judge for a System One decision model on input-only token billing
- Running a multi-model suite with [Promptfoo](https://www.promptfoo.dev/)

The code examples use the [AI SDK](https://ai-sdk.dev/) and [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider), which call both chat models and System One decision models through one client. For OpenAI SDK, Python, or TypeSafe SDK syntax, see [Structured output](/docs/ai-gateway/recipes/structured-output) and [Decision models](/docs/ai-gateway/decisions).

<Admonition type="note">
Neon AI Gateway doesn't expose a hosted `/v1/evals` or `/v1/batches` endpoint. Run the eval loop in your own code or through an eval framework like Promptfoo.
</Admonition>

## Setup

Install the AI SDK, the Neon provider, and Zod:

```bash
npm install ai@7 @neon/ai-sdk-provider zod
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Compare models with an LLM judge

The script below separates the three parts of an eval:

1. **Dataset (`cases`):** three reasoning and code-review cases with expected answers and rubrics.
2. **Scorer (`gradeWithLlmJudge`):** grades each candidate answer with a separate judge model (`gpt-6-1-sol`) using [structured output](/docs/ai-gateway/recipes/structured-output). Using a different model as the judge avoids having a model grade its own answers.
3. **Runner (`runEval`):** executes every case across a fast, low-cost model (`gpt-6-luna`) and larger models (`claude-sonnet-5-5` and `gemini-3-8-flash`), recording accuracy, latency, and token usage.

The judge schema asks for `reason` before `score` and `passed` so the model evaluates the rubric before committing to a verdict.

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

type EvalCase = {
  name: string;
  input: string;
  expected: string;
  rubric: string;
};

type Grade = {
  score: number;
  passed: boolean;
  reason?: string;
};

type Scorer = (testCase: EvalCase, answer: string) => Promise<Grade>;

const models = ['gpt-6-luna', 'claude-sonnet-5-5', 'gemini-3-8-flash'];
const judgeModel = 'gpt-6-1-sol';

const cases: EvalCase[] = [
  {
    name: 'policy-edge-case',
    input:
      'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
    expected:
      '$75. January, February, and partially used March are excluded, leaving 9 unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
    rubric:
      'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
  },
  {
    name: 'schedule-constraints',
    input:
      'Schedule four 30-minute meetings (A, B, C, D) in four consecutive slots: 1:00, 1:30, 2:00, and 2:30. Rules: (1) A must be immediately before D, (2) B must be after D, (3) C cannot be first or last, (4) B cannot be immediately after D. Give the unique valid order.',
    expected: '1:00 A, 1:30 D, 2:00 C, 2:30 B.',
    rubric: 'Gives the exact order A (1:00), D (1:30), C (2:00), B (2:30).',
  },
  {
    name: 'cache-stampede-bug',
    input: `Find the concurrency bug in this cache helper and explain how to fix it:

const cache = new Map();
async function getUser(id) {
  if (cache.has(id)) return cache.get(id);
  const user = await fetchUser(id);
  cache.set(id, user);
  return user;
}`,
    expected:
      'Concurrent callers for the same uncached id all see cache.has(id) as false before fetchUser resolves, causing duplicate upstream fetches (a cache stampede). Fix it by caching the in-flight Promise immediately and deleting the entry if the Promise rejects.',
    rubric:
      'Identifies duplicate concurrent fetches before await resolves AND recommends storing the in-flight Promise in the cache and removing the entry if it rejects.',
  },
];

const gradeSchema = z.object({
  reason: z.string().describe('A brief explanation of how the answer meets or misses the rubric'),
  score: z.number().describe('A score from 0 to 1, where 1 fully meets the rubric'),
  passed: z.boolean().describe('true when the candidate answer satisfies every part of the rubric'),
});

async function gradeWithLlmJudge(testCase: EvalCase, answer: string): Promise<Grade> {
  const { output } = await generateText({
    model: neon(judgeModel),
    system:
      'You grade answers against a rubric. First explain how the answer compares to the rubric, then return a score from 0 to 1 where 1 fully meets every part of the rubric. Be strict and mark passed false if any requirement is missed.',
    prompt: `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${answer}`,
    output: Output.object({ schema: gradeSchema }),
  });

  return {
    reason: output.reason,
    score: Math.min(1, Math.max(0, output.score)),
    passed: output.passed,
  };
}

async function runEval(candidateModels: string[], scorer: Scorer) {
  const summary = [];

  for (const model of candidateModels) {
    let totalScore = 0;
    let passedCount = 0;
    let totalLatencyMs = 0;
    let inputTokens = 0;
    let outputTokens = 0;

    for (const testCase of cases) {
      const started = Date.now();
      const candidate = await generateText({
        model: neon(model),
        prompt: testCase.input,
      });
      const latencyMs = Date.now() - started;

      const verdict = await scorer(testCase, candidate.text);

      totalScore += verdict.score;
      passedCount += verdict.passed ? 1 : 0;
      totalLatencyMs += latencyMs;
      inputTokens += candidate.usage.inputTokens ?? 0;
      outputTokens += candidate.usage.outputTokens ?? 0;
    }

    summary.push({
      model,
      cases: cases.length,
      avgScore: Number((totalScore / cases.length).toFixed(2)),
      passed: `${passedCount}/${cases.length}`,
      avgLatencyMs: Math.round(totalLatencyMs / cases.length),
      inputTokens,
      outputTokens,
    });
  }

  return summary;
}

console.table(await runEval(models, gradeWithLlmJudge));
```

The script prints a comparison table showing accuracy, latency, and token usage across every model in the run (exact numbers vary between runs):

```text
┌─────────┬─────────────────────┬───────┬──────────┬────────┬──────────────┬─────────────┬──────────────┐
│ (index) │ model               │ cases │ avgScore │ passed │ avgLatencyMs │ inputTokens │ outputTokens │
├─────────┼─────────────────────┼───────┼──────────┼────────┼──────────────┼─────────────┼──────────────┤
│ 0       │ 'gpt-6-luna'        │ 3     │ 0.77     │ '2/3'  │ 620          │ 214         │ 412          │
│ 1       │ 'claude-sonnet-5-5' │ 3     │ 1        │ '3/3'  │ 1480         │ 228         │ 635          │
│ 2       │ 'gemini-3-8-flash'  │ 3     │ 1        │ '3/3'  │ 940          │ 209         │ 540          │
└─────────┴─────────────────────┴───────┴──────────┴────────┴──────────────┴─────────────┴──────────────┘
```

## Grade with System One decision models

Chat models acting as judges generate output tokens on every verdict and tend to cluster numeric scores loosely. Instead of prompting a chat model to grade answers, you can swap in a [System One decision model](/docs/ai-gateway/decisions).

Neon AI Gateway serves `typesafeai-jev-1-14-0` (Jev 1.14) and `openjev-qwen35-4b` (OpenJev) on `/typesafe/v1/systemone`. Both bill on **input tokens only** and return calibrated scores and probabilities instead of generated text. Using `experimental_decide` in the AI SDK requires `ai@7.0.133` or later.

Send the question, expected answer, candidate answer, and rubric as `state`, then ask two questions: a `score` on an ordered criteria list and a `boolean` pass check. A `score` answer is a zero-indexed position on the criteria list, so divide by `2` for three criteria to normalize it to `0` through `1`. Compare the `boolean` probability against a threshold such as `0.5`.

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { experimental_decide as decide } from 'ai';

type EvalCase = {
  name: string;
  input: string;
  expected: string;
  rubric: string;
};

async function gradeWithSystemOne(testCase: EvalCase, answer: string) {
  const { answers } = await decide({
    model: neon.decisionModel('typesafeai-jev-1-14-0'), // or 'openjev-qwen35-4b'
    state: {
      question: testCase.input,
      expected: testCase.expected,
      rubric: testCase.rubric,
      answer,
    },
    questions: {
      quality: {
        type: 'score',
        instructions: 'How well does the answer meet the rubric?',
        criteria: ['Fails the rubric', 'Partly meets it', 'Fully meets it'],
      },
      passed: {
        type: 'boolean',
        instructions: 'Does the answer meet the rubric?',
      },
    },
  });

  return {
    score: Math.min(1, Math.max(0, answers.quality.score / 2)),
    passed: answers.passed.probability >= 0.5,
  };
}

const verdict = await gradeWithSystemOne(
  {
    name: 'policy-edge-case',
    input:
      'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
    expected:
      '$75. Nine unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
    rubric:
      'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
  },
  'There are 9 unused full months from April through December ($90). Minus the $15 fee, the refund is $75.',
);

console.log(verdict);
```

Because `gradeWithSystemOne` matches the `Scorer` signature from [Compare models with an LLM judge](#compare-models-with-an-llm-judge), pass it to `runEval` to grade the full suite with System One:

```typescript
console.table(await runEval(models, gradeWithSystemOne));
```

## Run with Promptfoo

If you prefer a declarative eval runner or CI suite, point [Promptfoo](https://www.promptfoo.dev/) at Neon AI Gateway to compare catalog models side by side with one credential. Setting `defaultTest.options.provider` routes `llm-rubric` assertions to a separate judge model, and you can pair deterministic assertions like `icontains` with rubric checks on the same case.

```yaml filename="promptfooconfig.yaml"
prompts:
  - 'Answer concisely and double-check every constraint: {{question}}'

providers:
  - id: openai:chat:gpt-6-luna
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKey: '{{ env.NEON_AI_GATEWAY_TOKEN }}'
      temperature: 1
  - id: openai:chat:claude-sonnet-5-5
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKey: '{{ env.NEON_AI_GATEWAY_TOKEN }}'
      temperature: 1
  - id: openai:chat:gemini-3-8-flash
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKey: '{{ env.NEON_AI_GATEWAY_TOKEN }}'
      temperature: 1

defaultTest:
  options:
    provider:
      id: openai:chat:gpt-6-1-sol
      config:
        apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
        apiKey: '{{ env.NEON_AI_GATEWAY_TOKEN }}'
        temperature: 1

tests:
  - vars:
      question: 'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?'
    assert:
      - type: icontains
        value: '$75'
      - type: llm-rubric
        value: 'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.'
  - vars:
      question: 'Schedule four 30-minute meetings (A, B, C, D) in four consecutive slots: 1:00, 1:30, 2:00, and 2:30. Rules: (1) A must be immediately before D, (2) B must be after D, (3) C cannot be first or last, (4) B cannot be immediately after D. Give the unique valid order.'
    assert:
      - type: llm-rubric
        value: 'Gives the exact order A (1:00), D (1:30), C (2:00), B (2:30).'
```

Set `temperature: 1` on each provider, including the judge. Promptfoo sends `temperature: 0` by default, and these catalog models reject any temperature other than the default value.

Run it with your AI Gateway environment variables loaded:

```bash
npx promptfoo eval -c promptfooconfig.yaml
```

Promptfoo resolves `{{ env.* }}` at config load time and opens a side-by-side matrix of pass rates, latency, and token counts when you run `npx promptfoo view`.

## Limits

- **Rate limits:** Account-level input and output token limits apply across all models in a run. Keep concurrency low and run one model at a time on larger suites. See [Rate limits](/docs/ai-gateway/models#rate-limits).
- **Retries on `429` and `503`:** Long eval sweeps can hit per-minute token limits or transient upstream errors. Add retry with exponential backoff so one rate-limit response doesn't abort the run. See [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback).
- **Daily spend cap:** Large sweeps across many models and rubrics can reach the account-level daily spend cap (`429` / `REQUEST_LIMIT_EXCEEDED`). Estimate token usage on a small slice before running a full dataset.

## Next steps

- [Classify text](/docs/ai-gateway/recipes/classify): compare chat structured output and System One decision models on a classification task
- [Per-user cost and rate limits](/docs/ai-gateway/recipes/per-user-cost-rate-limits): track token spend per model and enforce budgets across evaluation runs
- [Branching](/docs/introduction/branching): store eval datasets and runs in Neon Postgres and isolate experiments on disposable branches

<NeedHelp/>
