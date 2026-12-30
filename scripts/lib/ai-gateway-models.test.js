import fs from 'fs';

import { describe, expect, it, vi } from 'vitest';

import {
  buildCatalog,
  fetchAiGatewayModels,
  skipInvalidModels,
  toCatalogEntry,
} from './ai-gateway-models.mjs';

// Trimmed from a real /v1/models listing item.
const GPT = {
  id: 'gpt-5-4',
  owned_by: 'openai',
  provider: 'databricks',
  name: 'GPT-5.4',
  family: 'gpt',
  model_type: 'language',
  release_date: '2026-03-05',
  knowledge_cutoff: '2025-08-31',
  context_length: 1050000,
  max_input_tokens: 922000,
  max_tokens: 128000,
  architecture: {
    input_modalities: ['text', 'image', 'file'],
    output_modalities: ['text', 'image'],
  },
  pricing: {
    prompt: '0.0000025',
    completion: '0.000015',
    input_cache_read: '0.00000025',
    overrides: [
      {
        min_prompt_tokens: 272000,
        prompt: '0.000005',
        completion: '0.0000225',
        input_cache_read: '0.0000005',
      },
    ],
  },
  reasoning_options: [{ type: 'effort', values: ['none', 'low', 'medium', 'high', 'xhigh'] }],
  features: {
    attachment: true,
    reasoning: true,
    tool_call: true,
    temperature: true,
    structured_output: true,
    open_weights: false,
  },
  enabled: true,
};

const EMBEDDING = {
  id: 'gte-large-en',
  owned_by: 'alibaba',
  provider: 'alibaba',
  name: 'GTE Large (En)',
  family: 'text-embedding',
  model_type: 'embedding',
  dimensions: 1024,
  release_date: '2023-07-27',
  architecture: { input_modalities: ['text'], output_modalities: ['embeddings'] },
  pricing: { prompt: '0.00000013', completion: '0' },
  reasoning_options: null,
  knowledge_cutoff: null,
  features: { open_weights: true, chat: false, embeddings: true },
};

const DECISION = {
  id: 'example-decision',
  owned_by: 'example',
  provider: 'databricks',
  name: 'Example Decision',
  family: 'decision',
  model_type: 'language',
  dialects: ['systemone'],
  release_date: '2026-09-01',
  context_length: 131072,
  architecture: { input_modalities: ['text'], output_modalities: ['text'] },
  pricing: { prompt: '0.0000001', completion: '0' },
  supported_parameters: [],
  features: { open_weights: true },
};

