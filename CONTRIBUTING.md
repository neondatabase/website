# Contributing to the Neon website

This repo is the source for [neon.com](https://neon.com): the documentation, guides, PostgreSQL tutorial, changelog, blog, and marketing pages.

## Fix or add docs

Most contributions are docs changes in `content/`. Read these first:

- [Contribution guide](https://neon.com/docs/community/contribution-guide): how docs are organized and how to open a docs PR
- [Style guide](https://neon.com/docs/community/style-guide): voice and writing rules
- [Component guide](https://neon.com/docs/community/component-guide): the MDX components you can use

For a small fix, you can edit a page in the GitHub web editor and open a PR. For anything larger, work locally.

## Work locally

You need Node.js 22 or later (see `.nvmrc`) and npm.

```bash
git clone git@github.com:neondatabase/website.git
cd website
npm install
cp .env.example .env
npm run dev
```

The site runs at <http://localhost:3000>. `README.md` has more on running and building the site.

`npm install` also installs the Git hooks:

- **pre-commit:** formats staged files and stamps `updatedOn` on changed docs pages. Don't set `updatedOn` by hand.
- **commit-msg:** checks that the message follows conventional commits, for example `docs: fix the connection example`. Body lines must be 100 characters or fewer.
- **pre-push:** runs the unit tests.

If you work in a Git worktree, run `npm ci --prefer-offline` in it before your first commit.

## Open a pull request

1. Create a branch from `main`.
2. Make your change. For code changes, run `npm run fix:js` before you commit.
3. Push and open a PR against `main`.
4. Check the PR checks. Most PRs also get a Vercel preview deployment, linked from the PR, so you can review your change on the real site.

Some checks run only when the PR touches certain files. [CI checks and scheduled jobs](docs/maintainers/ci-and-scheduled-jobs.md) lists each check, how to run it locally, and how to fix a failure.

## Generated files

Some files are generated from other sources, such as the API spec, the Neon CLI, and the agent skills repos. Don't edit them by hand: your change is overwritten, and some checks fail. [Build pipeline](docs/maintainers/build-pipeline.md#generated-files) lists them, and [Keeping content current](docs/maintainers/keeping-content-current.md) explains how to regenerate each one.

## More for maintainers

[`docs/maintainers/`](docs/maintainers/README.md) covers the build pipeline, refresh commands, CI checks, scheduled jobs, and troubleshooting.
