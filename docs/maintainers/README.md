# Maintainer docs

How the Neon website repo keeps itself up to date: the generators, the build steps, the checks, and the scheduled jobs. These pages live in the repo only; they aren't published on neon.com.

Start with [`CONTRIBUTING.md`](../../CONTRIBUTING.md) if you're opening your first PR. For writing docs content, see the [Contribution guide](https://neon.com/docs/community/contribution-guide) and the [Style guide](https://neon.com/docs/community/style-guide).

| Page                                                     | Read it when you need to                                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Keeping content current](keeping-content-current.md)    | Refresh the CLI reference, API reference, Realtime SDK reference, agent skills, model catalog, or other generated content |
| [Build pipeline](build-pipeline.md)                      | Understand what `npm run dev` and `npm run build` generate, and which generated files you commit                          |
| [CI checks and scheduled jobs](ci-and-scheduled-jobs.md) | Understand a check on your PR, a scheduled job, or an issue a job opened                                                  |
| [Troubleshooting](troubleshooting.md)                    | Fix a failing hook, check, or build warning                                                                               |

Related references in the repo:

- [`AGENTS.md`](../../AGENTS.md): project reference for people and AI agents (stack, commands, frontmatter, MDX components)
- [`content/docs/README.md`](../../content/docs/README.md): docs frontmatter, navigation, and code block options
- [`DEPENDENCY_UPDATES.md`](../../DEPENDENCY_UPDATES.md): updating npm dependencies
- [`scripts/docs-checks/neonctl/README.md`](../../scripts/docs-checks/neonctl/README.md): the CLI reference tooling
- [`scripts/generate-api-ref.md`](../../scripts/generate-api-ref.md): the API reference generator
- [`scripts/generate-realtime-sdk-reference.md`](../../scripts/generate-realtime-sdk-reference.md): the Realtime SDK reference generator
- [`src/scripts/LLMS_PROCESSOR_GUIDE.md`](../../src/scripts/LLMS_PROCESSOR_GUIDE.md): the Markdown versions of pages for agents and LLMs
- [`tests/critical-flows/README.md`](../../tests/critical-flows/README.md): the end-to-end tests
