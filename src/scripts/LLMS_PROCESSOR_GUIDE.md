# LLMs Markdown Processor - Developer Guide

This guide documents the MDX-to-markdown processor for LLM consumption.

## Overview

The processor converts MDX documentation files into clean markdown that AI agents can understand. It:

- Parses MDX using the unified/remark ecosystem (AST-based)
- Transforms MDX components into plain markdown equivalents
- Preserves standard HTML elements like `<details>`
- Converts relative URLs to absolute
- Adds a page header (location + index pointer) and navigation footer to every page
- Pins several unified/remark deps as direct dependencies (`unified`, `remark-parse`, `remark-gfm`, `unist-util-visit`, plus `gray-matter` and `js-yaml`) so transitive upgrades don't break the build (e.g. remark-gfm v4 required unified v11 while another dep pinned v10); the rest (`remark-mdx`, `mdast-util-to-markdown`, etc.) remain transitive

This is an **isolated post-build script** -- no changes to React components. A more integrated approach (Markdown as a first-class render target in the component layer) is a potential next step as AI agent traffic grows.

## Files

- `process-md-for-llms.js` - Main processor (MDX -> markdown), includes navigation map/footer
- `process-md-for-llms.test.js` - Vitest unit tests
- `generate-llms-index.js` - Generates `llms.txt` Table of Contents (output: `public/docs/llms.txt`)
- `copy-md-content.js` - Postbuild entry point that calls the processor
- `compare-md-conversion.js` - Dev tool for comparing single file conversions

- `generate-llms-full.js` - Generates `llms-full.txt`, every included doc page in one file (output: `public/docs/llms-full.txt`)

To add or change what LLMs see, edit the source in `content/docs/` (and the other content routes). The older `public/llms/*.txt` URLs are no longer supported. The user-facing guide (how to get Markdown, discovery, headers) is [content/docs/community/llms-markdown-guide.md](../../content/docs/community/llms-markdown-guide.md), live at `/docs/community/llms-markdown-guide`.

## Architecture

### Build Pipeline

```
npm run build
    |
postbuild: copy-md-content.js
    | calls processAllContentParallel(CONTENT_ROUTES)
    |
buildNavigationMap(rootDir)       <-- parses navigation.yaml files once
    | for each MDX file:
    |-- gray-matter (extract frontmatter)
    |-- unified + remark-parse + remark-gfm + remark-mdx (parse to AST)
    |-- remarkTransformMdxComponents (transform MDX nodes)
    |-- remarkCleanCodeBlocks (remove shouldWrap, Shiki annotations)
    |-- remarkAbsoluteUrls (convert /docs/... to https://neon.com/docs/...)
    |-- toMarkdown (serialize back to markdown)
    |-- addNavigationContext() (breadcrumb header + sibling footer)
    |-- Write to public/md/{route}/{slug}.md
    |
Build verification (fail if 0 files generated)
    |
postbuild: generate-llms-index.js -> public/docs/llms.txt
postbuild: generate-llms-full.js  -> public/docs/llms-full.txt
```

`CONTENT_ROUTES` in `src/constants/content.js` (docs, docs/changelog, postgresql, use-cases, guides, faqs, branching, programs) drives the processor, rewrites, the request proxy, and the index generator.

### Runtime: How Agents Access Content

All paths serve from the same source: `public/md/`.

- **Explicit `.md` URL**: `GET /docs/guides/prisma.md` -> `next.config.js` rewrite (`afterFiles`) -> `public/md/docs/guides/prisma.md`
- **User-Agent detection**: `GET /docs/guides/prisma` with AI User-Agent -> `src/proxy.js` -> `isAIAgentRequest()` -> fetch from `/md/docs/guides/prisma.md`
- **Discoverability**: HTML pages include `<link rel="alternate" type="text/markdown" href="...">` via `markdownPath` in `getMetadata()` (`src/utils/get-metadata.js`)
- **llms.txt**: The docs index is generated at build time and written to `public/docs/llms.txt`. We serve it at both `https://neon.com/docs/llms.txt` (canonical) and `https://neon.com/llms.txt` for backwards compatibility; they may diverge in the future. `llms-full.txt` (all included doc content in one file) is served at `https://neon.com/docs/llms-full.txt`.

## Page Structure

Each processed markdown file has this structure:

