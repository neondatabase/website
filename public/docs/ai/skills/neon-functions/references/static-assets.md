# Serving static assets from a Neon Function

A single Function can serve the frontend and API from the same origin. Bundle files that change with the app. Keep large files and independently updated content in Neon Object Storage: link public files directly and private files with short-lived presigned URLs. Stream them through the Function only to check access on every request or control headers, because each open download holds one of the account's [concurrent invocations](https://neon.com/docs/compute/functions/reference/runtime-limits.md#concurrency) (100 by default).

## Bundle the frontend

The default build produces one JavaScript module. It doesn't copy a nearby `public/` directory. For a prebuilt app, build the server and frontend into a clean directory containing only the files you want to deploy.

```text
dist/fn/
  index.mjs
  public/
    index.html
    app.js
    style.css
```

Use the [prebuilt directory setup](native-binaries.md#bundler-none-ship-a-prebuilt-directory) with `source: "./dist/fn"` and `bundler: "none"`. The server and frontend together count toward the [bundle limits](https://neon.com/docs/compute/functions/reference/runtime-limits.md#runtime).

This example `index.mjs` serves three public files and an API route. Map URLs to known files so a request can never select server code or arbitrary paths. For hashed filenames, generate the map from the frontend build manifest and serve those files with `Cache-Control: public, max-age=31536000, immutable`. Stable filenames like these get `no-cache` so a new deploy shows up, but without an `ETag` they download again on every page load, so prefer hashed names for JavaScript and CSS.

```javascript
import { readFile } from "node:fs/promises";

const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
]);

export default async function handler(request) {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { Allow: "GET" } });
  }
  if (pathname === "/api/status") return Response.json({ ok: true });

  const asset = assets.get(pathname);
  if (!asset) return new Response(null, { status: 404 });
  const [file, type] = asset;
  const bytes = await readFile(new URL(`./public/${file}`, import.meta.url));
  return new Response(bytes, {
    headers: { "Content-Type": type, "Cache-Control": "no-cache" },
  });
}
```

For SSR, serve known assets on `GET` and pass every other request unchanged to the framework's server handler, such as `server.fetch(request)`, including `POST` server actions. On a [custom domain](https://neon.com/docs/compute/functions/custom-domains.md), `request.url` keeps the native Neon hostname; read the public one from `x-forwarded-host` for absolute URLs and origin checks. The directory ships as-is, so bundle runtime dependencies into `index.mjs`.

## Stream files from Neon Object Storage

Use the `neon-object-storage` skill to configure the bucket. Install `@aws-sdk/client-s3` and include it in the server build. The SDK reads the branch's injected credentials, region, and endpoint.

For example, add `if (pathname === "/guide.pdf") return serveGuide();` before the asset lookup above. This route deliberately makes one known PDF public.

```javascript
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

const s3 = new S3Client({ forcePathStyle: true });

async function serveGuide() {
  const { Body } = await s3.send(
    new GetObjectCommand({ Bucket: "downloads", Key: "guide.pdf" }),
  );
  if (!Body) return new Response(null, { status: 502 });
  return new Response(Body.transformToWebStream(), {
    headers: { "Content-Type": "application/pdf" },
  });
}
```

Pass the stream directly to the response so memory usage stays bounded as files grow. For private downloads, authenticate the caller and authorize access to the specific object before calling `GetObject`. Set `Cache-Control: private, no-store` for sensitive responses. Serve untrusted uploads as attachments to keep user-supplied HTML or scripts from running on the app's origin.
