---
title: Semantic Kernel
subtitle: Quickly build AI RAG and Agentic workflows with Semantic Kernel and Neon
summary: >-
  Semantic Kernel is Microsoft's open-source SDK for building RAG and agentic
  AI workflows in .NET (C#), and this page shows how to connect it to Lakebase
  Postgres on Neon using the `CommunityToolkit.VectorData.PgVector` NuGet
  package and the `pgvector` extension as a vector store. Use this page when
  you need to initialize a `PostgresVectorStore`, generate embeddings through
  the Neon AI Gateway, or run chat-completion queries against a Neon-backed
  vector index from a C# application. The guide covers the full pipeline:
  NpgsqlDataSourceBuilder setup, embedding generation, and kernel-based prompt
  invocation, with a companion .NET RAG console app on GitHub.
enableTableOfContents: true
updatedOn: '2026-12-11T23:44:57.985Z'
---

[Semantic Kernel](https://learn.microsoft.com/en-us/semantic-kernel/overview/) is an open-source SDK developed by Microsoft that integrates large language models (LLMs) with traditional programming constructs. You can use it to build AI-powered applications by combining natural language processing, planning, and memory capabilities. Semantic Kernel supports orchestration of AI workflows, plugin-based extensibility, and vector-based memory storage for retrieval-augmented generation (RAG) use cases. It is commonly used to create intelligent agents, chatbots, and automation tools that leverage LLMs like OpenAI’s GPT models.

## Install dependencies

Add the Postgres vector store, Semantic Kernel OpenAI connector, and Npgsql packages to your project:

```bash filename="Terminal"
dotnet add package CommunityToolkit.VectorData.PgVector --version 1.0.2
dotnet add package Microsoft.SemanticKernel.Connectors.OpenAI --version 1.82.0
dotnet add package Npgsql --version 10.0.3
```

## Get AI Gateway credentials

Create a project with the **AI Gateway** service enabled, then create a credential with the `ai_gateway:invoke` scope. Follow the [Get started with Neon AI Gateway](/docs/ai-gateway/get-started) guide for detailed instructions.

Export both credentials as environment variables in the shell where you run your .NET application:

```bash filename="Terminal"
export NEON_AI_GATEWAY_TOKEN="nt_live_..."
export NEON_AI_GATEWAY_BASE_URL="https://br-example-branch-123456-api.ai.c-6.us-east-2.aws.neon.tech"
```

## Enable the pgvector extension

Semantic Kernel's Postgres vector store uses the `vector` data type to store embeddings, which requires the `pgvector` extension. Enable the extension in your Neon Postgres database by running the following SQL command in the Neon Console's [SQL Editor](/docs/get-started/query-with-neon-sql-editor):

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

## Initialize a Postgres vector store

Semantic Kernel supports using Lakebase Postgres as a vector store through the [Postgres vector store connector](https://learn.microsoft.com/en-us/semantic-kernel/concepts/vector-store-connectors/out-of-the-box-connectors/postgres-connector?pivots=programming-language-csharp) and the `pgvector` extension. The connector stores and searches embeddings in a Postgres table.

The following example creates an `NpgsqlDataSource`, enables vector support with `UseVector()`, and initializes a `PostgresVectorStore`.

```csharp
// File: Program.cs

using CommunityToolkit.VectorData.PgVector;
using Npgsql;

class Program
{
    static void Main()
    {
        var connectionString = "Host=myhost;Username=myuser;Password=mypass;Database=mydb";
        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
        dataSourceBuilder.UseVector();
        using var dataSource = dataSourceBuilder.Build();

        var vectorStore = new PostgresVectorStore(dataSource, ownsDataSource: false);
        Console.WriteLine("Vector store created successfully.");
    }
}

```

## Generate embeddings with Neon AI Gateway

You can generate text embeddings through the [Neon AI Gateway](/docs/ai-gateway/embeddings) in the same .NET application. The example creates an `OpenAIClient` that targets the gateway's `/v1` endpoint and uses `OpenAITextEmbeddingGenerationService` with the `qwen3-embedding-0-6b` model.

```csharp
// File: Program.cs

using CommunityToolkit.VectorData.PgVector;
using Microsoft.SemanticKernel.Connectors.OpenAI;
using Npgsql;
using OpenAI;
using System;
using System.ClientModel;
using System.Threading.Tasks;

class Program
{
    static async Task Main()
    {
        string connectionString = "Host=myhost;Username=myuser;Password=mypass;Database=mydb";
        var gatewayEndpoint = new Uri($"{Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_BASE_URL")}/v1");
        string gatewayToken = Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_TOKEN")!;

        // Create and configure the vector store
        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
        dataSourceBuilder.UseVector();
        using var dataSource = dataSourceBuilder.Build();
        var vectorStore = new PostgresVectorStore(dataSource, ownsDataSource: false);
        Console.WriteLine("Vector store created successfully.");

        var openAIClient = new OpenAIClient(
            new ApiKeyCredential(gatewayToken),
            new OpenAIClientOptions { Endpoint = gatewayEndpoint });

        // Generate embeddings using Neon AI Gateway
        var embeddingService = new OpenAITextEmbeddingGenerationService(
            modelId: "qwen3-embedding-0-6b",
            openAIClient: openAIClient);

        string text = "This is an example sentence for embedding.";
        var embedding = await embeddingService.GenerateEmbeddingsAsync(new[] { text });

        Console.WriteLine($"Generated Embedding: [{string.Join(", ", embedding[0].Span.Slice(0, 5).ToArray())}...]");
    }
}
```

## Run chat completions with Neon AI Gateway

Using the same environment variables, you can register `AddOpenAIChatCompletion` on the Semantic Kernel builder and run a chat completion query through the [Neon AI Gateway](/docs/ai-gateway/chat-completions):

```csharp
// File: Program.cs

using CommunityToolkit.VectorData.PgVector;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.Connectors.OpenAI;
using Npgsql;
using OpenAI;
using System;
using System.ClientModel;
using System.Threading.Tasks;

class Program
{
    static async Task Main()
    {
        string connectionString = "Host=myhost;Username=myuser;Password=mypass;Database=mydb";
        var gatewayEndpoint = new Uri($"{Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_BASE_URL")}/v1");
        string gatewayToken = Environment.GetEnvironmentVariable("NEON_AI_GATEWAY_TOKEN")!;

        // Step 1: Create and configure the vector store
        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
        dataSourceBuilder.UseVector();
        using var dataSource = dataSourceBuilder.Build();
        var vectorStore = new PostgresVectorStore(dataSource, ownsDataSource: false);
        Console.WriteLine("Vector store created successfully.");

        // Step 2: Generate embeddings using Neon AI Gateway
        var openAIClient = new OpenAIClient(
            new ApiKeyCredential(gatewayToken),
            new OpenAIClientOptions { Endpoint = gatewayEndpoint });

        var embeddingService = new OpenAITextEmbeddingGenerationService(
            modelId: "qwen3-embedding-0-6b",
            openAIClient: openAIClient);

        string text = "This is an example sentence for embedding.";
        var embedding = await embeddingService.GenerateEmbeddingsAsync(new[] { text });

        Console.WriteLine($"Generated Embedding: [{string.Join(", ", embedding[0].Span.Slice(0, 5).ToArray())}...]");

        // Step 3: Perform chat completion using Neon AI Gateway
        var kernel = Kernel.CreateBuilder()
            .AddOpenAIChatCompletion(
                modelId: "gpt-5-4-mini",
                endpoint: gatewayEndpoint,
                apiKey: gatewayToken
            ).Build();

        string userPrompt = "Explain Retrieval-Augmented Generation (RAG) in simple terms.";
        var response = await kernel.InvokePromptAsync(userPrompt);

        Console.WriteLine("Chat Completion Response:");
        Console.WriteLine(response);
    }
}
```

## Examples

Explore examples and sample code for using Semantic Kernel with Lakebase Postgres.

<DetailIconCards>

<a href="https://github.com/neondatabase-labs/neon-semantic-kernel-examples" description="A .NET RAG example app built with Semantic Kernel" icon="github">RAG .NET console app (Semantic Kernel)</a>

</DetailIconCards>