describe('toCatalogEntry', () => {
  it('names Databricks as the provider of every model except closed-weight TypeSafe AI models', () => {
    expect(toCatalogEntry(GPT)).toMatchObject({ lab: 'openai', provider: 'databricks' });
    const jev = { ...GPT, owned_by: 'typesafe' };
    expect(toCatalogEntry(jev)).toMatchObject({ lab: 'typesafe', provider: 'typesafe' });
    const openJev = { ...jev, features: { ...GPT.features, open_weights: true } };
    expect(toCatalogEntry(openJev)).toMatchObject({ lab: 'typesafe', provider: 'databricks' });
  });

  it('maps a System One decision model to an input-only entry with its context window', () => {
    expect(toCatalogEntry(DECISION)).toEqual({
      id: 'example-decision',
      name: 'Example Decision',
      lab: 'example',
      provider: 'databricks',
      family: 'decision',
      released: true,
      type: 'decision',
      open_weights: true,
      release_date: '2026-09-01',
      last_updated: '2026-09-01',
      expiration_date: null,
      limit: { context: 131072 },
      cost: { input: 0.1 },
    });
    expect(toCatalogEntry({ ...DECISION, context_length: null })).not.toHaveProperty('limit');
  });

  it('maps a listing item to a data.json entry', () => {
    expect(toCatalogEntry(GPT)).toEqual({
      id: 'gpt-5-4',
      name: 'GPT-5.4',
      lab: 'openai',
      provider: 'databricks',
      family: 'gpt',
      released: true,
      expiration_date: null,
      attachment: true,
      reasoning: true,
      reasoning_options: [{ type: 'effort', values: ['none', 'low', 'medium', 'high', 'xhigh'] }],
      tool_call: true,
      temperature: true,
      structured_output: true,
      open_weights: false,
      knowledge: '2025-08-31',
      release_date: '2026-03-05',
      last_updated: '2026-03-05',
      modalities: { input: ['text', 'image', 'pdf'], output: ['text', 'image'] },
      limit: { context: 1050000, input: 922000, output: 128000 },
      cost: {
        input: 2.5,
        output: 15,
        cache_read: 0.25,
        tiers: [
          { input: 5, output: 22.5, cache_read: 0.5, tier: { type: 'context', size: 272000 } },
        ],
        context_over_200k: { input: 5, output: 22.5, cache_read: 0.5 },
      },
    });
  });

  it('passes expiration_date through for chat, embedding and decision models', () => {
    for (const item of [GPT, EMBEDDING, DECISION]) {
      expect(toCatalogEntry({ ...item, expiration_date: '2027-01-05' })).toMatchObject({
        id: item.id,
        expiration_date: '2027-01-05',
      });
    }
  });

  it('maps a missing expiration_date to null', () => {
    for (const item of [GPT, EMBEDDING, DECISION]) {
      expect(toCatalogEntry(item).expiration_date).toBeNull();
      expect(toCatalogEntry({ ...item, expiration_date: null }).expiration_date).toBeNull();
      expect(toCatalogEntry(item)).toEqual(toCatalogEntry(item));
    }
  });

  it('carries released, last_updated and input_audio over from the committed entry', () => {
    const entry = toCatalogEntry(GPT, {
      released: false,
      last_updated: '2026-04-01',
      cost: { input_audio: 1.5 },
    });
    expect(entry.released).toBe(false);
    expect(entry.last_updated).toBe('2026-04-01');
    expect(entry.cost.input_audio).toBe(1.5);
    expect(Object.keys(entry.cost)).toEqual([
      'input',
      'output',
      'cache_read',
      'input_audio',
      'tiers',
      'context_over_200k',
    ]);
  });

  it('shifts USD-per-token strings to USD per 1M tokens exactly', () => {
    const item = {
      ...GPT,
      pricing: { prompt: '0.0000002', completion: '0.00000012', input_cache_read: '0.000000005' },
    };
    expect(toCatalogEntry(item).cost).toEqual({ input: 0.2, output: 0.12, cache_read: 0.005 });
  });

  it('maps the image output rate of a model that bills image tokens separately', () => {
    const item = {
      ...GPT,
      pricing: { prompt: '0.000002', completion: '0.000012', image_output: '0.00012' },
    };
    expect(toCatalogEntry(item).cost).toEqual({ input: 2, output: 12, output_image: 120 });
  });
});

describe('buildCatalog', () => {
  it('keeps committed order, appends new models, and defaults last_updated to release_date', () => {
    const committed = {
      neon: {
        id: 'neon',
        name: 'Neon',
        models: {
          'gpt-5-4': { id: 'gpt-5-4', last_updated: '2026-04-01' },
          dropped: { id: 'dropped' },
        },
      },
    };
    const out = buildCatalog([EMBEDDING, GPT], committed);
    expect(out.neon.id).toBe('neon');
    expect(Object.keys(out.neon.models)).toEqual(['gpt-5-4', 'gte-large-en']);
    expect(out.neon.models['gpt-5-4'].last_updated).toBe('2026-04-01');
    expect(out.neon.models['gte-large-en']).toEqual({
      id: 'gte-large-en',
      name: 'GTE Large (En)',
      lab: 'alibaba',
      provider: 'databricks',
      family: 'text-embedding',
      released: true,
      expiration_date: null,
      type: 'embedding',
      dimensions: 1024,
      open_weights: true,
      release_date: '2023-07-27',
      last_updated: '2023-07-27',
      cost: { input: 0.13 },
    });
  });

  it('keeps the committed entry of an unlisted model in keepIds', () => {
    const kept = { id: 'kept', name: 'Kept' };
    const committed = { neon: { models: { kept, gone: { id: 'gone' } } } };
    const out = buildCatalog([GPT], committed, ['kept']);
    expect(Object.keys(out.neon.models)).toEqual(['kept', 'gpt-5-4']);
    expect(out.neon.models.kept).toBe(kept);
  });
});

