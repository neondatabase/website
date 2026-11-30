---
title: Tool calling
subtitle: Let a model call your functions and answer with the result
summary: >-
  Run a complete tool-calling loop with Neon AI Gateway. Define a tool, let the
  model request it, execute the function, and send the result back for a final
  answer using the AI SDK, the OpenAI SDK, Mastra, or a provider-native SDK.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

Tool calling lets a model ask your code to run a function. The model returns a tool call with a name and JSON arguments, your code runs the function, and you send the result back so the model can answer.

## How it works

Tools let the model interact with functionality you define in your application. Each tool consists of a name, a description, and a JSON schema that defines its arguments. The model uses this information to understand when a tool is relevant and what arguments to provide, so clear, precise descriptions and schemas are essential.

Your application owns the tools and executes them. The model can request a tool call, but it never executes your code directly. You decide how each tool works, what it has access to, and what happens when it is called.

Each tab demonstrates a different integration and API endpoint:

- **AI SDK and Mastra:** Use `/v1/chat/completions` through `@neon/ai-sdk-provider`.
- **OpenAI SDK:** Calls `/v1/chat/completions` directly.
- **Provider-native integrations:** Use `/anthropic` and `/gemini` to demonstrate each provider's native tool-calling format.

Most examples use `gpt-5-mini`. The exceptions are the provider-native and DeepSeek tabs, which use `claude-sonnet-4-6`, `gemini-3-flash`, and `deepseek-v4-1-flash`, respectively. The same tool definitions can be reused across models without changing their structure.

For more details on the request format used in these examples, see [Chat completions](/docs/ai-gateway/chat-completions).

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "TypeScript (Anthropic SDK)", "TypeScript (google-genai)", "Mastra", "Python (OpenAI SDK)", "Python (Anthropic SDK)", "Python (google-genai)"]}>

```bash
npm install ai@7 @neon/ai-sdk-provider zod
```

```bash
npm install openai zod
```

```bash
npm install @anthropic-ai/sdk
```

```bash
npm install @google/genai
```

```bash
npm install @mastra/core zod
```

```bash
pip install openai
```

```bash
pip install anthropic
```

```bash
pip install google-genai
```

</CodeTabs>

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

## How the loop works

1. Send the user message and the tool definitions to the model.
2. The model returns an assistant message with one or more `tool_calls`, each with a name and JSON arguments.
3. Parse the arguments and run the matching function in your code.
4. Append the assistant message and a tool result message for each call.
5. Send the conversation back to the model.
6. Repeat until the model returns text instead of another tool call.

Each example caps the loop at five turns or steps, so a model that keeps calling tools can't run forever.

## Run the full loop

The AI SDK and Mastra run the loop for you when a tool has an `execute` function. The OpenAI SDK examples, including the DeepSeek tab, show the loop explicitly so you can see each request and tool result.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "TypeScript (DeepSeek)", "Mastra"]}>

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText, stepCountIs, tool } from 'ai';
import { z } from 'zod';

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const getWeather = tool({
  description: 'Get the current weather for a city.',
  inputSchema: z.object({
    city: z.string().describe('City name, such as Paris or Tokyo'),
  }),
  execute: async ({ city }) => {
    return weather[city] ?? { temperatureC: 20, condition: 'Unknown' };
  },
});

const result = await generateText({
  model: neon('gpt-5-mini'),
  system: 'You are a concise assistant. Use tools when they help.',
  prompt: 'What is the weather in Paris?',
  tools: { getWeather },
  stopWhen: stepCountIs(5),
});

console.log(result.text);
console.log(`Steps: ${result.steps.length}, tool calls: ${result.toolCalls.length}`);
```

```typescript shouldWrap
import OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get the current weather for a city.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name, such as Paris or Tokyo' },
        },
        required: ['city'],
        additionalProperties: false,
      },
    },
  },
];

