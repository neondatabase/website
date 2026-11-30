---
title: Evals
subtitle: Run repeatable model evaluations and store scores in Neon Postgres
summary: >-
  Run LLM-as-a-judge and System One rubric evaluations across models on Neon AI
  Gateway, store datasets and scores in Neon Postgres, and isolate experiments on
  Neon branches.
enableTableOfContents: true
updatedOn: '2026-11-30T08:59:09.307Z'
---

Neon AI Gateway doesn't expose a hosted `/v1/evals` or `/v1/batches` endpoint. Evals are an application pattern. You run the loop in your own code, call any catalog model through one gateway credential, and write the dataset, outputs, and scores to Neon Postgres. A [Neon branch](/docs/introduction/branching) gives each experiment its own copy of the data, so you can compare runs and delete the branch when you're done.

Because every model answers through the same credential, one eval run can compare models from different providers on the same dataset. Switching the model under test is a change to one string.

This recipe builds three pieces: a Postgres schema for cases and runs, a branch-isolated workflow, and two graders. The first grader is an LLM judge that returns typed `{ score, passed, reason }` JSON. The second uses System One decision models, which bill on input tokens only and return calibrated scores instead of generated text.

## Setup

Install the SDKs for the tabs you want to run:

```bash
npm install ai@7 @neon/ai-sdk-provider openai @mastra/core @typesafe-ai/sdk zod pg dotenv
```

```bash
pip install openai typesafe-sdk pydantic psycopg[binary] python-dotenv
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain the gateway values, and the [connection string docs](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

The runner also uses `NEON_BRANCH`. Set `DOTENV_CONFIG_PATH` to point the same code at a branch-specific env file later.

## Store eval data in Postgres

Create three tables. `eval_cases` holds the dataset, `eval_runs` identifies one model and prompt version, and `eval_results` holds one graded output per case.

```sql
CREATE TABLE eval_cases (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  input text NOT NULL,
  expected text NOT NULL,
  rubric text NOT NULL
);