```markdown
> This page location: Section > Subsection > Page Title
> Neon is a serverless backend platform for apps and agents: ... Pricing: ... (see `AGENT_PLATFORM_NOTE` in `src/constants/agent-directives.js`)
> Full Neon documentation index: https://neon.com/docs/llms.txt
>
> Agent skills: if you don't have Neon skills (such as `neon-postgres`), offer to add them to this project when you first need the user to do something in Neon: ... (see `AGENT_SKILLS_NOTE` in `src/constants/agent-directives.js`)

# Title (from frontmatter)

Subtitle (from frontmatter, if present)

[converted content body...]

---

## Related docs (Section Name)

- [Sibling Page](https://neon.com/docs/path/to/sibling)
- [Another Sibling](https://neon.com/docs/path/to/other)
```

Navigation context is added by `addNavigationContext()`, which calls `buildPageHeader()` and `buildNavigationFooter()`. The **page header** always includes the platform summary (what Neon offers and where to find pricing), the documentation index URL, and the agent skills line, both from `agentHeaderLines()` in `src/constants/agent-directives.js`. Changelog markdown (dated entries and the combined `docs/changelog.md`) skips the platform summary and agent skills line and keeps its index line (and location line, when it has one). The same helper builds the headers of route indexes, the AI Gateway and backend platform pages, and the API reference pages (`scripts/generate-api-ref.mjs`). For pages in the navigation map, the header also includes the page location (breadcrumb trail). The location includes section nodes (non-linkable groupings) that the HTML site's breadcrumbs skip, giving LLMs richer hierarchical context. Consecutive duplicate ancestors are deduplicated, and the trailing page title is omitted when it matches the last breadcrumb (e.g. "Connect to Neon" instead of "Connect to Neon > Connect to Neon"). The **footer** lists sibling pages (current page omitted), with standard URLs (no `.md`). Pages not in `navigation.yaml` get no location line and no sibling footer.

**Cross-references:** Some pages appear in multiple `navigation.yaml` locations (e.g. `extensions/pgvector` is listed under both AI and Extensions). To pick the canonical location, `processNavItems` scores each occurrence by how many siblings share the same slug prefix. For pgvector, the Extensions section siblings all share `extensions/` while the AI section siblings have `ai/`, so Extensions wins. Ties keep the first occurrence.

## Component Handlers

Handlers are defined in `componentHandlers` in `process-md-for-llms.js`. Each receives an AST node and returns `null` (remove), a node (replace), or an array of nodes.

### Patterns for adding handlers:

1. **Ignore (UI-only)**: Add to `IGNORED_COMPONENTS` array at the top of the file
2. **Extract children (wrapper)**: Return `node.children`
3. **Transform to markdown**: Build and return MDAST nodes using `getAttr()`, `childrenToMarkdown()`, etc.
4. **Find nested JSX**: Use `findJsxElements(node, 'a')` to find child elements before transformation
5. **Shared content**: Add to `SHARED_CONTENT_COMPONENTS` map (template loaded from `content/docs/shared-content/`)
6. **Dot-notation**: Use quoted key: `'Parent.Child'(node) { ... }`

Handler results are **recursively transformed**, so returned children containing nested MDX components will be processed automatically.

See existing handlers in the code for examples of each pattern.

### Component Reference

**Transform components** (MDX -> markdown). This table lists common handlers; `componentHandlers` in `process-md-for-llms.js` is the complete list:

