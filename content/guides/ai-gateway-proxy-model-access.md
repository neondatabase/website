---
title: Control which models each key can use on Neon AI Gateway
subtitle: Add model allowlists, deny rules, and aliases to a Neon Function proxy for Neon AI Gateway, with the rules stored in Postgres on Neon.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-20T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To choose which [Neon AI Gateway](/docs/ai-gateway/overview) models each team and proxy key can call, deploy the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions with its model access module. The module reads allow rules, deny rules, and aliases from Neon Postgres. It checks each request before the proxy forwards it, and it filters the model lists that SDKs and coding agents read.

In this guide, you'll allow and deny models for the whole proxy, a team, or a single proxy key, and add aliases such as `fast`.

## Demo

The tabs below show the rules at work in Claude Code 2.1.358 and Open WebUI 0.14.3, and in the rules table:

<Tabs labels={["Alias", "Denied", "Model list", "Rules"]}>

<TabItem>

**Alias** starts Claude Code with `claude --model fast`. The proxy resolves `fast` to Claude Haiku 5.5 on the Anthropic Messages endpoint, and Claude Code writes and runs a script.

![Claude Code started with the fast alias, showing Haiku 5.5 in the header, creating primes.mjs and printing the first 10 primes](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-alias.png)

</TabItem>

<TabItem>

**Denied** starts Claude Code on Claude Sonnet 5.5, with a key whose team allowlist leaves Sonnet out. The proxy answers with an error that names the model and the team. The request never reaches the gateway.

