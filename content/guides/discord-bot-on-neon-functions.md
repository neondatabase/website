---
title: 'Build a Discord bot with Neon Functions and Neon AI Gateway'
subtitle: 'Build a Discord bot with AI chat and image generation using Neon Functions and the Neon AI Gateway.'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-06-28T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

If you've spent any time on Discord, you've run into bots: moderation bots, music players, AI image generators like Midjourney, which started out as a Discord bot before becoming a standalone product. They all do the same basic thing under the hood: listen for a command and respond, whether that's a one-line reply or a fully generated image.

In this guide, you'll build your own minimal version of that: a Discord bot powered by [Neon Functions](/docs/compute/functions/overview) and [Neon AI Gateway](/docs/ai-gateway/overview). You'll implement:

- A basic command to handle Discord's interaction flow
- A `/chat` command that uses an LLM to answer questions
- An `/imagine` command that generates images from text prompts

You will use the Neon AI Gateway to access LLMs and image generation tools, and Neon Functions to host your bot. The bot responds to slash commands in Discord with text or images generated through AI Gateway.

<CopyPrompt
  src="/prompts/discord-bot-on-neon-functions-prompt.md"
  description="Use this prompt to customize the guide and build it with your AI agent."
  buttonText="Copy prompt"
/>

## Prerequisites

Before you begin, make sure you have:

