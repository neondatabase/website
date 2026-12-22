---
title: AI Starter Kit
subtitle: Resources for building AI applications with Lakebase Postgres on Neon
summary: >-
  Neon AI Starter Kit is the central hub for building AI and vector search
  applications on Lakebase Postgres on Neon, collecting concepts, framework integrations,
  and deployable starter apps in one place. Use this page when starting an AI
  project on Neon and need to orient across pgvector setup, RAG pipelines,
  semantic search, or scaling strategies before diving into a specific guide.
  Supported frameworks include LangChain, LlamaIndex, Semantic Kernel, and
  Inngest; app types covered include RAG chatbots, hybrid search, reverse image
  search, and text-to-SQL.
enableTableOfContents: true
redirectFrom:
  - /docs/ai/ai-app-build
updatedOn: '2026-12-02T17:40:08.692Z'
---

Build AI applications and agents on Neon. This guide collects resources for AI workloads: core concepts, starter applications, framework integrations, and deployment guides. Use them to build applications like RAG chatbots, semantic search engines, or custom AI tools.

<CTA title="Start building AI apps with Neon" description="Sign up for Lakebase Postgres on Neon and jumpstart your AI application with our starter apps and resources." buttonText="Sign Up" buttonUrl="https://console.neon.tech/signup" />

## Getting started

Learn the fundamentals of building AI applications with Neon:

<DetailIconCards>

<a href="/docs/ai/ai-concepts" description="Learn the fundamentals of embeddings and vector search for AI applications" icon="openai">AI concepts</a>

<a href="/docs/extensions/pgvector" description="Get started with pgvector for storing and querying vector embeddings" icon="openai">pgvector extension</a>

</DetailIconCards>

## AI frameworks and integrations

Build AI applications faster with these popular frameworks, tools, and services:

<DetailIconCards>

<a href="/docs/ai/langchain" description="Create AI applications using LangChain with Neon AI Gateway and Postgres" icon="langchain">LangChain</a>

<a href="/docs/ai/llamaindex" description="Build RAG applications using LlamaIndex with Neon AI Gateway and Postgres" icon="llamaindex">LlamaIndex</a>

<a href="/docs/ai/semantic-kernel" description="Develop AI applications using Semantic Kernel with Neon AI Gateway" icon="openai">Semantic Kernel</a>

<a href="/docs/ai/inngest" description="Build reliable AI workflows with Inngest and Neon" icon="openai">Inngest</a>

<a href="/docs/ai/ai-intro" description="Generate and deploy web applications using the open-source app.build agent" icon="gear">app.build</a>

</DetailIconCards>

## Starter applications

Hackable, fully-featured, pre-built starter apps to get you up and running:

