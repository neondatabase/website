# AI Gateway credits, locked models, and 403 errors

The gateway decides per request whether the organization can use a model. Read the reason from the response before you suggest a fix: `body.error?.unavailable_reason ?? body.unavailable_reason`. With the AI SDK, parse `APICallError.responseBody`, because the chat provider drops the reason from the parsed error data.

| `unavailable_reason` | Meaning | Fix |
| --- | --- | --- |
| `paid_plan_required` | The organization has no payment card and no AI Gateway credits | Add a card and buy credits on the **Billing** page (`recovery_url` opens it). Despite the name, Free stays Free. An organization billed through a marketplace can't buy credits: follow the fix on the branch's AI Gateway page |
| `billing_country_required` | The organization needs a billing address | An admin enters it on the **Billing** page. On Free without a card, use **Billing > AI Gateway credits > Add a card**. Trial, sponsored, and marketplace-billed organizations contact Neon Support with their organization ID |
| `region_restricted` | The model isn't available in the billing country | Offer another enabled model that fits the request. More credits don't help |

- **Which models work:** a model that's missing from `GET /v1/models`, or listed with `enabled: false`, can't be called. The branch's AI Gateway page in the Neon Console (`https://console.neon.tech/app/projects/<project-id>/branches/<branch-id>/ai-gateway`) lists locked models under **Some models are restricted**, each with its fix.
- **A model from https://neon.com/models.json is missing:** the organization may have no billing address. Calling the model returns a `403` whose `recovery_url` opens the fix.
- **The variables are missing:** with `aiGateway` in `neon.ts`, `neon deploy`, `link`, and `checkout` write them. Without a `neon.ts`, those pulls skip them, so run `neon env pull`.

Docs: https://neon.com/docs/ai-gateway/troubleshooting.md and https://neon.com/docs/ai-gateway/prepaid-credits.md