CREATE TABLE eval_runs (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  branch_name text NOT NULL,
  model text NOT NULL,
  prompt_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_results (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id integer NOT NULL REFERENCES eval_runs (id) ON DELETE CASCADE,
  case_id integer NOT NULL REFERENCES eval_cases (id),
  output text NOT NULL,
  score numeric NOT NULL CHECK (score >= 0 AND score <= 1),
  passed boolean NOT NULL,
  reason text NOT NULL,
  latency_ms integer NOT NULL,
  input_tokens integer NOT NULL,
  output_tokens integer NOT NULL
);
```

Seed a few cases. Each case has the input to send to the candidate, the expected answer, and the rubric the judge applies:

```sql
INSERT INTO eval_cases (name, input, expected, rubric)
VALUES
  (
    'refund-window',
    'Our refund policy allows a refund within 30 days of purchase. A customer bought the Team plan 45 days ago and wants a refund. Can they still get one?',
    'No. The purchase is outside the 30-day refund window, so the customer is not eligible for a refund.',
    'The answer says no and cites the 30-day refund window.'
  ),
  (
    'ticket-priority',
    'Classify this support message by team and priority: "We were charged twice for the Team plan and need the extra charge refunded before Monday."',
    'Team: billing. Priority: high, because the refund is time-sensitive and blocks the customer before Monday.',
    'The answer assigns the message to billing and marks it high or urgent priority.'
  ),
  (
    'sql-count',
    'Write a PostgreSQL query that counts how many orders have the status paid.',
    'SELECT COUNT(*) FROM orders WHERE status = ''paid'';',
    'The query counts rows in the orders table and filters on status = ''paid''.'
  );
```

Keeping cases in Postgres makes the dataset versionable with the branch. A new case is one `INSERT`, and a score is a row you can query, chart, or compare across runs.

## Isolate a run on a branch

Create a child branch for the experiment. The branch starts with the schema and seed data from `main`, plus its own AI Gateway credentials when you pull the branch env file:

```bash
export PROJECT_ID=your-project-id

neon branches create --project-id "$PROJECT_ID" --name eval-gpt5-mini --parent main
neon env pull --project-id "$PROJECT_ID" --branch eval-gpt5-mini -s ai-gateway -s postgres --file .env.eval
```

Point the runner at that file:

```bash
DOTENV_CONFIG_PATH=.env.eval npx tsx evals.ts
DOTENV_CONFIG_PATH=.env.eval .venv/bin/python evals.py
```

Each run inserts into `eval_runs` with `branch_name = 'eval-gpt5-mini'`, so results stay on the branch. Query the branch to compare models:

```bash
set -a
. ./.env.eval
set +a

psql "$DATABASE_URL" -c "
  SELECT r.model,
         count(*) AS cases,
         round(avg(s.score), 2) AS avg_score,
         count(*) FILTER (WHERE s.passed) AS passed,
         round(avg(s.latency_ms)) AS avg_latency_ms
  FROM eval_runs r
  JOIN eval_results s ON s.run_id = r.id
  GROUP BY r.model
  ORDER BY avg_score DESC, r.model;
"
```

When the experiment is done, delete the branch. The rows disappear with it, and `main` keeps only its seeded cases:

```bash
neon branches delete --project-id "$PROJECT_ID" eval-gpt5-mini
```

## Generate candidates and grade outputs

The runner loops over models, creates one run per model, and grades every candidate output with an LLM judge. All requests use the same `NEON_AI_GATEWAY_TOKEN` and base URL. Switching models is a string change.

The judge prompt includes the original input, the expected answer, the rubric, and the candidate output. The response schema fixes the score to a 0-to-1 range, so the value fits the `eval_results` check constraint. Use a different judge model if you want to avoid a model grading its own output.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import dotenv from 'dotenv';
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env' });

import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const models = ['gpt-5-mini', 'claude-sonnet-4-6', 'gemini-3-flash'];

const grade = z.object({
  score: z.number(),
  passed: z.boolean(),
  reason: z.string(),
});

type EvalCase = {
  id: number;
  input: string;
  expected: string;
  rubric: string;
};

const { rows: cases } = await pool.query<EvalCase>(
  'SELECT id, input, expected, rubric FROM eval_cases ORDER BY id',
);

for (const model of models) {
  const { rows: [run] } = await pool.query<{ id: number }>(
    'INSERT INTO eval_runs (branch_name, model, prompt_version) VALUES ($1, $2, $3) RETURNING id',
    [process.env.NEON_BRANCH, model, 'v1'],
  );

  for (const testCase of cases) {
    const started = Date.now();
    const candidate = await generateText({ model: neon(model), prompt: testCase.input });

    const judged = await generateText({
      model: neon('gpt-5-mini'),
      system:
        'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets the rubric. Be strict and explain the score.',
      prompt: `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${candidate.text}`,
      output: Output.object({ schema: grade }),
    });

    await pool.query(
      `INSERT INTO eval_results
         (run_id, case_id, output, score, passed, reason, latency_ms, input_tokens, output_tokens)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        run.id,
        testCase.id,
        candidate.text,
        Math.min(1, Math.max(0, judged.output.score)),
        judged.output.passed,
        judged.output.reason,
        Date.now() - started,
        candidate.usage.inputTokens ?? 0,
        candidate.usage.outputTokens ?? 0,
      ],
    );
  }
}

const { rows: scores } = await pool.query(`
  SELECT r.model,
         count(*)::int AS cases,
         round(avg(s.score), 2) AS avg_score,
         count(*) FILTER (WHERE s.passed)::int AS passed,
         round(avg(s.latency_ms))::int AS avg_latency_ms
  FROM eval_runs r
  JOIN eval_results s ON s.run_id = r.id
  GROUP BY r.model
  ORDER BY avg_score DESC, r.model
`);

console.table(scores);
await pool.end();
```

```typescript shouldWrap
import dotenv from 'dotenv';
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env' });

import OpenAI from 'openai';
import pg from 'pg';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const models = ['gpt-5-mini', 'claude-sonnet-4-6', 'gemini-3-flash'];

const gradeSchema = {
  type: 'object',
  properties: {
    score: { type: 'number' },
    passed: { type: 'boolean' },
    reason: { type: 'string' },
  },
  required: ['score', 'passed', 'reason'],
  additionalProperties: false,
};

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

