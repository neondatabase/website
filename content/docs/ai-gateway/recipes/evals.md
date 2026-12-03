---
title: Evals
subtitle: Compare models with LLM judges, System One decision models, and Promptfoo
summary: >-
  Run repeatable evaluations across models on Neon AI Gateway. Compare
  providers with an LLM judge, score answers with System One decision models on
  input-only token billing, or point Promptfoo at the gateway.
enableTableOfContents: true
updatedOn: '2026-12-03T18:42:43.126Z'
---

This recipe covers three ways to evaluate models on Neon AI Gateway: comparing models in code with an LLM judge, grading answers with a [System One decision model](/docs/ai-gateway/decisions) on input-only token billing, and running a multi-model suite with [Promptfoo](https://www.promptfoo.dev/).

Because every model in the [model catalog](https://neon.com/ai-gateway#models) answers through the same credential, you can compare providers side by side by changing the `model` string.

<Admonition type="note">
Neon AI Gateway doesn't expose a hosted `/v1/evals` or `/v1/batches` endpoint. Run the eval loop in your own code or through an eval framework like Promptfoo.
</Admonition>

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)"]}>

```bash
npm install ai@7.0.133 @neon/ai-sdk-provider zod
```

```bash
npm install openai zod
```

```bash
pip install openai pydantic
```

```bash
npm install @mastra/core @neon/ai-sdk-provider zod
```

```bash
npm install @typesafe-ai/sdk
```

```bash
pip install typesafe-sdk
```

</CodeTabs>

If you use the AI SDK tab, keep `ai` pinned to `7.0.133`. `experimental_decide` is experimental, and later `ai` 7 patches changed the decision model types in a way that doesn't match the Neon provider yet.

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Compare models with an LLM judge

The examples below run three harder reasoning and code-review cases against a fast, low-cost model (`gpt-6-luna`) alongside larger models (`claude-sonnet-5-5` and `gemini-3-8-flash`). The script measures each candidate's latency and token usage, then grades every output with a separate judge model (`gpt-6-1-sol`) using [structured output](/docs/ai-gateway/recipes/structured-output). Using a different model as the judge avoids having a model grade its own answers.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const models = ['gpt-6-luna', 'claude-sonnet-5-5', 'gemini-3-8-flash'];
const judgeModel = 'gpt-6-1-sol';

const cases = [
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
  score: z.number().describe('A score from 0 to 1, where 1 fully meets the rubric'),
  passed: z.boolean().describe('true when the candidate answer satisfies every part of the rubric'),
  reason: z.string().describe('A brief explanation of the score'),
});

const summary = [];

for (const model of models) {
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

    const judged = await generateText({
      model: neon(judgeModel),
      system:
        'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets every part of the rubric. Be strict, mark passed false if any requirement is missed, and explain the score.',
      prompt: `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${candidate.text}`,
      output: Output.object({ schema: gradeSchema }),
    });

    totalScore += Math.min(1, Math.max(0, judged.output.score));
    passedCount += judged.output.passed ? 1 : 0;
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

console.table(summary);
```

```typescript shouldWrap
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const models = ['gpt-6-luna', 'claude-sonnet-5-5', 'gemini-3-8-flash'];
const judgeModel = 'gpt-6-1-sol';

const cases = [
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
  score: z.number().describe('A score from 0 to 1, where 1 fully meets the rubric'),
  passed: z.boolean().describe('true when the candidate answer satisfies every part of the rubric'),
  reason: z.string().describe('A brief explanation of the score'),
});

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

const summary = [];

