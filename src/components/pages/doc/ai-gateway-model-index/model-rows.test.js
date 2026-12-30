import { describe, expect, it } from 'vitest';

import capabilities from '../../../../app/models/capabilities.json';
import modelsData from '../../../../app/models.json/data.json';

import { buildRows } from './model-rows';

const rows = buildRows(modelsData.neon, capabilities);

describe('AI Gateway model rows', () => {
  it('derives image support and endpoints from measured capabilities', () => {
    const row = rows.find(({ id }) => id === 'gpt-5-4');

    expect(row.isImageCapable).toBe(true);
    expect(row.endpoints).toEqual(['chat/completions', 'openai/responses']);
  });

  it('counts models that return images themselves as image models', () => {
    for (const id of [
      'gemini-3-pro-image',
      'gemini-3-1-flash-image',
      'gemini-nano-banana-2-1',
      'gemini-nano-banana-3',
    ]) {
      expect(rows.find((row) => row.id === id).isImageCapable).toBe(true);
    }
    expect(rows.find(({ id }) => id === 'gemini-3-flash').isImageCapable).toBe(false);
  });

  it('uses only the measured Responses endpoint for Codex models', () => {
    const row = rows.find(({ id }) => id === 'gpt-5-3-codex');

    expect(row.endpoints).toEqual(['openai/responses']);
  });

  // The catalog is allowed to run ahead of what a branch is entitled to serve, so a
  // model can be listed with no measured capabilities. Built from a synthetic catalog
  // because the real one currently has no such model.
  it('does not advertise endpoints for models without measured capabilities', () => {
    const [row] = buildRows(
      { models: { 'unprobed-model': { id: 'unprobed-model', name: 'Unprobed Model' } } },
      { models: [] }
    );

    expect(row.hasMeasuredCapabilities).toBe(false);
    expect(row.isImageCapable).toBe(false);
    expect(row.endpoints).toEqual([]);
  });

  it('labels Grok as xAI and includes the Responses endpoint', () => {
    const row = rows.find(({ id }) => id === 'grok-4-6');

    expect(row.lab).toBe('xai');
    expect(row.labName).toBe('xAI');
    expect(row.endpoints).toEqual(['chat/completions', 'openai/responses']);
  });

  it('separates the lab that made a model from the provider that serves it', () => {
    const row = rows.find(({ id }) => id === 'gpt-oss-120b');

    expect(row.labName).toBe('OpenAI');
    expect(row.providerName).toBe('Databricks');
  });

  it.each([
    ['zhipuai', 'Zhipu AI'],
    ['baai', 'BAAI'],
  ])('labels the %s lab as %s', (lab, label) => {
    expect(rows.find((row) => row.lab === lab).labName).toBe(label);
  });

  // Embeddings is a different shape, not a chat model missing capabilities: its chat-shaped
  // fields (`chat: 'not-served'`, no native dialect) all read false, so without special-casing
  // it `deriveEndpoints` would report no route at all instead of the one it actually has.
  it.each(['qwen3-embedding-0-6b', 'gte-large-en'])(
    'marks %s as an embedding model on the /v1/embeddings route, not chat',
    (id) => {
      const row = rows.find((r) => r.id === id);

      expect(row.isEmbedding).toBe(true);
      expect(row.dimensions).toBe(1024);
      expect(row.endpoints).toEqual(['embeddings']);
      expect(row.isImageCapable).toBe(false);
      expect(row.inputsLabel).toBe('—');
    }
  );

  it('does not mark a chat model as an embedding model', () => {
    const row = rows.find(({ id }) => id === 'gpt-5-4-mini');

    expect(row.isEmbedding).toBe(false);
    expect(row.dimensions).toBeUndefined();
  });

  // The catalog is allowed to list a model before it is probed (see "does not advertise
  // endpoints..." above). isEmbedding has to survive that same gap: it is a catalog fact
  // (`model.type`), not something capability data confers.
  it('still classifies an embedding model with no measured capabilities as embedding', () => {
    const [row] = buildRows(
      {
        models: {
          'unprobed-embedding': {
            id: 'unprobed-embedding',
            name: 'Unprobed Embedding',
            type: 'embedding',
            dimensions: 768,
          },
        },
      },
      { models: [] }
    );

    expect(row.hasMeasuredCapabilities).toBe(false);
    expect(row.isEmbedding).toBe(true);
    expect(row.dimensions).toBe(768);
    // Whether it actually has a working route is still a capability fact, unverified here.
    expect(row.endpoints).toEqual([]);
  });

  it('classifies a decision model from the catalog, with no inputs, context or output price', () => {
    const [row] = buildRows(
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

    expect(row.isDecision).toBe(true);
    expect(row.isEmbedding).toBe(false);
    expect(row.inputs).toEqual([]);
    expect(row.costInputLabel).toBe('$0.10');
    expect(row.costOutputLabel).toBe('—');
  });

  it('labels a separately billed image output rate and leaves text-only models without one', () => {
    const [row] = buildRows(
      {
        models: {
          'example-image': {
            id: 'example-image',
            name: 'Example Image',
            cost: { input: 2, output: 12, output_image: 120 },
          },
        },
      },
      { models: [] }
    );

    expect(row.costOutputLabel).toBe('$12');
    expect(row.costOutputImageLabel).toBe('$120');
    expect(rows.find(({ id }) => id === 'gpt-5-4').costOutputImageLabel).toBeNull();
  });

  it('keeps sub-cent digits and reports a decision model context window', () => {
    const row = rows.find(({ id }) => id === 'typesafeai-jev-1-14-0');

    expect(row.costInputLabel).toBe('$0.042');
    expect(row.contextLabel).toBe('65,536');
  });

  it('formats context windows without rounding', () => {
    expect(rows.find(({ id }) => id === 'gpt-6-3-astra').contextLabel).toBe('1,050,000');
    expect(rows.find(({ id }) => id === 'claude-opus-4-6').contextLabel).toBe('1,000,000');
  });

  it('formats expirationLabel as the full date', () => {
    const build = (expiration_date) =>
      buildRows({ models: { m: { id: 'm', name: 'M', expiration_date } } }, { models: [] })[0];

    expect(build('2027-01-05')).toMatchObject({
      expirationDate: '2027-01-05',
      expirationLabel: 'Jan 5, 2027',
    });
    expect(build('2028-02-29').expirationLabel).toBe('Feb 29, 2028');
    expect(build('2026-12-31').expirationLabel).toBe('Dec 31, 2026');
  });

  it('is null when no date', () => {
    const build = (over) =>
      buildRows({ models: { m: { id: 'm', name: 'M', ...over } } }, { models: [] })[0];

    for (const row of [
      build({}),
      build({ expiration_date: null }),
      build({ expiration_date: '' }),
    ]) {
      expect(row.expirationDate).toBeNull();
      expect(row.expirationLabel).toBeNull();
    }
    // A malformed date never renders half a label.
    expect(build({ expiration_date: '2027-01' }).expirationLabel).toBeNull();
    expect(rows.find(({ id }) => id === 'gpt-5-4').expirationLabel).toBeNull();
  });
});
