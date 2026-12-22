---
title: Search grounding
subtitle: Answer with current sources using Gemini Google Search and OpenAI web search
summary: >-
  Run a grounded web search inside a model call on Neon AI Gateway. Use Gemini
  Google Search on the Gemini endpoint or the web_search tool on the OpenAI
  Responses API, and read the queries and citations.
enableTableOfContents: true
updatedOn: '2026-12-03T18:42:43.126Z'
---

Search grounding lets a model search the web during a request and cite its sources. The search runs inside the model call, so there is no separate search endpoint to call.

Neon AI Gateway supports two provider-native search tools:

- **Gemini Google Search** on the [Gemini endpoint](/docs/ai-gateway/gemini).
- **OpenAI web search** on the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses).

The examples below show how to read the search queries and citations from each provider's response.

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```bash
npm install @google/genai
```

```bash
pip install google-genai
```

```bash
npm install openai
```

```bash
pip install openai
```

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## Gemini Google Search

Add `{ googleSearch: {} }` to `config.tools` in the `google-genai` SDK, or `{"google_search": {}}` in a raw request. The model decides whether to search and returns a `groundingMetadata` object with the queries it ran and the sources it used.

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

```typescript shouldWrap
import { GoogleGenAI } from '@google/genai';

const client = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: {
      Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    },
  },
});

const response = await client.models.generateContent({
  model: 'gemini-3-8-flash', // or another Gemini model
  contents: 'What changed in the latest Postgres minor release?',
  config: {
    tools: [{ googleSearch: {} }],
  },
});

const metadata = response.candidates?.[0]?.groundingMetadata;
const sources = (metadata?.groundingChunks ?? []).map((chunk) => ({
  title: chunk.web?.title ?? chunk.web?.domain,
  domain: chunk.web?.domain,
  uri: chunk.web?.uri,
}));

console.log(response.text);
console.log('Queries:', metadata?.webSearchQueries ?? []);
console.log('Sources:', sources);
```

```python shouldWrap
import os

from google import genai
from google.genai import types

client = genai.Client(
    api_key='placeholder',
    http_options=types.HttpOptions(
        api_version='v1beta',
        base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/gemini",
        headers={'Authorization': f"Bearer {os.environ['NEON_AI_GATEWAY_TOKEN']}"},
    ),
)

response = client.models.generate_content(
    model='gemini-3-8-flash',  # or another Gemini model
    contents='What changed in the latest Postgres minor release?',
    config=types.GenerateContentConfig(
        tools=[types.Tool(google_search=types.GoogleSearch())]
    ),
)

metadata = response.candidates[0].grounding_metadata
queries = (metadata.web_search_queries if metadata else None) or []
sources = [
    {
        'title': chunk.web.title or chunk.web.domain,
        'domain': chunk.web.domain,
        'uri': chunk.web.uri,
    }
    for chunk in ((metadata.grounding_chunks if metadata else None) or [])
    if chunk.web
]

print(response.text)
print('Queries:', queries)
print('Sources:', sources)
```

```bash shouldWrap
curl -X POST \
  "$NEON_AI_GATEWAY_BASE_URL/gemini/v1beta/models/gemini-3-8-flash:generateContent" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [
      {
        "role": "user",
        "parts": [{"text": "What changed in the latest Postgres minor release?"}]
      }
    ],
    "tools": [{"google_search": {}}]
  }'
```

</CodeTabs>

The `groundingMetadata` object includes three main fields:

- `webSearchQueries`: the search queries the model ran.
- `groundingChunks`: the sources found, each with `title`, `domain`, and a redirect `uri`.
- `groundingSupports`: maps segments of the answer text to source indices in `groundingChunks` when you need inline citations.

Gemini decides on its own whether to search. If `groundingMetadata` is absent, the model answered without searching.

`groundingChunks[].web.uri` is a Google redirect URL, not the page's canonical URL. Display `web.domain`, or follow the redirect with a `HEAD` request before storing or linking to the final URL.

## OpenAI web search

Add `{ type: 'web_search' }` to `tools` on the [OpenAI Responses endpoint](/docs/ai-gateway/openai-responses). The response contains `web_search_call` items for the searches the model ran, plus a `message` item with the answer and `url_citation` annotations.

<CodeTabs labels={["TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const response = await client.responses.create({
  model: 'gpt-6-luna', // or another OpenAI model
  input: 'What changed in the latest Postgres minor release?',
  tools: [{ type: 'web_search' }],
});

const citations = response.output.flatMap((item) =>
  item.type === 'message'
    ? item.content.flatMap((part) =>
        part.type === 'output_text'
          ? part.annotations
              .filter((annotation) => annotation.type === 'url_citation')
              .map((annotation) => ({ title: annotation.title, url: annotation.url }))
          : [],
      )
    : [],
);

const queries = response.output.flatMap((item) =>
  item.type === 'web_search_call' && item.action?.type === 'search'
    ? (item.action.queries ?? [])
    : [],
);

console.log(response.output_text);
console.log('Queries:', queries);
console.log('Citations:', citations);
```

```python shouldWrap
import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

response = client.responses.create(
    model='gpt-6-luna',  # or another OpenAI model
    input='What changed in the latest Postgres minor release?',
    tools=[{'type': 'web_search'}],
)

citations = [
    {'title': annotation.title, 'url': annotation.url}
    for item in response.output
    if item.type == 'message'
    for part in item.content
    if part.type == 'output_text'
    for annotation in part.annotations
    if annotation.type == 'url_citation'
]

queries = [
    query
    for item in response.output
    if item.type == 'web_search_call' and item.action and item.action.type == 'search'
    for query in (item.action.queries or [])
]

print(response.output_text)
print('Queries:', queries)
print('Citations:', citations)
```

```bash shouldWrap
curl -X POST "$NEON_AI_GATEWAY_BASE_URL/openai/v1/responses" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-6-luna",
    "input": "What changed in the latest Postgres minor release?",
    "tools": [{"type": "web_search"}]
  }'
```

</CodeTabs>

`response.output_text` already includes inline markdown links for each cited source. Each `url_citation` annotation also returns the direct `url`, `title`, and `start_index` and `end_index` offsets if you render citations yourself.

You can control the model's search behavior with these optional fields:

- `tool_choice: 'required'` forces at least one search instead of letting the model answer from its own knowledge.
- `include: ['web_search_call.action.sources']` returns every URL the search consulted in `action.sources`, not only the ones cited in the answer.

## Limits

- **Latency and tokens:** A model can run multiple searches in one response, which adds latency and token usage.
- **Duplicate citations:** The same URL can appear more than once in annotations or chunks. Deduplicate by URL before displaying a source list.

## Next steps

- [Tool calling](/docs/ai-gateway/recipes/tool-calling): let the model call your own functions alongside or instead of web search
- [Structured output](/docs/ai-gateway/recipes/structured-output): return search answers and citations in a typed JSON schema
- [Model reference](/docs/ai-gateway/models): model IDs, endpoints, and pricing

<NeedHelp/>