const messages: ChatCompletionMessageParam[] = [
  { role: 'system', content: 'You are a concise assistant. Use tools when they help.' },
  { role: 'user', content: 'What is the weather in Paris?' },
];

for (let turn = 0; turn < 5; turn++) {
  const response = await client.chat.completions.create({
    model: 'gpt-5-mini',
    messages,
    tools,
    max_tokens: 1000,
  });

  const message = response.choices[0].message;
  messages.push(message);

  if (!message.tool_calls?.length) {
    console.log(message.content);
    break;
  }

  for (const call of message.tool_calls) {
    if (call.type !== 'function') continue;

    const args = JSON.parse(call.function.arguments) as { city: string };
    const result = weather[args.city] ?? { temperatureC: 20, condition: 'Unknown' };

    messages.push({
      role: 'tool',
      tool_call_id: call.id,
      content: JSON.stringify(result),
    });
  }
}
```

```python shouldWrap
import json
import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

weather = {
    'Paris': {'temperatureC': 18, 'condition': 'Partly cloudy'},
    'Tokyo': {'temperatureC': 24, 'condition': 'Clear'},
}

tools = [
    {
        'type': 'function',
        'function': {
            'name': 'get_weather',
            'description': 'Get the current weather for a city.',
            'parameters': {
                'type': 'object',
                'properties': {
                    'city': {'type': 'string', 'description': 'City name, such as Paris or Tokyo'},
                },
                'required': ['city'],
                'additionalProperties': False,
            },
        },
    }
]

messages = [
    {'role': 'system', 'content': 'You are a concise assistant. Use tools when they help.'},
    {'role': 'user', 'content': 'What is the weather in Paris?'},
]

for _ in range(5):
    response = client.chat.completions.create(
        model='gpt-5-mini',
        messages=messages,
        tools=tools,
        max_tokens=1000,
    )

    message = response.choices[0].message
    messages.append(message.model_dump(exclude_none=True))

    if not message.tool_calls:
        print(message.content)
        break

    for call in message.tool_calls:
        args = json.loads(call.function.arguments)
        result = weather.get(args['city'], {'temperatureC': 20, 'condition': 'Unknown'})
        messages.append(
            {
                'role': 'tool',
                'tool_call_id': call.id,
                'content': json.dumps(result),
            }
        )
```

```typescript shouldWrap
import OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';

// DeepSeek goes through the same OpenAI-compatible endpoint as the other tabs.
const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get the current weather for a city.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name, such as Paris or Tokyo' },
        },
        required: ['city'],
        additionalProperties: false,
      },
    },
  },
];

const messages: ChatCompletionMessageParam[] = [
  { role: 'system', content: 'You are a concise assistant. Use tools when they help.' },
  { role: 'user', content: 'What is the weather in Tokyo?' },
];

for (let turn = 0; turn < 5; turn++) {
  const response = await client.chat.completions.create({
    model: 'deepseek-v4-1-flash',
    messages,
    tools,
    max_tokens: 1000,
  });

  const message = response.choices[0].message;
  messages.push(message);

  if (!message.tool_calls?.length) {
    console.log(message.content);
    break;
  }

  for (const call of message.tool_calls) {
    if (call.type !== 'function') continue;

    const args = JSON.parse(call.function.arguments) as { city: string };
    const result = weather[args.city] ?? { temperatureC: 20, condition: 'Unknown' };

    messages.push({
      role: 'tool',
      tool_call_id: call.id,
      content: JSON.stringify(result),
    });
  }
}
```

```typescript shouldWrap
import { Agent } from '@mastra/core/agent';
import { createTool } from '@mastra/core/tools';
import { neon } from '@neon/ai-sdk-provider';
import { z } from 'zod';

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const getWeather = createTool({
  id: 'get-weather',
  description: 'Get the current weather for a city.',
  inputSchema: z.object({
    city: z.string().describe('City name, such as Paris or Tokyo'),
  }),
  execute: async ({ city }) => {
    return weather[city] ?? { temperatureC: 20, condition: 'Unknown' };
  },
});