describe('fetchAiGatewayModels', () => {
  it('returns data[] with a bearer token and throws on non-2xx or network errors', async () => {
    const ok = vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [GPT] }) });
    await expect(
      fetchAiGatewayModels({ baseUrl: 'https://gw.example/', token: 't', fetchImpl: ok })
    ).resolves.toEqual([GPT]);
    expect(ok.mock.calls[0][0]).toBe('https://gw.example/v1/models');
    expect(ok.mock.calls[0][1].headers.Authorization).toBe('Bearer t');

    const notOk = vi.fn().mockResolvedValue({ ok: false, status: 503, statusText: 'Unavailable' });
    await expect(
      fetchAiGatewayModels({ baseUrl: 'https://gw.example', token: 't', fetchImpl: notOk })
    ).rejects.toThrow(/503/);

    const down = vi.fn().mockRejectedValue(new Error('network down'));
    await expect(
      fetchAiGatewayModels({ baseUrl: 'https://gw.example', token: 't', fetchImpl: down })
    ).rejects.toThrow(/network down/);
  });
});

describe('skipInvalidModels', () => {
  const committedCatalog = JSON.parse(fs.readFileSync('src/app/models.json/data.json', 'utf8'));
  const [id, good] = Object.entries(committedCatalog.neon.models).find(
    ([, m]) => m.cost?.input > 0 && !m.type
  );
  const committed = {
    ...committedCatalog,
    neon: { ...committedCatalog.neon, models: { [id]: good } },
  };
  const withModels = (models) => ({ ...committed, neon: { ...committed.neon, models } });
  const broken = (m) => ({ ...m, reasoning: false, reasoning_options: [{ type: 'toggle' }] });

  it('leaves a valid catalog alone', () => {
    const { catalog, skipped } = skipInvalidModels(committed, committed);
    expect(catalog).toEqual(committed);
    expect(skipped).toEqual([]);
  });

  it('keeps the committed entry when the listing entry is invalid', () => {
    const { catalog, skipped } = skipInvalidModels(withModels({ [id]: broken(good) }), committed);
    expect(catalog.neon.models[id]).toBe(good);
    expect(skipped).toMatchObject([{ id, kept: true }]);
  });

  it('an invalid expiration_date falls back to the committed entry for that model', () => {
    const { catalog, skipped } = skipInvalidModels(
      withModels({ [id]: { ...good, expiration_date: '2027-02-30' } }),
      committed
    );
    expect(catalog.neon.models[id]).toBe(good);
    expect(skipped).toMatchObject([{ id, kept: true }]);
  });

  it('drops an invalid new model and publishes a new $0 model as free', () => {
    const fresh = (newId, over = {}) => ({ ...good, id: newId, ...over });
    const { catalog, skipped } = skipInvalidModels(
      withModels({
        [id]: good,
        'new-bad': broken(fresh('new-bad')),
        'new-free': fresh('new-free', { cost: { input: 0, output: 0 } }),
        'new-ok': fresh('new-ok'),
      }),
      committed
    );
    expect(Object.keys(catalog.neon.models)).toEqual([id, 'new-free', 'new-ok']);
    expect(catalog.neon.models['new-free'].cost).toEqual({ input: 0, output: 0 });
    expect(skipped.map((s) => [s.id, s.kept])).toEqual([['new-bad', false]]);
  });
});
