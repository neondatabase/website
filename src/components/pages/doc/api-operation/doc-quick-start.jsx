'use client';

import PropTypes from 'prop-types';
import { useMemo } from 'react';

import CodeTabs from 'components/pages/doc/code-tabs';
import { buildCliCommand } from 'utils/api-ref.mjs';

import ApiCodeBlock from './api-code-block';

const LABELS = {
  cli: 'CLI',
  sdk: 'SDK',
  fetch: 'JS fetch',
  mcp: 'MCP',
  console: 'Console',
};

// Pre-fill the CLI snippet from the request-body seed, keyed off the body-field
// mappings the generator already resolved (flag.apiEquiv is the field's dot
// path when apiEquivIn === 'body'). Matching those paths exactly — rather than
// re-deriving a leaf name here — keeps this in step with buildCliFlags and
// avoids mapping the wrong field when a leaf name repeats at two depths
// (`project.name` vs `project.branch.name` on `neon projects create`).
function seedToCliEdits(seed, flags) {
  const edits = {};
  const included = new Set();
  if (!seed || !flags?.length) return { edits, included };

  for (const flag of flags) {
    if (flag.apiEquivIn !== 'body') continue;
    const value = seed[flag.apiEquiv];
    if (value === undefined) continue;
    edits[flag.name] = String(value);
    included.add(flag.name);
  }
  return { edits, included };
}

function buildCliSnippet(operation) {
  const cli = operation.cli;
  const commands = cli?.commands?.length
    ? cli.commands
    : cli?.command
      ? [{ command: cli.command, flags: cli.flags ?? [], positionals: cli.positionals ?? [] }]
      : [];
  if (commands.length === 0) return null;

  const snippets = commands.map(({ command, flags = [], positionals = [] }) => {
    const { edits, included } = seedToCliEdits(operation.requestBody?.seed, flags);
    return buildCliCommand(command, positionals, flags, edits, included, {});
  });

  if (snippets.length === 1) return snippets[0];
  return snippets
    .map((snippet, index) => {
      const label = commands[index].command?.split(/\s+/).pop()?.replaceAll('-', ' ');
      return `# ${label || `Command ${index + 1}`}\n${snippet}`;
    })
    .join('\n\n');
}

function seedValueForArgument(seed, name) {
  if (!seed) return undefined;
  for (const [path, value] of Object.entries(seed)) {
    if (path.slice(path.lastIndexOf('.') + 1) === name) return value;
  }
  return undefined;
}

function buildMcpSnippet(operation) {
  const mcp = operation.mcp;
  if (!mcp?.tool) return null;
  const input = {};
  for (const arg of mcp.arguments ?? []) {
    const seedValue = seedValueForArgument(operation.requestBody?.seed, arg.name);
    if (seedValue !== undefined) input[arg.name] = seedValue;
    else if (arg.default !== undefined) input[arg.name] = arg.default;
    else if (arg.required) input[arg.name] = `$${arg.name.toUpperCase()}`;
  }
  return JSON.stringify({ tool: mcp.tool, input }, null, 2);
}

function availableExamples(operation, liveSnippets = null, isPlayground = false) {
  const examples = [];
  const cliCode = isPlayground && liveSnippets ? liveSnippets.cli : buildCliSnippet(operation);
  if (cliCode) {
    examples.push({ id: 'cli', label: 'CLI', descriptor: null, code: cliCode, copyPrefix: '' });
  }
  const sdkCode =
    isPlayground && liveSnippets?.typescript
      ? liveSnippets.typescript
      : (operation.examples?.representative?.typescript ?? operation.examples?.typescript);
  if (sdkCode) examples.push({ id: 'sdk', label: 'SDK', descriptor: null, code: sdkCode });
  if (isPlayground && liveSnippets?.fetch) {
    examples.push({ id: 'fetch', label: 'JS fetch', descriptor: null, code: liveSnippets.fetch });
  }
  const mcpCode = isPlayground && liveSnippets ? liveSnippets.mcp : buildMcpSnippet(operation);
  if (mcpCode) {
    examples.push({
      id: 'mcp',
      label: 'MCP',
      descriptor: null,
      code: mcpCode,
    });
  }
  if (operation.console?.breadcrumb) {
    examples.push({
      id: 'console',
      label: 'Console',
      descriptor: null,
      code: operation.console.breadcrumb,
    });
  }
  return examples;
}

