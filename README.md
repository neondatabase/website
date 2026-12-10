# Neon website

The source for [neon.com](https://neon.com): marketing pages, documentation, guides, the PostgreSQL tutorial, the blog, and the changelog. Built with Next.js, React, and Tailwind CSS. Content is Markdown and MDX in `content/`.

`AGENTS.md` has the full project reference: tech stack, commands, Git workflow, hooks, frontmatter, and MDX components. To contribute, see `CONTRIBUTING.md`. To keep generated content current or understand a CI check, see [`docs/maintainers/`](./docs/maintainers/README.md).

## Table of contents

- [Getting started](#getting-started)
- [Usage](#usage)
- [Project structure](#project-structure)
- [Component folder structure](#component-folder-structure)
- [Code style](#code-style)
- [Docs](#docs)

## Getting started

You need Node.js 22 or later (see `.nvmrc`) and npm.

1. Clone this repository

```bash
git clone git@github.com:neondatabase/website.git
```

2. Install dependencies

```bash
npm install
```

3. Fill environment variables

```bash
cp .env.example .env
```

4. Check for environment variables

You can find this information on the following internal Neon Notion page: [How to build the Neon website locally](https://www.notion.so/neondatabase/How-to-build-the-Neon-website-locally-b5fc26e020d14b6eb90fdd6f41e29db4#03975baa5bdb436bbd67553da064b541).

## Usage

### Run the website

```bash
npm run dev
```

Open <http://localhost:3000> in your browser. Before the dev server starts, `predev` runs several generators and checks (API reference, icons config, content data checks, and more), and some of them use the network. See "Build Process" in `AGENTS.md`.

### Build the website

```bash
npm run build
```

### Run the built website

```bash
npm run start
```

### Check for broken links

```bash
npm run check:broken-links -- https://neon.com
```

The command can take a while. To check one part of the site, pass a more specific URL, for example `https://neon.com/docs`.

A GitHub Actions workflow (`.github/workflows/linkinator.yml`) also runs this check every Monday at 00:00 UTC. You can find the reports on the "Actions" tab.

## Project structure

```text
├── config — Site configuration data, such as the agent skills sync map
├── content — Markdown and MDX content, see the [Docs](#docs) section
├── public — Static assets, including documentation images in public/docs
├── scripts — Build, generation, and check scripts
├── src
│   ├── app — Next.js App Router routes
│   ├── components
│   │  ├── pages — React components used on a specific page
│   │  └── shared — React components used across the website
│   ├── constants
│   ├── contexts
│   ├── hooks
│   ├── icons
│   ├── images
│   ├── lib
│   ├── scripts — Content processing scripts, such as markdown for LLMs
│   ├── styles
│   ├── utils
│   └── proxy.js — Next.js request proxy
├── tests — Playwright end-to-end tests
├── next.config.js — Next.js configuration
├── postcss.config.js — PostCSS configuration
└── tailwind.config.js — Tailwind CSS configuration
```

## Component Folder Structure

### Each component includes

1. Main JavaScript file
2. Index file

### Each component optionally may include

1. Folder with images and icons
2. Folder with data

Also, each component may include another component that follows all above listed rules.

### Example structure

```bash
component
├── nested-component
│  ├── data
│  │  └── nested-component-lottie-data.json
│  ├── images
│  │  ├── nested-component-image.jpg
│  │  ├── nested-component-inline-svg.inline.svg
│  │  └── nested-component-url-svg.url.svg
│  ├── nested-component.js
│  └── index.js
├── data
│  └── component-lottie-data.json
├── images
│  ├── component-image.jpg
│  ├── component-inline-svg.inline.svg
│  └── component-url-svg.url.svg
├── component.js
└── index.js
```

## Code style

### ESLint

[ESLint](https://eslint.org/) checks code style. The configuration is in `eslint.config.mjs` (flat config with the recommended JavaScript, React, React Hooks, Next.js, jsx-a11y, and import rules, plus `eslint-config-prettier`).

```bash
npm run lint
```

Reports ESLint issues across the project.

```bash
npm run fix:js
```

Fixes ESLint issues and formats JavaScript, CSS, and HTML with Prettier. Run it before you commit code changes. The pre-commit hook also runs ESLint and Prettier on staged files.

### Prettier

[Prettier](https://prettier.io/) formats code and content. The configuration is in `.prettierrc`.

```bash
npm run fix:md
```

Formats all Markdown in `content/`. The pre-commit hook already formats staged Markdown, so you rarely need this.

### VS Code

Install these extensions to apply the same code style in the editor:

- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

To fix ESLint issues on save, add this to your VS Code `settings.json`:

```json
"editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
}
```

To open `settings.json`, open the Command Palette (Cmd+Shift+P) and type "Open settings.json".

To format with Prettier on save, open Settings, search for "Format", set `esbenp.prettier-vscode` as the default formatter, and turn on "Format On Save".

## Docs

The reference for writing docs (frontmatter, MDX components, and code blocks) is [content/docs/README.md](./content/docs/README.md). The writing style guide is [content/docs/community/style-guide.md](./content/docs/community/style-guide.md).