![Claude Code on Sonnet 5.5 showing API Error: 400 Model claude-sonnet-5-5 isn't on the allowlist for team support](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-denied.png)

</TabItem>

<TabItem>

**Model list** shows Open WebUI's model selector for a key in the same team. The selector lists the aliases the team sees, including the team's rewrite of `gpt-5-5` to GPT-5.4 Mini. It also lists the five models that the key can use.

![Open WebUI model selector listing fast, gpt-5-5, smart, Claude Haiku 4.5, Claude Haiku 5.5, Gemini 3.8 Flash, GPT-5.4 Mini, and Qwen3 Embedding 0.6B](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-models.png)

</TabItem>

<TabItem>

**Rules** shows the `model_rules` table after the steps in this guide. It has deny rules for every caller, allowlists for two teams and one key, and an embeddings rule.

![neon psql output of the model_rules table with global, team, and key rules](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-rules.png)

</TabItem>

</Tabs>

## Understand how the proxy checks models

The module runs before the proxy forwards a request. It reads the model from the request body, or from the path for Gemini. If the model is an alias, the module replaces it with the model that the alias names for that endpoint.

Then the module checks that model against the rules for the whole proxy, for the caller's team, and for the caller's key. A deny rule that matches blocks the model. Each of those scopes that has allow rules must also have a matching one. Think of each allowlist as a guest list. The model has to be on every list that exists. A matching deny rule is a ban that no list can override.

A blocked request gets a `400` in the caller's API format, and it doesn't reach the gateway. The module also handles the model list paths. On `GET /v1/models`, `/anthropic/v1/models`, and `/openai/v1/models`, it filters the gateway's list down to the models the key can use, and it adds the aliases:

<InlineSvg src="/docs/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-flow.svg" title="SDKs, Claude Code, and Open WebUI send requests with a proxy key to the proxy, a Neon Function. The model access module resolves an alias such as fast to a model for the endpoint, checks the model against the deny rules and the global, team, and key allowlists in the model_rules table in Postgres, and returns a 400 when a rule blocks it. Allowed requests go to the Neon AI Gateway endpoints with the injected gateway token, and replies stream back. For GET /v1/models, /anthropic/v1/models, and /openai/v1/models, the module filters the gateway's list to the models the key can use and adds the aliases." />

## Prerequisites

- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`
- Node.js 24 or later, which runs the proxy's scripts and the client examples with `node`
- [Docker](https://docs.docker.com/get-started/get-docker/) for the Open WebUI step, and [Claude Code](https://code.claude.com/docs/en/setup) for the Claude Code step

<Steps>

## Create the Neon Function app

The example repository has the proxy from [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions), with the model access module already registered. It also has the client scripts that this guide runs. Clone it and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-model-access
cd neon-ai-gateway-proxy-model-access
npm install
```

The install brings in these main dependencies:

- `hono`: routes every request to one handler in `src/index.ts`.
- `pg`: reads the proxy keys, rules, and aliases from Postgres.
- `@neon/functions`: `waitUntil` for the `after` hooks, and `attachDatabasePool`, which keeps an idle disconnect from crashing the function.
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, and `@neon/ai-sdk-provider`: the clients in `examples/`, installed as development dependencies.

Copy the example environment file, then link the directory to a Neon project in a [region that supports AI Gateway](/docs/ai-gateway/overview):

```bash filename="Terminal"
cp .env.example .env.local
neon link
```

The CLI writes a `.neon` file and pulls the branch's `DATABASE_URL` into `.env.local`. The scripts in `scripts/` read that file. The repository's `.gitignore` keeps both files out of Git.

## Create the tables

On the linked branch, run the base proxy's schema and the model access tables with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f model-access.sql
```

`schema.sql` creates the proxy's `proxy_keys` and `model_prices` tables. `model-access.sql` creates the two tables that the module reads. The first one holds the rules:

```sql filename="model-access.sql"
CREATE TABLE IF NOT EXISTS model_rules (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scope      text NOT NULL CHECK (scope IN ('global', 'team', 'key')),
  subject    text,
  effect     text NOT NULL CHECK (effect IN ('allow', 'deny')),
  pattern    text NOT NULL DEFAULT '*',
  match      jsonb NOT NULL DEFAULT '{}',
  dialect    text CHECK (dialect IN ('chat', 'responses', 'anthropic', 'gemini', 'embeddings', 'decisions')),
  note       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subject_matches_scope CHECK ((scope = 'global') = (subject IS NULL)),
  CONSTRAINT match_is_object CHECK (jsonb_typeof(match) = 'object'),
  CONSTRAINT known_attributes CHECK (match - ARRAY['lab', 'provider', 'family', 'open_weights', 'input',
    'output', 'tool_call', 'reasoning', 'max_input_price', 'max_output_price'] = '{}'::jsonb)
);
```

Between them, the two tables hold everything the module reads:

- `model_rules` has one row per rule. `scope` is `global` for every caller, `team` for the keys whose team is `subject`, or `key` for the one proxy key whose ID is `subject`, and `effect` is `allow` or `deny`.
- A rule matches a model when two things are true. The model ID matches `pattern`, which is either an exact ID or a pattern with `*` wildcards. The model also has every attribute in `match`. The `known_attributes` constraint rejects any attribute name that the module doesn't read.
- `dialect` limits a rule to one endpoint, such as `embeddings` for `/v1/embeddings`. A rule without a `dialect` applies to every endpoint, and `note` is text that the module adds to the error for a deny rule.
- `model_aliases`, the second table in the file, maps an alias `name` to a `target` model ID for one endpoint. A row with a `team` applies only to that team's keys and replaces the row without one.

## Read the model access module

The module is in `src/policies/model-access.ts`. `src/policies.ts` registers it after the request log, so the request log also records the requests the module blocks:

```ts filename="src/policies.ts"
// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog, modelAccess];
```

`decide()` makes the allow or deny call for one model. It checks deny rules first, and then the allow rules of each scope:

```ts filename="src/policies/model-access.ts"
/** Deny rules win. Then each scope that has allow rules must allow the model. */
function decide(
  snapshot: Snapshot,
  catalog: Record<string, CatalogModel>,
  caller: Caller,
  dialect: Dialect,
  model: string
): Decision {
  const rules = snapshot.rules.filter((rule) => appliesTo(rule, caller, dialect));
  const matches = (rule: Rule) =>
    globToRegExp(rule.pattern).test(model) && matchesAttributes(rule.match, catalog[model]);

  const deny = rules.find((rule) => rule.effect === 'deny' && matches(rule));
  if (deny) return { allowed: false, scope: deny.scope, rule: deny };

  for (const scope of SCOPES) {
    const allows = rules.filter((rule) => rule.scope === scope && rule.effect === 'allow');
    if (allows.length > 0 && !allows.some(matches)) return { allowed: false, scope };
  }
  return { allowed: true };
}
```

The `before()` hook, `checkRequest()`, calls `decide()` on every request to a model endpoint. It also resolves aliases and returns the `400` for a blocked model:

```ts filename="src/policies/model-access.ts"
async function checkRequest(ctx: Ctx): Promise<Response | void> {
  const { req, caller } = ctx;
  if (!MODEL_DIALECTS.includes(req.dialect)) return;
  // A body without a string model can't be checked, so it doesn't go upstream.
  if (!req.model)
    return errorResponse(ctx, 400, 'model_required', 'Set model to a model ID or an alias.');

  const snapshot = await loadRules();
  const requested = req.model;

  let model = normalize(requested);
  const alias = aliasesFor(snapshot, caller, req.dialect).get(model);
  if (alias) {
    model = normalize(alias);
  } else {
    const elsewhere = snapshot.aliases.filter(
      (a) => a.name === model && (a.team === null || a.team === caller.team)
    );
    // An alias name that is also a catalog model ID only rewrites that model on its own endpoints.
    if (elsewhere.length > 0 && !(await loadCatalog())[model]) {
      const paths = [...new Set(elsewhere.map((a) => PATHS[a.dialect]))].join(', ');
      return errorResponse(
        ctx,
        400,
        'alias_not_on_endpoint',
        `Alias "${model}" isn't defined for ${PATHS[req.dialect]}. It's defined for ${paths}.`
      );
    }
  }

  const catalog = needsCatalog(snapshot) ? await loadCatalog() : {};
  const decision = decide(snapshot, catalog, caller, req.dialect, model);
  if (!decision.allowed) {
    return errorResponse(
      ctx,
      400,
      'model_not_allowed',
      deniedMessage(requested, model, decision, caller)
    );
  }

  if (model !== requested) req.model = model;
}
```

The `forward()` hook wraps only the three model list paths. There, `filterModelList()` filters the gateway's response and adds the aliases. To send a different model, `checkRequest()` sets `ctx.req.model`. The base proxy applies that change, as [Forward requests to the gateway](/guides/ai-gateway-proxy-neon-functions#forward-requests-to-the-gateway) describes.

## Deploy and block a model

Deploy the proxy:

```bash filename="Terminal"
neon deploy
```

Next, create a proxy key for yourself. `scripts/keys.ts` stores only a hash of the key and prints the key once, so save the `key:` line:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice --user alice --team web
```

```text
id:  57ae21b2
key: npk_57ae21b2_EXAMPLEdoNotUseThisKeyEXAMPLE000
```

Save the function URL that `neon deploy` printed as `PROXY_URL`. Then type the key at the `read -rs` prompt. The prompt doesn't echo the key, and the key stays out of your shell history:

```bash filename="Terminal"
export PROXY_URL=https://your-proxy.example.com
read -rs PROXY_KEY && export PROXY_KEY
```

With no rows in `model_rules`, the module blocks nothing. To see it work, add a rule that blocks the Opus models for every caller:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, effect, pattern, note) VALUES ('global', 'deny', 'claude-opus-*', 'Use a Sonnet or Haiku model')"
```

Now ask for Claude Opus 5.5:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "claude-opus-5-5", "max_tokens": 50, "messages": [{"role": "user", "content": "Say hi"}]}'
```