1. **Node.js**: Version 24. Download from [nodejs.org](https://nodejs.org/en/download/).
2. **Neon account**: Sign up for a free Neon account at [console.neon.tech](https://console.neon.tech/signup).
3. **Discord account**: Sign up for a free Discord account at [discord.com](https://discord.com/register).
4. **Neon CLI**: Installed globally (`npm i -g neon@latest`) and authenticated (`neon login`). See [Neon CLI Quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Create the Discord application

You'll need to create a Discord application to get the credentials required to connect your Neon Function to Discord.

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**. Name it "Neon Bot" and accept the terms.
2. Under the **General Information** tab, copy the **Application ID** and **Public Key**. You will need these later.
3. Navigate to the **Bot** tab in the sidebar. Click **Reset Token** and copy your **Bot Token**. Keep this token secret, as it allows anyone to control your bot.
4. Keep the Developer Portal open. You will need to enter the bot's endpoint URL later, which will be generated when you deploy your Neon Function.

## Initialize your Neon project

Create a new directory for your bot and initialize a Neon Functions project.

```bash
mkdir neon-discord-bot && cd neon-discord-bot
```

Install the Neon agent skills so AI agents like Claude Code and Cursor have the context to help you build and deploy. This Discord bot uses the **Neon**, **Neon Functions**, and **Neon AI Gateway** skills:

```bash
neon skills -s neon -s neon-functions -s neon-ai-gateway
```

Next, install the required dependencies:

```bash
npm install hono discord-interactions @neon/ai-sdk-provider @neon/functions
npm install --save-dev esbuild @types/node typescript
```

- `hono`: A lightweight TypeScript-first web framework for building REST APIs.
- `discord-interactions`: Discord's official library for implementing slash commands and verifying webhook signatures.
- `@neon/ai-sdk-provider`: The Neon provider for the Vercel AI SDK, which gives you access to LLMs and image generation tools through AI Gateway.
- `@neon/functions`: Neon's Functions SDK, which provides utilities for building serverless functions.

## Link your Neon project

Link your local project to a Neon project using the Neon CLI:

```bash
neon link
```

Follow the prompts to select your organization and create a new project:

<Admonition type="note">
Select **AWS US East (Ohio)** (`aws-us-east-2`), **AWS US East (N. Virginia)** (`aws-us-east-1`), **AWS Europe (Frankfurt)** (`aws-eu-central-1`), or **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`) when creating your Neon project; this guide uses US East (Ohio). Neon Functions are currently available in these regions. Support is expanding toward [all regions](/docs/introduction/regions). After linking, choose “yes” when prompted to manage the setup as code to automatically generate a `neon.ts` file for your project.
</Admonition>

```bash
$ neon link

✔ Which organization would you like to link? › YOUR_ORG_NAME
✔ Which project would you like to link? › ＋ Create new project…
✔ Name for the new project: … neon-functions-discord
✔ Which region should the new project run in? › AWS US East 2 (Ohio) (aws-us-east-2)
Created project neon-functions-discord in aws-us-east-2
Linked .neon
  Project         neon-functions-discord (quiet-fog-12345678)
  Branch          main
  Org             org-example-12345678

Pulled 5 Neon variables into .env.local
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
✔ Manage this project's Neon setup as code? Adds a neon.ts you can edit and apply with `neon config apply`. … yes
Created neon.ts with a starter policy.
Installing @neon/config, @neon/env with npm…

added 15 packages, and audited 42 packages in 3s

7 packages are looking for funding
  `npm run fund` for details

found 0 vulnerabilities
Next: edit neon.ts, then run `neon config plan` to preview and `neon config apply`.
Pulled 5 Neon variables into .env.local
  Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
  Branch          NEON_BRANCH, NEON_BRANCH_ID
  Functions       NEON_FUNCTION_HOST_SUFFIX
```

## Configure environment variables

Add the following environment variables to your `.env.local` file located at the root of your project. This file should already contain Neon variables such as `NEON_BRANCH`, `DATABASE_URL` and other Neon-specific variables. Append the Discord-specific variables listed below to the end of the file:

```env
DISCORD_APP_ID=your_application_id_here
DISCORD_PUBLIC_KEY=your_public_key_here
DISCORD_BOT_TOKEN=your_bot_token_here
```

## Build a basic Discord bot

Create an `index.ts` file in the root of your project. This file will contain the code for your Discord bot, which will handle incoming slash commands and respond accordingly.

Discord requires HTTP bots to cryptographically verify all incoming requests. If the signature is invalid, the bot must reject the request. The `discord-interactions` library provides a `verifyKey` function to handle this verification.

```ts shouldWrap
import { Hono } from 'hono';
import { verifyKey, InteractionType, InteractionResponseType } from 'discord-interactions';

const app = new Hono();

app.post('/', async (c) => {
    const signature = c.req.header('X-Signature-Ed25519');
    const timestamp = c.req.header('X-Signature-Timestamp');
    const rawBody = await c.req.text();

    if (!signature || !timestamp) return c.text('Missing headers', 401);

    const isValid = await verifyKey(rawBody, signature, timestamp, process.env.DISCORD_PUBLIC_KEY!);
    if (!isValid) return c.text('Invalid request signature', 401);

    const interaction = JSON.parse(rawBody) as {
        type: number
        data?: {
            name: string
            options?: { name: string; value: string }[]
        }
        token?: string
        application_id?: string
    }

    if (interaction.type === InteractionType.PING) return c.json({ type: InteractionResponseType.PONG });

    if (interaction.type === InteractionType.APPLICATION_COMMAND) {
        const commandName = interaction.data?.name;
        if (!commandName) return c.text('Missing command name', 400);

        if (commandName === 'reverse') {
            const text = interaction.data?.options?.[0]?.value || '';
            return c.json({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: { content: `🔄 **Reversed:** ${text.split('').reverse().join('')}` },
            });
        }
    }

    return c.text('Unknown interaction', 400);
});

export default app;
```

The above code does the following:

- **Signature verification**: When you register an interactions endpoint with Discord, anyone who knows the URL can send fake requests to it. To prevent this, Discord signs every request with your application's public key. The code extracts both the `X-Signature-Ed25519` header and the `X-Signature-Timestamp` header, reads the raw body (JSON parsing would break the signature check), and passes everything to `verifyKey`. If verification fails, the request is rejected with a `401`. See [Discord's security documentation](https://docs.discord.com/developers/interactions/overview#validating-security-headers) for details on how this handshake works.
- **PING/PONG handshake**: When you first save your endpoint URL in the Discord Developer Portal, Discord sends a [PING interaction](https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-object-interaction-type) to verify the endpoint is alive. Your bot must respond with a `PONG` ([InteractionResponseType.PONG](https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-response-object-interaction-callback-type)). If this exchange fails, Discord won't let you save the URL.
- **Slash command handling**: When a user invokes `/reverse`, Discord sends an [`APPLICATION_COMMAND` interaction](https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-object-interaction-type). The bot reads the `data.options` array to extract the user's text input, reverses it, and returns a `CHANNEL_MESSAGE_WITH_SOURCE` response, which tells Discord to post the reply immediately in the channel.
- **Fallback**: Any interaction type the bot doesn't recognize returns a `400` error. This is a safety net so unhandled interactions don't silently fail.

## Update neon.ts

The `neon link` command created a `neon.ts` file in your project root. Update it to add the Discord bot function and configure the environment variables:

```ts {10-21}
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  branch: (branch) => {
    if (branch.isDefault) { return {}; }
    if (!branch.exists) { return { ttl: "7d" }; }
    return {};
  },
  functions: {
    bot: {
      name: "Discord Bot",
      source: "./index.ts",
      env: {
        DISCORD_APP_ID: { value: process.env.DISCORD_APP_ID, required: true },
        DISCORD_PUBLIC_KEY: { value: process.env.DISCORD_PUBLIC_KEY, required: true },
        DISCORD_BOT_TOKEN: { value: process.env.DISCORD_BOT_TOKEN, required: true },
      },
    },
  },
  aiGateway: true,
});
```

Apply the configuration to activate the AI Gateway for your project:

```bash
neon config apply --env .env.local
```

## Test locally before deploying

You can run your Neon Function locally using `neon dev` before deploying it to production:

```bash
neon dev
```

This starts a local server that lets you test and debug your bot without deploying. To test the full flow end-to-end with Discord, you'll need a public HTTPS URL since Discord requires it for the interactions endpoint. Use [ngrok](https://ngrok.com/) to expose your local server:

```bash
ngrok http 8787
```

Copy the `https://*.ngrok-free.app` URL from ngrok's output and paste it into the **Interactions Endpoint URL** field in the Discord Developer Portal. This lets you iterate on your bot code locally while testing against the live Discord API.

## Deploy your bot

With the initial code written, deploy your bot to Neon Functions:

```bash
neon deploy --env .env.local
```

The CLI will output something like this:

```bash
neon deploy --env .env.local
→ Applying to branch main (br-damp-voice-a1b2c3d4)
Applied changes
┌────────┬─────────┬──────────────┐
│ Action │ Kind    │ Identifier   │
├────────┼─────────┼──────────────┤
│ update │ service │ function:bot │
└────────┴─────────┴──────────────┘

Function URLs
  • bot: https://br-damp-voice-a1b2c3d4-bot.compute.c-3.us-east-2.aws.neon.tech

Utilized services: Postgres, Functions
```

Your bot is now live. Copy the function URL from the output (the `https://...neon.tech/` line). If you need to retrieve it later, run `neon functions get bot`.

## Connect your bot to Discord

Now that your bot is deployed, connect it to Discord:

1. Go back to the **Discord Developer Portal** > **General Information**.
2. Paste your Neon function URL into the **Interactions Endpoint URL** field and hit **Save Changes**.
   ![Discord Developer Portal Interactions Endpoint URL](https://cdn.neonapi.io/public/guides/discord-bot-interactions-endpoint.png)
3. Discord will immediately send a `PING` request to your URL. If everything is configured correctly, it will show a green success message.

## Register your slash commands

Discord doesn't know what commands your bot supports until you register them. Unlike some platforms where commands are auto-discovered, Discord requires you to explicitly register each command via the [Application Commands REST API](https://docs.discord.com/developers/interactions/application-commands). This is a one-time step (per command). Once registered, the commands are available globally.

Create a temporary script called `register.js` in your project root:

```javascript
const APP_ID = process.env.DISCORD_APP_ID;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

const commands = [
  {
    name: 'reverse',
    description: 'Reverses your text',
    type: 1,
    options: [{ name: 'text', description: 'Text to reverse', type: 3, required: true }]
  },
  {
    name: 'chat',
    description: 'Ask the AI a question',
    type: 1,
    options: [{ name: 'prompt', description: 'Your prompt', type: 3, required: true }]
  },
  {
    name: 'imagine',
    description: 'Generate an image',
    type: 1,
    options: [{ name: 'prompt', description: 'Image description', type: 3, required: true }]
  }
];

for (const command of commands) {
  fetch(`https://discord.com/api/v10/applications/${APP_ID}/commands`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bot ${BOT_TOKEN}`
    },
    body: JSON.stringify(command)
  })
    .then(res => res.json())
    .then(data => console.log(`Registered command: ${data.name}`))
    .catch(err => console.error(`Error registering command ${command.name}:`, err));
}
```

Here's what the script does:

- **Endpoint**: Each command is POSTed to `https://discord.com/api/v10/applications/{APP_ID}/commands`. This is the [Create Global Application Command](https://discord.com/developers/docs/interactions/application-commands#create-global-application-command) endpoint. Commands registered this way are available in every server where your bot is installed.
- **Authentication**: The request uses the bot token in the `Authorization` header. This is how Discord knows the request is coming from your bot.
- **Command structure**: Each command object has a `name` (what users type after `/`), a `description` (shown in Discord's autocomplete), `type: 1` (a [CHAT_INPUT slash command](https://discord.com/developers/docs/interactions/application-commands#application-command-object-application-command-types)), and `options` (the parameters users fill in). `type: 3` means the option accepts a [STRING value](https://discord.com/developers/docs/interactions/application-commands#application-command-object-application-command-option-type).

Run it using Node (make sure the variables in `.env.local` are loaded):

```bash
export $(cat .env.local | xargs)
node register.js
```

## Invite the bot to your server

Generate an invite link to add the bot to your Discord server. This uses Discord's [OAuth2 flow](https://discord.com/developers/docs/topics/oauth2) to authorize your bot for a specific server:

1. In the Discord Developer Portal, go to **OAuth2**.
2. Under **OAuth2 URL Generator**, check `bot` and `applications.commands`. The `bot` scope lets the bot join your server, and `applications.commands` lets it register slash commands.
3. Copy the generated URL at the bottom, paste it into your browser, and invite the bot to your server.
4. Alternatively, you can use the following URL template, replacing `YOUR_APP_ID` with your Discord Application ID:
   `    https://discord.com/oauth2/authorize?client_id=YOUR_APP_ID&scope=bot%20applications.commands&permissions=2147483648`
   ![Add discord bot to server](https://cdn.neonapi.io/public/guides/discord-bot-add-to-server.png)
   You will be prompted to select a server where you have permission to add bots. After authorizing, your bot will appear in the server's member list.

## Test your bot

Go to your Discord server and try the `/reverse` command:

```
/reverse Hello World
```

The bot should immediately respond with `🔄 **Reversed:** dlroW olleH`. Your bot is now live and working. The `/chat` and `/imagine` commands are registered but won't work yet. You'll add AI support for those next.

## Add AI chat and image generation

Now that your bot is live, you can add AI capabilities using the Neon AI Gateway. You'll implement two new commands:

- **/chat**: Takes a user prompt and generates a text response using an LLM.
- **/imagine**: Takes a user prompt and generates an image using the AI Gateway

Similar to the `/reverse` command, your bot will take a user input (prompt) and return a response. Instead of reversing text, you’ll use the Neon AI Gateway to generate text or images.

<Callout type="important" title="The 3-second timeout problem">
Discord requires your bot to respond to every interaction within 3 seconds. If you don’t, Discord treats the request as failed and shows the user an error. LLM inference and image generation may take longer than 3 seconds, so you can’t respond directly in the interaction handler.

The solution is a [deferred response](https://discord.com/developers/docs/interactions/receiving-and-responding#interaction-response-object-interaction-callback-type). When your handler receives a `/chat` or `/imagine` command, it immediately tells Discord “I’m working on it” by returning `DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE`. Discord then shows the user a “Bot is thinking...” indicator. Meanwhile, your bot processes the request in the background and later [edits the original response](https://discord.com/developers/docs/interactions/receiving-and-responding#edit-original-interaction-response) using the webhook URL Discord provided with the interaction.

The key difference from `/reverse`:

- `/reverse` returns the response immediately in the interaction handler (it's fast enough)
- `/chat` and `/imagine` defer the response, then update it asynchronously once the AI finishes

Each interaction includes a `token` (a short-lived webhook credential) and an `application_id`. Together, these let your bot construct the webhook URL `https://discord.com/api/v10/webhooks/{application_id}/{token}/messages/@original`. Sending a `PATCH` request to this URL updates the "Bot is thinking..." placeholder with the actual content. The `@original` reference means you're editing the first message your bot sent in response to the interaction.

</Callout>

Update `index.ts` to include the Neon AI SDK and handle the `/chat` and `/imagine` commands:

```ts {3-4,8-28,30-71,97-98,108-118}
import { Hono } from 'hono';
import { verifyKey, InteractionType, InteractionResponseType } from 'discord-interactions';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';

const app = new Hono();

const sendChatResponse = async (prompt: string, token: string, application_id: string) => {
  try {
    const { text } = await generateText({
      model: neon('gpt-5-4-mini'),
      prompt,
    });

    await fetch(`https://discord.com/api/v10/webhooks/${application_id}/${token}/messages/@original`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text }),
    });
  } catch (err) {
    console.error('sendChatResponse failed:', err);
    await fetch(`https://discord.com/api/v10/webhooks/${application_id}/${token}/messages/@original`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Sorry, something went wrong generating a response.' }),
    }).catch(() => {});
  }
};

