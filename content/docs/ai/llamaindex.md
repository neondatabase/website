---
title: LlamaIndex
subtitle: Build AI applications faster with LlamaIndex and Postgres
summary: >-
  LlamaIndex integrates with Lakebase Postgres as a vector store via the pgvector
  extension, enabling RAG pipelines, semantic search, and AI chatbots backed by
  serverless Postgres. Use this page to wire up PGVectorStore, generate
  embeddings through Neon AI Gateway, and stream chat completions through
  ContextChatEngine in a Next.js API route. Includes TypeScript code for
  initialization and streaming, plus links to starter apps for chatbot, RAG,
  semantic search, reverse image search, and PDF chat.
enableTableOfContents: true
updatedOn: '2026-12-11T23:44:57.985Z'
---

LlamaIndex is a popular framework for working with AI, Vectors, and embeddings. LlamaIndex supports using Neon as a vector store, using the `pgvector` extension.

## Initialize Postgres Vector Store

LlamaIndex simplifies the complexity of managing document insertion and embeddings generation using vector stores by providing streamlined methods for these tasks.

Here's how you can initialize Postgres Vector with LlamaIndex. `OpenAIEmbedding` works against either OpenAI directly or the [Neon AI Gateway](/docs/ai-gateway/embeddings), which serves embedding models on an OpenAI-compatible endpoint using the same Neon credential as the rest of your project:

<CodeTabs labels={["Neon AI Gateway", "OpenAI"]}>

```tsx shouldWrap
// File: vectorStore.ts

import OpenAI from 'openai';
import { OpenAIEmbedding } from '@llamaindex/openai';
import { PGVectorStore } from '@llamaindex/postgres';
import { Settings, VectorStoreIndex } from 'llamaindex';

const gatewayClient = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

Settings.embedModel = new OpenAIEmbedding({
  model: 'qwen3-embedding-0-6b', // 1024-dimensional; supports the `dimensions` parameter
  dimensions: 512,
  session: gatewayClient as any,
});

const vectorStore = new PGVectorStore({
  dimensions: 512,
  clientConfig: { connectionString: process.env.DATABASE_URL as string },
});

export default vectorStore;

// Use in your code (say, in API routes)
const index = await VectorStoreIndex.fromVectorStore(vectorStore);
```

```tsx
// File: vectorStore.ts

import { OpenAIEmbedding } from '@llamaindex/openai';
import { PGVectorStore } from '@llamaindex/postgres';
import { Settings, VectorStoreIndex } from 'llamaindex';

Settings.embedModel = new OpenAIEmbedding({
  dimensions: 512,
  model: 'text-embedding-3-small',
});

const vectorStore = new PGVectorStore({
  dimensions: 512,
  clientConfig: { connectionString: process.env.DATABASE_URL as string },
});

export default vectorStore;

// Use in your code (say, in API routes)
const index = await VectorStoreIndex.fromVectorStore(vectorStore);
```

</CodeTabs>

<Admonition type="note">
Set `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` from your branch (`neon env pull`, or the Neon Console's **Connect** panel). Keep the `PGVectorStore` `dimensions` in sync with the embedding model's output size. See [Embeddings](/docs/ai-gateway/embeddings) for model IDs and dimensions.
</Admonition>

## Generate embeddings

LlamaIndex handles embedding generation internally while adding vectors to the Postgres database, simplifying the process for users. For more detailed control over embeddings, refer to the respective [JavaScript](https://developers.llamaindex.ai/typescript/framework/modules/models/embeddings/openai/) and [Python](https://developers.llamaindex.ai/python/framework/integrations/embeddings/openai/) documentation.

## Stream chat completions

LlamaIndex can find similar documents to the user's latest query and invoke a chat model through Neon AI Gateway to power [chat completion](https://platform.openai.com/docs/guides/text-generation/chat-completions-api) responses, providing a seamless integration for creating dynamic interactions.

Here's how you can power chat completions in an API route:

```tsx
import vectorStore from './vectorStore';

import { OpenAI } from '@llamaindex/openai';
import { ContextChatEngine, Settings, VectorStoreIndex } from 'llamaindex';

Settings.llm = new OpenAI({
  model: 'gpt-5-4-mini',
  temperature: 1,
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

interface Message {
  role: 'user' | 'assistant' | 'system' | 'memory';
  content: string;
}

export async function POST(request: Request) {
  const encoder = new TextEncoder();
  const { messages = [] } = (await request.json()) as { messages: Message[] };
  const userMessages = messages.filter((i) => i.role === 'user');
  const query = userMessages[userMessages.length - 1].content;
  const index = await VectorStoreIndex.fromVectorStore(vectorStore);
  const retriever = index.asRetriever();
  const chatEngine = new ContextChatEngine({ retriever });
  const customReadable = new ReadableStream({
    async start(controller) {
      const stream = await chatEngine.chat({
        message: query,
        chatHistory: messages,
        stream: true,
      });
      for await (const chunk of stream) {
        controller.enqueue(encoder.encode(chunk.response ?? ''));
      }
      controller.close();
    },
  });
  return new Response(customReadable, {
    headers: {
      Connection: 'keep-alive',
      'Content-Encoding': 'none',
      'Cache-Control': 'no-cache, no-transform',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}
```

## Starter apps

Hackable, fully-featured, pre-built [starter apps](https://github.com/neondatabase/examples/tree/main/ai/llamaindex) to get you up and running with LlamaIndex and Postgres.

<DetailIconCards>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/chatbot-nextjs" description="A Next.js AI chatbot starter app built with OpenAI and LlamaIndex" icon="github">AI chatbot (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/rag-nextjs" description="A Next.js RAG chatbot starter app built with OpenAI and LlamaIndex" icon="github">RAG chatbot (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/semantic-search-nextjs" description="A Next.js Semantic Search chatbot starter app built with OpenAI and LlamaIndex" icon="github">Semantic search chatbot (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/reverse-image-search-nextjs" description="A Next.js Reverse Image Search Engine starter app built with OpenAI and LlamaIndex" icon="github">Reverse image search (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/chat-with-pdf-nextjs" description="A Next.js Chat with PDF chatbot starter app built with OpenAI and LlamaIndex" icon="github">Chat with PDF (OpenAI + LlamaIndex)</a>

</DetailIconCards>