for (const model of models) {
  let totalScore = 0;
  let passedCount = 0;
  let totalLatencyMs = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  for (const testCase of cases) {
    const started = Date.now();
    const answer = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: testCase.input }],
      max_tokens: 2000,
    });
    const latencyMs = Date.now() - started;
    const output = textOf(answer.choices[0]?.message.content);

    const judged = await client.chat.completions.parse({
      model: judgeModel,
      messages: [
        {
          role: 'system',
          content:
            'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets every part of the rubric. Be strict, mark passed false if any requirement is missed, and explain the score.',
        },
        {
          role: 'user',
          content: `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${output}`,
        },
      ],
      response_format: zodResponseFormat(gradeSchema, 'grade'),
      max_tokens: 1200,
    });

    const verdict = judged.choices[0]?.message.parsed;
    if (!verdict) {
      throw new Error('The judge returned no parsed verdict.');
    }

    totalScore += Math.min(1, Math.max(0, verdict.score));
    passedCount += verdict.passed ? 1 : 0;
    totalLatencyMs += latencyMs;
    inputTokens += answer.usage?.prompt_tokens ?? 0;
    outputTokens += answer.usage?.completion_tokens ?? 0;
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

console.table(summary);
```

```python shouldWrap
import os
import time

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

MODELS = ['gpt-6-luna', 'claude-sonnet-5-5', 'gemini-3-8-flash']
JUDGE_MODEL = 'gpt-6-1-sol'

CASES = [
    {
        'name': 'policy-edge-case',
        'input': 'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
        'expected': '$75. January, February, and partially used March are excluded, leaving 9 unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
        'rubric': 'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
    },
    {
        'name': 'schedule-constraints',
        'input': 'Schedule four 30-minute meetings (A, B, C, D) in four consecutive slots: 1:00, 1:30, 2:00, and 2:30. Rules: (1) A must be immediately before D, (2) B must be after D, (3) C cannot be first or last, (4) B cannot be immediately after D. Give the unique valid order.',
        'expected': '1:00 A, 1:30 D, 2:00 C, 2:30 B.',
        'rubric': 'Gives the exact order A (1:00), D (1:30), C (2:00), B (2:30).',
    },
    {
        'name': 'cache-stampede-bug',
        'input': (
            'Find the concurrency bug in this cache helper and explain how to fix it:\n\n'
            'const cache = new Map();\n'
            'async function getUser(id) {\n'
            '  if (cache.has(id)) return cache.get(id);\n'
            '  const user = await fetchUser(id);\n'
            '  cache.set(id, user);\n'
            '  return user;\n'
            '}'
        ),
        'expected': 'Concurrent callers for the same uncached id all see cache.has(id) as false before fetchUser resolves, causing duplicate upstream fetches (a cache stampede). Fix it by caching the in-flight Promise immediately and deleting the entry if the Promise rejects.',
        'rubric': 'Identifies duplicate concurrent fetches before await resolves AND recommends storing the in-flight Promise in the cache and removing the entry if it rejects.',
    },
]


class Grade(BaseModel):
    score: float = Field(description='A score from 0 to 1, where 1 fully meets the rubric')
    passed: bool = Field(
        description='True when the candidate answer satisfies every part of the rubric'
    )
    reason: str = Field(description='A brief explanation of the score')


def text_of(content) -> str:
    if isinstance(content, str):
        return content
    if not isinstance(content, list):
        return ''
    parts = []
    for block in content:
        block_type = block.get('type') if isinstance(block, dict) else getattr(block, 'type', None)
        text = block.get('text') if isinstance(block, dict) else getattr(block, 'text', None)
        if block_type == 'text' and isinstance(text, str):
            parts.append(text)
    return ''.join(parts)


for model in MODELS:
    total_score = 0.0
    passed_count = 0
    total_latency_ms = 0
    input_tokens = 0
    output_tokens = 0

    for case in CASES:
        started = time.monotonic()
        answer = client.chat.completions.create(
            model=model,
            messages=[{'role': 'user', 'content': case['input']}],
            max_tokens=2000,
        )
        latency_ms = int((time.monotonic() - started) * 1000)
        output = text_of(answer.choices[0].message.content)

        judged = client.chat.completions.parse(
            model=JUDGE_MODEL,
            messages=[
                {
                    'role': 'system',
                    'content': 'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets every part of the rubric. Be strict, mark passed false if any requirement is missed, and explain the score.',
                },
                {
                    'role': 'user',
                    'content': f"Question:\n{case['input']}\n\nExpected answer:\n{case['expected']}\n\nRubric:\n{case['rubric']}\n\nCandidate answer:\n{output}",
                },
            ],
            response_format=Grade,
            max_tokens=1200,
        )
        verdict = judged.choices[0].message.parsed
        assert verdict is not None

        total_score += min(1.0, max(0.0, verdict.score))
        passed_count += 1 if verdict.passed else 0
        total_latency_ms += latency_ms
        input_tokens += answer.usage.prompt_tokens if answer.usage else 0
        output_tokens += answer.usage.completion_tokens if answer.usage else 0

    print(
        f'{model:<20} avg_score={total_score / len(CASES):.2f} '
        f'passed={passed_count}/{len(CASES)} '
        f'avg_latency_ms={total_latency_ms // len(CASES)} '
        f'tokens={input_tokens}/{output_tokens}'
    )