const sendImagineResponse = async (prompt: string, token: string, application_id: string) => {
  try {
    const { toolResults } = await generateText({
      model: neon('gpt-5-4-mini'),
      prompt,
      tools: {
        image_generation: neon.tools.imageGeneration({
          model: 'gpt-image-2',
          outputFormat: 'jpeg',
          size: '1024x1024',
          quality: 'low',
          outputCompression: 30,
        }),
      },
    });

    for (const tr of toolResults) {
      if (tr.toolName === 'image_generation') {
        const output = tr.output as { result: string } | undefined;
        const base64 = output?.result;
        if (base64) {
          const buffer = Buffer.from(base64, 'base64');
          const blob = new Blob([buffer], { type: 'image/jpeg' });
          const formData = new FormData();
          formData.append('files[0]', blob, 'image.jpg');
          formData.append('payload_json', JSON.stringify({ content: `🎨 **Generated:** *${prompt}*` }));

          await fetch(`https://discord.com/api/v10/webhooks/${application_id}/${token}/messages/@original`, {
            method: 'PATCH',
            body: formData,
          });
        }
      }
    }
  } catch (err) {
    console.error('sendImagineResponse failed:', err);
    await fetch(`https://discord.com/api/v10/webhooks/${application_id}/${token}/messages/@original`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Sorry, something went wrong generating the image.' }),
    }).catch(() => {});
  }
};

