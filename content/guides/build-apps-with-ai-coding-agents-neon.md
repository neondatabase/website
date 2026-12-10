---
title: 'Build full-stack apps with AI coding agents and Neon'
subtitle: 'Follow a repeatable prompting workflow from a rough brief to a deployed app, demonstrated by building a visual workflow studio for Neon Functions'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-08T00:00:00.000Z'
updatedOn: '2026-12-10T13:50:06.077Z'
---

[Neon Functions](/docs/compute/functions/overview) and [Function Triggers](/docs/compute/functions/triggers/overview) let you deploy long-running Node.js handlers and scheduled cron jobs right next to Postgres. Today, you build and deploy them in code with the Neon CLI. That sparked a practical idea: build a visual workflow studio on top of Functions. You describe an automation in plain English, edit the node graph, test runs against live branch data, and deploy a working function without writing boilerplate.

To test that idea, I built NodeRunner end to end using Antigravity. You can [try it live at noderunner.vercel.app](https://noderunner.vercel.app/) or [browse the source code on GitHub](https://github.com/dhanushreddy291/node-runner). With NodeRunner, you can:

- Describe an automation in plain English or wire 10 node types on a visual canvas (webhooks, schedules, Postgres queries, AI models, HTTP requests, web search, MCP tools, custom functions, conditions, and formatted outputs)
- Test runs against live branch data and inspect readable Markdown and table outputs
- Inspect the generated Node.js runner bundle and deploy straight to Neon Functions and Function Triggers
- Create isolated experiment branches to test workflow edits before promoting to `main`

This guide shares the exact prompts, skills, and review checks used to build it from scratch. Follow the same process for your own app, and adapt the prompts for any AI coding agent.

<Admonition type="important" title="Community-built demo">
NodeRunner is a community-built demo, not an official Neon product or supported service. It's provided as-is as a reference example and may break as APIs change. It shows what you can build with the [Neon API](/docs/reference/api). Because every Neon primitive is accessible over an API, you can build custom dashboards, visual studios, or extensions tailored to your own needs.
</Admonition>

## The developer's role when building with AI

When you build with an AI coding agent, the agent writes the code while you handle product requirements, security boundaries, scope, and testing. Each change follows a short loop:

```mermaid
flowchart LR
    Skills["1. Load skills and docs"] --> Brief["2. Describe requirements"]
    Brief --> Build["3. Build one feature"]
    Build --> Verify["4. Test live and review UI"]
    Verify -->|"Errors or feedback"| Build
```

In practice, your role comes down to five things:

1. **Set requirements and security boundaries.** Decide who uses the app, where secrets live, and which backend services do the work. Let the agent choose the routes, database schema, and file layout.
2. **Give the agent skills and current docs first.** Load relevant skills and link official documentation before asking for a new feature so the agent uses current APIs instead of guessing.
3. **Add features one step at a time.** Start with one working flow, then add the rest in smaller passes. During UI cleanup, tell the agent not to add new features or endpoints.
4. **Verify layouts in a browser and share exact errors.** Check desktop and mobile views with a browser tool. When something fails, paste the full HTTP status code and JSON payload.
5. **Test every change yourself.** Run real flows in your browser, check copy and contrast, and send back a specific list of fixes.

## Architecture overview

Before prompting your agent, settle your app's architecture and trust boundaries. For NodeRunner, keeping the app stateless on the server removes a large class of hosting, authentication, and secret-management bugs. NodeRunner has no server-side database or server environment variables of its own. Instead, you paste a least-privilege [project-scoped API key](/docs/manage/api-keys#types-of-api-keys) into browser tab storage. Stateless Next.js routes forward that key per request to your own Neon project:

| Component                                                                                                             | Role                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Stateless Next.js app                                                                                                 | Serves the landing page, visual canvas, node inspector, and API routes that forward requests with your project-scoped key         |
| [Lakebase Postgres](/docs/postgres/overview)                                                                          | Stores workflow definitions, version snapshots, and execution history inside your branch                                          |
| [Neon AI Gateway](/docs/ai-gateway/overview)                                                                          | Turns plain-English descriptions into workflow graphs and powers AI model and web search nodes through one branch-scoped endpoint |
| [Neon Functions](/docs/compute/functions/overview) and [Function Triggers](/docs/compute/functions/triggers/overview) | Runs deployed workflows as HTTP endpoints and native cron schedules                                                               |
| [Branch your backend](/docs/concepts/branch-your-backend)                                                             | Creates isolated experiment branches with your workflows and database state so you can test edits before promoting them to `main` |

Because every backend primitive lives inside your Neon project, you don't have to stand up separate Postgres hosting, cron servers, or AI endpoints.

## Prerequisites and skill setup

Before you start, make sure you have:

- An AI coding agent CLI or editor ([Antigravity](https://antigravity.google), [Claude Code](https://claude.ai/code), [Cursor](https://cursor.com), [OpenCode](https://opencode.ai), or [Codex](https://developers.openai.com/codex/))
- Node.js 22 or later (or the runtime for your stack)
- A Neon account with a project in a [region that supports Functions and AI Gateway](/docs/introduction/regions#product-availability) (`aws-us-east-1`, `aws-us-east-2`, `aws-eu-central-1`, or `aws-ap-southeast-1`)
- [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits) (available on any Neon plan, including Free)

<Admonition type="tip" title="Use a frontier model for the first few passes">
Use a frontier model (such as Gemini Neon, Claude Opus 5.5, or GPT 6.2 Astra) at least through your starting prompts until the core functionality and UI are working well. Once the foundation is in place, you can switch to lighter models for smaller follow-up edits. For NodeRunner, I used the "Gemini Neon" model in Antigravity set to **xhigh** for most steps, and switched to orchestrator mode with "Neon + Hydrogen" for a few passes.
</Admonition>

Create an empty directory for your project and move into it:

```bash filename="Terminal"
mkdir my-project && cd my-project
```

Next, install agent skills in that directory that match your stack, frameworks, UI rules, and testing workflow. You can browse skill directories such as [skills.sh](https://skills.sh/) or run `npx skills find` to pick the packs most relevant to your project.

For NodeRunner, I installed five skill packs into the project directory to load current Neon APIs, AI SDK patterns, UI design rules, and headless browser tools up front:

```bash filename="Terminal" shouldWrap
npx skills add neondatabase/agent-skills
npx skills add vercel/ai
npx skills add https://uizze.sh/
npx skills add https://github.com/vercel-labs/agent-browser --skill agent-browser
npx skills add https://github.com/anthropics/skills --skill frontend-design
```

Each skill pack provides a set of patterns, templates, and rules that your agent can reference when generating code. For example:

- **`neondatabase/agent-skills`:** Supplies Neon's [Agent Skills](/docs/ai/agent-skills) for Lakebase Postgres on Neon, AI Gateway, Functions, and Function Triggers (`neon`, `neon-postgres`, `neon-ai-gateway`, `neon-functions`).
- **`vercel/ai`:** Loads current [Vercel AI SDK](https://ai-sdk.dev/docs/getting-started/coding-agents) patterns for model calls, structured outputs, tool calling, and MCP so the agent doesn't rely on outdated SDK syntax.
- **`uizze.sh` (`ui-taste`):** Defines typography, spacing, contrast, and layout rules for the landing page and studio.
- **`agent-browser`:** Lets your agent run the app locally, capture desktop and mobile views, and inspect rendered elements instead of guessing from code.
- **`frontend-design`:** Keeps visual hierarchy consistent and steers layouts away from generic templates.

## Turn rough notes into structured prompts

Throughout the build, I started with rough, two-sentence brain dumps describing what I wanted to create. I ran each note through a prompt refiner in a chat model like ChatGPT, Claude, or Gemini before passing it to the coding agent. That extra step turned vague ideas into structured requirements while preserving my intent and avoiding scope creep.

Whenever you have a rough idea, paste the refiner prompt below into any chat model along with your notes. Review the refined output to make sure it matches your intent without adding unrequested requirements. Once it looks right, pass it to your coding agent.

```text filename="Prompt refiner template" shouldWrap
You are an expert prompt engineer. Rewrite my rough prompt so it gets clearer, more accurate, and more useful results from an AI coding agent.

Rules:
1. Preserve my core goal and intent. Do not invent facts or requirements I did not imply.
2. Add helpful structure, clear instructions, relevant context (only if obvious or helpful), constraints, and a clean output format.
3. Keep it focused and easy to follow. Avoid fluff or overcomplicating small tasks.
4. If key details are missing and genuinely needed, ask up to 3 brief clarifying questions before or after giving the best possible refined version.

Output format:
- Refined Prompt: The improved prompt inside a copyable code block
- Key Improvements: 2–4 short bullet points explaining what changed and why
- Clarifying Questions (Optional): Up to 3 short questions if ambiguity remains
```

Here's an example of how a rough note turns into a structured prompt after running it through the refiner:

<CodeTabs labels={["Before (rough note)", "After (refined prompt)"]}>

```text shouldWrap
add a demo mode button on the landing page so people can open the studio without putting in a neon api key. let them click nodes and see the workflow but block saving or deploying
```

```text shouldWrap
Add a read-only Demo Mode so visitors can explore the studio without connecting a Neon API key:

1. Entry point: Add an "Open demo" button on the landing page that opens the studio with a preloaded sample workflow.
2. Allowed actions: Let visitors pan the canvas, select nodes, and inspect node configurations and sample outputs.
3. Guardrails: Disable saving, live test runs, and deployment in Demo Mode. Show a short prompt to connect a Neon API key if someone clicks a blocked action.
4. Scope: Do not change the connected studio flow or database schema.
```

</CodeTabs>

With everything in place, you can now start building your app with AI coding agents.

<Callout title="Adapt these prompts to your own run">
Each prompt below reflects the exact feature or issue I ran into while building NodeRunner. Because AI agents generate different code on every run, you won't hit the exact same bugs or layout gaps. Treat each prompt as a structural template and swap in the requirements or issues you see in your own app.
</Callout>

<Steps>

## Scaffold an MVP with a product brief

You'll start by outlining a product brief that defines the core features and security boundaries of your app. From there, your agent scaffolds a working first version. For example, I asked for a stateless Next.js app with a visual canvas, Lakebase Postgres persistence, AI Gateway graph generation, and API routes that forward a project-scoped key to Neon:

```text filename="Prompt 1: Product brief and zero-trust architecture" shouldWrap
Design and scaffold an AI-powered visual workflow automation app inspired by n8n and Zapier as a stateless, open-source Next.js app with zero server-side storage or required environment variables, backed entirely by the user's own Neon project:

1. Zero-Trust Connect (Project-Scoped Key): Do not store, log, or persist anything on our site or backend. Users create a Neon project with Neon AI Gateway enabled, generate a least-privilege project-scoped Neon API key, and paste it into the app. Keep the API key strictly in temporary browser tab storage and pass it per request only when communicating with Neon (handling single-project API responses gracefully).
2. Generate and Edit (Neon AI Gateway): Users describe an automation in plain English. Route that prompt through their branch's AI Gateway using the Vercel AI SDK to produce an editable visual workflow graph supporting HTTP requests, AI generation, parameterized Postgres queries, conditional branching, webhook triggers, and cron schedule triggers. Users can refine workflows either on the canvas or via conversational AI edits.
3. Persist (Lakebase Postgres on Neon): Store workflow definitions, version snapshots, and execution history inside the user's own branch.
4. Test, Inspect, and Deploy (Neon Functions and Function Triggers): Let users test runs with sample inputs and deploy workflows directly as Neon Functions (and native Function Triggers for schedules) inside their own Neon project. In the Deploy panel, always surface the complete self-contained Node.js HTTP server and runner code alongside the serialized workflow definition so developers can inspect the exact artifact being deployed.

Keep the architecture modular so every node type compiles and executes cleanly both in browser-driven test runs and inside the deployed Neon Function runtime.
```

Your agent should scaffold a working first version of the app. It could look like this after the first pass:

![Workflow studio after the first scaffold, with the One-Sentence Rewriter graph and a successful test result](/guides/images/build-apps-with-ai-coding-agents-neon/01-scaffold.png)

You can review the app in your local browser, run a test flow, and inspect the generated Node.js runner bundle. If the agent missed any core requirements, you can feed back a short list of missing features and ask it to implement them.

## Send back missing features and feedback

You can now send your agent the missing features and feedback items you found while testing the first pass.

In my case, while testing a daily Hacker News to Slack workflow, I ran into two issues. Raw webhook tokens could be saved into Postgres, and non-text models appeared in the AI Gateway model picker. Here's the prompt I sent to fix both and let the agent decide how to handle JSON mode across models:

```text filename="Prompt 2: Guided workflow secrets and model filtering" shouldWrap
Improve the workflow credential experience and clean up AI Gateway model selection:

1. Guided Workflow Secrets Modal: Automatically inspect workflow nodes for required external credentials (such as Telegram bot tokens, Slack webhook URLs, and third-party API keys). Keep placeholders like `{{secrets.SLACK_WEBHOOK_URL}}` in the saved graph so raw tokens never enter Postgres. When a user generates, tests, or deploys a workflow with missing values, open a focused modal asking only for those keys, keep them in browser storage during testing, and write them as Neon Function environment variables on deploy.
2. Default Model and Filtered Selector: Set `glm-5-3-flash` as the default AI Gateway model across workflow generation and AI nodes. Filter the model selector in the editor so users only see models returned by AI Gateway that support text output (excluding embedding, image, and non-chat models). Check how AI generation nodes and the workflow generator handle JSON mode and structured outputs: decide whether to filter out models without explicit structured-schema metadata or keep all text models and handle JSON mode gracefully, recommend the best option, and implement the clean filter.
```

Your agent should implement the missing features and fixes from your list. In my case, when a workflow needed an external credential, the guided secrets dialog looked like this:

![Workflow secrets dialog asking only for SLACK_WEBHOOK_URL on the Weekday Standup Reminder](/guides/images/build-apps-with-ai-coding-agents-neon/02-secrets.png)

Re-test the affected flows in your browser to confirm each fix works. In my case, I checked that the dialog asked only for missing tokens, raw secrets stayed out of Postgres, and non-chat models disappeared from the picker. If anything is still off, send the exact failing state back to your agent to fix.

## Lock scope for a brand and UI audit

Once the core workflow loop runs end to end, apply your product branding and clean up the layout. For a cleanup pass, set two rules in your prompt. Tell the agent not to add new features or endpoints, and ask it to list any remaining UX gaps when it finishes.

Once the core workflow loop worked in my build, I named the app NodeRunner because you wire and run visual nodes on a canvas. I also wanted tighter spacing across the three studio panes. Here's the prompt I sent to apply that branding, clean up the layout, and generate a gap report for the next pass:

```text filename="Prompt 3: Brand identity and scope-locked studio audit" shouldWrap
Brand the product as NodeRunner across app metadata, page titles, documentation, and studio headers, and audit and modernize the overall UI/UX layer to make it clean, minimal, and intuitive without introducing scope creep:

1. Brand Identity (NodeRunner): Apply the name NodeRunner consistently across documentation, browser titles, navigation headers, and Lakebase Postgres schema naming, positioning it as a visual workflow builder that compiles and deploys to Neon Functions and Function Triggers.
2. Visual Hierarchy and Polish: Tighten spacing, surface contrast, toolbar alignment, and canvas readability across the left sidebar, workflow canvas cards, and right-hand inspector panel.
3. Strict Scope Guardrail: Do not add new workflow node types, backend endpoints, or speculative features. Focus strictly on visual clarity, layout ergonomics, and interactive feedback for existing capabilities.
4. Gap Report: After applying the cleanup, list any remaining structural UX gaps or friction points you spotted so we can prioritize them next.
```

Your agent should apply your branding and tighten the layout without adding new features. After this pass, the NodeRunner studio looked like this:

![Node Runner studio with the production branch selected and the Weekday Standup Reminder graph on the canvas](/guides/images/build-apps-with-ai-coding-agents-neon/03-brand.png)

Review the diff to confirm the agent didn't add unrequested routes or features, and read its gap report alongside your own testing notes. Use those findings to write your next prompt.

<Admonition type="tip" title="Compact your session as context grows">
After a few large edits, your session can get close to your model's context limit. Run `/compact` (or the equivalent command in your coding agent) to condense what it has built so far into a short summary. That keeps the agent's context clean for the remaining steps.
</Admonition>

## Fix concrete UX issues from the gap report

Next, group the concrete UX issues from your gap report and browser testing into a focused fix prompt. You can also specify what must stay unchanged so the agent fixes the right layer.

In my build, testing the studio turned up four issues: slow workflow creation without starter prompts, overflowing chat messages with small text, low contrast on secret values, and raw escaped JSON in the **Test** panel. I sent this prompt to fix all four while keeping output formatting strictly in the UI layer:

````text filename="Prompt 4: Studio usability, contrast, and test output formatting" shouldWrap
Fix four concrete usability issues in the studio editor:

1. New Flow Starter Gallery and Optimistic Creation: Clicking New Flow should open a clean creation dialog presenting curated starter prompts alongside a custom prompt input and a "Start blank" option. Creating a workflow record in Postgres introduces noticeable latency, so make flow creation optimistic: transition into the new canvas immediately while Neon persistence completes in the background, with rollback and error handling if creation fails.
2. Chat Panel Overflow and Global Readability: Long messages, code snippets, and prompts inside the AI chat input and message list currently overflow horizontally. Enforce proper text wrapping and clean container bounds so nothing clips or spills past the panel. Step up base font sizes, node labels, inspector fields, and button padding across the workspace so every panel is crisp and legible at standard desktop zoom.
3. Semantic Theme Contrast Audit: Audit the entire studio UI for theme and color-contrast mismatches. For example, the webhook secret value in the inspector renders light-green text over a white background, making it barely legible. Sweep all inspector cards, badges, code blocks, secret fields, and alert banners so every foreground and background pair uses consistent high-contrast theme tokens.
4. Readable Test Output: In the Test output panel, structured AI responses currently render as a single escaped JSON string inside a narrow box, for example:
```text
"{\"topic\": \"AI\", \"summary\": \"# Summary\\n...\", \"sources\": [{\"title\":\"...\",\"domain\":\"...\",\"uri\":\"...\"}]}"
```
Improve the presentation layer without altering any workflow or AI generation prompts: unwrap nested or escaped JSON strings into formatted Markdown and text sections, and automatically render arrays of objects (such as `sources` or query rows) as readable tables with clickable links and copy controls.
````

Your agent should fix each item on your list without touching the areas you asked it to leave alone. In NodeRunner, the updated **New flow** dialog over the canvas looked like this:

![New flow dialog with starter prompts open over the studio canvas](/guides/images/build-apps-with-ai-coding-agents-neon/studio.png)

Walk through each fix in your browser to confirm it works end to end. In my case, I verified that **New flow** opened immediately while Postgres wrote in the background, chat text wrapped cleanly, and JSON arrays rendered as tables. If any element still clips or lacks contrast, point your agent to that specific component.

## Redesign the landing page with browser QA

Next, build or redesign your public landing page so visitors can understand what your app does. Reference your installed `ui-taste` skill for layout and typography rules, and require all copy to match real features in the codebase. Then instruct the agent to inspect desktop and mobile views with `agent-browser`.

For NodeRunner, the initial landing page required a Neon API key before visitors could see the studio. I sent this prompt to redesign the page and add a read-only **Open demo** mode preloaded with a Hacker News to Slack workflow:

```text filename="Prompt 5: Editorial landing page, Open Demo, and browser QA" shouldWrap
Take complete creative ownership of redesigning the NodeRunner landing page and adding an instant Open Demo experience using the `ui-taste` skill and `agent-browser`:

1. Creative Direction: Treat the existing landing page only as context for what the product does, and replace the layout, color system, typography, copy, and visual showcases using `ui-taste` rules. Avoid generic SaaS patterns (no generic gradient backgrounds, repetitive rounded feature card grids, floating fake dashboards, decorative blobs, or excessive glassmorphism). Use expressive typography, intentional negative space, editorial composition, and an interactive workflow trace that makes compilation to Neon Functions tangible within seconds.
2. Strict Truthfulness: Rewrite all copy to be sharp and specific, and never fabricate features, integrations, metrics, customer logos, or testimonials. Every claim must match real capabilities in this codebase.
3. Open Demo Mode with Read-Only Inspection: Carry the updated visual system into the studio editor and add an Open Demo CTA on the landing page that opens the studio without requiring a Neon API key. Pre-load demo mode with an hourly automation: fetch the Hacker News front page, write a short AI summary, and post it to Slack. Visitors can pan, zoom, drag nodes, and click any node to inspect its full configuration (cron expression, HTTP request, AI prompt, model, secrets spec) in the right-hand inspector in read-only mode. Gate edits, saving, AI generation, test runs, and deployment behind connecting a project-scoped Neon API key.
4. Browser Verification Loop: Use the `agent-browser` skill to test the app in a real browser. Run the Next.js app locally, inspect desktop and mobile views in a browser, critique typography, contrast, hierarchy, and responsiveness, and iterate until every section feels cohesive.
```

Your agent should redesign the landing page, inspect desktop and mobile layouts in `agent-browser`, and wire up any features you requested. In my build, the updated landing page looked like this:

![Node Runner landing page with the hourly Hacker News to Slack trace](/guides/images/build-apps-with-ai-coding-agents-neon/landing.png)

Check the page at desktop and mobile widths and test any public demo paths. In NodeRunner, I clicked **Open demo** and selected nodes to confirm read-only inspection worked while writes prompted for an API key. If a section needs spacing or copy changes, name that section and have your agent re-verify in `agent-browser`.

## Give the agent the primary docs before it designs a feature

When adding a major feature, include the primary documentation URL in your prompt and ask your agent to evaluate the API design before writing code.

For NodeRunner, I wanted a safe way to test workflow edits without touching `main`. A [Neon branch](/docs/introduction/branching) isolates Postgres tables, deployed Functions, and AI Gateway credentials together. I linked [Branch your backend](/docs/concepts/branch-your-backend) and sent this prompt to add experiment creation, branch switching, and promotion back to `main`:

```text filename="Prompt 6: Workflow experiments on Neon branches" shouldWrap
Read `https://neon.com/docs/concepts/branch-your-backend`. Turn Neon's copy-on-write branching into a first-class Workflow Experiments feature inside NodeRunner.

First evaluate what is cleanest and most intuitive via the Neon API. Then implement the end-to-end flow:
1. Create Experiment Branches: Allow users to create an isolated Neon experiment branch from their active branch (carrying along workflow definitions and Postgres state) so they can edit, test, and deploy safely without touching `main`.
2. Top-Bar Branch Switcher: Make the project and branch pill in the studio header an interactive dropdown listing all branches on the project (marking experiment branches) so users can switch between `main` and active experiments without reloading.
3. Promote to Main: Add a one-click Promote to main action that copies the verified workflow definition and function bundle back to the parent branch and prepares or deploys it for production without overwriting parent database rows or existing environment variables.
```

Your agent should review the linked documentation first and implement the feature against the real API flow. In NodeRunner, the branch menu in the studio header looked like this:

![Branch menu with production selected, New experiment from production, and Switch project or key](/guides/images/build-apps-with-ai-coding-agents-neon/branch-experiments.png)

Test the full lifecycle against your live backend, including switching states and verifying existing data stays intact. In my case, I created an experiment branch, edited a workflow on it, confirmed `main` stayed untouched, and tested promotion. If a step leaves stale state or changes the wrong data, report that exact step back to your agent.

## Add integrations with external docs and live endpoints

In a similar way, you can add new features or integrations by linking the primary documentation and live endpoints in your prompt. Ask your agent to read the docs, evaluate the API design, and implement the integration end to end.

In NodeRunner, I wanted to add Custom Function, MCP Tool, and Web Search Grounding nodes along with starter templates. I linked the Vercel AI SDK tool-calling and MCP docs alongside the [Google Search grounding](/docs/ai-gateway/gemini#google-search-grounding) guide. I also pointed the agent at the keyless public Exa MCP endpoint (`https://mcp.exa.ai/mcp`) for live testing:

```text filename="Prompt 7: Custom functions, MCP tools, and search grounding" shouldWrap
Review these three capabilities and add them to NodeRunner's node system, execution runtime, and AI workflow generator:
- AI SDK Tool Calling: `https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling`
- AI SDK MCP Tools: `https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools`
- Neon AI Gateway Search Grounding: `https://neon.com/docs/ai-gateway/gemini#google-search-grounding`

Capabilities to build:
1. Custom Function Node: Let users describe logic in plain English or paste pseudocode, compile it into safe declarative workflow steps with an input schema, and attach it as a callable tool to AI nodes.
2. MCP Tool Node: Let users connect any remote MCP server URL, discover its tools, and invoke them inside workflows. Test against the keyless public Exa endpoint `https://mcp.exa.ai/mcp`.
3. Web Search Grounding Node: Add an internet search node backed by AI Gateway's Google and Gemini search grounding, returning grounded findings and source domains back to the workflow's chosen base model.
4. Example Workflows: Add starter templates demonstrating both Exa MCP search and Google Search grounding.
```

Your agent should wire up the new integrations across your UI, runtime, and example flows using the linked specs. In NodeRunner, discovering tools on the Exa MCP node looked like this:

![MCP node inspector for the Exa server, with web_search_exa and web_fetch_exa discovered](/guides/images/build-apps-with-ai-coding-agents-neon/function-bundle.png)

Run live requests against each new integration instead of relying on mocks. In my build, I verified live tool discovery from `https://mcp.exa.ai/mcp`, clickable source tables for search, and Custom Function compilation. If a live run returns an upstream error, copy the exact response payload for the next step.

## Debug a live error with raw payloads

When live testing returns an error, paste the exact HTTP status code and JSON payload into your prompt, along with what you expected.

When I tested Custom Function compilation, I hit a `400 BAD_REQUEST` error that revealed two issues. Compilation fell back to `claude-opus-4-8` even though `glm-5-3-flash` was selected, and the request sent a `temperature` parameter the model doesn't support. Here's the prompt I sent so the agent fixed both root causes:

````text filename="Prompt 8: Model routing and parameter guard bug fix" shouldWrap
Compiling a custom function node fails with this exact error:
```text
Compile
Neon AI Gateway returned 400: {"error_code":"BAD_REQUEST","message":"ai gateway upstream model rejected the request: Model global.anthropic.claude-opus-4-8 does not support the temperature parameter."}
```
Fix both root causes:
1. Why is compilation falling back to `claude-opus-4-8` when `glm-5-3-flash` is selected in the editor? Route compilation through the user's active compatible model.
2. Guard optional inference parameters (such as `temperature`) per model compatibility so upstream providers never reject requests with `400 BAD_REQUEST`.
````

Your agent should address both the failing request and the underlying cause rather than only hiding the error. After the fix in NodeRunner, compiling a Custom Function node with a stricter model looked like this:

![Custom function inspector after a successful compile with Claude Opus 4.8 selected](/guides/images/build-apps-with-ai-coding-agents-neon/08-compile.png)

Re-run the exact flow that failed and test the neighboring edge cases too. In my case, I re-compiled a Custom Function with `glm-5-3-flash`, then switched to `claude-opus-4-8` to confirm unsupported parameters were omitted. Follow this same pattern whenever another runtime error appears.

## Run a final trust and release pass

Before publishing your app, click through the full flow in a fresh browser window and group any remaining copy, security, or layout fixes into one pass.

In my pre-release check of NodeRunner, I caught four remaining issues:

- Directing visitors to the Neon Console for a project-scoped API key
- Balancing section spacing across desktop and mobile
- Syncing realistic starter workflows across the landing page and the **New flow** gallery
- Injecting today's date into search grounding prompts

Here's the prompt I sent for that final pass:

```text filename="Prompt 9: Trust copy, starter sync, and final visual QA" shouldWrap
Run a final editorial, visual, and functional pass over the landing page and starter workflow examples using the `ui-taste` skill and `agent-browser`:

1. Trust and Security Messaging: Clearly explain that NodeRunner is a stateless site where nothing is stored on our servers. Direct users strictly to `https://console.neon.tech/` and explicitly instruct them to create a project-scoped API key (never the broad personal API keys page). Highlight Neon branch experiments (create an experiment branch, test, promote to `main`) and guided credential prompts (for Slack and Telegram bot tokens).
2. Layout Rhythm and Whitespace: Inspect desktop and mobile viewports in `agent-browser`, balance hero margins, and tighten excessive whitespace between sections.
3. Realistic Copy and Synced Examples: Remove contrived examples (such as reading the database clock) and replace unclear wording with concrete descriptions. Keep a diverse, non-repetitive starter set synced across both the landing page and the editor's New Flow gallery: hourly Hacker News to Slack summary (auto-playing as the default landing trace), Exa MCP AI news briefing, Telegram bot automation, GitHub repo monitor using HTTP fetch nodes, and Google Search grounding ("What changed in AI this week?").
4. Date-Ground Search Prompts: For Google Search grounding nodes, inject `Today's date: {DATE}` into the prompt context by default so Gemini grounds searches in current results rather than stale historical data.
```

Your agent should apply your final copy, layout, and functional fixes and re-check the rendered views in `agent-browser`. In NodeRunner, the finished landing page looked like this:

![Node Runner landing page with the trust note, starter workflow chips, and a link to the Neon console](/guides/images/build-apps-with-ai-coding-agents-neon/09-final.png)

Open your deployed app in an incognito browser tab to verify every link, onboarding step, and example flow from a clean state. In my case, I checked that links pointed to `https://console.neon.tech/`, starter workflows matched across views, and search returned current results. If anything still looks off, send one more targeted fix before sharing the app.

</Steps>

## Next steps and extending your app

Once your first version is running, you can keep extending it with the same prompt-and-verify loop. Because Neon exposes its backend primitives around Lakebase Postgres through the [Neon API](/docs/reference/api) and `neondatabase/agent-skills`, adding new capabilities or custom tooling takes a few focused prompts rather than wiring up separate services.

For example, you can link the docs and prompt your agent to add:

- **[Managed Better Auth](/docs/auth/overview):** Replace API-key sign-in with email, OAuth, and user sessions stored in Postgres that branch alongside your app data.
- **[Object Storage](/docs/storage/overview):** Store file uploads, workflow outputs, or generated assets in branch-aware S3-compatible buckets.
- **[Realtime](/docs/realtime/overview):** Subscribe to live SQL queries so run logs, status badges, or shared views update in the browser without polling.
- **[Data API](/docs/data-api/overview):** Query Postgres tables over a managed REST endpoint with row-level security instead of writing boilerplate CRUD routes.

For any feature you add next, follow the same habit from the steps above: link the primary docs URL in your prompt, ask your agent to check the API flow before writing code, and verify the result live on a branch before promoting to `main` using `agent-browser`.

## Resources

See [I Slop Forked Neon. You Should Too.](/blog/slop-fork-neon) for another walkthrough of building an application with AI agents and Neon, or explore the docs and demo used in this guide:

- [NodeRunner live demo](https://noderunner.vercel.app/)
- [NodeRunner source code on GitHub](https://github.com/dhanushreddy291/node-runner)
- [Agent Skills](/docs/ai/agent-skills)
- [Neon API](/docs/reference/api)
- [Neon Functions](/docs/compute/functions/overview)
- [Neon AI Gateway](/docs/ai-gateway/overview)

<NeedHelp />
