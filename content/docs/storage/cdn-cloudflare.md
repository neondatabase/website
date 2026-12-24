---
title: Serve objects through Cloudflare CDN
subtitle: Cache public bucket objects at the edge with a Cloudflare Worker
summary: >-
  Put Cloudflare in front of a public_read Neon Object Storage bucket with a small
  Worker that proxies GET and HEAD requests and caches responses at the edge.
enableTableOfContents: true
updatedOn: '2026-12-22T20:55:26.154Z'
---

Neon Object Storage serves objects from your branch's storage endpoint. To serve them from Cloudflare's edge instead, deploy a small Cloudflare Worker that fetches objects from your bucket and caches them. Repeat requests are answered from the edge without reaching Neon.

A plain DNS `CNAME` from your own domain to the storage endpoint doesn't work, for two reasons. The endpoint's TLS certificate is issued for the storage hostname, and the storage server identifies your branch from the `Host` header, so a request with your own hostname is rejected even if the certificate were valid. The request has to reach the endpoint with the storage hostname intact, which is what the Worker's `fetch()` does.

<Admonition type="important">
This guide covers `public_read` buckets only. Presigned URLs for private buckets carry a unique signature in every URL, so each URL is a separate cache entry and caching them gains you little. Leave private buckets on presigned URLs, or serve them from your own application.
</Admonition>

## Prerequisites