const agent = new Agent({
  id: 'weather-agent',
  name: 'Weather agent',
  instructions: 'You are a concise assistant. Use tools when they help.',
  model: neon('gpt-5-mini'),
  tools: { getWeather },
});

const result = await agent.generate('What is the weather in Paris?', { maxSteps: 5 });

console.log(result.text);
```

</CodeTabs>

## Provider-native SDKs

Use the native endpoints when you need the provider's own tool format or features that the unified endpoint doesn't forward. The loops below run the same weather tool against `claude-sonnet-4-6` and `gemini-3-flash`.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const tools: Anthropic.Tool[] = [
  {
    name: 'get_weather',
    description: 'Get the current weather for a city.',
    input_schema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name, such as Paris or Tokyo' },
      },
      required: ['city'],
    },
  },
];

const messages: Anthropic.MessageParam[] = [
  { role: 'user', content: 'What is the weather in Paris?' },
];

for (let turn = 0; turn < 5; turn++) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1000,
    system: 'You are a concise assistant. Use tools when they help.',
    tools,
    messages,
  });

  messages.push({ role: 'assistant', content: message.content });

  const toolUses = message.content.filter((block) => block.type === 'tool_use');
  if (toolUses.length === 0) {
    const text = message.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('');
    console.log(text);
    break;
  }

  const results: Anthropic.ToolResultBlockParam[] = toolUses.map((block) => {
    const { city } = block.input as { city: string };
    const result = weather[city] ?? { temperatureC: 20, condition: 'Unknown' };
    return {
      type: 'tool_result',
      tool_use_id: block.id,
      content: JSON.stringify(result),
    };
  });

  messages.push({ role: 'user', content: results });
}
```

```python shouldWrap
import json
import os

import anthropic

client = anthropic.Anthropic(
    auth_token=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)

weather = {
    'Paris': {'temperatureC': 18, 'condition': 'Partly cloudy'},
    'Tokyo': {'temperatureC': 24, 'condition': 'Clear'},
}

tools = [
    {
        'name': 'get_weather',
        'description': 'Get the current weather for a city.',
        'input_schema': {
            'type': 'object',
            'properties': {
                'city': {'type': 'string', 'description': 'City name, such as Paris or Tokyo'},
            },
            'required': ['city'],
        },
    }
]

messages = [{'role': 'user', 'content': 'What is the weather in Paris?'}]

for _ in range(5):
    message = client.messages.create(
        model='claude-sonnet-4-6',
        max_tokens=1000,
        system='You are a concise assistant. Use tools when they help.',
        tools=tools,
        messages=messages,
    )

    messages.append({'role': 'assistant', 'content': message.content})

    tool_uses = [block for block in message.content if block.type == 'tool_use']
    if not tool_uses:
        print(''.join(block.text for block in message.content if block.type == 'text'))
        break

    results = []
    for block in tool_uses:
        result = weather.get(block.input['city'], {'temperatureC': 20, 'condition': 'Unknown'})
        results.append(
            {
                'type': 'tool_result',
                'tool_use_id': block.id,
                'content': json.dumps(result),
            }
        )

    messages.append({'role': 'user', 'content': results})
```