app.post('/', async (c) => {
    const signature = c.req.header('X-Signature-Ed25519');
    const timestamp = c.req.header('X-Signature-Timestamp');
    const rawBody = await c.req.text();

    if (!signature || !timestamp) return c.text('Missing headers', 401);

    const isValid = await verifyKey(rawBody, signature, timestamp, process.env.DISCORD_PUBLIC_KEY!);
    if (!isValid) return c.text('Invalid request signature', 401);

    const interaction = JSON.parse(rawBody) as {
        type: number
        data?: {
            name: string
            options?: { name: string; value: string }[]
        }
        token?: string
        application_id?: string
    }

    if (interaction.type === InteractionType.PING) return c.json({ type: InteractionResponseType.PONG });

    if (interaction.type === InteractionType.APPLICATION_COMMAND) {
        const commandName = interaction.data?.name;
        const { token, application_id } = interaction;
        if (!commandName || !token || !application_id) return c.text('Missing interaction data', 400);

        if (commandName === 'reverse') {
            const text = interaction.data?.options?.[0]?.value || '';
            return c.json({
                type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
                data: { content: `🔄 **Reversed:** ${text.split('').reverse().join('')}` },
            });
        }

        if (commandName === 'chat') {
            const prompt = interaction.data?.options?.[0]?.value || '';
            sendChatResponse(prompt, token, application_id).catch(console.error);
            return c.json({ type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE });
        }

        if (commandName === 'imagine') {
            const prompt = interaction.data?.options?.[0]?.value || '';
            sendImagineResponse(prompt, token, application_id).catch(console.error);
            return c.json({ type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE });
        }
    }

    return c.text('Unknown interaction', 400);
});