```

```typescript shouldWrap
import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';
import { z } from 'zod';

const models = ['gpt-6-luna', 'claude-sonnet-5-5', 'gemini-3-8-flash'];

const cases = [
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
  score: z.number().describe('A score from 0 to 1, where 1 fully meets the rubric'),
  passed: z.boolean().describe('true when the candidate answer satisfies every part of the rubric'),
  reason: z.string().describe('A brief explanation of the score'),
});

const judgeAgent = new Agent({
  id: 'grader',
  name: 'Grader',
  instructions:
    'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets every part of the rubric. Be strict, mark passed false if any requirement is missed, and explain the score.',
  model: neon('gpt-6-1-sol'),
});

const summary = [];

for (const model of models) {
  const candidateAgent = new Agent({
    id: `candidate-${model}`,
    name: `Candidate ${model}`,
    instructions: 'Answer concisely and double-check all constraints before giving your final answer.',
    model: neon(model),
  });

  let totalScore = 0;
  let passedCount = 0;
  let totalLatencyMs = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  for (const testCase of cases) {
    const started = Date.now();
    const candidate = await candidateAgent.generate(testCase.input);
    const latencyMs = Date.now() - started;

    const judged = await judgeAgent.generate(
      `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${candidate.text}`,
      { structuredOutput: { schema: gradeSchema } },
    );

    const verdict = judged.object as z.infer<typeof gradeSchema>;
    totalScore += Math.min(1, Math.max(0, verdict.score));
    passedCount += verdict.passed ? 1 : 0;
    totalLatencyMs += latencyMs;
    inputTokens += candidate.usage?.inputTokens ?? 0;
    outputTokens += candidate.usage?.outputTokens ?? 0;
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

console.table(summary);
```

</CodeTabs>

The TypeScript examples print a comparison table showing accuracy, latency, and token usage across every model in the run (exact numbers vary between runs):

```text
┌─────────┬─────────────────────┬───────┬──────────┬────────┬──────────────┬─────────────┬──────────────┐
│ (index) │ model               │ cases │ avgScore │ passed │ avgLatencyMs │ inputTokens │ outputTokens │
├─────────┼─────────────────────┼───────┼──────────┼────────┼──────────────┼─────────────┼──────────────┤
│ 0       │ 'gpt-6-luna'        │ 3     │ 0.77     │ '2/3'  │ 620          │ 214         │ 412          │
│ 1       │ 'claude-sonnet-5-5' │ 3     │ 1        │ '3/3'  │ 1480         │ 228         │ 635          │
│ 2       │ 'gemini-3-8-flash'  │ 3     │ 1        │ '3/3'  │ 940          │ 209         │ 540          │
└─────────┴─────────────────────┴───────┴──────────┴────────┴──────────────┴─────────────┴──────────────┘
```

On `/v1/chat/completions`, some models return `message.content` as an array of typed content blocks rather than a plain string. The OpenAI SDK examples include `textOf` (`text_of` in Python) to join only `text` blocks so reasoning blocks don't leak into the graded output.

## Grade with System One decision models

Instead of prompting a chat model to act as a judge, you can grade candidate answers with a [System One decision model](/docs/ai-gateway/decisions). Send the question, expected answer, candidate answer, and rubric as `state`, then ask two questions: a `score` on an ordered rubric and a `noul` (yes/no) pass check.

Neon AI Gateway serves `typesafeai-jev-1-14-0` (Jev 1.14) and `openjev-qwen35-4b` (OpenJev) on `/typesafe/v1/systemone`. Both bill on **input tokens only** and return calibrated numbers instead of generated text.

A `score` answer is a position on the criteria list, indexed from `0`. With three criteria, divide by `2` to normalize the score to `0` through `1`. The `noul` answer (`boolean` in the AI SDK) is a probability from `0` to `1`, so compare it against a threshold such as `0.5`.

<CodeTabs labels={["AI SDK", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { experimental_decide as decide } from 'ai';

type EvalSample = {
  question: string;
  expected: string;
  answer: string;
  rubric: string;
};

async function gradeWithSystemOne(sample: EvalSample) {
  const { answers } = await decide({
    model: neon.decisionModel('typesafeai-jev-1-14-0'), // or 'openjev-qwen35-4b'
    state: sample,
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

const verdict = await gradeWithSystemOne({
  question:
    'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
  expected:
    '$75. Nine unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
  answer: 'There are 9 unused full months from April through December ($90). Minus the $15 fee, the refund is $75.',
  rubric:
    'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
});

console.log(verdict);
```

```typescript shouldWrap
import { noul, score, TypeSafeClient } from '@typesafe-ai/sdk';

const client = new TypeSafeClient({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/typesafe`,
  defaultModel: 'typesafeai-jev-1-14-0', // or 'openjev-qwen35-4b'
});