```typescript shouldWrap
import { GoogleGenAI, Type, type Content } from '@google/genai';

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

const weather: Record<string, { temperatureC: number; condition: string }> = {
  Paris: { temperatureC: 18, condition: 'Partly cloudy' },
  Tokyo: { temperatureC: 24, condition: 'Clear' },
};

const contents: Content[] = [
  { role: 'user', parts: [{ text: 'What is the weather in Paris?' }] },
];

for (let turn = 0; turn < 5; turn++) {
  const response = await client.models.generateContent({
    model: 'gemini-3-flash',
    contents,
    config: {
      systemInstruction: 'You are a concise assistant. Use tools when they help.',
      tools: [
        {
          functionDeclarations: [
            {
              name: 'get_weather',
              description: 'Get the current weather for a city.',
              parameters: {
                type: Type.OBJECT,
                properties: {
                  city: { type: Type.STRING, description: 'City name, such as Paris or Tokyo' },
                },
                required: ['city'],
              },
            },
          ],
        },
      ],
    },
  });

  const calls = response.functionCalls ?? [];
  if (calls.length === 0) {
    console.log(response.text);
    break;
  }

  // Append the full model turn so the thoughtSignature on each call goes back unchanged.
  const content = response.candidates?.[0]?.content;
  if (content) contents.push(content);

  const parts = calls.map((call) => {
    const { city } = call.args as { city: string };
    const result = weather[city] ?? { temperatureC: 20, condition: 'Unknown' };
    return {
      functionResponse: {
        name: call.name,
        response: { result },
      },
    };
  });

  contents.push({ role: 'user', parts });
}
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

weather = {
    'Paris': {'temperatureC': 18, 'condition': 'Partly cloudy'},
    'Tokyo': {'temperatureC': 24, 'condition': 'Clear'},
}

contents = [{'role': 'user', 'parts': [{'text': 'What is the weather in Paris?'}]}]

for _ in range(5):
    response = client.models.generate_content(
        model='gemini-3-flash',
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction='You are a concise assistant. Use tools when they help.',
            tools=[
                types.Tool(
                    function_declarations=[
                        types.FunctionDeclaration(
                            name='get_weather',
                            description='Get the current weather for a city.',
                            parameters=types.Schema(
                                type=types.Type.OBJECT,
                                properties={
                                    'city': types.Schema(
                                        type=types.Type.STRING,
                                        description='City name, such as Paris or Tokyo',
                                    ),
                                },
                                required=['city'],
                            ),
                        )
                    ]
                )
            ],
        ),
    )

    calls = response.function_calls or []
    if not calls:
        print(response.text)
        break

    # Append the full model turn so the thoughtSignature on each call goes back unchanged.
    contents.append(response.candidates[0].content)

    parts = []
    for call in calls:
        result = weather.get(call.args['city'], {'temperatureC': 20, 'condition': 'Unknown'})
        parts.append(
            types.Part(
                function_response=types.FunctionResponse(
                    name=call.name,
                    response={'result': result},
                )
            )
        )

    contents.append(types.Content(role='user', parts=parts))
```

</CodeTabs>

## Parallel tool calls and gateway notes

The chat completions endpoint can return several tool calls in one assistant message. Run every call before you send the next request, then add one tool result for each `tool_call_id`. The OpenAI SDK examples, including the DeepSeek tab, loop over the whole `tool_calls` array.

Gemini models on `/v1/chat/completions` reject `parallel_tool_calls: false`. The request returns `400 Bad Request` with `Invalid JSON payload received. Unknown name "parallel_tool_calls" at 'generation_config': Cannot find field.` Leave the field out. Gemini makes parallel tool calls by default, so your code needs to handle more than one call per turn.

Gemini 3 models also return a `thoughtSignature` on each tool call. On `/v1/chat/completions`, the signature sits next to the call in the assistant message. Keep it when you append the message to the conversation. If you rebuild the message and drop the field, the next request returns `400` with ``function call `get_weather` in the 2. content block is missing a `thought_signature` ``. Pushing the message object from the response back into `messages` keeps the field intact. On the native endpoint, append `response.candidates[0].content`, as the google-genai examples do.

For a tool loop that streams for minutes, run it on [Neon Functions](/docs/compute/functions/agents). A serverless host often caps a request at 10 to 60 seconds, while a Neon Function can stay open while the agent calls models and tools. The function also gets the gateway credentials injected at runtime.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [Structured output](/docs/ai-gateway/recipes/structured-output): return typed JSON from the same models
- [AI agents on Neon Functions](/docs/compute/functions/agents): stream long-running tool loops
- [Chat completions](/docs/ai-gateway/chat-completions): the unified OpenAI-compatible endpoint

<NeedHelp/>