<DetailIconCards>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/chatbot-nextjs" description="A Next.js AI chatbot starter app built with OpenAI and LlamaIndex" icon="github">AI chatbot (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/chatbot-nextjs" description="A Next.js AI chatbot starter app built with OpenAI and LangChain" icon="github">AI chatbot (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/rag-nextjs" description="A Next.js RAG chatbot starter app built with OpenAI and LlamaIndex" icon="github">RAG chatbot (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/rag-nextjs" description="A Next.js RAG chatbot starter app built with OpenAI and LangChain" icon="github">RAG chatbot (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/semantic-search-nextjs" description="A Next.js Semantic Search chatbot starter app built with OpenAI and LlamaIndex" icon="github">Semantic search (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/semantic-search-nextjs" description="A Next.js Semantic Search chatbot starter app built with OpenAI and LangChain" icon="github">Semantic search (OpenAI + LangChain)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/hybrid-search-nextjs" description="A Next.js Hybrid Search starter app built with OpenAI" icon="github">Hybrid search (OpenAI)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/reverse-image-search-nextjs" description="A Next.js Reverse Image Search Engine starter app built with OpenAI and LlamaIndex" icon="github">Reverse image search (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/llamaindex/chat-with-pdf-nextjs" description="A Next.js Chat with PDF chatbot starter app built with OpenAI and LlamaIndex" icon="github">Chat with PDF (OpenAI + LlamaIndex)</a>

<a href="https://github.com/neondatabase/examples/tree/main/ai/langchain/chat-with-pdf-nextjs" description="A Next.js Chat with PDF chatbot starter app built with OpenAI and LangChain" icon="github">Chat with PDF (OpenAI + LangChain)</a>

</DetailIconCards>

## Scale your AI application

<DetailIconCards>

<a href="/docs/ai/ai-scale-with-neon" description="Learn how to scale your AI application with Autoscaling and Read Replicas" icon="openai">Scale with Neon</a>

<a href="/docs/ai/ai-vector-search-optimization" description="Best practices for optimizing vector search performance" icon="openai">Optimize vector search</a>

</DetailIconCards>

## Featured examples

Real-world AI applications built with Neon that you can reference as code examples or inspiration.

<Admonition type="tip" title="Built something cool?">
Share your AI app on our [#showcase](https://discord.gg/neon) channel on Discord.
</Admonition>

<DetailIconCards>

<a href="https://github.com/neondatabase/ai-vector-db-per-tenant" description="Deploy an AI vector database per-tenant architecture with Neon" icon="github">AI vector database per tenant</a>

<a href="/guides/chatbot-astro-postgres-llamaindex" description="Build a RAG chatbot in an Astro application with LlamaIndex and Postgres" icon="openai">Guide: Build a RAG chatbot</a>

<a href="/guides/llamaindex-postgres-search-images" description="Using LlamaIndex with Postgres to Build your own Reverse Image Search Engine" icon="openai">Guide: Build a Reverse Image Search Engine</a>

<a href="https://github.com/neondatabase/ask-neon" description="An Ask Neon AI-powered chatbot built with pgvector" icon="github">Ask Neon Chatbot</a>

<a href="https://vercel.com/templates/next.js/postgres-pgvector" description="Enable vector similarity search with Vercel Postgres powered by Neon" icon="github">Vercel Postgres pgvector Starter</a>

<a href="https://github.com/neondatabase/yc-idea-matcher" description="YCombinator semantic search application" icon="github">YCombinator Semantic Search App</a>

<a href="https://github.com/neondatabase/postgres-ai-playground" description="An AI-enabled SQL playground application for natural language queries" icon="github">Web-based AI SQL Playground</a>

<a href="https://github.com/neondatabase/neon-vector-search-openai-notebooks" description="Jupyter Notebook for vector search with Neon, pgvector, and OpenAI" icon="github">Jupyter Notebook for vector search with Neon</a>

<a href="https://github.com/ItzCrazyKns/Neon-Image-Search" description="Community: An image search app built with Neon and Vertex AI" icon="github">Image search with Neon and Vertex AI</a>

<a href="https://github.com/mistralai/cookbook/blob/main/third_party/Neon/neon_text_to_sql.ipynb" description="A Text-to-SQL conversion app built with Mistral AI, Neon, and LangChain" icon="github">Text-to-SQL conversion with Mistral + LangChain</a>

<a href="/blog/openais-gpt-store-is-live-create-and-publish-a-custom-postgres-gpt-expert" description="Blog + repo: Create and publish a custom Postgres GPT Expert using OpenAI's GPT" icon="openai">Postgres GPT Expert</a>

</DetailIconCards>

## Vector search tools and notebooks

Optimize your vector search implementation and experiment with different approaches:

<DetailIconCards>

<a href="/docs/ai/ai-vector-search-optimization" description="Best practices for optimizing vector search performance" icon="openai">Vector search optimization</a>

<a href="https://github.com/neondatabase/neon-vector-search-openai-notebooks" description="Interactive notebooks for vector search with OpenAI" icon="github">Vector search notebooks</a>

<a href="/docs/ai/ai-google-colab" description="Use Neon with Google Colab for ML experiments" icon="openai">Google Colab guide</a>

<a href="/docs/ai/ai-azure-notebooks" description="A cloud-based Jupyter notebook service integrated with Azure Data Studio" icon="openai">Azure Data Studio Notebooks</a>

</DetailIconCards>