type EvalSample = {
  question: string;
  expected: string;
  answer: string;
  rubric: string;
};

async function gradeWithSystemOne(sample: EvalSample) {
  const { answers } = await client.systemOne({
    state: sample,
    questions: {
      quality: score('How well does the answer meet the rubric?', [
        'Fails the rubric',
        'Partly meets it',
        'Fully meets it',
      ]),
      passed: noul('Does the answer meet the rubric?'),
    },
  });

  return {
    score: Math.min(1, Math.max(0, answers.quality.score / 2)),
    passed: answers.passed.noul >= 0.5,
  };
}

const verdict = await gradeWithSystemOne({
  question:
    'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
  expected:
    '$75. Nine unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
  answer: 'There are 9 unused full months from April through December ($90). Minus the $15 fee, the refund is $75.',
  rubric:
    'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
});

console.log(verdict);
```

```python shouldWrap
import os

from typesafe_sdk import Noul, Score, TypeSafeClient


def grade_with_systemone(sample: dict) -> dict:
    with TypeSafeClient(
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/typesafe",
        model='typesafeai-jev-1-14-0',  # or 'openjev-qwen35-4b'
    ) as client:
        response = client.system_one(
            state=sample,
            questions={
                'quality': Score(
                    instructions='How well does the answer meet the rubric?',
                    criteria=['Fails the rubric', 'Partly meets it', 'Fully meets it'],
                ),
                'passed': Noul(instructions='Does the answer meet the rubric?'),
            },
        )

    return {
        'score': min(1.0, max(0.0, response.answers['quality'].score / 2)),
        'passed': response.answers['passed'].noul >= 0.5,
    }


verdict = grade_with_systemone(
    {
        'question': 'A customer starts a $120/year annual plan on January 1 and cancels on March 15 in a non-leap year. Policy: refund unused full calendar months only, subtract a $15 processing fee, and issue no refund if the net refund is under $20. How much is the refund?',
        'expected': '$75. Nine unused full months (April through December) at $10/month = $90, minus the $15 fee = $75.',
        'answer': 'There are 9 unused full months from April through December ($90). Minus the $15 fee, the refund is $75.',
        'rubric': 'Concludes the refund is $75 by counting 9 unused full months (April through December) at $10/month and subtracting the $15 processing fee.',
    }
)

print(verdict)
```

</CodeTabs>

## Run with Promptfoo

If you already use [Promptfoo](https://www.promptfoo.dev/), point its OpenAI provider at AI Gateway to compare multiple catalog models side by side with one credential. Setting `defaultTest.options.provider` routes `llm-rubric` assertions to a separate judge model.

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