```json
{"error":{"message":"Model \"claude-opus-5-5\" is blocked for this proxy: Use a Sonnet or Haiku model. Ask your proxy admin for access. GET /v1/models lists the models this key can use.","type":"invalid_request_error","code":"model_not_allowed"}}
```

</Steps>

## Deny models for every caller

A `global` deny rule applies to every caller. It wins even when a team or key has an allow rule that matches the model, because the module checks deny rules first. In a pattern, `*` stands for any run of characters, so `claude-opus-*` also covers Opus versions that the catalog adds later. To block a single model, use its ID:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, effect, pattern) VALUES ('global', 'deny', 'gpt-5-5-pro')"
```

The gateway also accepts each ID with a `databricks-` prefix, as the [model reference](/docs/ai-gateway/models) notes. The module strips that prefix before it checks rules, so the prefixed form gets the same answer. The error names both forms:

```bash filename="Terminal"
curl -s "$PROXY_URL/openai/v1/responses" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "databricks-gpt-5-5-pro", "input": "Say hi"}'
```

```json
{"error":{"message":"Model \"databricks-gpt-5-5-pro\" (gpt-5-5-pro) is blocked for this proxy. Ask your proxy admin for access. GET /v1/models lists the models this key can use.","type":"invalid_request_error","code":"model_not_allowed"}}
```

To lift the rule, delete its row. The team rules in the next section don't override a global deny.

## Allow models for a team

A key's team is whatever you pass to `--team` when you create it. Create a key for a support bot in the `support` team, and save the `key:` line. The script prints it once:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name support-bot --team support
```

```text
id:  afed7415
key: npk_afed7415_EXAMPLEdoNotUseThisKeyEXAMPLE000
```

Next, give the team an allowlist of Claude Haiku models, GPT-5.4 Mini, and Gemini 3.8 Flash:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, subject, effect, pattern) VALUES ('team', 'support', 'allow', 'claude-haiku-*'), ('team', 'support', 'allow', 'gpt-5-4-mini'), ('team', 'support', 'allow', 'gemini-3-8-flash')"
```

Keys in the `support` team can now call only those models. Keys in other teams aren't affected. Set `PROXY_KEY` to the new key with `read -rs PROXY_KEY && export PROXY_KEY`, then try one model on the list and one off it. `examples/team-openai.ts` asks for both models through the OpenAI SDK:

```ts filename="examples/team-openai.ts"
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: `${process.env.PROXY_URL}/v1`,
  apiKey: process.env.PROXY_KEY,
});

for (const model of ['claude-haiku-5-5', 'claude-sonnet-5-5']) {
  try {
    await client.chat.completions.create({
      model,
      max_tokens: 50,
      messages: [{ role: 'user', content: 'Say hi' }],
    });
    console.log(`${model}: ok`);
  } catch (err) {
    if (!(err instanceof OpenAI.APIError)) throw err;
    console.log(`${model}: ${err.status} ${err.error?.message}`);
  }
}
```

`examples/team-anthropic.ts` does the same with the Anthropic SDK, which streams its requests. Run both:

```bash filename="Terminal"
node examples/team-openai.ts
node examples/team-anthropic.ts
```

Both print the same two lines:

```text
claude-haiku-5-5: ok
claude-sonnet-5-5: 400 Model "claude-sonnet-5-5" isn't on the allowlist for team "support". Ask your proxy admin for access. GET /v1/models lists the models this key can use.
```

To block a model for one team and leave the others alone, add a `team` row with `effect` set to `deny`.

## Narrow the list for one key

A `key` rule applies to one proxy key. You identify the key by the ID that `keys.ts` printed. Next, create a key for a CI job in the same team, and allow it only Claude Haiku 5.5:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name ci-bot --team support
```