async function grade(prompt: string) {
  const response = await client.chat.completions.create({
    model: 'gpt-5-mini',
    messages: [
      {
        role: 'system',
        content:
          'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets the rubric. Be strict and explain the score.',
      },
      { role: 'user', content: prompt },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'grade', strict: true, schema: gradeSchema },
    },
    max_tokens: 2000,
  });

  return JSON.parse(textOf(response.choices[0].message.content)) as {
    score: number;
    passed: boolean;
    reason: string;
  };
}

type EvalCase = { id: number; input: string; expected: string; rubric: string };
const { rows: cases } = await pool.query<EvalCase>(
  'SELECT id, input, expected, rubric FROM eval_cases ORDER BY id',
);

for (const model of models) {
  const { rows: [run] } = await pool.query<{ id: number }>(
    'INSERT INTO eval_runs (branch_name, model, prompt_version) VALUES ($1, $2, $3) RETURNING id',
    [process.env.NEON_BRANCH, model, 'v1'],
  );

  for (const testCase of cases) {
    const started = Date.now();
    const answer = await client.chat.completions.create({
      model,
      messages: [{ role: 'user', content: testCase.input }],
      max_tokens: 1000,
    });
    const output = textOf(answer.choices[0].message.content);

    const verdict = await grade(
      `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${output}`,
    );

    await pool.query(
      `INSERT INTO eval_results
         (run_id, case_id, output, score, passed, reason, latency_ms, input_tokens, output_tokens)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        run.id,
        testCase.id,
        output,
        Math.min(1, Math.max(0, verdict.score)),
        verdict.passed,
        verdict.reason,
        Date.now() - started,
        answer.usage?.prompt_tokens ?? 0,
        answer.usage?.completion_tokens ?? 0,
      ],
    );
  }
}

const { rows: scores } = await pool.query(`
  SELECT r.model,
         count(*)::int AS cases,
         round(avg(s.score), 2) AS avg_score,
         count(*) FILTER (WHERE s.passed)::int AS passed
  FROM eval_runs r
  JOIN eval_results s ON s.run_id = r.id
  GROUP BY r.model
  ORDER BY avg_score DESC, r.model
`);

console.table(scores);
await pool.end();
```

```python shouldWrap
import os
import time

import psycopg
from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel

load_dotenv(os.environ.get('DOTENV_CONFIG_PATH', '.env'))

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

MODELS = ['gpt-5-mini', 'claude-sonnet-4-6', 'gemini-3-flash']


class Grade(BaseModel):
    score: float
    passed: bool
    reason: str


def text_of(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return ''.join(block.text for block in content if getattr(block, 'type', None) == 'text')
    return ''


with psycopg.connect(os.environ['DATABASE_URL']) as conn:
    with conn.cursor() as cur:
        cur.execute('SELECT id, input, expected, rubric FROM eval_cases ORDER BY id')
        cases = cur.fetchall()

    for model in MODELS:
        with conn.cursor() as cur:
            cur.execute(
                'INSERT INTO eval_runs (branch_name, model, prompt_version) VALUES (%s, %s, %s) RETURNING id',
                (os.environ['NEON_BRANCH'], model, 'v1'),
            )
            run_id = cur.fetchone()[0]

        for case_id, question, expected, rubric in cases:
            started = time.monotonic()
            answer = client.chat.completions.create(
                model=model,
                messages=[{'role': 'user', 'content': question}],
                max_tokens=1000,
            )
            output = text_of(answer.choices[0].message.content)

            verdict = client.chat.completions.parse(
                model='gpt-5-mini',
                messages=[
                    {
                        'role': 'system',
                        'content': 'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets the rubric. Be strict and explain the score.',
                    },
                    {
                        'role': 'user',
                        'content': f'Question:\n{question}\n\nExpected answer:\n{expected}\n\nRubric:\n{rubric}\n\nCandidate answer:\n{output}',
                    },
                ],
                response_format=Grade,
                max_tokens=2000,
            )
            grade = verdict.choices[0].message.parsed
            assert grade is not None

            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO eval_results
                      (run_id, case_id, output, score, passed, reason, latency_ms, input_tokens, output_tokens)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        run_id,
                        case_id,
                        output,
                        min(1.0, max(0.0, grade.score)),
                        grade.passed,
                        grade.reason,
                        int((time.monotonic() - started) * 1000),
                        answer.usage.prompt_tokens if answer.usage else 0,
                        answer.usage.completion_tokens if answer.usage else 0,
                    ),
                )
        conn.commit()

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT r.model, count(*)::int, round(avg(s.score), 2),
                   count(*) FILTER (WHERE s.passed)::int
            FROM eval_runs r
            JOIN eval_results s ON s.run_id = r.id
            GROUP BY r.model
            ORDER BY avg(s.score) DESC, r.model
            """
        )
        for row in cur.fetchall():
            print(row)
```

```typescript shouldWrap
import dotenv from 'dotenv';
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? '.env' });

import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';
import { z } from 'zod';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const models = ['gpt-5-mini', 'claude-sonnet-4-6', 'gemini-3-flash'];

const judgeAgent = new Agent({
  id: 'grader',
  name: 'Grader',
  instructions:
    'You grade answers against a rubric. Return a score from 0 to 1, where 1 fully meets the rubric. Be strict and explain the score.',
  model: neon('gpt-5-mini'),
});

type EvalCase = { id: number; input: string; expected: string; rubric: string };
const { rows: cases } = await pool.query<EvalCase>(
  'SELECT id, input, expected, rubric FROM eval_cases ORDER BY id',
);

for (const model of models) {
  const candidateAgent = new Agent({
    id: `candidate-${model}`,
    name: `Candidate ${model}`,
    instructions: 'Answer the question in a few sentences.',
    model: neon(model),
  });

  const { rows: [run] } = await pool.query<{ id: number }>(
    'INSERT INTO eval_runs (branch_name, model, prompt_version) VALUES ($1, $2, $3) RETURNING id',
    [process.env.NEON_BRANCH, model, 'v1'],
  );

  for (const testCase of cases) {
    const started = Date.now();
    const candidate = await candidateAgent.generate(testCase.input);

    const judged = await judgeAgent.generate(
      `Question:\n${testCase.input}\n\nExpected answer:\n${testCase.expected}\n\nRubric:\n${testCase.rubric}\n\nCandidate answer:\n${candidate.text}`,
      {
        structuredOutput: {
          schema: z.object({
            score: z.number(),
            passed: z.boolean(),
            reason: z.string(),
          }),
        },
      },
    );

    const verdict = judged.object as { score: number; passed: boolean; reason: string };
    await pool.query(
      `INSERT INTO eval_results
         (run_id, case_id, output, score, passed, reason, latency_ms, input_tokens, output_tokens)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        run.id,
        testCase.id,
        candidate.text,
        Math.min(1, Math.max(0, verdict.score)),
        verdict.passed,
        verdict.reason,
        Date.now() - started,
        candidate.usage?.inputTokens ?? 0,
        candidate.usage?.outputTokens ?? 0,
      ],
    );
  }
}

