---
title: Python functions
subtitle: Run a FastAPI, Django, or other ASGI app as a Neon Function on Python 3.14.
summary: >-
  Deploy a Python ASGI app (FastAPI, Starlette, Litestar, Quart, or Django) as a Neon
  Function. Declare it in neon.ts with runtime python314, and the Neon CLI packages your
  uv project for the runtime and deploys it next to your Postgres data.
enableTableOfContents: true
isDraft: true
updatedOn: '2026-12-14T15:45:41.410Z'
---

A Python function is an [ASGI](https://asgi.readthedocs.io) app in a [uv](https://docs.astral.sh/uv/) project. It runs on Python 3.14 on the same platform as Node.js functions, at the same branch-specific URLs, with `DATABASE_URL` and the other [Neon variables](/docs/compute/functions/environment-variables) injected, and you can invoke it on a schedule with [Function Triggers](/docs/compute/functions/triggers/overview).

<Admonition type="note" title="Availability">
Python functions are available to accounts they're enabled for. A deploy from an account without access fails with `Python functions are not enabled for this account`.
</Admonition>

## Requirements

- A uv project: a directory with a `pyproject.toml` and a `uv.lock`. The lock can be in the directory or at the root of its uv workspace.
- An ASGI app object, such as `app = FastAPI()`.
- The [Neon CLI](/docs/cli) and a project in a [Functions region](/docs/compute/functions/overview#about-neon-functions).

You need [uv](https://docs.astral.sh/uv/getting-started/installation/) to create and update `uv.lock` (`uv lock`). The CLI never writes the lock for you. To read and package your project, the CLI uses its own pinned uv and Python 3.14, which it downloads into its cache the first time. To use a uv you installed instead, set `NEON_UV` to its path. It must be the exact uv version the CLI pins, or the CLI stops and names that version.

You don't need Node.js packages. When no installed `@neon/config` is found, the CLI loads `neon.ts` with its own copy of the package, so a repository with only Python functions needs no `npm install`.

### Supported frameworks

The runtime runs any ASGI 3 app. When you add a function, the CLI recognizes FastAPI, Starlette, Litestar, Quart, Django, and Flask apps.

- **Django:** use the ASGI handler from `asgi.py`, not `wsgi.py`. The CLI proposes `python manage.py collectstatic --noinput` as the build command, which needs `STATIC_ROOT` set in your settings. The command collects the files into the bundle; serving them is up to your app.
- **Flask:** Flask is a WSGI framework, so wrap the app with [a2wsgi](https://pypi.org/project/a2wsgi/). See [Run a Flask app](#run-a-flask-app).

## Add a Python function

From the root of your repository, point `neon functions add` at the project directory:

```bash
neon functions add api --source ./api
```

The CLI reads the project once, without running any of it, and looks for the ASGI app in this order:

1. `entrypoint` under `[tool.fastapi]` in `pyproject.toml`.
2. A Django project's `asgi.py`, next to the settings module that `manage.py` sets.
3. The first of `main.py`, `app.py`, `api.py`, `app/main.py`, `app/app.py`, and `app/api.py`.

It also finds the framework that creates the app. It then asks you to confirm the runtime, the framework, the entrypoint, and a build command. It writes what you confirm to `neon.ts` (creating the file if needed):

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  functions: {
    api: {
      name: 'API',
      source: './api',
      runtime: 'python314',
      entrypoint: 'main:app',
    },
  },
});
```

Pass `-y` to accept what the CLI found, or answer the questions with `--runtime`, `--entrypoint`, `--framework`, and `--build` (or `--no-build`). `neon functions add` makes no API calls and needs no Neon account.

If the directory has no `uv.lock` yet, the CLI reminds you to run `uv lock` before you deploy.

### Function fields

| Field        | Description                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| `runtime`    | `"python314"` for a Python function. Without it, a function is a Node.js function.                                  |
| `entrypoint` | The ASGI app as `module:attr`, such as `"main:app"` or `"mysite.asgi:application"`. Required for a Python function. |
| `build`      | Optional. A shell command the CLI runs before packaging, such as `"python manage.py collectstatic --noinput"`.      |

A Python function can't set `bundler` or `externalPackages`, and `entrypoint` and `build` are only valid with `runtime: "python314"`. A function's runtime can't change after its first deployment. To move a function to another language, deploy it under a new slug.

## Deploy

Deploy everything in `neon.ts`:

```bash
neon deploy
```

Or deploy one function:

```bash
neon functions deploy api
```

`neon functions deploy` takes `--src`, `--runtime`, `--entrypoint`, and `--build`, and each one defaults to the function's declaration in `neon.ts`. Without a declaration, the runtime defaults to `nodejs24`, so pass `--runtime python314` and `--entrypoint` when you deploy a Python function that isn't in `neon.ts`:

```bash
neon functions deploy api --src ./api --runtime python314 --entrypoint main:app
```

If `neon.ts` doesn't declare the function and you leave out `--runtime`, the CLI treats the directory as a Node.js function and fails with `No entry file found`. `--no-bundle` doesn't apply to Python functions.

Once deployed, call it like any other function. See [Invoke](/docs/compute/functions/get-started#invoke).

### How the CLI packages a Python function

For each Python function, the CLI:

1. Copies the function's directory to a staging area. The copy leaves out files your git ignores, `.env` and `.env.*` files, `.git`, `.venv`, `__pycache__`, and `node_modules`, and `neon.ts` and `.neon` at the top. Your directory is never written to.
2. Runs the `build` command, if any, in the copy.
3. Installs the dependencies pinned in `uv.lock` for Linux arm64 and Python 3.14, without dev dependencies. The install fails if `uv.lock` is out of date with `pyproject.toml`.
4. Checks that the entrypoint's module is in the bundle, then compiles bytecode.
5. Checks compiled code against the system libraries the runtime provides.
6. Zips the result and uploads it.

### Dependencies with compiled code

The runtime is Linux on arm64. Every dependency must be pure Python or ship a manylinux wheel for arm64 (`aarch64`). A package that only publishes a source distribution with compiled code can't be built for the runtime on your machine, so the deploy fails and names it.

If a dependency links a system library the runtime doesn't provide, the deploy also fails and names it. For OpenCV, use `opencv-python-headless` instead of `opencv-python`.

### Bundle limits

| Limit             | Value   |
| ----------------- | ------- |
| Compressed size   | 256 MiB |
| Uncompressed size | 1 GiB   |
| Files             | 65,534  |

The CLI refuses a bundle over a limit before uploading it and names its largest packages.

## Write your app

### Read environment variables

Neon injects the [Neon variables](/docs/compute/functions/environment-variables) for your branch's services, such as `DATABASE_URL`, and your own variables into the process environment. Read them from `os.environ`:

```python
import os

database_url = os.environ["DATABASE_URL"]
```

The typed `parseEnv` helper from `@neon/env` is for Node.js only.

### Connect to Postgres

Open a connection pool once, in the app's lifespan, and reuse it across requests. This example uses [psycopg](https://www.psycopg.org/psycopg3/) with its pool:

```bash
uv add "psycopg[binary,pool]"
```

```python filename="main.py"
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from psycopg_pool import AsyncConnectionPool

pool = AsyncConnectionPool(os.environ["DATABASE_URL"], max_size=5, open=False)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await pool.open()
    yield
    await pool.close()


app = FastAPI(lifespan=lifespan)


@app.get("/")
async def root():
    async with pool.connection() as conn:
        cur = await conn.execute("SELECT now()")
        (now,) = await cur.fetchone()
    return {"now": str(now)}
```

### Startup and shutdown

The runtime runs the ASGI lifespan protocol the way uvicorn does by default. Startup runs before the function serves its first request. Shutdown runs when the platform stops the function, so put cleanup in the lifespan instead of a signal handler. If the app doesn't support lifespan (Django's ASGI handler doesn't), it runs without it.

### Work after the response

The platform can stop a function once its response has been sent. FastAPI and Starlette `BackgroundTasks` are kept alive automatically:

```python
from fastapi import BackgroundTasks


@app.post("/signup")
async def signup(background: BackgroundTasks):
    background.add_task(send_welcome_email)
    return {"ok": True}
```

For other work, such as a coroutine you start and don't await, register it with `wait_until` from the [`neon-functions`](https://pypi.org/project/neon-functions/) package:

```bash
uv add neon-functions
```

```python
from neon_functions import wait_until


@app.post("/notify")
async def notify():
    wait_until(send_email())  # keeps running after the response
    return {"queued": True}
```

`wait_until` accepts a coroutine, a task, or a future, and returns immediately. Call it while a request is being handled, from an `async def` endpoint or a task it started. Work registered this way has the same 15-minute budget as [`waitUntil`](/docs/compute/functions/reference/runtime-limits#timeouts) in Node.js. Off Neon (uvicorn, your tests), `wait_until` schedules the work on the running event loop, so the same code works locally.

Avoid blocking calls, such as a synchronous HTTP or SMTP client, inside `async` background work. They block the event loop, and the response waits until they finish.

### WebSockets and streaming

ASGI WebSocket endpoints and streaming responses, such as server-sent events with `StreamingResponse`, work in Python functions. Connections stay open while data flows; see [Timeouts](/docs/compute/functions/reference/runtime-limits#timeouts) for the heartbeat limit.

In FastAPI and Starlette, `receive_text()` raises `WebSocketDisconnect` when the client closes the connection. Catch it, or each closed connection logs a `user_handler_error` traceback at `ERROR`:

```python
from fastapi import WebSocket, WebSocketDisconnect


@app.websocket("/ws")
async def ws(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            msg = await websocket.receive_text()
            await websocket.send_text(f"echo: {msg}")
    except WebSocketDisconnect:
        pass
```

### Logs

Output to stdout and stderr appears in the function's [logs](/docs/compute/functions/logs). Read them in the Console or with `neon logs query`:

```bash
neon logs query --source function --service-name neon-function/api --since 1h
```

Unlike in Node.js functions, writes straight to stdout and stderr aren't discarded. Records written with the `logging` module keep their level: `DEBUG`, `INFO`, `WARNING` (shown as `WARN`), and `ERROR` or `CRITICAL` (shown as `ERROR`). Other output to stdout, such as `print()`, is logged as `INFO`, and other output to stderr as `ERROR`. Python's `logging` drops `DEBUG` and `INFO` records unless you configure it, for example with `logging.basicConfig(level=logging.INFO)`.

Each time the app starts, the platform logs an `app loaded` line with the framework it found and how long the interpreter start, imports, and lifespan startup took:

```text
app loaded: main:app, framework fastapi (loaded: fastapi, starlette), Python 3.14.4, interpreter start 299 ms, import 1102 ms, lifespan startup 1 ms
```

If the app fails to load, requests return `502` with `function_load_failed` and the reason in the response body.

### Run a Flask app

The runtime only loads ASGI apps. The CLI warns when you add a Flask app, and if you deploy one anyway, the deploy completes but every request fails with `502` and `function_load_failed`. Wrap a Flask app with a2wsgi and point the entrypoint at the wrapped app:

```bash
uv add a2wsgi
```

```python filename="main.py"
from a2wsgi import WSGIMiddleware
from flask import Flask

flask_app = Flask(__name__)


@flask_app.get("/")
def hello():
    return "Hello from Flask"


app = WSGIMiddleware(flask_app)
```

## Limitations

- `neon dev` doesn't run Python functions. It skips them with a warning and serves your Node.js functions. Run the app locally with your framework's usual server, and deploy to a branch to test it on Neon.
- A project whose version comes from version control (setuptools-scm, hatch-vcs) can't be packaged yet.
- A function's runtime is fixed after its first deployment.

<NeedHelp/>