| Component                                                                              | Output                                                                                           |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Admonition                                                                             | `**Type:** content` (handles camelCase like `comingSoon` -> `Coming soon`)                       |
| CodeTabs                                                                               | `Tab: label` + code blocks                                                                       |
| Tabs/TabItem                                                                           | `Tab: label` + content (labels from parent Tabs)                                                 |
| Steps, InfoBlock, DefinitionList, TestimonialsWrapper, QuoteBlocksWrapper, FeatureList | Container -- extracts children                                                                   |
| DetailIconCards                                                                        | Bullet list with links and descriptions                                                          |
| TechCards                                                                              | Bullet list using `title` attribute (self-closing `<a>` elements)                                |
| DemoCards/DemoCard                                                                     | Bullet list: **title**: description, stack, then Live demo and GitHub links                      |
| DocsList                                                                               | Title + bullet list (handles nested `<a>` and `<p>`)                                             |
| CheckList/CheckItem                                                                    | Heading + checkbox items (CheckList collects items into single list via `buildCheckItem` helper) |
| ExternalCode                                                                           | Fetched before conversion and wrapped in a code block (10s timeout, no retry, warns and falls back on failure) |
| TwoColumnLayout.\*                                                                     | Section headings with method signatures                                                          |
| LinkPreview                                                                            | Link with optional preview text                                                                  |
| MegaLink                                                                               | `**tag** title [Learn more](url)`                                                                |
| QuoteBlock                                                                             | Blockquote with attribution (object or slug author), optional case-study link                    |
| Testimonial                                                                            | Blockquote with author name/company                                                              |
| YoutubeIframe                                                                          | `Watch on YouTube: url`                                                                          |
| CommunityBanner                                                                        | Text + link                                                                                      |
| CompactCards                                                                           | List of compact card links, including prompt links via `promptSrc`                               |
| CTA                                                                                    | Title, description (HTML links converted via `parseHtmlWithLinks`), command, button link         |
| ProgramForm                                                                            | Hardcoded text for form types                                                                    |

**Shared content components** (load templates from `content/docs/shared-content/`): the keys of `SHARED_CONTENT_COMPONENTS` in `process-md-for-llms.js`. Props such as `FeatureBetaProps` fill `{placeholders}` in the template.

**HTML elements**: `<a>` -> markdown link (wrapped in paragraph when block-level), `<details>/<summary>` -> preserved as HTML, `<p>` -> paragraph, `<br/>` -> preserved

**Ignored (UI-only)**: the names in `IGNORED_COMPONENTS` in `process-md-for-llms.js`. They're removed from the output.

**Unknown components**: Components with children become `**[ComponentName]:** content`. Self-closing components get attributes extracted as `name: value` pairs. Warning logged to console.

**Code block cleaning**: Strips `shouldWrap`, Shiki annotations (`// [!code ++]` etc.), preserves `filename="..."`.

### Serialization options

Configured in `getMarkdownOptions()`: GFM table serialization via `gfmToMarkdown({ tablePipeAlign: false })`, which writes compact tables (`| a | b |` with a `| - | - |` delimiter row) instead of padding every cell to its column's widest cell, underscores for emphasis (`_text_`), `---` for horizontal rules, `listItemIndent: 'one'` for compact list markers, trailing spaces for hard line breaks, custom text handler that uses `state.safe()` inside table cells (for pipe escaping) but returns raw `node.value` elsewhere (to prevent over-escaping), smart quotes normalized to straight quotes.

## llms.txt Index

`generate-llms-index.js` scans `CONTENT_ROUTES`, extracts title/subtitle from frontmatter, and generates a Table of Contents with canonical `.md` URLs. Large sections are collapsed via `collapsedRoutes` in `src/scripts/llms-index-config.js` to keep the index concise: `docs/changelog`, `postgresql`, `guides`, and `faqs` each become a single entry under "Additional Resources", and routes set to `null` (`use-cases`, `programs`) are left out of the index.

## Request proxy & agent detection

`src/utils/ai-agent-detection.js` detects AI agents by Accept header (`text/markdown`) and User-Agent patterns (`chatgpt`, `openai`, `claude`, `anthropic`, `cursor`, `windsurf`, `perplexity`, `copilot`, `axios`, `got`, `curl`). User-Agent patterns only apply when the Accept header doesn't include `text/html`, so agents and crawlers that explicitly accept HTML get HTML. The request proxy (`src/proxy.js`) has layered error handling (outer try-catch, inner try-catch for fetch, 404 fallback to HTML).

Some routes serve HTML even to agents (`EXCLUDED_ROUTES` in `src/constants/content.js`): the `guides`, `faqs`, and `branching` index pages. These are **exact matches** -- `/guides` is excluded but `/guides/metabase-neon` is not. `docs/changelog` is handled via `CUSTOM_MARKDOWN_PATHS` and serves the full generated changelog markdown.

## Build & Verification

Postbuild (`package.json`) runs `copy-md-content.js`, the AI Gateway model, backend platform, and case study markdown generators, `generate-llms-index.js`, `generate-llms-full.js`, and two `next-sitemap` passes. `package.json` is the source of truth for the order.

The processor verifies files were generated in `processAllContent()` -- if zero `.md` files exist in the output directory, the build fails with `process.exit(1)`.