const DocQuickStart = ({
  operation,
  requiredLeafCount = null,
  liveSnippets = null,
  isPlayground = false,
}) => {
  const examples = useMemo(
    () => availableExamples(operation, liveSnippets, isPlayground),
    [operation, liveSnippets, isPlayground]
  );
  const exampleLabels = examples.map((example) =>
    example.descriptor
      ? `${LABELS[example.id] ?? example.label} ${example.descriptor}`
      : (LABELS[example.id] ?? example.label)
  );

  const restCode =
    isPlayground && liveSnippets?.curl
      ? liveSnippets.curl
      : (operation.examples?.representative?.curl ?? operation.examples?.curl ?? '');
  const noRequired =
    requiredLeafCount === null
      ? (operation.requestBody?.requiredFields ?? []).length === 0
      : requiredLeafCount === 0;
  const emptyBodyAllowed = noRequired && !operation.requestBody?.required;

  return (
    <section className="mt-8">
      <h2 id="quick-start" className="sr-only scroll-mt-20">
        Quick start
      </h2>

      <ApiCodeBlock label="REST API" descriptor="curl" code={restCode} />

      {emptyBodyAllowed && (
        <p className="mt-3 text-sm leading-relaxed text-gray-new-50 dark:text-gray-new-60">
          Every field below is optional. An empty body works too.
        </p>
      )}

      {examples.length > 0 && (
        <div className="mt-6">
          <span className="mb-4 block scroll-mt-20 text-base leading-tight font-semibold tracking-tight">
            Also available in
          </span>
          <CodeTabs labels={exampleLabels} bodyClassName="bg-white dark:bg-black-pure">
            {examples.map((example) => (
              <ApiCodeBlock
                key={example.id}
                label={LABELS[example.id] ?? example.label}
                descriptor={example.descriptor}
                code={example.code}
                showFilename={false}
              />
            ))}
          </CodeTabs>
        </div>
      )}
    </section>
  );
};

DocQuickStart.propTypes = {
  operation: PropTypes.shape({
    operationId: PropTypes.string.isRequired,
    method: PropTypes.string.isRequired,
    path: PropTypes.string.isRequired,
    requestBody: PropTypes.shape({
      required: PropTypes.bool,
      requiredFields: PropTypes.arrayOf(PropTypes.string),
      seed: PropTypes.object,
    }),
    examples: PropTypes.shape({
      curl: PropTypes.string,
      typescript: PropTypes.string,
      representative: PropTypes.shape({
        curl: PropTypes.string,
        typescript: PropTypes.string,
      }),
    }),
    cli: PropTypes.oneOfType([
      PropTypes.shape({
        command: PropTypes.string,
        flags: PropTypes.array,
        positionals: PropTypes.array,
      }),
      PropTypes.shape({
        commands: PropTypes.array,
      }),
    ]),
    mcp: PropTypes.shape({
      tool: PropTypes.string,
      arguments: PropTypes.arrayOf(
        PropTypes.shape({
          name: PropTypes.string.isRequired,
          required: PropTypes.bool,
          default: PropTypes.any,
        })
      ),
    }),
    console: PropTypes.shape({ breadcrumb: PropTypes.string }),
  }).isRequired,
  requiredLeafCount: PropTypes.number,
  liveSnippets: PropTypes.shape({
    curl: PropTypes.string,
    fetch: PropTypes.string,
    typescript: PropTypes.string,
    cli: PropTypes.string,
    mcp: PropTypes.string,
  }),
  isPlayground: PropTypes.bool,
};

export default DocQuickStart;