```text
id:  3bed1d36
key: npk_3bed1d36_EXAMPLEdoNotUseThisKeyEXAMPLE000
```

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, subject, effect, pattern) VALUES ('key', '3bed1d36', 'allow', 'claude-haiku-5-5')"
```

The key has to pass both lists. That means `gpt-5-4-mini`, which the team allows, is now blocked for `ci-bot`. With `PROXY_KEY` set to the `ci-bot` key, check it with curl:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5-4-mini", "max_tokens": 50, "messages": [{"role": "user", "content": "Say hi"}]}'
```

```json
{"error":{"message":"Model \"gpt-5-4-mini\" isn't on the allowlist for key \"ci-bot\". Ask your proxy admin for access. GET /v1/models lists the models this key can use.","type":"invalid_request_error","code":"model_not_allowed"}}
```

The AI SDK goes through the same checks. `@neon/ai-sdk-provider` sends Claude, GPT, and other models to three different endpoints, as the base guide's [Connect the AI SDK](/guides/ai-gateway-proxy-neon-functions#connect-the-ai-sdk) section lists. `examples/key-aisdk.ts` passes the proxy URL as `baseURL` and asks for one model on each endpoint:

```ts filename="examples/key-aisdk.ts"
const neon = createNeon({ baseURL: process.env.PROXY_URL, apiKey: process.env.PROXY_KEY });
```

```bash filename="Terminal"
node examples/key-aisdk.ts
```

```text
claude-haiku-5-5: ok
gpt-5-4-mini: 400 Model "gpt-5-4-mini" isn't on the allowlist for key "ci-bot". Ask your proxy admin for access. GET /v1/models lists the models this key can use.
gemini-3-8-flash: 400 Model "gemini-3-8-flash" isn't on the allowlist for key "ci-bot". Ask your proxy admin for access. GET /v1/models lists the models this key can use.
```

## Match models by catalog attributes

A rule's `match` object selects models by their fields in [`neon.com/models.json`](https://neon.com/models.json), the machine-readable model catalog. That lets one rule cover a lab or a price range without listing IDs. The module reads these attributes:

| Attribute          | Matches when                                                         | Example                         |
| ------------------ | -------------------------------------------------------------------- | ------------------------------- |
| `lab`              | The organization that made the model is one of the values            | `{"lab": ["google", "openai"]}` |
| `provider`         | The organization that serves the model is one of the values          | `{"provider": "databricks"}`    |
| `family`           | The model family is one of the values                                | `{"family": "claude-haiku"}`    |
| `open_weights`     | The model's weights are open, or not                                 | `{"open_weights": true}`        |
| `input`            | The model accepts each listed input type                             | `{"input": ["image"]}`          |
| `output`           | The model produces each listed output type                           | `{"output": "image"}`           |
| `tool_call`        | The model supports tool calls, or not                                | `{"tool_call": true}`           |
| `reasoning`        | The model reasons, or not                                            | `{"reasoning": false}`          |
| `max_input_price`  | The input price, in dollars per million tokens, is at most the value | `{"max_input_price": 1}`        |
| `max_output_price` | The output price is at most the value                                | `{"max_output_price": 5}`       |

Every attribute in a `match` object has to hold, and `pattern` still applies. So a `pattern` of `gemini-*` with `{"max_input_price": 2}` covers Gemini models up to that input price. The next command gives a `research` team every open-weight model, plus the Google models up to $2 per million input tokens. It also blocks every caller from models that TypeSafe AI serves:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, subject, effect, match) VALUES ('team', 'research', 'allow', '{\"open_weights\": true}'), ('team', 'research', 'allow', '{\"lab\": \"google\", \"max_input_price\": 2}'), ('global', NULL, 'deny', '{\"provider\": \"typesafe\"}')"
```

The [model reference](/docs/ai-gateway/models) lists Databricks as the provider of every model except Jev, which TypeSafe AI hosts. That's why the last rule blocks the Jev decision models. Watch out for models that aren't in `models.json`. They have no attributes, so attribute rules don't match them. An allowlist made only of attribute rules leaves such a model out, and a deny rule with attributes lets it through. Next, create a key in the `research` team with `node --env-file=.env.local scripts/keys.ts create --name notebook --team research`. Set `PROXY_KEY` to it, and ask for an open-weight model and a Claude model:

```bash filename="Terminal"
for model in kimi-k3 claude-sonnet-5-5; do
  curl -s -o /dev/null -w "$model %{http_code}\n" "$PROXY_URL/v1/chat/completions" \
    -H "Authorization: Bearer $PROXY_KEY" \
    -H "Content-Type: application/json" \
    -d "{\"model\": \"$model\", \"max_tokens\": 50, \"messages\": [{\"role\": \"user\", \"content\": \"Say hi\"}]}"
