---
title: Use Spring AI with Neon AI Gateway
subtitle: Connect Spring AI's OpenAI and Anthropic starters to Neon AI Gateway's Chat Completions, OpenAI Responses, Anthropic Messages, and embeddings endpoints, with one Neon credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-28T14:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

[Spring AI](https://docs.spring.io/spring-ai/reference/) is the Spring team's AI framework for Java applications. You use it inside a Spring Boot app. Its starters create a chat model for each provider. The `ChatClient` you build on top of it sends each request with the messages and the tool definitions to that provider's endpoint. The OpenAI starter sends Chat Completions requests, and it sends OpenAI Responses requests when you build a Responses model. The Anthropic starter sends Anthropic Messages requests. Both starters take a base URL property, and the OpenAI starter also sends embedding requests to `/v1/embeddings`.

Spring AI 2.1 has no base URL property in its Google GenAI starter, so that starter can't reach the Gemini endpoint. Gemini models run through the Chat Completions endpoint instead, the same way the other non-Claude, non-GPT families do.

One Neon credential covers all of these endpoints. The gateway bills usage to your AI Gateway [prepaid balance](/docs/ai-gateway/prepaid-credits) at each provider's list price, with no Neon markup. You can rotate or revoke the credential with the Neon CLI.

This guide shows how to connect Spring AI to each endpoint and how to check the connection with a tool call. You'll also stream a reply, get structured output, and measure model calls with Micrometer. You'll keep session memory and document embeddings in Lakebase Postgres, and give the model tools from an MCP server.

## Demo

The tabs below show Spring AI 2.1.1 with Spring Boot 4.2.1 running through the gateway on Linux.

<Tabs labels={["Primes", "Streaming", "Structured output", "Retrieval", "MCP tools"]}>

<TabItem>

**Primes** shows the app asking `kimi-k3` for the first 10 prime numbers. The model calls the `firstPrimes` method and lists the result.

![Spring AI calling firstPrimes through Neon AI Gateway](https://cdn.neonapi.io/public/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-primes.png)

</TabItem>

<TabItem>

**Streaming** shows a short list that prints as the gateway sends each part of the reply.

![Spring AI streaming a list through Neon AI Gateway](https://cdn.neonapi.io/public/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-stream.png)

</TabItem>

<TabItem>

**Structured output** shows a `City` record filled from one reply, returned as JSON.

![Spring AI returning a City record through Neon AI Gateway](https://cdn.neonapi.io/public/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-city.png)

</TabItem>

<TabItem>

**Retrieval** shows an answer built from documents stored in a Lakebase Postgres table, with the embeddings made through the gateway.

![Spring AI answering from a pgvector store through Neon AI Gateway](https://cdn.neonapi.io/public/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-rag.png)

</TabItem>

<TabItem>

**MCP tools** shows the model calling the `get_sum` tool from an MCP server and reporting the result.

![Spring AI calling an MCP tool through Neon AI Gateway](https://cdn.neonapi.io/public/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-mcp.png)

</TabItem>

</Tabs>

## How Spring AI uses the gateway

Your Spring Boot app reads the gateway base URL and token from the environment. Each call builds a request with the messages and the tool definitions and sends it to the endpoint that matches the model family. When the model asks for a tool, Spring AI runs your Java method and sends the result back in the next request. The gateway only receives model requests and embedding requests:

<InlineSvg src="/docs/guides/spring-ai-neon-ai-gateway/spring-ai-neon-ai-gateway-flow.svg" title="A Spring Boot app on your machine reads the gateway base URL and token from the environment. Spring AI sends each model request with its tool definitions to the matching endpoint of your branch, and the gateway returns the reply. When the reply asks for a tool, the app runs your Java method and sends the result in the next request. Embeddings go to the /v1/embeddings endpoint, and the session and vector data are stored in Lakebase Postgres." />

## Prerequisites

- A [Java 17](https://adoptium.net/) or later JDK, which Spring AI 2.1 requires.
- [Apache Maven](https://maven.apache.org/install.html) 3.9.
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits).
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`.
- Node.js 22 or later for the MCP example, which runs its server with `npx`.

<Steps>

## Create a Neon project

Log in to the Neon CLI, then create a project in a [region that supports AI Gateway](/docs/ai-gateway/overview) and link a new directory to it:

```bash filename="Terminal"
neon login
mkdir spring-ai-neon && cd spring-ai-neon
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name spring-ai --region-id aws-us-east-2
```

`neon link` creates a `.neon` file so the following commands know which project to use in this folder.

## Get the gateway URL

Each branch has its own gateway host. The Neon CLI can write that host to a `.env` file. The command below writes only the base URL, and `chmod` makes the file readable by your user alone:

```bash filename="Terminal"
neon env pull --env NEON_AI_GATEWAY_BASE_URL --file .env
chmod 600 .env
```

The base URL has the form `https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech`, with no path at the end. The config in this guide adds `/v1`, `/anthropic`, and `/openai/v1` to it, so each starter reaches the right endpoint.

## Create a credential for Spring AI

A Neon AI Gateway credential is a bearer token (`nt_live_...`) with the `ai_gateway:invoke` scope. It's tied to a branch and works on that branch and on the branches created from it. See [AI Gateway authentication](/docs/ai-gateway/authentication) for details. The command below creates one named `spring-ai` and appends its token to `.env` as `NEON_AI_GATEWAY_TOKEN`. The `CREDENTIAL` and `TOKEN` lines save the CLI output and take the token from it, so only the token goes into `.env`.

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials create --scope ai_gateway:invoke --name spring-ai -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN
```

A separate credential lets you rotate or revoke the token for Spring AI without affecting the `Default AI gateway credential` that new projects get, or the credentials your other apps use.

## Get the Postgres connection string

Because the session memory and the vector store both keep their data in Postgres on Neon, the app needs a connection string. The command below adds the direct connection string to `.env` as `DATABASE_URL_UNPOOLED`:

```bash filename="Terminal"
neon env pull --env DATABASE_URL_UNPOOLED --file .env
chmod 600 .env
```

The Neon CLI wraps this value in double quotes, because the string contains `&`. Shells read the quotes correctly, but Spring's property loader keeps them as part of the value. That's why the run step below loads `.env` with the shell instead of asking Spring to read the file.

The JDBC driver needs the scheme `jdbc:postgresql://` and the user and password as separate values. The `DatabaseConfig` class below does that conversion when the app starts:

```java filename="src/main/java/dev/neon/springai/DatabaseConfig.java"
package dev.neon.springai;

import java.net.URI;
import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class DatabaseConfig {

    // Turns postgresql://user:password@host/db?params into a JDBC URL plus separate credentials.
    @Bean
    DataSource dataSource(@Value("${DATABASE_URL_UNPOOLED}") String databaseUrl) {
        URI uri = URI.create(databaseUrl);
        String[] credentials = uri.getUserInfo().split(":", 2);
        String query = uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery();
        String jdbcUrl = "jdbc:postgresql://" + uri.getHost() + uri.getPath() + query;
        return DataSourceBuilder.create()
                .url(jdbcUrl)
                .username(credentials[0])
                .password(credentials[1])
                .build();
    }
}
```

## Install Spring AI

Create the project folders, then add the `pom.xml` file below. The Spring AI BOM sets one version for all the Spring AI starters. The OpenAI and Anthropic starters bring in the official OpenAI and Anthropic Java SDKs, which send the requests.

```bash filename="Terminal"
mkdir -p src/main/java/dev/neon/springai src/main/resources ci
```

```xml filename="pom.xml"
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>

  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>4.2.1</version>
    <relativePath/>
  </parent>

  <groupId>dev.neon</groupId>
  <artifactId>spring-ai-neon-ai-gateway</artifactId>
  <version>0.0.1</version>
  <name>spring-ai-neon-ai-gateway</name>

  <properties>
    <java.version>21</java.version>
    <spring-ai.version>2.1.1</spring-ai.version>
  </properties>

  <dependencyManagement>
    <dependencies>
      <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-bom</artifactId>
        <version>${spring-ai.version}</version>
        <type>pom</type>
        <scope>import</scope>
      </dependency>
    </dependencies>
  </dependencyManagement>

  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-actuator</artifactId>
    </dependency>
    <dependency>
      <groupId>io.micrometer</groupId>
      <artifactId>micrometer-registry-prometheus</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-starter-model-openai</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-starter-model-anthropic</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-starter-model-session-jdbc</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-starter-mcp-client</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-starter-vector-store-pgvector</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.ai</groupId>
      <artifactId>spring-ai-vector-store-advisor</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-jdbc</artifactId>
    </dependency>
    <dependency>
      <groupId>org.postgresql</groupId>
      <artifactId>postgresql</artifactId>
      <scope>runtime</scope>
    </dependency>
  </dependencies>

  <build>
    <plugins>
      <plugin>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-maven-plugin</artifactId>
      </plugin>
    </plugins>
  </build>
</project>
```

## Connect Spring AI to the gateway

Spring AI reads the base URL and key from `application.properties`. The `${...}` placeholders read the environment variables that you load in the check step, so the file holds no secret. The OpenAI base URL ends in `/v1`, because the OpenAI SDK adds `/chat/completions` and `/embeddings` to it. If the base URL ends before `/v1`, the request goes to `/chat/completions`, and the gateway doesn't serve that path. The Anthropic base URL ends in `/anthropic`, because the Anthropic SDK adds `/v1/messages`.

```properties filename="src/main/resources/application.properties"
spring.ai.openai.base-url=${NEON_AI_GATEWAY_BASE_URL}/v1
spring.ai.openai.api-key=${NEON_AI_GATEWAY_TOKEN}
spring.ai.openai.chat.options.model=kimi-k3
spring.ai.openai.embedding.options.model=qwen3-embedding-0-6b
spring.ai.anthropic.base-url=${NEON_AI_GATEWAY_BASE_URL}/anthropic
spring.ai.anthropic.api-key=${NEON_AI_GATEWAY_TOKEN}
spring.ai.anthropic.chat.options.model=claude-sonnet-5-5
spring.ai.session.repository.jdbc.initialize-schema=always
spring.ai.vectorstore.pgvector.initialize-schema=true
spring.ai.vectorstore.pgvector.dimensions=1024
management.endpoints.web.exposure.include=health,metrics,prometheus
spring.ai.mcp.client.stdio.connections.everything.command=npx
spring.ai.mcp.client.stdio.connections.everything.args=-y,@modelcontextprotocol/server-everything
```

The starters create one model per provider, and the chat model they create uses Chat Completions. Spring AI creates the Responses model only when `spring.ai.openai.chat.api` is set to `responses`, which replaces the Chat Completions model. This app needs both, so `ModelConfig` builds the Responses model in code with the same gateway base URL.

```java filename="src/main/java/dev/neon/springai/ModelConfig.java"
package dev.neon.springai;

import org.springframework.ai.anthropic.AnthropicChatModel;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.vectorstore.QuestionAnswerAdvisor;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.responses.OpenAiResponsesChatModel;
import org.springframework.ai.openai.responses.OpenAiResponsesChatOptions;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class ModelConfig {

    // The Responses model is not auto-configured here, so it is built from the gateway base URL.
    @Bean
    OpenAiResponsesChatModel responsesChatModel(
            @Value("${NEON_AI_GATEWAY_BASE_URL}") String baseUrl,
            @Value("${NEON_AI_GATEWAY_TOKEN}") String token) {
        return OpenAiResponsesChatModel.builder()
                .options(OpenAiResponsesChatOptions.builder()
                        .baseUrl(baseUrl + "/openai/v1")
                        .apiKey(token)
                        .model("gpt-5-5")
                        .build())
                .build();
    }

    @Bean
    ChatClient chatCompletionsClient(OpenAiChatModel model) {
        return ChatClient.create(model);
    }

    @Bean
    ChatClient anthropicClient(AnthropicChatModel model) {
        return ChatClient.create(model);
    }

    @Bean
    ChatClient responsesClient(OpenAiResponsesChatModel model) {
        return ChatClient.create(model);
    }

    @Bean
    ChatClient sessionClient(OpenAiChatModel model, SessionService sessionService) {
        return ChatClient.builder(model)
                .defaultAdvisors(SessionAdvisors.builder(sessionService).build())
                .build();
    }

    @Bean
    ChatClient ragClient(OpenAiChatModel model, VectorStore vectorStore) {
        return ChatClient.builder(model)
                .defaultAdvisors(QuestionAnswerAdvisor.builder(vectorStore).build())
                .build();
    }
}
```

Each route name maps to one `ChatClient`. The `route` query parameter picks the endpoint, and the `model` query parameter sets the model ID for that call. The three routes are `chat` for Chat Completions, `anthropic` for Anthropic Messages, and `responses` for OpenAI Responses.

```java filename="src/main/java/dev/neon/springai/Routes.java"
package dev.neon.springai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;

@Component
class Routes {

    private final ChatClient chatCompletions;
    private final ChatClient anthropic;
    private final ChatClient responses;

    Routes(@Qualifier("chatCompletionsClient") ChatClient chatCompletions,
           @Qualifier("anthropicClient") ChatClient anthropic,
           @Qualifier("responsesClient") ChatClient responses) {
        this.chatCompletions = chatCompletions;
        this.anthropic = anthropic;
        this.responses = responses;
    }

    ChatClient get(String route) {
        return switch (route) {
            case "chat" -> chatCompletions;
            case "anthropic" -> anthropic;
            case "responses" -> responses;
            default -> throw new IllegalArgumentException("Use chat, anthropic, or responses for route.");
        };
    }
}
```

## Check the connection

Run an agent with one tool. The `@Tool` annotation exposes the `firstPrimes` method to the model, along with its description and its parameter. The model calls the method and answers from the result, so the list comes from your Java code.

```java filename="src/main/java/dev/neon/springai/PrimeTools.java"
package dev.neon.springai;

import java.util.ArrayList;
import java.util.List;

import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;

class PrimeTools {

    @Tool(description = "Return the first prime numbers, starting at 2.")
    List<Integer> firstPrimes(@ToolParam(description = "How many prime numbers to return") int count) {
        List<Integer> primes = new ArrayList<>();
        int candidate = 2;
        while (primes.size() < count) {
            boolean isPrime = true;
            for (int p : primes) {
                if (p * p > candidate) {
                    break;
                }
                if (candidate % p == 0) {
                    isPrime = false;
                    break;
                }
            }
            if (isPrime) {
                primes.add(candidate);
            }
            candidate++;
        }
        return primes;
    }
}
```

The application class starts Spring Boot, and the controller below has one endpoint for each feature in this guide. The `/primes` endpoint passes `PrimeTools` to the chat client on each call:

```java filename="src/main/java/dev/neon/springai/NeonSpringAiApplication.java"
package dev.neon.springai;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class NeonSpringAiApplication {

    public static void main(String[] args) {
        SpringApplication.run(NeonSpringAiApplication.class, args);
    }
}
```

```java filename="src/main/java/dev/neon/springai/AiController.java"
package dev.neon.springai;

import java.util.List;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.mcp.SyncMcpToolCallbackProvider;
import org.springframework.ai.document.Document;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import reactor.core.publisher.Flux;

@RestController
class AiController {

    record City(String name, String country, double populationMillions, List<String> landmarks) {
    }

    private final Routes routes;
    private final ChatClient sessionClient;
    private final ChatClient ragClient;
    private final VectorStore vectorStore;
    private final SyncMcpToolCallbackProvider mcpTools;

    AiController(Routes routes, ChatClient sessionClient, ChatClient ragClient, VectorStore vectorStore,
                 SyncMcpToolCallbackProvider mcpTools) {
        this.routes = routes;
        this.sessionClient = sessionClient;
        this.ragClient = ragClient;
        this.vectorStore = vectorStore;
        this.mcpTools = mcpTools;
    }

    @GetMapping("/chat")
    String chat(@RequestParam(defaultValue = "chat") String route,
                @RequestParam(defaultValue = "kimi-k3") String model,
                @RequestParam String message) {
        return routes.get(route).prompt()
                .options(ChatOptions.builder().model(model))
                .user(message)
                .call()
                .content();
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_PLAIN_VALUE)
    Flux<String> stream(@RequestParam(defaultValue = "chat") String route,
                        @RequestParam(defaultValue = "kimi-k3") String model,
                        @RequestParam String message) {
        return routes.get(route).prompt()
                .options(ChatOptions.builder().model(model))
                .user(message)
                .stream()
                .content();
    }

    @GetMapping("/primes")
    String primes(@RequestParam(defaultValue = "chat") String route,
                  @RequestParam(defaultValue = "kimi-k3") String model,
                  @RequestParam(defaultValue = "10") int count) {
        return routes.get(route).prompt()
                .options(ChatOptions.builder().model(model))
                .tools(new PrimeTools())
                .user("Use the firstPrimes tool to get the first " + count + " prime numbers, then list them.")
                .call()
                .content();
    }

    @GetMapping("/mcp")
    String mcp(@RequestParam(defaultValue = "chat") String route,
               @RequestParam(defaultValue = "kimi-k3") String model,
               @RequestParam String message) {
        return routes.get(route).prompt()
                .options(ChatOptions.builder().model(model))
                .tools(mcpTools)
                .user(message)
                .call()
                .content();
    }

    @GetMapping("/city")
    City city(@RequestParam(defaultValue = "chat") String route,
               @RequestParam(defaultValue = "gpt-5-5") String model,
               @RequestParam String name) {
        return routes.get(route).prompt()
                .options(ChatOptions.builder().model(model))
                .user("Describe the city " + name + ".")
                .call()
                .entity(City.class);
    }

    @GetMapping("/sessions/{id}")
    String session(@PathVariable String id, @RequestParam String message) {
        return sessionClient.prompt()
                .user(message)
                .advisors(SessionAdvisors.session(id))
                .call()
                .content();
    }

    @PostMapping("/documents")
    int documents(@RequestBody List<String> texts) {
        vectorStore.add(texts.stream().map(Document::new).toList());
        return texts.size();
    }

    @GetMapping("/rag")
    String rag(@RequestParam String question) {
        return ragClient.prompt().user(question).call().content();
    }
}
```

Load `.env` into the shell, build the jar, and start the app. The app listens on port 8080, which is the Spring Boot default. Keep this terminal open:

```bash filename="Terminal"
set -a && . ./.env && set +a
mvn -B -q -DskipTests package
java -jar target/spring-ai-neon-ai-gateway-0.0.1.jar
```

In a second terminal, ask the app for the first 10 primes through the Chat Completions route:

```bash filename="Terminal"
curl -s "http://localhost:8080/primes?route=chat&model=kimi-k3&count=10"; echo
```

```text
Here are the first 10 prime numbers:

1. 2
2. 3
3. 5
4. 7
5. 11
6. 13
7. 17
8. 19
9. 23
10. 29
```

The reply starts with a line of text followed by the numbered list from `firstPrimes`. If the list is missing, check the app's console for the error.

To see the credential on the Neon side, run `neon credentials list`. The `spring-ai` row shows the `ai_gateway:invoke` scope.

## Choose a model

These model families work with tool calls through the gateway. Copy each model ID from the [model catalog](/docs/ai-gateway/overview#available-models):

| Models                                            | Route       | Example model       | Endpoint           |
| ------------------------------------------------- | ----------- | ------------------- | ------------------ |
| Claude                                            | `anthropic` | `claude-sonnet-5-5` | Anthropic Messages |
| GPT                                               | `responses` | `gpt-5-5`           | OpenAI Responses   |
| Gemini, Kimi, GLM, Qwen, Grok, Llama, and gpt-oss | `chat`      | `kimi-k3`           | Chat Completions   |

The `chat` route also takes GPT and Claude IDs, such as `gpt-5-5`. Pass the model ID in the `model` parameter, for example `route=anthropic&model=claude-haiku-5-5`. Take a model's output limit from `limit.output` in [neon.com/models.json](https://neon.com/models.json).

## Rotate and revoke the credential

Rotating replaces the token and keeps the same token ID. Find the `spring-ai` token ID (`nak_live_...`) in the output of `neon credentials list`. The list also shows revoked credentials, so if more than one is named `spring-ai`, run `neon credentials list -o yaml` and use the one without a `revoked_at` field. Then rotate it and write the new token into `.env`. The check before the write keeps the old token if the rotation fails, for example with a wrong token ID:

```bash filename="Terminal" shouldWrap
CREDENTIAL=$(neon credentials rotate <token-id> -o yaml)
TOKEN=$(echo "$CREDENTIAL" | awk '/^api_token:/ {print $2}')
OTHER_LINES=$(grep -v '^NEON_AI_GATEWAY_TOKEN=' .env)
[ -n "$TOKEN" ] && printf '%s\n' "$OTHER_LINES" > .env
[ -n "$TOKEN" ] && echo "NEON_AI_GATEWAY_TOKEN=$TOKEN" >> .env
unset CREDENTIAL TOKEN OTHER_LINES
```

Spring reads the environment when the app starts, so load `.env` again and restart the app after a rotation. An app that still holds the old token fails on its next model call. The error ends with the message below:

```text
com.openai.errors.UnauthorizedException: 401: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication
```

To stop Spring AI from calling models, revoke the credential:

```bash filename="Terminal"
neon credentials revoke <token-id>
```

A revoked token gets the same 401 message. To connect again, create a new credential as in [Create a credential for Spring AI](#create-a-credential-for-spring-ai).

</Steps>

## Stream the reply

The `/stream` endpoint calls `stream()` on the chat client and returns a `Flux` of text. Spring sends each part of the reply to the client as the model produces it. Use `curl -N` so the terminal prints the parts as they arrive:

```bash filename="Terminal"
curl -sN "http://localhost:8080/stream?message=List+three+benefits+of+serverless+Postgres.+Write+each+item+in+one+short+line.&model=kimi-k3"; echo
```

The output is the model's reply in order.

## Get structured output

The `/city` endpoint calls `entity(City.class)` on the chat client. Spring AI asks the model for a JSON object that matches the `City` record, parses the reply, and returns a Java object. Spring Boot sends that object to the client as JSON:

```bash filename="Terminal"
curl -s "http://localhost:8080/city?route=responses&model=gpt-5-5&name=Tokyo"; echo
```

The `route` and `model` parameters work the same way here.

## Store session memory in Postgres on Neon

A session stores the messages from one conversation and returns them with each new request. The `/sessions/{id}` endpoint attaches the session advisor to the chat client. The advisor loads the earlier messages from the session and saves the new ones. Spring AI creates the session tables on the first start, because `spring.ai.session.repository.jdbc.initialize-schema` is set to `always`.

```bash filename="Terminal"
curl -s "http://localhost:8080/sessions/alice?message=My+name+is+Alice.+Reply+in+five+words."; echo
curl -s "http://localhost:8080/sessions/alice?message=What+is+my+name%3F"; echo
```

The second request asks for the name without repeating it, so the reply depends on the first message. A different session ID starts a separate conversation.

According to the [Spring AI chat memory docs](https://docs.spring.io/spring-ai/reference/memory/chat-memory.html), the ChatMemory API is deprecated in 2.1.0 and will be removed in 3.0. Session memory replaces it, so this guide uses session memory. The [session memory migration note](https://docs.spring.io/spring-ai/reference/upgrading/session-memory.html) maps one onto the other.

## Answer questions from documents

Retrieval takes two steps. First, the app turns each document into a vector with the `qwen3-embedding-0-6b` model on `/v1/embeddings` and stores the vectors in a pgvector table on Neon. The `spring.ai.vectorstore.pgvector.dimensions` value must match the embedding model's output size, which is 1024 for this model. Second, the `/rag` endpoint searches the table for the documents closest to the question. The `QuestionAnswerAdvisor` adds them to the prompt before the model answers.

Store four short documents first. The example text is fake tea shop data, so you can replace it with your own:

```bash filename="Terminal"
curl -s -X POST "http://localhost:8080/documents" -H "Content-Type: application/json" -d '["Harbor Tea Co opens at 7:00 on weekdays and at 8:00 on weekends.", "Loose-leaf tins can be returned within 30 days if the seal is unbroken.", "Gift cards never expire, and a balance can be split across two orders.", "Oolong and green teas are brewed with water below 85 degrees Celsius."]'; echo
```

Ask a question that one of the documents answers:

```bash filename="Terminal"
curl -s "http://localhost:8080/rag?question=When+can+I+return+a+tin+of+tea%3F"; echo
```

The answer uses the return policy from the stored document.

## Give the model tools from an MCP server

The MCP client starter connects to MCP servers and turns their tools into Spring AI tool callbacks. The `application.properties` file above starts one server with `npx`. The `everything` connection runs the `@modelcontextprotocol/server-everything` package, which exposes several example tools. The first start downloads the package, so the app can take longer to start the first time.

The `/mcp` endpoint passes the server's tools to the chat client for one call. The prompt names the `get_sum` tool:

```bash filename="Terminal"
curl -s "http://localhost:8080/mcp?route=chat&model=gpt-5-4-mini&message=Use+the+get_sum+tool+to+add+19+and+23.+Reply+with+the+number."; echo
```

The reply is the sum from the server's tool.

## Measure model calls with Micrometer

According to the [Spring AI observability docs](https://docs.spring.io/spring-ai/reference/observability/index.html), Spring AI records its model calls as Micrometer observations. The Actuator endpoints in `application.properties` expose them. The `gen_ai.client.operation` and `gen_ai.client.token.usage` metrics appear among the app's metrics:

```bash filename="Terminal"
curl -s "http://localhost:8080/actuator/metrics/gen_ai.client.operation"; echo
```

## Run Spring AI in scripts and CI

The script below starts the app with the gateway values from the environment, asks for the first primes, and stops the app. It exits with a non-zero code when the request fails, so a CI job stops when the gateway rejects the token:

```bash filename="ci/check-primes.sh"
#!/bin/bash
# Starts the app with the gateway values from the environment, asks it for the first primes, then stops it.
# The script exits with a non-zero code when the gateway rejects the token or the request fails.
set -euo pipefail

java -jar target/spring-ai-neon-ai-gateway-0.0.1.jar > app.log 2>&1 &
APP_PID=$!
trap 'kill "$APP_PID" 2>/dev/null || true' EXIT

for _ in $(seq 1 90); do
  curl -fsS -o /dev/null http://localhost:8080/actuator/health 2>/dev/null && break
  sleep 1
done

curl -fsS "http://localhost:8080/primes?route=chat&model=kimi-k3&count=10"
```

In CI, store the token as a secret and set the base URL for the branch. Build the jar and run the script with the values in the environment, without a `.env` file:

```bash filename="Terminal"
export NEON_AI_GATEWAY_BASE_URL="https://br-<name>-api.ai.<cell>.<region>.aws.neon.tech"
export NEON_AI_GATEWAY_TOKEN="$CI_NEON_AI_GATEWAY_TOKEN"
export DATABASE_URL_UNPOOLED="$CI_DATABASE_URL_UNPOOLED"
mvn -B -q -DskipTests package
bash ci/check-primes.sh
```

A bad token makes the request return an error, so the script exits with a non-zero code, as in the 401 entry under Troubleshooting.

## Usage limits

Each request carries the messages, the tool definitions, and the tool results from earlier steps. A long conversation in a session, or a long agent run, sends a larger request each time, so it can reach the AI Gateway [usage limits](/docs/ai-gateway/prepaid-credits#usage-limits). The gateway also returns `429` when your prepaid balance drops below $2.

## Troubleshooting

<details>
<summary>com.openai.errors.UnauthorizedException: 401: invalid or missing credential. Use an active AI Gateway credential in the Authorization: Bearer or x-api-key header. https://neon.com/docs/ai-gateway/authentication</summary>

The app is using a token that was rotated or revoked. Replace `NEON_AI_GATEWAY_TOKEN` in `.env` with the current token, load the file again with `set -a && . ./.env && set +a`, and restart the app. The HTTP response from the app is a 500 error, and the cause is in the console.

</details>

<details>
<summary>java.net.URISyntaxException: Illegal character in scheme name at index 0</summary>

The value of `DATABASE_URL_UNPOOLED` still has its double quotes. Load `.env` with the shell, as the check step does, and start the app from that shell.

</details>

<details>
<summary>Client failed to initialize by explicit API call</summary>

The MCP server didn't start. Check that `node --version` reports 22 or later, because the server failed on Node 18.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Do I need OpenAI or Anthropic accounts to use Spring AI with Neon AI Gateway?">
No. The app sends its requests to the gateway with your Neon credential. The gateway bills them to your AI Gateway prepaid balance at each provider's list price.
</FaqItem>

<FaqItem question="Can I use Gemini through Spring AI's Google GenAI starter?">
Not with a base URL. The starter in Spring AI 2.1 has no base URL property, so run Gemini models on the `chat` route, as the model table shows.
</FaqItem>

<FaqItem question="Why does this guide use session memory instead of chat memory?">
Session memory replaces the deprecated ChatMemory API. Its JDBC repository stores sessions in Lakebase Postgres.
</FaqItem>

</Faq>

## Next steps

- Read the [Chat Completions](/docs/ai-gateway/chat-completions), [OpenAI Responses](/docs/ai-gateway/openai-responses), [Anthropic Messages](/docs/ai-gateway/anthropic-messages), and [Embeddings](/docs/ai-gateway/embeddings) endpoint references.
- Read the [Spring AI reference](https://docs.spring.io/spring-ai/reference/) for the other tools, advisors, and vector stores.
- You can connect [other coding agents](/docs/ai-gateway/coding-agents) to the gateway, each with its own credential.

<NeedHelp/>