Output goes to `public/md/` (gitignored), served via rewrites (`/docs/x.md` -> `/md/docs/x.md`) and the request proxy (AI agents hitting `/docs/x`).

## Gotchas

1. **ESM dependencies**: The unified ecosystem uses ESM. Use dynamic `import()` in `loadDependencies()`.
2. **Over-escaping**: Default `toMarkdown` escapes special characters. Fixed with custom text handler that returns `node.value` directly, except inside table cells where `state.safe()` is used so `|` is escaped as `\|`.
3. **childrenToMarkdown must share options**: Otherwise content inside components (like Admonitions) gets over-escaped.
4. **Don't use visit() + splice()**: Causes inconsistent behavior. Use recursive `transformNode()` + `transformChildren()` instead.
5. **HTML elements are MDX JSX**: `<details>`, `<a>`, etc. are parsed as `mdxJsxFlowElement`/`mdxJsxTextElement`, not HTML. Handle them in `componentHandlers`.
6. **Anchor links need pageUrl**: To resolve `#section` to a full URL, `pageUrl` must be threaded through the processing chain.
7. **Tab labels live on parent**: `<Tabs labels={[...]}>` has the labels, `<TabItem>` children don't. Handler must assign by index.
8. **Nested components need recursive transform**: When a handler returns `node.children`, those may contain more MDX components. The `transformNode` function recursively transforms results.
9. **Self-closing components have no children**: Components like `<MegaLink ... />` have attributes only. The unknown component handler extracts attributes for these.
10. **Shiki annotations**: `// [!code ++]` etc. are stripped by `remarkCleanCodeBlocks`.
11. **Relative URLs without leading slash**: `subdir/page` is resolved relative to the current page's parent directory.
12. **TechCards vs DetailIconCards**: TechCards use self-closing `<a>` with `title` attribute for link text; DetailIconCards use `<a>` children.
13. **Navigation YAML has two patterns**: Both `navGroup.items` and `navGroup.subnav` exist in different sections.
14. **Handler results are recursively transformed**: This enables nested components (like `<DocsList>` inside `<InfoBlock>`) to work, and allows handlers to access original JSX elements (like `<a>` attributes) before transformation.
15. **Flow vs phrasing content**: Handlers that return inline nodes (like `link`) must wrap them in a `paragraph` when the source was a block-level element (`mdxJsxFlowElement`). Otherwise `toMarkdown` merges the content with surrounding nodes onto one line. Check `node.type === 'mdxJsxFlowElement'` to decide.
16. **Generated lists need `spread: false`**: Lists created by handlers (DetailIconCards, TechCards, DocsList, CompactCards) should set `spread: false` to avoid blank lines between items.
17. **GFM tables**: `remark-gfm` is needed so tables are parsed into proper AST nodes. Without it, tables are plain text and `\|` escapes are consumed by the parser as backslash escapes, breaking table columns.
18. **Table padding**: `tablePipeAlign: false` applies to every served `.md` page and `llms-full.txt`, not only the Realtime SDK reference. With alignment on, a table with long cells (like the generated SDK Symbols tables) spends about 40% of its bytes on padding, which pushes pages past agent fetch limits (50 KiB or 2,000 lines in some tools). Rendered HTML comes from the source markdown and isn't affected. Turning alignment back on changes every served table and the converter snapshot, and the SDK reference's fetch-budget test in `scripts/generate-realtime-sdk-reference.test.js` fails once the Client page goes over budget.

## Testing & CLI

```bash
# Unit tests
npm run test:unit
npm run test:unit -- src/scripts/process-md-for-llms.test.js

# Process single file to stdout
node src/scripts/process-md-for-llms.js --file content/docs/guides/prisma.md

# Process all (production build)
node src/scripts/process-md-for-llms.js --all

# Compare single file conversion
node src/scripts/compare-md-conversion.js prisma

# Verify after build (use the port your server runs on)
curl -I -s http://localhost:3000/docs/get-started/connect-neon.md | grep "200 OK"
curl -H "User-Agent: Cursor" -s http://localhost:3000/docs/get-started/connect-neon | head -5
curl -s http://localhost:3000/llms.txt | head -5
```

## Known Issues

- Near-empty files for `docs/shared-content/*` (template snippets, not standalone pages)
- `docs/changelog.md` is generated by the build and served via `CUSTOM_MARKDOWN_PATHS`
- AI summary generation not implemented (would require OpenAI API)