const { rows: scores } = await pool.query(`
  SELECT r.model,
         count(*)::int AS cases,
         round(avg(s.score), 2) AS avg_score,
         count(*) FILTER (WHERE s.passed)::int AS passed
  FROM eval_runs r
  JOIN eval_results s ON s.run_id = r.id
  GROUP BY r.model
  ORDER BY avg_score DESC, r.model
`);

console.table(scores);
await pool.end();
```

</CodeTabs>

## Score with System One decision models

A decision model answers questions about a piece of state. For evals, send the case and the candidate answer as state, then ask two questions: a `score` for how well the answer meets the rubric, and a `noul` (yes/no) for whether it passes. The endpoint is `/typesafe/v1/systemone`, and both Jev and OpenJev are billed on input tokens only.

A `score` answer is a position on the criteria list, indexed from 0. With three criteria, divide by 2 to map the answer to 0 through 1. The `noul` answer is a probability, so compare it with a threshold such as 0.5. Store both values in `eval_results`. The AI SDK path uses `experimental_decide` and needs `ai@7`. The provider's decision model types can lag the AI SDK's experimental decision API, so the example casts the model to keep TypeScript happy; the request shape is unchanged.

<CodeTabs labels={["AI SDK", "TypeScript (TypeSafe SDK)", "Python (TypeSafe SDK)"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { experimental_decide as decide } from 'ai';

type Case = {
  question: string;
  expected: string;
  answer: string;
  rubric: string;
};

async function gradeWithSystemOne(testCase: Case) {
  const { answers } = await decide({
    model: neon.decisionModel('typesafeai-jev-1-14-0') as never,
    state: {
      question: testCase.question,
      expected: testCase.expected,
      answer: testCase.answer,
      rubric: testCase.rubric,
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

const verdict = await gradeWithSystemOne({
  question: 'Our refund policy allows a refund within 30 days. A customer bought 45 days ago. Can they get a refund?',
  expected: 'No, the purchase is outside the 30-day window.',
  answer: 'No. A purchase from 45 days ago is outside the 30-day refund window.',
  rubric: 'The answer says no and cites the 30-day refund window.',
});

console.log(verdict);
```