done
```

```text
kimi-k3 200
claude-sonnet-5-5 400
```

A price rule follows the catalog. If a model's price rises above the limit, the model drops out at the next catalog read.

## Allow embeddings models

Set `dialect` to `embeddings` to limit a rule to `/v1/embeddings`. A team can then keep an embeddings allowlist next to its chat allowlist. This command lets the support team use one embedding model:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_rules (scope, subject, effect, pattern, dialect) VALUES ('team', 'support', 'allow', 'qwen3-embedding-0-6b', 'embeddings')"
```

The team's other allow rules have no `dialect`, so they apply to embeddings requests too. Each of them names a chat model, which leaves `qwen3-embedding-0-6b` as the only embedding model the team can call. With a `support-bot` key, run `examples/embed-openai.ts` and `examples/embed-aisdk.ts`. The first uses the OpenAI SDK, and the second uses the AI SDK. Each asks for two embedding models:

```bash filename="Terminal"
node examples/embed-openai.ts
node examples/embed-aisdk.ts
```

Both print:

```text
qwen3-embedding-0-6b: 1024 dimensions
bge-large-en: 400 Model "bge-large-en" isn't on the allowlist for team "support". Ask your proxy admin for access. GET /v1/models lists the models this key can use.
```

## Add aliases

An alias is a short name that callers send as `model`, such as `fast` or `smart`. Before it forwards the request, the proxy swaps the name for a catalog model. Each alias row is for one endpoint, because the endpoints don't all serve the same models:

