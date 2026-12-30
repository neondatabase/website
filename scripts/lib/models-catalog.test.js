import fs from 'fs';
import path from 'path';

import { describe, expect, it } from 'vitest';

import { classifyDrift, validateCatalog } from './models-catalog.mjs';

const CATALOG = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../src/app/models.json/data.json'), 'utf-8')
);

const model = (over = {}) => ({
  id: 'a',
  name: 'A',
  lab: 'openai',
  provider: 'databricks',
  family: 'gpt',
  released: true,
  attachment: false,
  reasoning: false,
  tool_call: true,
  temperature: true,
  modalities: { input: ['text'], output: ['text'] },
  limit: { context: 1000, output: 100 },
  open_weights: false,
  release_date: '2026-01-01',
  last_updated: '2026-01-01',
  ...over,
});

const catalog = (models) => ({
  neon: { id: 'neon', name: 'Neon', api: 'x', env: [], doc: 'x', models },
});

const embeddingModel = (over = {}) => ({
  id: 'a',
  name: 'A',
  lab: 'alibaba',
  provider: 'alibaba',
  family: 'text-embedding',
  released: true,
  type: 'embedding',
  dimensions: 1024,
  open_weights: true,
  release_date: '2026-01-01',
  last_updated: '2026-01-01',
  ...over,
});

const decisionModel = (over = {}) => ({
  id: 'a',
  name: 'A',
  lab: 'example',
  provider: 'example',
  family: 'decision',
  released: true,
  type: 'decision',
  open_weights: true,
  release_date: '2026-01-01',
  last_updated: '2026-01-01',
  cost: { input: 0.1 },
  ...over,
});

describe('classifyDrift', () => {
  it('reports no drift when the mirror matches', () => {
    const both = { a: model() };
    const drift = classifyDrift(both, { a: model() });

    expect(drift.inSync).toBe(true);
    expect(drift.hasSyncDebt).toBe(false);
    expect(drift.hasFault).toBe(false);
  });

  // The case this whole change exists for: we publish a model, the upstream PR
  // is still open. That is an in-flight change, not a fault.
  it('treats a model we publish and models.dev lacks as sync debt, not a fault', () => {
    const drift = classifyDrift({ a: model(), b: model({ id: 'b', name: 'B' }) }, { a: model() });

    expect(drift.awaitingUpstream).toEqual(['b']);
    expect(drift.hasSyncDebt).toBe(true);
    expect(drift.hasFault).toBe(false);
  });

  it('treats a model models.dev lists and we do not as a fault', () => {
    const drift = classifyDrift({ a: model() }, { a: model(), z: model({ id: 'z', name: 'Z' }) });

    expect(drift.missingFromWebsite).toEqual(['z']);
    expect(drift.hasFault).toBe(true);
  });

  // Direction is not inferable from a symmetric comparison — we may have
  // corrected a price, or the entry may have been edited upstream — so a field
  // difference is surfaced for review rather than failing the run.
  it('reports a differing field as sync debt and names both sides', () => {
    const drift = classifyDrift(
      { a: model({ cost: { input: 30 } }) },
      { a: model({ cost: { input: 3 } }) }
    );

    expect(drift.hasSyncDebt).toBe(true);
    expect(drift.hasFault).toBe(false);
    expect(drift.fieldDrift).toEqual([
      { id: 'a', fields: [{ field: 'cost', website: { input: 30 }, modelsDev: { input: 3 } }] },
    ]);
  });

  it('ignores fields outside the compared set', () => {
    const drift = classifyDrift(
      { a: model({ description: 'ours' }) },
      { a: model({ description: 'theirs', benchmarks: [] }) }
    );

    expect(drift.inSync).toBe(true);
  });

  it('does not count an image output rate models.dev cannot carry as drift', () => {
    const drift = classifyDrift(
      { a: model({ cost: { input: 2, output: 12, output_image: 120 } }) },
      { a: model({ cost: { input: 2, output: 12 } }) }
    );

    expect(drift.inSync).toBe(true);
  });

  it('ignores key order within a compared field', () => {
    const drift = classifyDrift(
      { a: model({ cost: { input: 1, output: 2 } }) },
      { a: model({ cost: { output: 2, input: 1 } }) }
    );

    expect(drift.inSync).toBe(true);
  });

  it('separates a fault from sync debt when both are present', () => {
    const drift = classifyDrift(
      { a: model(), b: model({ id: 'b', name: 'B' }) },
      { a: model(), z: model({ id: 'z', name: 'Z' }) }
    );

    expect(drift.awaitingUpstream).toEqual(['b']);
    expect(drift.missingFromWebsite).toEqual(['z']);
    expect(drift.hasFault).toBe(true);
  });

  it('skips a model we have not released, whether or not models.dev lists it', () => {
    const drift = classifyDrift(
      {
        a: model(),
        b: model({ id: 'b', name: 'B', released: false }),
        c: model({ id: 'c', name: 'C', released: false, cost: { input: 1 } }),
      },
      { a: model(), c: model({ id: 'c', name: 'C', cost: { input: 2 } }) }
    );

    expect(drift.inSync).toBe(true);
    expect(drift.unreleased).toEqual(['b', 'c']);
  });
});

