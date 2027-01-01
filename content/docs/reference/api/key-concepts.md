---
title: Neon API key concepts
subtitle: Asynchronous operations, rate limits, and pagination.
summary: >-
  Understand asynchronous operations, rate limits, pagination, API constraints,
  and HTTP 403 Cloudflare challenges before building automation with the Neon
  API.
enableTableOfContents: true
updatedOn: '2026-12-19T12:53:16.885Z'
redirectFrom:
  - /docs/reference/api-rate-limiting
---

Review these API behavior notes before you build scripts, CI/CD workflows, or control-plane integrations on top of Neon.

## Asynchronous operations

Many Neon API operations, including creating branches and starting computes, are asynchronous. The API response includes an `operations` array with status information:

```json
"operations": [
  {
    "id": "22acbb37-209b-4b90-a39c-8460090e1329",
    "action": "create_branch",
    "status": "running"
  }
]
```

Status values include `scheduling`, `running`, `finished`, `failed`, `cancelling`, `cancelled`, and `skipped`.

When building automation, poll the operation status before proceeding with dependent requests:

```bash
curl 'https://console.neon.tech/api/v2/projects/{project_id}/operations/{operation_id}' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

For details, see [Poll operation status](/docs/manage/operations#poll-operation-status).

## Rate limiting

The Neon API has these rate limits:

- 700 requests per minute, or approximately 11 per second
- 40 requests per second burst limit per route
- 10 requests per second for organization API key creation (`POST /organizations/{org_id}/api_keys`)

Exceeding these limits returns `HTTP 429 Too Many Requests`. Use retry logic with exponential backoff in your applications.

## Pagination

Some list endpoints support cursor-based pagination. Include `limit` and `cursor` parameters:

```bash
# First request with limit
curl 'https://console.neon.tech/api/v2/projects?limit=10' \
  -H "Authorization: Bearer $NEON_API_KEY"

# Subsequent request with cursor from the previous response
curl 'https://console.neon.tech/api/v2/projects?limit=10&cursor=...' \
  -H "Authorization: Bearer $NEON_API_KEY"
```

For `GET /projects`, every response includes `pagination.cursor`, even after the last page, so a cursor in the response doesn't mean there are more projects. Once you've read every project, the next request returns an empty `projects` array and the same cursor you sent. Stop paging when `projects` is empty or has fewer items than `limit`.

## API constraints and limits

These constraints apply when building automation with the Neon API:

- You can't delete a project's root or default branch.
- You can't delete a branch that has child branches. Delete all children first.
- Creating a new role may drop existing connections to the active compute endpoint.
- A branch can have only one `read_write` endpoint but multiple `read_only` endpoints.
- Neon limits overlapping operations on a project. Requests that try to schedule new work while conflicting operations are still running return `423 Locked`. Retry with exponential backoff, or poll for completion first. See [Handle concurrent operation errors](/docs/manage/operations#handle-concurrent-operation-errors).
- Operations older than 6 months may be removed from Neon's systems.

## HTTP 403 Cloudflare challenges

Requests to `https://console.neon.tech/api/v2/*` can return HTTP `403` with a `cf-mitigated: challenge` response header and an HTML body instead of JSON. This affects calls from the Neon API, the [Neon CLI](/docs/cli) (`neon` or `neonctl`), `neon deploy`, and Neon SDKs.

Cloudflare security rules in front of `console.neon.tech` run before API authentication and can challenge traffic from some hosting or datacenter IP ranges, VPNs, or regional networks. Because Cloudflare challenges trigger before authentication, changing your API key or `Authorization` header won't bypass a challenge page. Direct Postgres connections to `*.aws.neon.tech` don't pass through Cloudflare and aren't affected.

To diagnose and work around a Cloudflare `403`:

1. **Test from another network.** Run a request with your VPN disabled or from a different network to confirm your API key works:

   ```bash
   curl -i -sS -H "Authorization: Bearer $NEON_API_KEY" \
     https://console.neon.tech/api/v2/auth
   ```

   If one network returns HTTP `403` with `cf-mitigated: challenge` and another returns HTTP `200`, the block is on the egress network rather than your API key.

2. **Check your egress network.** Inspect the ASN and region for the affected host:

   ```bash
   curl -s https://ipinfo.io/json
   ```

3. **Route API and CLI traffic through a different egress IP.** The Neon CLI honors the `HTTPS_PROXY`, `HTTP_PROXY`, and `NO_PROXY` environment variables (and their lowercase variants `https_proxy`, `http_proxy`, and `no_proxy`) for API requests, including `neon deploy`:

   ```bash
   HTTPS_PROXY=http://proxy.example.com:8080 neon me
   ```

   In CI or server environments, you can also run deployment and API jobs from another cloud region or runner network.

4. **Collect headers before asking for help.** If you need assistance through [Neon Support](/docs/introduction/support) or the [Neon Discord](https://neon.com/discord), include the `cf-ray` response header from the `403` response along with your egress ASN and region.
