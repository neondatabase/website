# neonctl docs: validation + generated reference

One committed artifact, `schema.json`, drives three things:

1. **Validation** of every `neonctl`/`neon` CLI example in `content/**/*.md`
   (unknown commands, unknown options, invalid `choices` values fail).
2. **Generated reference sections** on the CLI doc pages
   (`content/docs/cli/*.md`): MDX components `<CliUsage/>`, `<CliOptions/>`,
   `<CliSubcommands/>`, `<CliGlobalOptions/>`, and `<CliCommandIndex/>`
   (defined in `src/components/pages/doc/cli-reference/`) render markdown
   from the schema at build time.
3. **The agent-facing `.md` mirror**: `src/scripts/process-md-for-llms.js`
   expands the same components using the SAME renderer functions, so the
   web page and the mirror cannot disagree.

The schema is parsed from the neonctl TypeScript source (not `--help`
output, which has known per-subcommand bugs) and patched by `overrides.json`
for values the parser can't resolve.

## Dynamically-registered subcommands

Most commands declare subcommands as literal `.command('name', ...)` chains the
parser reads directly. `inspect db` instead registers its 14 leaves in a loop
over `INSPECT_QUERIES` (in `src/utils/inspect_queries.ts`), which is invisible
to a static parse. `dynamic-commands.json` declares which const to enumerate;
`applyDynamicCommands` in `generate-schema.js` reads its keys + describes from
source and injects the leaves (throwing if the const or parent can't be
resolved, so drift fails the refresh loudly).

Verify with `npm run cli-docs -- verify-dynamic`: it cross-checks the schema
leaves against a local `neon <path> --help`. Local/manual (needs the `neon`
binary) and version-gated — it skips if the installed binary doesn't match
`schema.json`'s pin, rather than reporting spurious drift.

## Run

All commands run through a single `cli-docs` dispatcher. Run it with no
subcommand for the full help listing:

```bash
npm run cli-docs                          # print help
npm run cli-docs -- check                 # validation + renderer contract tests
npm run cli-docs -- refresh               # full refresh from the latest GitHub release
npm run cli-docs -- schema --src <path>   # regenerate schema.json from a CLI checkout
npm run cli-docs -- scaffold <name> --group <group-id>   # wire a new command
npm run cli-docs -- preview               # emit fragments to fragments/ (local preview)
npm run cli-docs -- verify-dynamic        # cross-check dynamic subcommands vs local `neon --help`
```

For a local Markdown validation report:

```bash
node scripts/docs-checks/neonctl/validate.js --out /tmp/report.md
```

## Maintenance: when neonctl releases

```bash
npm run cli-docs -- refresh
```

That downloads the latest release tarball, regenerates `schema.json`,
prints added/removed commands and options, and runs the test suite. Review
the diff and commit `schema.json` — pages and the mirror pick it up at the
next build with no page edits. Finding the latest release calls the GitHub
API; set `GITHUB_TOKEN` (for example, `GITHUB_TOKEN=$(gh auth token)`) to
avoid the 60-requests-per-hour anonymous limit. New top-level commands
additionally need a
doc page (`content/docs/cli/<name>.md`), a `navigation.yaml` entry, and a
group mapping in
`src/components/pages/doc/cli-reference/cli-command-index/groups.js` — all
three are enforced by the coverage tests. Scaffold them in one step:

```bash
npm run cli-docs -- scaffold <name> --group <group-id>
```