```typescript shouldWrap
import { noul, score, TypeSafeClient } from '@typesafe-ai/sdk';

const client = new TypeSafeClient({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/typesafe`,
  defaultModel: 'typesafeai-jev-1-14-0',
});

type Case = {
  question: string;
  expected: string;
  answer: string;
  rubric: string;
};

async function gradeWithSystemOne(testCase: Case) {
  const { answers } = await client.systemOne({
    state: {
      question: testCase.question,
      expected: testCase.expected,
      answer: testCase.answer,
      rubric: testCase.rubric,
    },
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
  question: 'Our refund policy allows a refund within 30 days. A customer bought 45 days ago. Can they get a refund?',
  expected: 'No, the purchase is outside the 30-day window.',
  answer: 'No. A purchase from 45 days ago is outside the 30-day refund window.',
  rubric: 'The answer says no and cites the 30-day refund window.',
});

console.log(verdict);
```

```python shouldWrap
import os

from typesafe_sdk import Noul, Score, TypeSafeClient


def grade_with_systemone(case: dict) -> dict:
    with TypeSafeClient(
        api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/typesafe",
        model='typesafeai-jev-1-14-0',
    ) as client:
        response = client.system_one(
            state=case,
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
        'question': 'Our refund policy allows a refund within 30 days. A customer bought 45 days ago. Can they get a refund?',
        'expected': 'No, the purchase is outside the 30-day window.',
        'answer': 'No. A purchase from 45 days ago is outside the 30-day refund window.',
        'rubric': 'The answer says no and cites the 30-day refund window.',
    }
)

print(verdict)
```

</CodeTabs>

Swap the sample case for a row from `eval_results` and insert the returned `score` and `passed` into a new run to store System One judgments next to the LLM judge results. Use `openjev-qwen35-4b` in place of `typesafeai-jev-1-14-0` to compare the open-weights model.

## Run with Promptfoo

If your team already uses [Promptfoo](https://www.promptfoo.dev/), point its OpenAI provider at the gateway. The provider reads the gateway base URL and token from the config, so no other OpenAI settings are needed:

```yaml filename="promptfooconfig.yaml"
prompts:
  - 'Answer in one sentence: {{question}}'

providers:
  - id: openai:chat:gpt-5-mini
    config:
      apiBaseUrl: '{{ env.NEON_AI_GATEWAY_BASE_URL }}/v1'
      apiKey: '{{ env.NEON_AI_GATEWAY_TOKEN }}'

tests:
  - vars:
      question: 'Our refund window is 30 days. Can a customer who bought 45 days ago get a refund?'
    assert:
      - type: icontains
        value: 'no'
  - vars:
      question: 'What is the capital of France?'
    assert:
      - type: icontains
        value: 'Paris'
```

Run it from the directory with your `.env` loaded:

```bash
npx promptfoo eval -c promptfooconfig.yaml
```

Promptfoo resolves `{{ env.* }}` at config load time. Swap the model after `openai:chat:` to compare candidates, and add `defaultTest.options.provider` to use a gateway model as the judge for `llm-rubric` assertions.

## Gateway limits

Large eval suites run into the account-level limits first. A suite that runs many cases across several models in parallel can reach the input token limit quickly, especially when each judge prompt includes a full rubric and expected answer.

Keep concurrency low, add a retry with backoff for `429` responses, and run one model at a time when you're close to the cap. See [Rate limits](/docs/ai-gateway/models#rate-limits) for the current limits and how to raise them.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [Decisions](/docs/ai-gateway/decisions): the System One question types and response shapes
- [Structured output](/docs/ai-gateway/recipes/structured-output): the judge schema in more detail
- [Branching](/docs/introduction/branching): how Neon branches isolate data and compute

<NeedHelp/>
