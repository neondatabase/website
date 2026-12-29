---
title: Build your Python backend on Neon
description: >-
  Neon Functions now supports Python. Bring your favorite frameworks and
  libraries, from FastAPI and Django to Pydantic AI and pandas
excerpt: >-
  You can now deploy Python applications to Neon Functions. Python 3.14 joins
  Node.js as a native runtime, so you can build your entire backend in Python or
  mix and match JavaScript, TypeScript, and Python in the same Neon project.
date: '2026-12-21T12:00:00'
category: product
categories:
  - product
authors:
  - sam-willis
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/cover.jpg
  alt: 'Build your Python backend on Neon: a Python logo next to a terminal running neon functions new python, neon deploy, and neon functions get python'
isFeatured: true
seo:
  title: Neon Functions now supports Python - Neon
  description: >-
    Deploy Python 3.14 apps to Neon Functions: FastAPI, Django, and other ASGI
    frameworks run next to your Postgres database, from a template or the CLI.
  keywords: []
  noindex: false
  ogTitle: Build your Python backend on Neon
  ogDescription: >-
    Deploy Python 3.14 apps to Neon Functions: FastAPI, Django, and other ASGI
    frameworks run next to your Postgres database, from a template or the CLI.
  image: https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/social.jpg
---

![Build your Python backend on Neon: a Python logo next to a terminal running neon functions new python, neon deploy, and neon functions get python](https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/cover.jpg)