That adds the group mapping, creates the doc page from a template (seeded
with the command's `describe` text), and inserts the nav entry. Fill in the
page's TODOs, then run `npm run cli-docs -- check`.
Optionally add curated overview copy (description, examples)
in `cli-command-index/meta.js`; without an entry the row falls back to the
schema's describe text and signature. meta.js examples are themselves
validated against the schema by the same test file, so CLI changes that
invalidate curated copy fail the suite instead of shipping.

A passive staleness check on `predev`/`prebuild` warns when `schema.json`
is behind the latest neonctl on npm (fail-silent offline, never breaks a
build).

If the parser can't resolve a description, default, or choices list
(enum-derived values, descriptions missing from the upstream OpenAPI spec,
server-side behavioral defaults), patch it in `overrides.json` — verify
values against the neonctl source or with the docs owner first; a `null`
override deletes a stale key.

## Page conventions (content/docs/cli/)

- Full-path headings with short custom anchors:
  `## neon branches restore (#restore)`; nested leaves use prefixed
  anchors (`### neon vpc endpoint list (#endpoint-list)`) matching the
  links `<CliSubcommands anchorParts="..."/>` emits.
- Options tables are generated; link-rich caveats live as prose below them.
- Example outputs go in ```` ```text ```` / ```` ```json ```` fences, never
  ```` ```bash ```` (the validator parses bash blocks as commands). Short
  outputs (18 lines or fewer) sit inline under the command; long outputs
  and JSON dumps collapse in `<details><summary>Show output</summary>`.
  Never invent output: reuse captured output or ship command-only examples.
- The binary is `neon` everywhere in headings and examples.

## Files

| File                              | Role                                                          |
| --------------------------------- | ------------------------------------------------------------- |
| `schema.json`                     | Committed schema. Canonical, version-pinned, the only refresh artifact. |
| `generate-schema.js`              | Parses neonctl's TS source → `schema.json`.                   |
| `overrides.json`                  | Hand-maintained patches for parser-unresolvable values.       |
| `dynamic-commands.json`           | Declares loop-registered subcommands to enumerate from source (e.g. `inspect db`). |
| `verify-dynamic.js`               | `verify-dynamic`: cross-checks dynamic subcommands vs a matching-version local `neon --help`. |
| `generate-docs.js`                | Markdown renderers shared by components + llms mirror; run directly, it writes `fragments/`. |
| `cli.js`                          | The `npm run cli-docs` dispatcher; routes to the scripts below. |
| `fragments/`                      | Local-only preview dump from `npm run cli-docs -- preview` (gitignored). |
| `refresh.js`                      | `npm run cli-docs -- refresh` implementation.                 |
| `scaffold-command.js`             | `npm run cli-docs -- scaffold` implementation.                |
| `check-staleness.js`              | predev/prebuild version nudge.                                |
| `schema.js`                       | Loads schema; resolves argv to command node + valid options.  |
| `extract-examples.js`             | Scans Markdown for fenced bash blocks and inline backticks.   |
| `validate.js`                     | Extractor + schema → Markdown report (default `~/docs-reviews/neonctl-doc-validation.md`, change with `--out`). CLI entry point. |
| `__tests__/neonctl-docs.test.js`  | Integration test: runs `validate()`, asserts 0 errors.        |
| `__tests__/generate-docs.test.js` | Renderer output contract tests.                               |
| `__tests__/units.test.js`         | Unit tests for parsing helpers.                               |
| `__tests__/coverage.test.js`      | Every schema command has a nav group, and the sidebar grouping matches the overview index. |
| `__tests__/get-started-prompt.test.js` | The get-started prompt uses real `neon` commands and options. |

## Why parse source instead of `neonctl --help`?

yargs help is unreliable for a validator:

- `neonctl roles create --help` falls back to the parent's help (missing `--name`).
- `neonctl vpc endpoint list --help` same (missing `--org-id`).
- Subcommand aliases (`sd` for `schema-diff`) aren't always reachable.

The TypeScript source is canonical. CI only reads `schema.json`.

## Known gaps

- **Positional choices not validated.** Option-level `choices` lists are
  checked; positional choices (e.g. `set-context`'s second arg) are not.
- **Placeholders aren't checked semantically.** `--project-id <project-id>`
  passes — we verify the option, not the value shape.
- **Output-line heuristic is regex-based.** Fenced blocks mixing commands
  and prose output without a `$` prompt may confuse the filter. See the
  border-char filter in `extract-examples.js`. (Converted pages avoid this
  by keeping output out of bash fences entirely.)
- **Enum-reference defaults render as source text** unless patched via
  `overrides.json`. Arrays of enum members (`[Enum.A, Enum.B]`) do resolve
  in `choices` and `.join()` describes (also through `.slice(a, b)` and
  `.at(n)` with integer literals), but only for enums the parser can
  see: command files and `utils/api_enums.ts`. `Object.keys({ a: true, … })`
  with literal keys also resolves (logs.ts `LOG_SOURCES`), as does
  `Object.keys(CONST_OBJECT)` and an array that spreads resolvable arrays
  (logs.ts `LOG_SOURCE_CHOICES`). A spread that can't be resolved drops the
  whole list, so the option loses choice checking rather than getting a
  partial list. Other array methods
  (`.filter()`, `.map()`, `.concat()`) don't resolve. An enum anywhere else leaves
  the describe unresolved, and the parser drops it without failing. The
  "every command and visible option has a describe" coverage test catches
  that. Nothing checks `choices` the same way: a list that stops resolving
  drops silently and turns off choice validation for that option.
- **Factory-built option specs aren't resolved.** An option whose spec is a
  factory call rather than an object literal (e.g. `services: servicesOption({…})`
  in `config init` and `env pull`, where `servicesOption()` lives in the
  non-command file `neon_services.ts` and builds its `describe` from a
  conditional + array join) falls back to `type: unknown`; both are patched in
  `overrides.json`. `.options(…)` and `...spread` positions built from a factory
  call *are* resolved (see `resolveOptionsObject`) — the gap is only the
  individual-option-value position (`parseOptionSpec`).
- **Server-side defaults** (generated branch names, default CU) exist only
  in the control plane; they are documented as verified `defaultText`
  overrides, never inferred.
- **Re-mounted command modules resolve one convention only.** `postgres.ts`
  mounts other command files as subcommands (`.command(nested(computes))`), and
  those files export a curried `builderFor(usage)` with
  `builder = builderFor('roles')`. The parser resolves a namespace-imported
  module passed to `.command()`, bare, wrapped in a one-argument helper, or
  spread into its exports (`.command(loki.command, loki.describe, loki.builder,
  handler)` in `logs.ts`). It also follows a builder imported by name from a
  sibling file and passed by identifier (`import { builder as subscribeBuilder }
  from './subscribe.js'` in `realtime.ts`), walking it in that file's scope;
  only relative `./` imports are followed. It
  binds the curried builder's parameter to the argument (or to
  `<parent> <child>` when mounted under a group, matching what `nested()`
  passes). It doesn't evaluate the helper itself, so a mount that changes the
  command name, aliases, or describe, or a curried builder with more than one
  parameter, isn't reflected. Changes to how `nested()` builds the usage
  string need a matching change in `parseImportedCommand`.
