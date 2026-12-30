import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { afterEach, describe, expect, it } from 'vitest';

import capabilities from '../app/models/capabilities.json';
import { resolveModel } from '../app/models/resolve';
import modelsData from '../app/models.json/data.json';
import getModelDetailPageData from '../components/pages/doc/ai-gateway-model-index/model-detail-data';
import modelRows from '../components/pages/doc/ai-gateway-model-index/model-rows';

import {
  generateAiGatewayModelMarkdown,
  renderModelDetailMarkdown,
  resolveExamplesByMode,
} from './generate-ai-gateway-model-markdown';

const tempDirs = [];
const rows = modelRows.buildRows(modelsData.neon, capabilities);
const getExamplesByMode = (modelId) => resolveExamplesByMode(resolveModel, modelId);

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('AI Gateway model Markdown', () => {
  it('renders model-specific about text, commands, and fields', () => {
    const row = rows.find(({ id }) => id === 'gemini-3-5-flash');
    const markdown = renderModelDetailMarkdown(row, getExamplesByMode(row.id));

    expect(markdown).toContain('# Gemini 3.5 Flash');
    expect(markdown).toContain('## About');
    expect(markdown).toContain(
      'Neon AI Gateway provides Gemini 3.5 Flash by Google. The model supports text, image, video, audio, pdf inputs and a 1,048,576-token context window.'
    );
    expect(markdown).toContain('## Command');
    expect(markdown).toContain('#### TypeScript');
    expect(markdown).toContain('#### Python');
    expect(markdown).toContain('model: neon("gemini-3-5-flash")');
    expect(markdown).toContain('model: "neon/gemini-3-5-flash"');
    expect(markdown).toContain('## Model ID\n\ngemini-3-5-flash');
    expect(markdown).toContain('## Input /M');
    expect(markdown).toContain('## Output /M');
    expect(markdown).not.toContain('### Image generation');
  });

  it('keeps the generated fields in parity with the HTML detail page', () => {
    const row = rows.find(({ id }) => id === 'gemini-3-5-flash');
    const { content } = getModelDetailPageData(row);

    expect(renderModelDetailMarkdown(row, getExamplesByMode(row.id))).toContain(content);
  });

  it('detail Markdown carries the Retiring line only when a date is set; HTML parity holds', () => {
    const build = (expiration_date) =>
      modelRows.buildRows(
        {
          models: {
            'gemini-3-5-flash': { ...modelsData.neon.models['gemini-3-5-flash'], expiration_date },
          },
        },
        capabilities
      )[0];
    const examples = getExamplesByMode('gemini-3-5-flash');

    const retiring = build('2027-01-05');
    const markdown = renderModelDetailMarkdown(retiring, examples);
    expect(markdown).toContain('## Released\n\nMay 2026\n\n## Retiring\n\nJan 5, 2027');
    expect(markdown).toContain(getModelDetailPageData(retiring).content);

    for (const date of [null, undefined]) {
      const row = build(date);
      expect(renderModelDetailMarkdown(row, examples)).not.toContain('Retiring');
      expect(renderModelDetailMarkdown(row, examples)).toContain(
        getModelDetailPageData(row).content
      );
    }
  });

  it('renders Responses-compatible commands for Responses-only models', () => {
    const row = rows.find(({ id }) => id === 'gpt-5-3-codex');
    const markdown = renderModelDetailMarkdown(row, getExamplesByMode(row.id));
    const textCommands = markdown.split('### Text generation')[1].split('### Image generation')[0];

    expect(markdown).toContain('### Image generation');
    expect(markdown).toContain('tools: [{ type: "image_generation", model: "gpt-image-2" }]');
    expect(textCommands).toContain('#### AI SDK');
    expect(textCommands).toContain('#### Mastra');
    expect(textCommands).toContain('#### TypeScript');
    expect(textCommands).toContain('#### Python');
    expect(textCommands).toContain('#### cURL');
    expect(textCommands).toContain('client.responses.create');
    expect(textCommands).not.toContain('chat.completions');
    expect(textCommands).not.toContain('/v1/chat/completions');
  });

  // Built from a synthetic catalog: the real one currently has no unprobed model,
  // but the catalog is allowed to list one. See the same case in model-rows.test.js.
  it('does not advertise generic commands for models without measured capabilities', () => {
    const [row] = modelRows.buildRows(
      { models: { 'unprobed-model': { id: 'unprobed-model', name: 'Unprobed Model' } } },
      { models: [] }
    );
    const markdown = renderModelDetailMarkdown(row, { text: [], image: [] });

    expect(markdown).toContain('Code examples are not currently available for this model.');
    expect(markdown).not.toContain('**Environment variables**');
    expect(markdown).not.toContain('chat.completions');
  });

  it('does not label a decision model command section as text generation', () => {
    const [row] = modelRows.buildRows(
      {
        models: {
          'example-decision': {
            id: 'example-decision',
            name: 'Example Decision',
            type: 'decision',
            cost: { input: 0.1 },
          },
        },
      },
      { models: [] }
    );
    const markdown = renderModelDetailMarkdown(row, {
      text: [],
      image: [],
      embeddings: [],
      decisions: [],
    });

    expect(markdown).toContain('a System One decision model');
    expect(markdown).toContain(
      '## Command\n\n### Decisions\n\nCode examples are not currently available for this model.'
    );
    expect(markdown).not.toContain('### Text generation');
  });

  it('renders the decision examples under a Decisions heading', () => {
    const row = modelRows
      .buildRows(modelsData.neon, capabilities)
      .find((candidate) => candidate.id === 'typesafeai-jev-1-14-0');
    const decisions = resolveModel(modelsData, capabilities, row.id, 'systemone').examples;
    const markdown = renderModelDetailMarkdown(row, {
      text: [],
      image: [],
      embeddings: [],
      decisions,
    });

    expect(markdown).toContain('## Command\n\n### Decisions\n\n#### AI SDK');
    for (const label of ['#### AI SDK', '#### TypeScript', '#### Python', '#### cURL']) {
      expect(markdown).toContain(label);
    }
    expect(markdown).toContain('neon.decisionModel("typesafeai-jev-1-14-0")');
    expect(markdown).toContain('pip install typesafe-sdk');
    expect(markdown).toContain('/typesafe/v1/systemone');
    expect(markdown).toContain('**Environment variables**');
  });

  it('writes one file per model to the public Markdown mirror', async () => {
    const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'neon-model-markdown-'));
    tempDirs.push(rootDir);
    const outputDir = path.join(rootDir, 'public/md/docs/ai-gateway/models');
    await fs.mkdir(outputDir, { recursive: true });
    await fs.writeFile(path.join(outputDir, 'removed-model.md'), 'stale');

    const files = await generateAiGatewayModelMarkdown(rootDir);
    const outputPath = path.join(outputDir, 'gemini-3-5-flash.md');

    expect(files).toHaveLength(rows.length);
    expect(await fs.readFile(outputPath, 'utf8')).toContain('# Gemini 3.5 Flash');
    await expect(fs.access(path.join(outputDir, 'removed-model.md'))).rejects.toThrow();
  });
});