describe('validateCatalog', () => {
  it('accepts the catalog we actually publish', () => {
    expect(validateCatalog(CATALOG)).toEqual([]);
  });

  it('rejects a map key that disagrees with the model id', () => {
    const errors = validateCatalog(catalog({ 'gpt-5': model({ id: 'gpt-5-mini' }) }));

    expect(errors).toEqual([expect.stringContaining('expected gpt-5')]);
  });

  it.each([
    ['name', { name: '' }],
    ['lab', { lab: undefined }],
    ['provider', { provider: undefined }],
    ['family', { family: 42 }],
  ])('rejects a missing or malformed %s', (field, over) => {
    const errors = validateCatalog(catalog({ a: model(over) }));

    expect(errors).toEqual([expect.stringContaining(`a.${field}`)]);
  });

  it.each([
    ['name', { name: "{[]['constructor']['constructor']('return 1')()}" }],
    ['lab', { lab: '<b>' }],
    ['provider', { provider: '<script>' }],
    ['family', { family: 'gpt}' }],
  ])('rejects MDX syntax in %s, which the detail page would evaluate', (field, over) => {
    const errors = validateCatalog(catalog({ a: model(over) }));

    expect(errors).toEqual([`a.${field} must not contain {, }, < or >`]);
  });

  it('rejects a non-boolean capability flag', () => {
    const errors = validateCatalog(catalog({ a: model({ tool_call: 'yes' }) }));

    expect(errors).toEqual([expect.stringContaining('a.tool_call must be a boolean')]);
  });

  it('rejects a malformed date', () => {
    const errors = validateCatalog(catalog({ a: model({ release_date: '07/2026' }) }));

    expect(errors).toEqual([expect.stringContaining('a.release_date must be a real')]);
  });

  it('rejects a non-positive limit', () => {
    const errors = validateCatalog(catalog({ a: model({ limit: { context: 0, output: 100 } }) }));

    expect(errors).toEqual([expect.stringContaining('a.limit.context must be a positive integer')]);
  });

  it('rejects a negative or non-numeric price', () => {
    const errors = validateCatalog(catalog({ a: model({ cost: { input: -1, output: 'free' } }) }));

    expect(errors.join(' ')).toContain('a.cost.input');
    expect(errors.join(' ')).toContain('a.cost.output');
  });

  it('validates prices nested in a context tier', () => {
    const errors = validateCatalog(
      catalog({
        a: model({
          cost: {
            input: 1,
            output: 2,
            tiers: [{ tier: { type: 'context', size: 272000 }, input: -2, output: 4 }],
          },
        }),
      })
    );

    expect(errors).toEqual([expect.stringContaining('a.cost.tiers[0].input')]);
  });

  // The tier descriptor sits alongside the rates but is metadata, so it must not
  // be rate-checked — `size` is a token count, not a price.
  it('accepts a well-formed tier without complaining about its descriptor', () => {
    const errors = validateCatalog(
      catalog({
        a: model({
          cost: {
            input: 1,
            output: 2,
            tiers: [{ tier: { type: 'context', size: 272000 }, input: 2, output: 4 }],
          },
        }),
      })
    );

    expect(errors).toEqual([]);
  });

  it('rejects reasoning_options on a model that is not marked reasoning', () => {
    const errors = validateCatalog(
      catalog({ a: model({ reasoning: false, reasoning_options: [{ type: 'toggle' }] }) })
    );

    expect(errors).toEqual([expect.stringContaining('a.reasoning is not true')]);
  });

  it('rejects an effort option with no values', () => {
    const errors = validateCatalog(
      catalog({ a: model({ reasoning: true, reasoning_options: [{ type: 'effort' }] }) })
    );

    expect(errors).toEqual([expect.stringContaining('effort option without `values`')]);
  });

  // Real entries omit these, and demanding them would force a placeholder price
  // or date, which is worse than an absent field.
  it('accepts a model with no cost, knowledge or structured_output', () => {
    expect(validateCatalog(catalog({ a: model() }))).toEqual([]);
  });

  it('rejects an empty cost block instead of publishing a price of nothing', () => {
    // A model whose price is unknown omits `cost`. `{}` renders as free.
    expect(validateCatalog(catalog({ a: model({ cost: {} }) }))).toEqual([
      expect.stringContaining('needs both an input and an output rate'),
    ]);
    expect(validateCatalog(catalog({ a: model({ cost: { input: 1 } }) }))).toEqual([
      expect.stringContaining('needs both an input and an output rate'),
    ]);
  });

  it('rejects an unrecognised rate key rather than publishing it unchecked', () => {
    const errors = validateCatalog(
      catalog({ a: model({ cost: { input: 1, output: 2, per_wish: 3 } }) })
    );

    expect(errors).toEqual([expect.stringContaining('a.cost.per_wish is not a known rate')]);
  });

  it('accepts an image output rate and holds it to the same rules as other rates', () => {
    const priced = (outputImage) =>
      validateCatalog(
        catalog({ a: model({ cost: { input: 2, output: 12, output_image: outputImage } }) })
      );

    expect(priced(120)).toEqual([]);
    expect(priced('120')).toEqual([expect.stringContaining('a.cost.output_image')]);
    expect(priced(-1)).toEqual([expect.stringContaining('a.cost.output_image')]);
  });

  it('rejects a malformed or duplicated tier descriptor', () => {
    const bad = validateCatalog(
      catalog({
        a: model({
          cost: {
            input: 1,
            output: 2,
            tiers: [{ tier: { type: 42, size: -1 }, input: 3, output: 6 }],
          },
        }),
      })
    );
    expect(bad).toEqual([
      expect.stringContaining('tier.type must be "context"'),
      expect.stringContaining('tier.size must be a positive integer'),
    ]);

    const tier = { tier: { type: 'context', size: 272000 }, input: 3, output: 6 };
    const dupe = validateCatalog(
      catalog({ a: model({ cost: { input: 1, output: 2, tiers: [tier, tier] } }) })
    );
    expect(dupe).toEqual([expect.stringContaining('two entries for context:272000')]);
  });

  it('rejects a date that matches the format but is not a real day', () => {
    const errors = validateCatalog(catalog({ a: model({ release_date: '2026-02-31' }) }));

    expect(errors).toEqual([expect.stringContaining('must be a real YYYY-MM-DD date')]);
  });

  it('accepts null and missing expiration_date', () => {
    for (const make of [model, embeddingModel, decisionModel]) {
      expect(validateCatalog(catalog({ a: make() }))).toEqual([]);
      expect(validateCatalog(catalog({ a: make({ expiration_date: null }) }))).toEqual([]);
    }
  });

  it('accepts a valid YYYY-MM-DD and a leap day', () => {
    for (const make of [model, embeddingModel, decisionModel]) {
      for (const expiration_date of ['2027-01-05', '2028-02-29']) {
        expect(validateCatalog(catalog({ a: make({ expiration_date }) }))).toEqual([]);
      }
    }
  });

  it('rejects YYYY-MM, impossible dates and non-string values', () => {
    for (const expiration_date of [
      '2027-01',
      '2027-02-30',
      '2027-02-29',
      '01/05/2027',
      20270105,
      true,
      {},
    ]) {
      const errors = validateCatalog(catalog({ a: model({ expiration_date }) }));

      expect(errors).toEqual([
        expect.stringContaining('a.expiration_date must be null or a YYYY-MM-DD date'),
      ]);
    }
  });

  it('date keys still accept YYYY-MM', () => {
    const errors = validateCatalog(
      catalog({
        a: model({ release_date: '2026-01', last_updated: '2026-02', knowledge: '2025-12' }),
      })
    );

    expect(errors).toEqual([]);
  });

  it('rejects a non-boolean structured_output', () => {
    const errors = validateCatalog(catalog({ a: model({ structured_output: 'yes' }) }));

    expect(errors).toEqual([expect.stringContaining('a.structured_output must be a boolean')]);
  });

  it('rejects an array where an object is required', () => {
    expect(validateCatalog(catalog({ a: model({ limit: [1, 2] }) }))).toEqual([
      expect.stringContaining('a.limit must be an object'),
    ]);
    expect(validateCatalog(catalog({ a: model({ modalities: [] }) }))).toEqual([
      expect.stringContaining('a.modalities must be an object'),
    ]);
  });

  it('rejects a model keyed by an empty string', () => {
    const errors = validateCatalog(catalog({ '': model({ id: '' }) }));

    expect(errors).toEqual(
      expect.arrayContaining([expect.stringContaining('keyed by an empty string')])
    );
  });

  it('rejects a model missing a required field', () => {
    const { limit: _limit, ...withoutLimit } = model();
    const errors = validateCatalog(catalog({ a: withoutLimit }));

    expect(errors).toEqual([expect.stringContaining('a.limit is missing')]);
  });

  describe('released', () => {
    it('is required on chat and embedding models alike', () => {
      const { released: _chat, ...chat } = model();
      const { released: _embedding, ...embedding } = embeddingModel({ id: 'b' });

      expect(validateCatalog(catalog({ a: chat, b: embedding }))).toEqual([
        'a.released is missing',
        'b.released is missing',
      ]);
    });

    it('accepts false for a model cataloged ahead of its announcement', () => {
      expect(validateCatalog(catalog({ a: model({ released: false }) }))).toEqual([]);
    });

    it('rejects a non-boolean', () => {
      expect(validateCatalog(catalog({ a: model({ released: 'yes' }) }))).toEqual([
        'a.released must be a boolean',
      ]);
    });
  });

  it('rejects an unknown modality or limit key', () => {
    expect(
      validateCatalog(
        catalog({ a: model({ modalities: { input: ['telepathy'], output: ['text'] } }) })
      )
    ).toEqual([expect.stringContaining('unknown modalities: telepathy')]);
    expect(validateCatalog(catalog({ a: model({ limit: { output: 100, vibes: 10 } }) }))).toEqual([
      expect.stringContaining('a.limit.vibes is not a known limit'),
    ]);
  });

  it('rejects an unknown reasoning option type', () => {
    const errors = validateCatalog(
      catalog({ a: model({ reasoning: true, reasoning_options: [{ type: 'vibes' }] }) })
    );

    expect(errors).toEqual([
      expect.stringContaining('must be one of toggle, effort, budget_tokens'),
    ]);
  });

  it('accepts the reasoning option types the catalog actually uses', () => {
    const errors = validateCatalog(
      catalog({
        a: model({
          reasoning: true,
          reasoning_options: [
            { type: 'toggle' },
            { type: 'effort', values: ['low'] },
            { type: 'budget_tokens' },
          ],
        }),
      })
    );

    expect(errors).toEqual([]);
  });

  // Taken from the resolved-model schema in models.dev, not guessed: it is
  // alpha | beta | deprecated, and a tier type is the literal "context".
  it('accepts the statuses upstream defines and rejects the rest', () => {
    for (const status of ['alpha', 'beta', 'deprecated']) {
      expect(validateCatalog(catalog({ a: model({ status }) }))).toEqual([]);
    }
    for (const status of [7, 'retired']) {
      expect(validateCatalog(catalog({ a: model({ status }) }))).toEqual([
        expect.stringContaining('a.status must be one of'),
      ]);
    }
  });

  it('rejects a tier type other than context', () => {
    const errors = validateCatalog(
      catalog({
        a: model({
          cost: {
            input: 1,
            output: 2,
            tiers: [{ tier: { type: 'phase', size: 10 }, input: 1, output: 2 }],
          },
        }),
      })
    );

    expect(errors).toEqual([expect.stringContaining('tier.type must be "context"')]);
  });

  it('rejects an empty limit', () => {
    expect(validateCatalog(catalog({ a: model({ limit: {} }) }))).toEqual([
      expect.stringContaining('a.limit.output is missing'),
    ]);
  });

  // An empty nested block says the condition it names is free.
  it('holds a nested cost block to the same rules as the top level', () => {
    expect(
      validateCatalog(
        catalog({ a: model({ cost: { input: 1, output: 2, context_over_200k: {} } }) })
      )
    ).toEqual([
      expect.stringContaining('a.cost.context_over_200k needs both an input and an output'),
    ]);
    expect(
      validateCatalog(catalog({ a: model({ cost: { input: 1, output: 2, per_wish: {} } }) }))
    ).toEqual([expect.stringContaining('a.cost.per_wish is not a known rate')]);
  });

  it('rejects a tier that carries a descriptor but no rates', () => {
    const errors = validateCatalog(
      catalog({
        a: model({
          cost: { input: 1, output: 2, tiers: [{ tier: { type: 'context', size: 272000 } }] },
        }),
      })
    );

    expect(errors).toEqual([
      expect.stringContaining('a.cost.tiers[0] needs both an input and an output'),
    ]);
  });

  it('rejects a catalog with no models rather than passing vacuously', () => {
    expect(validateCatalog(catalog({}))).toEqual([expect.stringContaining('empty')]);
    expect(validateCatalog({})).toEqual([expect.stringContaining('missing the top-level')]);
  });

  describe('type: "embedding"', () => {
    it('accepts a well-formed embedding model with none of the chat fields', () => {
      expect(validateCatalog(catalog({ a: embeddingModel() }))).toEqual([]);
    });

    it('rejects an unknown type', () => {
      const errors = validateCatalog(catalog({ a: embeddingModel({ type: 'vision' }) }));

      expect(errors).toEqual(
        expect.arrayContaining([expect.stringContaining('a.type must be one of embedding')])
      );
    });

    it('requires dimensions instead of the chat-shaped fields', () => {
      const { dimensions: _dimensions, ...withoutDimensions } = embeddingModel();
      const errors = validateCatalog(catalog({ a: withoutDimensions }));

      expect(errors).toEqual([expect.stringContaining('a.dimensions is missing')]);
    });

    it('does not require reasoning, tool_call, attachment, modalities, or limit', () => {
      expect(validateCatalog(catalog({ a: embeddingModel() }))).toEqual([]);
    });

    it('rejects a non-positive dimensions value', () => {
      const errors = validateCatalog(catalog({ a: embeddingModel({ dimensions: 0 }) }));

      expect(errors).toEqual([expect.stringContaining('a.dimensions must be a positive integer')]);
    });

    it('accepts input-only cost — there is no completion to charge for', () => {
      expect(validateCatalog(catalog({ a: embeddingModel({ cost: { input: 0.02 } }) }))).toEqual(
        []
      );
    });

    it('still rejects an empty cost block — and a cost with only an output rate', () => {
      expect(validateCatalog(catalog({ a: embeddingModel({ cost: {} }) }))).toEqual([
        expect.stringContaining('needs an input rate'),
      ]);
      expect(validateCatalog(catalog({ a: embeddingModel({ cost: { output: 0 } }) }))).toEqual([
        expect.stringContaining('needs an input rate'),
      ]);
    });
  });

  describe('type: "decision"', () => {
    it('accepts a decision model with input-only cost and no chat fields, limits or dimensions', () => {
      expect(validateCatalog(catalog({ a: decisionModel() }))).toEqual([]);
    });

    it('accepts a context window without an output limit', () => {
      expect(validateCatalog(catalog({ a: decisionModel({ limit: { context: 65536 } }) }))).toEqual(
        []
      );
      expect(validateCatalog(catalog({ a: decisionModel({ limit: { context: 0 } }) }))).toEqual([
        expect.stringContaining('a.limit.context must be a positive integer'),
      ]);
    });

    it('still rejects an empty cost block', () => {
      expect(validateCatalog(catalog({ a: decisionModel({ cost: {} }) }))).toEqual([
        expect.stringContaining('needs an input rate'),
      ]);
    });

    it('requires the identifying fields', () => {
      const { open_weights: _openWeights, ...without } = decisionModel();
      expect(validateCatalog(catalog({ a: without }))).toEqual([
        expect.stringContaining('a.open_weights is missing'),
      ]);
    });
  });
});