export default app;
```

The above code does the following:

- **Imports**: The `neon` provider from `@neon/ai-sdk-provider` and `generateText` from the [Vercel AI SDK](https://ai-sdk.dev/docs/introduction) give you a single interface for calling LLMs and image generation tools through the Neon AI Gateway. You don't need to wire up OpenAI, Claude, or any other provider directly. AI Gateway handles routing.

- **`sendChatResponse`**: This function runs after the deferred response has already been sent. It calls `generateText` with the user's prompt to get an LLM response, then sends a `PATCH` request to the [webhook endpoint](https://discord.com/developers/docs/interactions/receiving-and-responding#edit-original-interaction-response) to replace the "Bot is thinking..." message with the generated text. If the AI call throws, the `catch` block still sends an error message back to Discord instead of leaving the user stuck on "Bot is thinking...".

- **`sendImagineResponse`**: This function works similarly but uses the `image_generation` tool provided by the Neon AI SDK. The AI model decides when to invoke the tool based on the prompt. The tool's `model` option sets the image model, which is separate from the `gpt-5-4-mini` model that calls the tool. Set it to `gpt-image-2`. If you leave it out, the tool falls back to OpenAI's default image model (`gpt-image-1`), and the request fails on AI Gateway. The tool returns the image as a base64-encoded string, which the function converts to a `Blob` and uploads to Discord as a file attachment using `FormData`. This is necessary because Discord's [Edit Original Interaction Response](https://discord.com/developers/docs/interactions/receiving-and-responding#edit-original-interaction-response) endpoint accepts file uploads via multipart form data. You can't embed raw image data in a JSON payload.

- **Deferred responses in the handler**: When the handler receives a `/chat` or `/imagine` command, it calls the corresponding async function (fire-and-forget with `.catch(console.error)`) and immediately returns `DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE`. This tells Discord to show the "thinking" indicator while the AI processes in the background. The actual response arrives later via the webhook PATCH.

- **The `@original` reference**: Every interaction webhook URL ends with `/messages/@original`. This is a Discord convention that refers to the first message your bot sent in response to the interaction. In this case, it's the deferred "Bot is thinking..." message. Patching it replaces that placeholder with the final content.

## Deploy the updated bot

Redeploy your bot to Neon Functions with the updated code:

```bash
neon deploy --env .env.local
```

The CLI will output the same deployment details as before. Your bot is now running the updated code with AI support.

## Test the AI commands

Go to your Discord server and try the new commands:

- `/chat Who are you?`: The bot will defer the message, generate a response using the AI Gateway, and reply with the generated text.
  ![Discord bot responding with generated text](https://cdn.neonapi.io/public/guides/discord-bot-chat-response.png)
- `/imagine An astronaut in a bustling cafe, sipping coffee`: Similarly, the bot will defer the message, generate an image using the AI Gateway, and reply with the generated image.

  ![Discord bot responding with generated text and image](https://cdn.neonapi.io/public/guides/discord-bot-astronaut-cafe.png)
  ![Discord bot responding with generated text and image 2](https://cdn.neonapi.io/public/guides/discord-bot-living-room.png)

Your Discord bot now handles AI chat and image generation, running on Neon Functions and AI Gateway. The next section covers how to turn it into something you can charge for.

</Steps>

## Extending this workflow

The bot you built is a starting point. Because Neon Functions can connect to [Lakebase Postgres](/docs/postgres/overview), you can turn this into a full SaaS product with user management, billing, and usage tracking. Here are some ideas:

- **User tracking:** Store Discord `user_id` in a Postgres table to track who is using your bot, how often, and what commands they invoke. This gives you per-user analytics and a foundation for billing.
- **Paid access with Stripe:** Gate premium commands like `/chat` and `/imagine` behind a payment wall. When a user invokes a paid command, look up their `user_id` in your database. If they haven't paid, reply with a Stripe Checkout link. Use [Stripe webhooks](https://docs.stripe.com/webhooks) to update your database when a payment succeeds.
- **Credits system:** Instead of (or in addition to) subscriptions, implement a credits model. Give each user a monthly allowance of free AI calls, tracked in a `credits_remaining` column. Decrement on each `/chat` or `/imagine` invocation and prompt them to purchase more when they run out.
- **Conversation history:** Store chat history per user in Postgres so `/chat` can maintain context across multiple messages, enabling multi-turn conversations.
- **Persistent image storage:** Images generated by `/imagine` are ephemeral. They live only in the Discord message. Use [Neon Object Storage](/docs/storage/overview) to persist them. Save each generated image to a branch-scoped S3 bucket and return a presigned URL instead of uploading the raw image to Discord. This gives you a permanent gallery users can browse later and keeps your bot's responses fast since Discord message size limits won't be a concern.

## Resources

- [Neon Functions Overview](/docs/compute/functions/overview)
- [Neon AI Gateway](/docs/ai-gateway/overview)
- [Neon AI SDK Provider](https://github.com/neondatabase/neon-pkgs/tree/main/packages/ai-sdk-provider)
- [Discord Interactions Library](https://github.com/discord/discord-interactions-js)
- [Discord: Receiving and Responding to Interactions](https://discord.com/developers/docs/interactions/receiving-and-responding)
- [Discord: Application Commands](https://discord.com/developers/docs/interactions/application-commands)
- [Discord: Webhook Resource](https://discord.com/developers/docs/resources/webhook)
- [Hono Framework](https://hono.dev/)

<NeedHelp/>
