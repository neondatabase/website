---
title: LangChain
subtitle: Build AI applications faster with LangChain and Postgres
summary: >-
  LangChain integration with Neon uses the `NeonPostgres` vector store class
  (backed by `pgvector`) to store embeddings and run similarity search directly
  in Postgres. Use this page when building RAG pipelines, AI chatbots, or
  semantic search in JavaScript/TypeScript and you need LangChain's retrieval
  chain wired to a Neon database. Includes full TypeScript code for initializing
  the vector store with embeddings from Neon AI Gateway, streaming chat
  completions via `createRetrievalChain`, and links to Next.js starter apps for
  chatbot, RAG, semantic search, and PDF chat.
enableTableOfContents: true
updatedOn: '2026-12-11T23:44:57.985Z'
---

LangChain is a popular framework for working with AI, Vectors, and embeddings. LangChain supports using Neon as a vector store, using the `pgvector` extension.

## Initialize Postgres Vector Store

LangChain handles document insertion and embedding generation through its vector store methods.

Here's how you can initialize Postgres Vector with LangChain. `OpenAIEmbeddings` works against either OpenAI directly or the [Neon AI Gateway](/docs/ai-gateway/embeddings), which serves embedding models on an OpenAI-compatible endpoint using the same Neon credential as the rest of your project:

<CodeTabs labels={["Neon AI Gateway", "OpenAI"]}>

```tsx shouldWrap
// File: vectorStore.ts

import { NeonPostgres } from '@langchain/community/vectorstores/neon';
import { OpenAIEmbeddings } from '@langchain/openai';

const embeddings = new OpenAIEmbeddings({
  model: 'qwen3-embedding-0-6b', // 1024-dimensional; supports the `dimensions` parameter
  dimensions: 512,
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  configuration: {
    baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
  },
});

export async function loadVectorStore() {
  return await NeonPostgres.initialize(embeddings, {
    connectionString: process.env.DATABASE_URL as string,
  });
}

// Use in your code (say, in API routes)
const vectorStore = await loadVectorStore();
```

```tsx
// File: vectorStore.ts

import { NeonPostgres } from '@langchain/community/vectorstores/neon';
import { OpenAIEmbeddings } from '@langchain/openai';

const embeddings = new OpenAIEmbeddings({
  dimensions: 512,
  model: 'text-embedding-3-small',
});

export async function loadVectorStore() {
  return await NeonPostgres.initialize(embeddings, {
    connectionString: process.env.DATABASE_URL as string,
  });
}

// Use in your code (say, in API routes)
const vectorStore = await loadVectorStore();
```

</CodeTabs>

<Admonition type="note">
Set `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` from your branch (`neon env pull`, or the Neon Console's **Connect** panel). On the `openai` JavaScript SDK v6, embedding calls need `encoding_format: 'float'`, or upgrade to v7 or later. See [Embeddings](/docs/ai-gateway/embeddings) for model IDs, dimensions, and this SDK caveat.
</Admonition>

## Generate embeddings

LangChain handles embedding generation internally while adding vectors to the Postgres database, simplifying the process for users. For more detailed control over embeddings, refer to the respective [JavaScript](https://js.langchain.com/v0.2/docs/integrations/text_embedding/openai#specifying-dimensions) and [Python](https://python.langchain.com/v0.2/docs/how_to/embed_text/#embed_query) documentation.

## Stream chat completions

LangChain can find similar documents to the user's latest query and invoke a chat model through Neon AI Gateway to power [chat completion](https://platform.openai.com/docs/guides/text-generation/chat-completions-api) responses, providing a seamless integration for creating dynamic interactions.

Here's how you can power chat completions in an API route:

```tsx
import { loadVectorStore } from './vectorStore';

import { ChatOpenAI } from '@langchain/openai';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { createRetrievalChain } from '@langchain/classic/chains/retrieval';
import { createStuffDocumentsChain } from '@langchain/classic/chains/combine_documents';

const topK = 3;

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const prompt = ChatPromptTemplate.fromMessages([
  [
    'system',
    'Use the following pieces of context to answer the question. If you do not know the answer, say that you do not know.\n\n{context}',
  ],
  ['placeholder', '{chat_history}'],
  ['human', '{input}'],
]);

export async function POST(request: Request) {
  const llm = new ChatOpenAI({
    model: 'gpt-5-4-mini',
    apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
    configuration: {
      baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
    },
  });
  const encoder = new TextEncoder();
  const vectorStore = await loadVectorStore();
  const { messages = [] } = (await request.json()) as { messages: Message[] };
  const userMessages = messages.filter((i) => i.role === 'user');
  const input = userMessages[userMessages.length - 1].content;
  const retriever = vectorStore.asRetriever({ k: topK, searchType: 'similarity' });
  const combineDocsChain = await createStuffDocumentsChain({
    llm,
    prompt,
  });
  const retrievalChain = await createRetrievalChain({
    retriever,
    combineDocsChain,
  });
  const customReadable = new ReadableStream({
    async start(controller) {
      const stream = await retrievalChain.stream({
        input,
        chat_history: messages.map((i) =>
          i.role === 'user' ? new HumanMessage(i.content) : new AIMessage(i.content)
        ),
      });
      for await (const chunk of stream) {
        controller.enqueue(encoder.encode(chunk.answer ?? ''));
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

Hackable, fully-featured, pre-built [starter apps](https://github.com/neondatabase/examples/tree/main/ai/langchain) to get you up and running with LangChain and Postgres.

<DetailIconCards>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/chatbot-nextjs" description="A Next.js AI chatbot starter app built with OpenAI and LangChain" icon="github">AI chatbot (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/rag-nextjs" description="A Next.js RAG chatbot starter app built with OpenAI and LangChain" icon="github">RAG chatbot (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/semantic-search-nextjs" description="A Next.js Semantic Search chatbot starter app built with OpenAI and LangChain" icon="github">Semantic search chatbot (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/chat-with-pdf-nextjs" description="A Next.js Chat with PDF chatbot starter app built with OpenAI and LangChain" icon="github">Chat with PDF (OpenAI + LangChain)</a>

</DetailIconCards>