You can now deploy Python applications to [Neon Functions](https://neon.com/functions). [Python 3.14](https://neon.com/docs/compute/functions/python) joins Node.js as a native runtime, so you can build your entire backend in Python or mix and match JavaScript, TypeScript, and Python in the same Neon project.

Start with our [FastAPI starter template](https://neon.com/functions/templates/python), or bring an existing Python app and deploy it with the [Neon CLI](https://neon.com/docs/compute/functions/python#add-a-python-function). Either way, your code runs on the same branch and in the same region as your Postgres database.

## Opening up the Python ecosystem

[Neon Functions](https://neon.com/functions) is where you run your backend logic on Neon. You can use it to serve an API, run an AI agent, handle webhooks, or process files as they land in [Object Storage](https://neon.com/docs/storage/overview). It's serverless, and it branches with the rest of your backend.

Until now, you could write that logic in JavaScript or TypeScript. If the library you needed was only available in Python, you had to run that part of your app somewhere else.

That comes up a lot in AI and data-heavy applications. Maybe you've built an agent with [Pydantic AI](https://ai.pydantic.dev/) that calls tools and returns structured results. Or you've spent a few weeks getting a sales forecast just right in a Python notebook. Now you can put that code behind an API on Neon.

We think this will be especially useful for you if:

- **You're building AI applications and agents.** Use Python agent frameworks, document processing libraries, and model SDKs alongside your application data. You can call models through [AI Gateway](https://neon.com/ai-gateway) and stream the results back to your users.
- **You're already building your backend in Python.** Deploy your FastAPI or Django app alongside your Postgres database without managing a separate compute service.
- **You're building your backend in JavaScript or TypeScript.** Reach for Python when it's the right tool for a particular job, without rewriting the rest of your backend or adding another infrastructure provider.

### Python and TypeScript on the same branch

Take that last example. Imagine you're building an e-commerce app. Your frontend and API are written in TypeScript, and your orders live in Postgres.

You've written a Python script using pandas and SciPy to flag products whose sales look unusual. You've tested it in a notebook, and now you want to turn it into a feature in your app.

Put that same analysis behind a FastAPI endpoint and deploy it alongside your TypeScript API. You [choose a runtime per function](https://neon.com/docs/compute/functions/python#function-fields), and both functions get the same branch's `DATABASE_URL` automatically.

<figure>
<video autoPlay muted loop playsInline width="708" height="539" aria-label="Python and TypeScript functions connect to the same Neon preview branch">
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/python-typescript-branches.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/python-typescript-branches.mp4" type="video/mp4" />
</video>
<figcaption className="wp-element-caption"><em><a href="https://neon.com/docs/compute/functions/overview">Functions branch with your database</a>. Create a preview branch to try a different anomaly detection algorithm and see which products it flags against a copy of your production data.</em></figcaption>
</figure>

Say your script flags a spike in rain jacket sales every fall. On the [preview branch](https://neon.com/docs/introduction/branching), you can try an algorithm that accounts for seasonality. Run it against the same orders and compare which products each version flags. Your production API keeps using the original algorithm.

You can also use [Function Triggers](https://neon.com/docs/compute/functions/triggers/overview) to run the analysis on a schedule or process a new dataset whenever someone uploads a file to Object Storage.

The same things that make Neon Functions useful for JavaScript and TypeScript apps carry over to Python:

- **Close to your data.** Functions run [in the same region as your database](https://neon.com/blog/neon-functions-backend-logic-next-to-your-data), so your queries don't have to travel across regions.
- **Integrated with your backend.** Neon [automatically provides credentials](https://neon.com/docs/compute/functions/environment-variables) for your branch's database and for Object Storage and AI Gateway when enabled.
- **Long-running and streaming.** Your function can keep a connection open while an [AI agent calls tools](https://neon.com/docs/compute/functions/agents), queries your database, and [streams its response](https://neon.com/docs/compute/functions/websockets) back to the user.
- **Serverless and branchable.** [Each branch runs its own deployment](https://neon.com/docs/compute/functions/overview#about-neon-functions) against its own data, without servers for you to manage.

## Deploying your first Python function

A Python function on Neon is a standard [ASGI](https://asgi.readthedocs.io/) application in a [uv](https://docs.astral.sh/uv/) project. That means you can use [familiar frameworks](https://neon.com/docs/compute/functions/python#supported-frameworks) like [FastAPI](https://fastapi.tiangolo.com/), [Django](https://www.djangoproject.com/), [Starlette](https://starlette.dev/), [Litestar](https://litestar.dev/), and [Quart](https://quart.palletsprojects.com/). You can also run [Flask](https://flask.palletsprojects.com/) with a [WSGI-to-ASGI adapter](https://neon.com/docs/compute/functions/python#run-a-flask-app).

You keep your framework's routes, middleware, and dependencies. There's no Neon-specific handler to write.

### Starting from a template

Install the latest [Neon CLI](https://neon.com/docs/cli/install) and [uv](https://docs.astral.sh/uv/). From a directory [linked to a Neon project](https://neon.com/docs/cli/link) in a [supported region](https://neon.com/docs/compute/functions/overview#about-neon-functions), run:

```bash
neon functions add python --template python
neon deploy
neon functions get python
```

The first command copies the [FastAPI starter](https://github.com/neondatabase/examples/tree/main/registry/python) into `functions/python/`, asks to lock its dependencies with uv, and registers the app in `neon.ts`. The second deploys it to your branch. Open the function URL from the last command in your browser. A GET request to / returns:

```json
{ "message": "Hello from Neon Functions!" }
```

The starter also has a `POST /greetings` route that validates the request body. Send it `{"name": "Sam"}` and you'll get `{"message": "Hello, Sam!"}`. You can edit both routes in `main.py`.

### Bringing an existing Python application

If your uv project lives in `./api` and has a `pyproject.toml` and `uv.lock`, run:

```bash
neon functions add api --source ./api
neon deploy
```

The CLI inspects your project and asks you to confirm [four things](https://neon.com/docs/compute/functions/python#function-fields): the runtime, the framework, the entrypoint, and a build command. For a FastAPI app called `app` in `main.py`, the CLI prefills `main:app`. You can leave the build command blank if you don't need one.

When you deploy, the CLI [packages the dependencies in your lockfile](https://neon.com/docs/compute/functions/python#how-the-cli-packages-a-python-function) for Linux ARM64. For local development, use your framework's usual server.

### Building with a coding agent

Both the [Neon CLI](https://neon.com/docs/cli) and the [Neon MCP Server](https://neon.com/docs/ai/neon-mcp-server) support Python functions. Your coding agent can use the CLI to start from a working [Function Template](https://neon.com/docs/compute/functions/templates) and package your dependencies. Through MCP, it can inspect the schema of your orders table, create a preview branch, and check the results against that branch's data.

For example, you could ask your coding agent:

```text filename="Prompt your agent" shouldWrap
Add a Python function to my Neon project using the FastAPI starter. Read the last 30 days of orders from Postgres and use pandas to calculate daily revenue and a seven-day rolling average. Include days with no orders. Add tests, deploy to a preview branch, and show me the results.
```

## What you can build: Weather Almanac

With the help of a coding agent, we built [Weather Almanac](https://br-gentle-art-boggbkkf-weather.compute.c-11.us-east-2.aws.neon.tech/) in about an hour. It answers a surprisingly difficult question: _Is this weather normal?_

Pick a city and a week. The app compares the weather that week with the same dates over the previous ten years. It calculates how unusual the temperature and rainfall were, draws the charts, and gives you an AI-generated briefing explaining the results.

<figure>
<video autoPlay muted loop playsInline width="708" height="396" aria-label="Weather Almanac compares a selected week with ten years of historical weather data">
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/weather-python-app.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/weather-python-app.mp4" type="video/mp4" />
</video>
<figcaption className="wp-element-caption"><em>A Weather Almanac report: temperature and rainfall for one week, ranked against ten years of history, with an AI-generated briefing that explains the numbers.</em></figcaption>
</figure>

The entire Django app runs in a single Python function on Neon, including the statistical analysis, chart generation, and AI briefing.

### How it works

Weather Almanac uses four parts of the Neon backend:

- [Functions](https://neon.com/functions) runs the Django application and its Python dependencies.
- [Lakebase Postgres](https://neon.com/lakebase) stores reports, sessions, and cached results.
- [Object Storage](https://neon.com/object-storage) stores the original weather datasets, generated charts, and downloadable files.
- [AI Gateway](https://neon.com/ai-gateway) provides access to the models that generate weather briefings.

We [configured the Django app](https://github.com/samwillis/weather-almanac/blob/main/neon.ts), a private `weather-reports` bucket, and AI Gateway in the same `neon.ts` file. The function loads Django's existing ASGI entrypoint, `weather.asgi:application`.

<figure>
<video autoPlay muted loop playsInline width="708" height="334" aria-label="Weather Almanac connects Django on Neon Functions to Lakebase Postgres, Object Storage, and AI Gateway">
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/weather-almanac-django.webm" type="video/webm" />
<source src="https://cdn.neonapi.io/public/images/pages/blog/build-your-python-backend-on-neon/weather-almanac-django.mp4" type="video/mp4" />
</video>
<figcaption className="wp-element-caption"><em>Weather Almanac runs Django in a single Python function, with Lakebase Postgres for reports and cached results, Object Storage for datasets and charts, and AI Gateway for briefings.</em></figcaption>
</figure>

When you request a report, Django first checks [Lakebase Postgres](https://neon.com/lakebase) for a cached copy. If two people request the same new report at once, a Postgres [advisory lock](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS) keeps the app from doing the work twice.

For a new report, Django fetches weather data from [Open-Meteo](https://open-meteo.com/).

### Where Python comes in

Calculating a week's average temperature is straightforward. Figuring out whether it was unusually warm takes a little more work. You need to compare the same calendar dates across years, account for leap years, and decide what to do if a day's readings are missing.

Python has libraries for exactly this kind of work:

- [pandas](https://pandas.pydata.org/) aligns calendar dates across years and checks for missing readings.
- [NumPy](https://numpy.org/) calculates averages, cumulative rainfall, and historical percentile ranges.
- [SciPy](https://scipy.org/) calculates temperature rankings, confidence intervals, and statistical trends.
- [Matplotlib](https://matplotlib.org/) renders the results into charts that the app displays in the browser.

These are the same libraries you might use to explore a dataset in a [Jupyter](https://jupyter.org/) notebook. Here, they're running as part of a web app, generating a new [analysis](https://github.com/samwillis/weather-almanac/blob/main/weather/analysis.py) every time someone requests a report that hasn't been cached.

Django saves the results in Postgres and uses the Python library [`boto3`](https://boto3.amazonaws.com/v1/documentation/api/latest/index.html) to write the datasets and charts to a private [Object Storage](https://neon.com/docs/storage/overview) bucket.

### Adding AI to the analysis

Once the calculations are complete, you can ask Weather Almanac to explain what they mean. The app uses the [OpenAI Python SDK](https://github.com/openai/openai-python) to send the calculated statistics to a model through [AI Gateway](https://neon.com/docs/ai-gateway/overview). Django then [streams the explanation](https://github.com/samwillis/weather-almanac/blob/main/weather/streaming.py) to your browser as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events).

Python handles the math. The model explains the results in plain English. Django caches the completed briefing in Postgres, so you can reopen a saved report without rerunning the analysis or calling the model again.

You could use the same approach for a financial report or a product analytics dashboard. In our e-commerce example, Python could flag unusual sales and a model could summarize what changed for the team reviewing the report.

[Explore the Weather Almanac source code on GitHub](https://github.com/samwillis/weather-almanac).

## Get started

Start with the [FastAPI starter template](https://neon.com/functions/templates/python) or follow the [Python Functions guide](https://neon.com/docs/compute/functions/python) to deploy an existing app.