- A Neon project with [Object Storage](/docs/storage/overview) available on your branch, and your branch's S3 endpoint. The **Connect** dialog in the Neon Console shows it as `AWS_ENDPOINT_URL_S3`. See [Get started](/docs/storage/get-started).
- A [Cloudflare account](https://dash.cloudflare.com/sign-up). The free plan is enough for `workers.dev`. A custom domain requires a domain on Cloudflare.
- Node.js and [Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/), the Cloudflare Workers CLI.

## Set up the CDN

<Steps>

## Make the bucket public

Objects are fetched without credentials, so the bucket must have the `public_read` [access level](/docs/storage/buckets#access-levels):

```bash
neon buckets create my-public-bucket --access-level public_read --project-id <project_id>
```

In the Console, choose **Public** under **Visibility** when you create the bucket. A bucket's access level can't be changed after it's created, so to make existing objects public, copy them to a new `public_read` bucket.

## Create the Worker

Create a directory with `wrangler.toml` and `src/index.js`.

```toml
name = "neon-storage-cdn"
main = "src/index.js"
compatibility_date = "2026-10-01"

[vars]
NEON_STORAGE_ORIGIN = "<AWS_ENDPOINT_URL_S3>"
```

Replace `<AWS_ENDPOINT_URL_S3>` with the `AWS_ENDPOINT_URL_S3` value from the **Connect** dialog in the Neon Console.

```js
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    // Append the path to the fixed origin as a string. Resolving it with new URL(path, origin)
    // would let a path like //example.com replace the host. The query string is dropped so it
    // can't be used to bypass the cache.
    const upstream = new URL(env.NEON_STORAGE_ORIGIN).origin + new URL(request.url).pathname;

    // Forward only what is needed for partial and conditional requests.
    // Authorization and cookies are never sent to the origin.
    const headers = new Headers();
    for (const name of ['Range', 'If-None-Match', 'If-Modified-Since']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    const response = await fetch(upstream, {
      method: request.method,
      headers,
      cf: { cacheEverything: true },
    });

    // Remove the origin's request and version IDs (x-request-id and x-amz-* headers).
    // The body is passed through as a stream.
    const responseHeaders = new Headers(response.headers);
    for (const name of [...responseHeaders.keys()]) {
      if (name === 'x-request-id' || name.startsWith('x-amz-')) responseHeaders.delete(name);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  },
};
```

`cacheEverything` makes Cloudflare cache the response regardless of file extension, and it respects the `Cache-Control` header that the origin returns. The Worker forwards `If-None-Match`, so a revalidation request that sends the object's `ETag` gets a `304` from the origin. See [Set Cache-Control when you upload](#set-cache-control-when-you-upload).

## Deploy to workers.dev

```bash
npx wrangler deploy
```

Wrangler prints the Worker URL, `https://neon-storage-cdn.<your-subdomain>.workers.dev`. An object is now available at:

```
https://neon-storage-cdn.<your-subdomain>.workers.dev/my-public-bucket/<object-key>
```

Request it twice and check the `cf-cache-status` response header. The first response is `MISS` and later ones are `HIT`:

```bash
curl -sI https://neon-storage-cdn.<your-subdomain>.workers.dev/my-public-bucket/logo.png | grep -i cf-cache-status
```

## Add a custom domain (optional)

`workers.dev` is intended for testing and personal projects. For production, attach a domain from your Cloudflare account to the Worker by adding a route to `wrangler.toml`, then run `npx wrangler deploy` again:

```toml
[[routes]]
pattern = "cdn.example.com"
custom_domain = true
```

Use your own domain in the URLs that you publish. The Worker's `NEON_STORAGE_ORIGIN` can then change without breaking any link.

## Set Cache-Control when you upload

Cloudflare follows the `Cache-Control` header that Object Storage returns. Object Storage stores the `Cache-Control` value you send with `PutObject` and returns it on `GET` and `HEAD`. It doesn't add one itself.

<CodeTabs labels={["TypeScript", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { PutObjectCommand } from '@aws-sdk/client-s3';

await client.send(
  new PutObjectCommand({
    Bucket: 'my-public-bucket',
    Key: 'logo.png',
    Body: fileBytes,
    ContentType: 'image/png',
    CacheControl: 'public, max-age=31536000, immutable',
  })
);
```

```python shouldWrap
client.put_object(
    Bucket='my-public-bucket',
    Key='logo.png',
    Body=file_bytes,
    ContentType='image/png',
    CacheControl='public, max-age=31536000, immutable',
)
```

```bash shouldWrap
aws s3api put-object \
  --bucket my-public-bucket \
  --key logo.png \
  --body logo.png \
  --content-type image/png \
  --cache-control "public, max-age=31536000, immutable" \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

Without a `Cache-Control` header, Cloudflare applies its own default edge TTL, which is 120 minutes for a `200` response. Responses with `private`, `no-store`, `no-cache`, or `max-age=0` aren't cached.

</Steps>

## Cache invalidation

A cached copy is served until its TTL expires, even if you overwrite or delete the object in your bucket. Choose one of these approaches:

- **Version your keys.** Upload changed content under a new key, such as `logo.v2.png`, and combine it with a long `max-age`. This is the most reliable option and needs no purge.
- **Use a short `max-age`** for objects that change in place.
- **Purge the cache.** Cloudflare caches the URL that the Worker fetches, so purge the storage URL (`<AWS_ENDPOINT_URL_S3>/my-public-bucket/logo.png`) from the zone that the Worker runs on (the storage hostname isn't a zone you own), not the URL that visitors request. See [How the Cache works](https://developers.cloudflare.com/workers/reference/how-the-cache-works/#single-file-purge-assets-cached-by-a-worker) in the Cloudflare docs. Cloudflare documents purging from a zone you own, so if you need to purge, run the Worker on a custom domain. For `workers.dev`, rely on versioned keys or a short `max-age`.

## Range requests

Object Storage returns `206 Partial Content` for a single-range `Range` header, such as `bytes=0-99` or `bytes=-100`, and advertises `Accept-Ranges: bytes`. The Worker forwards `Range`, and Cloudflare can answer range requests from a cached copy of the full object. Object Storage ignores a multi-range request, such as `bytes=0-9,20-29`, and returns the whole object with `200`.

## Caveats

- **Update `NEON_STORAGE_ORIGIN` if the branch changes.** The branch ID is part of the storage hostname. If you recreate or delete the branch, update the variable and run `npx wrangler deploy` again. Publish URLs on your own domain so that public links don't change.
- **Branch reset.** A reset keeps the branch ID and the hostname, so you don't need to update `NEON_STORAGE_ORIGIN`. A reset can change object contents, so cached copies may be stale until the TTL expires or you purge them.
- **Missing objects.** Cloudflare caches a `404` response for 3 minutes by default. Upload an object before you publish its URL.
- **The Worker serves every bucket on the branch.** Anonymous requests to private buckets are rejected by the origin with `403`, including for keys that don't exist, so the Worker never caches a `404` for a private bucket. You can restrict the Worker to one bucket by checking the first path segment.
- **CORS.** The Worker doesn't forward `Origin`, so responses carry no CORS headers. If browsers load these objects from another origin, add `Access-Control-Allow-Origin` to the Worker's response. Forwarding `Origin` also works, because Object Storage returns `Access-Control-Allow-Origin: *` when a request includes it, but then the cached response depends on which origin requested it first.

## Next steps

- [Buckets](/docs/storage/buckets): access levels and bucket branching
- [Objects](/docs/storage/objects): upload, download, and presigned URLs
- [S3 compatibility](/docs/storage/s3-compatibility): supported S3 operations

<NeedHelp/>
