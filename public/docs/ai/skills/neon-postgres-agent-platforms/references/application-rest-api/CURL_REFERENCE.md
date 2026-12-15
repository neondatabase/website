# Application REST API: curl reference

These `**curl**` examples are for an **application’s own HTTP API** (your product server), **not** Neon’s Management API. Route shapes mirror a common **Next.js App Router** layout (`src/app/api/.../route.ts`) so you can map URLs to handlers in your codebase. See **[COMPOUND_CHECKPOINTS_FOR_AGENT_PLATFORMS.md](../COMPOUND_CHECKPOINTS_FOR_AGENT_PLATFORMS.md)** for what a platform-owned checkpoint should bind together beyond a Neon branch id.

Use a disposable development environment. The script creates a project, creates a checkpoint and requests a restore through your app. For Neon control-plane operations see the [Management API samples](../MANAGEMENT_API_SAMPLES.md).

## Auth

Use your app's own test authentication for these routes. Keep `NEON_API_KEY` in the control plane.

## Example handler paths (adjust for your app)


| Method | Path                                      | Example source file                                       |
| ------ | ----------------------------------------- | --------------------------------------------------------- |
| `GET`  | `/api/v1/models`                          | `src/app/api/v1/models/route.ts`                          |
| `POST` | `/api/v1/projects`                        | `src/app/api/v1/projects/route.ts`                        |
| `GET`  | `/api/v1/projects/{projectId}/versions`   | `src/app/api/v1/projects/[projectId]/versions/route.ts`   |
| `POST` | `/api/v1/projects/{projectId}/checkpoint` | `src/app/api/v1/projects/[projectId]/checkpoint/route.ts` |
| `POST` | `/api/v1/projects/{projectId}/versions`   | Same `versions/route.ts` (`POST` restores a version)      |


There is **no** dedicated `/health` route in this illustration; add one in your app if you need probes, or treat `**GET /api/v1/models`** as an authenticated liveness check against your stack.

## Run

From this reference's directory, after reviewing the [script](curl-examples.sh):

```bash
bash curl-examples.sh
```

Set `APP_BASE_URL` (default `http://localhost:3000`), `APP_PROJECT_ID` and `APP_VERSION_ID` for your test app. The script uses the supplied project and version IDs for the restore.