| Endpoint                                        | `dialect`    | Serves                                                                                       |
| ----------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------- |
| `/v1/chat/completions`                          | `chat`       | Most chat models, see [Which endpoint to use](/docs/ai-gateway/models#which-endpoint-to-use) |
| `/openai/v1/responses`                          | `responses`  | The OpenAI models in [Supported models](/docs/ai-gateway/openai-responses#supported-models)  |
| `/anthropic/v1/messages`                        | `anthropic`  | The models in [Supported models](/docs/ai-gateway/anthropic-messages#supported-models)       |
| `/gemini/v1beta/models/{model}:generateContent` | `gemini`     | The Google models in [Supported models](/docs/ai-gateway/gemini#supported-models)            |
| `/v1/embeddings`                                | `embeddings` | The models in [Embeddings](/docs/ai-gateway/embeddings#models)                               |

Add `fast` and `smart` for the four chat endpoints. Each row points at a target that its endpoint serves:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_aliases (name, dialect, target) VALUES
  ('fast', 'chat', 'gpt-5-4-mini'), ('fast', 'responses', 'gpt-5-4-mini'),
  ('fast', 'anthropic', 'claude-haiku-5-5'), ('fast', 'gemini', 'gemini-3-8-flash'),
  ('smart', 'chat', 'claude-sonnet-5-5'), ('smart', 'responses', 'gpt-5-5'),
  ('smart', 'anthropic', 'claude-sonnet-5-5'), ('smart', 'gemini', 'gemini-3-1-pro')"
```

The rules check the target, so `smart` on `/anthropic/v1/messages` is still blocked for the `support` team. The alias points at Claude Sonnet 5.5, and that team's allowlist leaves Sonnet out. Give the support team its own `smart`, pointed at Claude Haiku 5.5:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_aliases (name, dialect, team, target) VALUES ('smart', 'chat', 'support', 'claude-haiku-5-5'), ('smart', 'anthropic', 'support', 'claude-haiku-5-5')"
```

Send `fast` to each endpoint with the `support-bot` key. Each command prints the model that answered:

<CodeTabs labels={["Chat Completions", "Responses", "Anthropic Messages", "Gemini"]}>

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fast", "max_tokens": 50, "messages": [{"role": "user", "content": "Say hi"}]}' | jq -r .model
```

```bash filename="Terminal"
curl -s "$PROXY_URL/openai/v1/responses" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "fast", "max_output_tokens": 50, "input": "Say hi"}' | jq -r .model
```

```bash filename="Terminal"
curl -s "$PROXY_URL/anthropic/v1/messages" \
  -H "x-api-key: $PROXY_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{"model": "fast", "max_tokens": 50, "messages": [{"role": "user", "content": "Say hi"}]}' | jq -r .model
```

```bash filename="Terminal"
curl -s "$PROXY_URL/gemini/v1beta/models/fast:generateContent" \
  -H "x-goog-api-key: $PROXY_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents": [{"role": "user", "parts": [{"text": "Say hi"}]}]}' | jq -r .modelVersion
```

</CodeTabs>

The commands print `system.ai.gpt-5-4-mini` for Chat Completions and Responses, and `system.ai.claude-haiku-5-5` for Anthropic Messages. Gemini prints `gemini-3.8-flash`. These are the gateway's names for the models that answered.

On Gemini, the alias sits in the model segment of the path, and the module writes the target model into that path. The Google Gen AI SDK builds the same path from `model`, so an alias works there too. `examples/alias-genai.ts` streams a reply from `fast` and prints the model version:

```ts filename="examples/alias-genai.ts"
const ai = new GoogleGenAI({
  apiKey: process.env.PROXY_KEY,
  httpOptions: { baseUrl: `${process.env.PROXY_URL}/gemini`, apiVersion: 'v1beta' },
});

const stream = await ai.models.generateContentStream({
  model: 'fast',
  contents: 'Name one Postgres extension in five words or fewer.',
});
```

```bash filename="Terminal"
node examples/alias-genai.ts
```

```text
PostGIS
gemini-3.8-flash
```

If an alias isn't defined for an endpoint, the error lists the endpoints where it is. Here's `fast` on `/v1/embeddings`:

```json
{"error":{"message":"Alias \"fast\" isn't defined for /v1/embeddings. It's defined for /v1/chat/completions, /openai/v1/responses, /anthropic/v1/messages, /gemini/v1beta.","type":"invalid_request_error","code":"alias_not_on_endpoint"}}
```

### Rewrite a model ID for a team

An alias can also use a catalog model ID as its name. That rewrites the model for the alias's team and endpoint. This pair sends the support team's `gpt-5-5` requests to GPT-5.4 Mini, so callers who ask for GPT-5.5 get an answer instead of an error:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO model_aliases (name, dialect, team, target) VALUES ('gpt-5-5', 'chat', 'support', 'gpt-5-4-mini'), ('gpt-5-5', 'responses', 'support', 'gpt-5-4-mini')"
```

Keys in other teams still get GPT-5.5.

## Filter the model lists

The proxy serves the gateway's [model list](/docs/ai-gateway/models#list-available-models) at `/v1/models`. The module keeps each model that the caller's key can use on at least one endpoint, and it puts the aliases for `/v1/chat/completions` first. The base proxy passes `/anthropic/v1/models` and `/openai/v1/models` through. The module filters those two too, with the rules and aliases for `/anthropic/v1/messages` and `/openai/v1/responses`. Here's the list for a `support-bot` key:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/models" -H "Authorization: Bearer $PROXY_KEY" | jq -r '.data[] | "\(.id)  \(.name)"'
```

```text
fast  fast (GPT-5.4 Mini)
gpt-5-5  gpt-5-5 (GPT-5.4 Mini)
smart  smart (Claude Haiku 5.5)
claude-haiku-4-5  Claude Haiku 4.5
claude-haiku-5-5  Claude Haiku 5.5
gemini-3-8-flash  Gemini 3.8 Flash
gpt-5-4-mini  GPT-5.4 Mini
qwen3-embedding-0-6b  Qwen3 Embedding 0.6B
```

The list includes `qwen3-embedding-0-6b` because of the embeddings rule. It shows `gpt-5-5` with GPT-5.4 Mini's details because of the team's rewrite. SDKs read the same lists. `examples/models-openai.ts` prints each model ID from `client.models.list()` on `/v1/models`. `examples/models-anthropic.ts` prints each ID and display name from `/anthropic/v1/models`. Run the Anthropic one:

```bash filename="Terminal"
node examples/models-anthropic.ts
```

The output is the Anthropic Messages list. `smart` is the support team's alias, and it points at Claude Haiku 5.5:

```text
fast | fast (Claude Haiku 5.5)
smart | smart (Claude Haiku 5.5)
claude-haiku-4-5 | Claude Haiku 4.5
claude-haiku-5-5 | Claude Haiku 5.5
```

### See the list in Open WebUI

As the [Open WebUI guide](/guides/open-webui-neon-ai-gateway) explains, the model selector lists every model that a connection's `/v1/models` returns. The exception is a `model_ids` allowlist that `OPENAI_API_CONFIGS` sets for the connection. To point an OpenAI connection at the proxy with a `support-bot` key, run this command. It uses a container and a volume separate from any Open WebUI you already run:

```bash filename="Terminal"
docker run -d --name open-webui-proxy -p 3000:8080 -v open-webui-proxy:/app/backend/data \
  -e OPENAI_API_BASE_URLS="$PROXY_URL/v1" -e OPENAI_API_KEYS="$PROXY_KEY" -e ENABLE_OLLAMA_API=false \
  ghcr.io/open-webui/open-webui:v0.14.3
```

Open `http://localhost:3000`, create the admin account, and open the model selector. It shows the aliases and the models the key can use, as in the [Model list](#demo) tab. That way, people pick only from models the proxy allows.

### Use aliases in Claude Code

The [base guide](/guides/ai-gateway-proxy-neon-functions#run-claude-code) connects Claude Code to the proxy with `ANTHROPIC_BASE_URL` and an `apiKeyHelper`, which prints a proxy key. For model access, add two settings to `~/.claude/settings.json`:

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "cat ~/.neon-proxy-key",
  "env": {
    "ANTHROPIC_BASE_URL": "https://your-proxy.example.com/anthropic",
    "CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY": "1" // [!code ++]
  },
  "modelOverrides": { "claude-haiku-5-5": "fast" } // [!code ++]
}
```

Here's what the two new settings do:

- `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY` makes Claude Code read `/anthropic/v1/models` at startup and add the models to the `/model` picker. According to the [Claude Code docs](https://code.claude.com/docs/en/llm-gateway-protocol#model-discovery), the picker keeps only IDs that contain `claude` or `anthropic`, so it leaves out `fast` and `smart`.
- `modelOverrides` maps Claude Haiku 5.5 to `fast`, so Claude Code treats `fast` as that model, with its context window, and sends `fast` when you pick its Haiku row. Without it, `claude --model fast` warns that Claude Code doesn't recognize the model. See [Correct the window for a gateway or custom model ID](https://code.claude.com/docs/en/model-config#correct-the-window-for-a-gateway-or-custom-model-id).

Start a session on the alias:

```bash filename="Terminal"
claude --model fast
```

The `/model` picker shows Claude Code's own rows, with the prices that Claude Code lists for them, and then the Claude models from the proxy's filtered list:

![Claude Code /model picker with Claude Code's own Default, Opus, Fable, Sonnet, and Haiku rows and prices, followed by Claude Haiku 4.5 and Claude Haiku 5.5 from the proxy's model list](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-model-access/ai-gateway-proxy-model-access-picker.png)

The proxy's rules still apply to the built-in rows. Claude Code's default model is an Opus model, and the global rule blocks Opus. So start with `--model`, or set `"model": "fast"` in the settings file. If you pick a model that the key can't use, you see the proxy's message, as in the [Denied](#demo) tab:

```text
API Error: 400 Model "claude-sonnet-5-5" isn't on the allowlist for team "support". Ask your proxy admin for access. GET /v1/models lists the models this key can use.
```

## Handle the errors that callers see

When a model is blocked, the module answers with status `400` and the code `model_not_allowed`. The body uses the error format of the endpoint the caller used, so each SDK shows the message:

<CodeTabs labels={["OpenAI format", "Anthropic format", "Gemini format"]}>

```json
{
  "error": {
    "message": "Model \"gpt-5-4\" isn't on the allowlist for team \"support\". Ask your proxy admin for access. GET /v1/models lists the models this key can use.",
    "type": "invalid_request_error",
    "code": "model_not_allowed"
  }
}
```

```json
{
  "type": "error",
  "error": {
    "type": "invalid_request_error",
    "message": "Model \"claude-sonnet-5-5\" isn't on the allowlist for team \"support\". Ask your proxy admin for access. GET /v1/models lists the models this key can use.",
    "code": "model_not_allowed"
  }
}
```

```json
{
  "error": {
    "code": 400,
    "message": "Model \"gemini-3-1-pro\" isn't on the allowlist for team \"support\". Ask your proxy admin for access. GET /v1/models lists the models this key can use.",
    "status": "INVALID_ARGUMENT",
    "details": [
      {
        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
        "reason": "model_not_allowed",
        "domain": "ai-gateway-proxy"
      }
    ]
  }
}
```

</CodeTabs>

The OpenAI format covers `/v1/chat/completions`, `/openai/v1/responses`, and `/v1/embeddings`. A streamed request gets the same JSON error. The module answers before any stream starts, so the SDK raises the error before the first event. The streamed request in `examples/team-anthropic.ts` shows this.

The module returns `400`, not `403`, because of how Claude Code handles retries. According to the [Claude Code docs](https://code.claude.com/docs/en/headless#handle-api-retries), Claude Code retries a `401` or `403` that rejects an `apiKeyHelper` credential before it shows the error. A `400` also matches what the gateway returns for a model that an endpoint doesn't serve. The proxy keeps `401` for a missing or revoked proxy key.

## Change rules without a redeploy

You don't need a redeploy to change rules. The module reads both tables again when its copy in an isolate is more than 30 seconds old. So an `INSERT`, `UPDATE`, or `DELETE` reaches new requests within 30 seconds. Requests that the proxy already forwarded finish as they started. To change the window, edit `RULES_TTL_MS` and deploy. Each refresh runs two queries per isolate.

The module fetches the [model catalog](https://neon.com/models.json) only when it needs it. That happens for attribute rules, and for an alias name sent to an endpoint where the alias isn't defined. It keeps the catalog for 10 minutes (`CATALOG_TTL_MS`). If the fetch fails or takes longer than 5 seconds (`CATALOG_TIMEOUT_MS`), the requests that need the catalog fail with `500 policy_error` from the base proxy. They don't go to the gateway unchecked. The next request that needs the catalog fetches it again.

## Test rule changes on a preview branch

A new branch starts with copies of the parent's rows in `model_rules`, `model_aliases`, and `proxy_keys`. The proxy you deploy to the branch is separate from the default branch's proxy. So a rule you add on the branch doesn't reach the default branch's callers. Create a branch and deploy the proxy to it:

```bash filename="Terminal"
neon branches create --name rules-test
neon deploy --branch rules-test
```

The output lists the branch's function URL. Keys from the default branch work there, because the branch copied their hashes. To block the Gemini models for the support team on the branch only, run:

```bash filename="Terminal"
neon psql rules-test -- -c "INSERT INTO model_rules (scope, subject, effect, pattern) VALUES ('team', 'support', 'deny', 'gemini-*')"
```

Send the same request to the branch proxy and to the default branch's proxy with a `support-bot` key:

```bash filename="Terminal"
for url in https://your-preview-proxy.example.com "$PROXY_URL"; do
  curl -s -o /dev/null -w "%{http_code}\n" "$url/gemini/v1beta/models/gemini-3-8-flash:generateContent" \
    -H "x-goog-api-key: $PROXY_KEY" \
    -H "Content-Type: application/json" \
    -d '{"contents": [{"role": "user", "parts": [{"text": "Say hi"}]}]}'
done
```

```text
400
200
```

`neon deploy --branch` also writes the branch's variables to `.env.local`. Run `neon env pull` before you create keys again, so `scripts/keys.ts` writes to the default branch. When the change is ready, run the same `INSERT` on the default branch, then delete the test branch with `neon branches delete rules-test`.

## Troubleshooting

<details>
<summary>400 Model "claude-opus-5-5" is blocked for this proxy</summary>

A `global` deny rule matches the model. The text after the colon is that rule's `note`. To allow the model again, delete the row from `model_rules`, or narrow its `pattern`.

</details>

<details>
<summary>400 Model "gpt-5-4" isn't on the allowlist for team "support"</summary>

The caller's team has allow rules, and none of them matches the model. The error names the scope whose allowlist failed. That's `this proxy` for `global` rules, the team for team rules, or the key's name for key rules. Add an allow rule at that scope, or check the key's team with `node --env-file=.env.local scripts/keys.ts list`.

</details>

<details>
<summary>400 model "gpt-5-4-mini" is not available on the anthropic_messages endpoint</summary>

The gateway returns this when an alias's `target` is a model that the endpoint doesn't serve. An `anthropic` alias that points at `gpt-5-4-mini` is one example. Change the target to a model that the endpoint serves. The table in [Add aliases](#add-aliases) lists what each endpoint serves.

</details>

<details>
<summary>400 Alias "fast" isn't defined for /v1/embeddings</summary>

The alias has rows for other endpoints, but none for this one. Add a `model_aliases` row with this endpoint's `dialect`, or send the model's ID instead of the alias.

</details>

<details>
<summary>new row for relation "model_rules" violates check constraint "known_attributes"</summary>

The `match` object has a key that the module doesn't read. A typo such as `labs` is a common cause. Use one of the attributes in [Match models by catalog attributes](#match-models-by-catalog-attributes).

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Can a team use a model that a global rule denies?">
No. The module checks deny rules at every scope before it looks at allowlists, so a `global` deny blocks the model for every team and key. To keep a model for one team, give the other teams allowlists that leave it out, or add `team` deny rules for them.
</FaqItem>

<FaqItem question="Do these rules stop a caller from calling the gateway directly?">
No. Anyone who has, or can create, an AI Gateway credential in any project in your organization can call the gateway and skip the proxy's rules. See [the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy) in the base guide.
</FaqItem>

<FaqItem question="Does an alias count against the rules for its name or for its target?">
It counts against the target. The module resolves the alias first and checks the model it points at. An alias can't reach a model that a rule blocks, and a key doesn't need a rule for the alias name.
</FaqItem>

<FaqItem question="Why doesn't Claude Code list fast and smart in its model picker?">
Claude Code's gateway model discovery keeps only IDs that contain `claude` or `anthropic`, according to the [Claude Code docs](https://code.claude.com/docs/en/llm-gateway-protocol#model-discovery). Start a session with `claude --model fast`, or map one of Claude Code's model rows to an alias with `modelOverrides`.
</FaqItem>

</Faq>

## Next steps

- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions) covers the proxy keys, the other policy hooks, and how to connect more coding agents.
- [Add retries and model fallback to Neon AI Gateway with a proxy](/guides/ai-gateway-proxy-retries-fallback) moves a request to another model when one fails.
- The [model reference](/docs/ai-gateway/models) lists the endpoints for each provider and the gateway's own rate limits.
- [`models.json`](https://neon.com/models.json) has the attributes that rules can match on.

<NeedHelp/>
