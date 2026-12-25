import { describe, it, expect } from 'vitest';

import { GET } from './route.js';

// The route reads `request.nextUrl`, which Next populates. A plain URL is enough here.
const request = (query = '') => ({ nextUrl: new URL(`https://neon.com/models${query}`) });
const body = async (res) => JSON.parse(await res.text());

import catalog from '../models.json/data.json';

// /models.json is the catalog and /models builds on top of it, so /models must add
// and never restate. This is the property, asserted rather than left as a convention:
// the endpoint drifted from it twice at once — dropping `attachment` and
// `reasoning_options` because nobody added them to a hand-written field list, and
// publishing `cost: {}` for a model the catalog gives no price, which reads as free
// and made the two endpoints disagree about the same fact.
describe('/models is additive over /models.json', () => {
  it('carries every catalog field through unchanged, for every model', async () => {
    const { models } = await body(await GET(request()));
    const served = new Map(models.map((m) => [m.id, m]));

    const drift = [];
    for (const [id, entry] of Object.entries(catalog.neon.models)) {
      const model = served.get(id);
      if (!model) continue; // /models is keyed on the probe; absence is its own check
      for (const [key, value] of Object.entries(entry)) {
        if (JSON.stringify(model[key]) !== JSON.stringify(value)) {
          drift.push(
            `${id}.${key}: catalog ${JSON.stringify(value)}, /models ${JSON.stringify(model[key])}`
          );
        }
      }
    }

    expect(drift).toEqual([]);
  });

  it('does not invent a field the catalog withholds', async () => {
    const { models } = await body(await GET(request()));

    for (const model of models) {
      const entry = catalog.neon.models[model.id];
      if (!entry) continue;
      // A price the catalog does not give must be absent here too. `{}` is not
      // "unknown", it renders as free.
      expect({ id: model.id, hasCost: 'cost' in model }).toEqual({
        id: model.id,
        hasCost: 'cost' in entry,
      });
    }
  });

  it('adds what only this endpoint knows', async () => {
    const { models } = await body(await GET(request()));
    const model = models.find((m) => m.id === 'gpt-5-2');

    // The three things /models contributes on top of the catalog.
    expect(model.capabilities).toBeDefined();
    expect(model.examples.length).toBeGreaterThan(0);
    expect(typeof model.blended_cost).toBe('number');
  });
});

// The fields consumers read without guarding (the console model picker, Orbit's AI Gateway
// page). A row missing one breaks them after deploy, so a change to this shape has to fail
// here and be announced to them first. Embedding rows swap `modalities` for `dimensions`, and
// decision rows (System One) carry `capabilities.decision` instead of `modalities`.
describe('/models keeps the shape consumers read', () => {
  const shapeProblems = (model) => {
    const problems = [];
    const expectType = (path, value, type) => {
      const actual = Array.isArray(value) ? 'array' : typeof value;
      if (actual !== type) problems.push(`${model.id}.${path} is ${actual}, expected ${type}`);
    };
    expectType('id', model.id, 'string');
    expectType('name', model.name, 'string');
    expectType('provider', model.provider, 'string');
    expectType('released', model.released, 'boolean');
    expectType('examples', model.examples, 'array');
    expectType('capabilities.chat', model.capabilities?.chat, 'string');
    expectType('capabilities.deviations', model.capabilities?.deviations, 'array');
    expectType('capabilities.native_dialect', model.capabilities?.native_dialect, 'string');
    if (model.type === 'embedding') {
      expectType('dimensions', model.dimensions, 'number');
    } else if (model.type === 'decision') {
      if (model.capabilities?.decision !== true) {
        problems.push(
          `${model.id}.capabilities.decision is ${model.capabilities?.decision}, expected true`
        );
      }
    } else {
      expectType('modalities.input', model.modalities?.input, 'array');
    }
    return problems;
  };

  it.each(['chat', 'image-generation', 'web-search', 'embeddings'])(
    'every model on use_case=%s carries them',
    async (useCase) => {
      const { total, models } = await body(await GET(request(`?use_case=${useCase}`)));

      expect(total).toBe(models.length);
      expect(models.flatMap(shapeProblems)).toEqual([]);
    }
  );
});

describe('GET /models', () => {
  it.each(['chat', 'image-generation', 'web-search', 'embeddings'])(
    'allows cross-origin requests for the %s use case',
    async (useCase) => {
      const res = await GET(request(`?use_case=${useCase}`));

      expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(res.headers.get('Cache-Control')).toBe(
        'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400'
      );
    }
  );

  it('returns every served model with chat examples by default', async () => {
    const res = await GET(request());
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json');

    const payload = await body(res);
    expect(payload.use_case).toBe('chat');
    expect(payload.total).toBe(payload.models.length);
    expect(payload.models.length).toBeGreaterThan(0);
    expect(payload.probed_at).toEqual(expect.any(String));
  });

  it('scopes to a single model', async () => {
    const res = await GET(request('?model=gpt-5-4-mini'));
    const payload = await body(res);

    expect(res.status).toBe(200);
    expect(payload.model.id).toBe('gpt-5-4-mini');
    expect(payload.models).toBeUndefined();
  });

  it('404s an unknown model and lists the ones it serves', async () => {
    const res = await GET(request('?model=not-a-model'));
    const payload = await body(res);

    expect(res.status).toBe(404);
    expect(payload.error).toMatch(/not-a-model/);
    expect(payload.supported).toContain('gpt-5-4-mini');
  });

  it('400s an unknown use case', async () => {
    const res = await GET(request('?use_case=audio-transcription'));
    const payload = await body(res);

    expect(res.status).toBe(400);
    expect(payload.supported).toEqual([
      'chat',
      'image-generation',
      'web-search',
      'embeddings',
      'systemone',
    ]);
  });

  describe('example selection follows measured capability, not model family', () => {
    it('serves OpenAI SDK examples for a Gemini model that returns string content', async () => {
      const res = await GET(request('?model=gemini-3-5-flash'));
      const { model } = await body(res);
      const ids = model.examples.map((e) => e.id);
      const mastra = model.examples.find((e) => e.id === 'mastra');
      const curl = model.examples.find((e) => e.id === 'curl');

      expect(model.capabilities.chat).toBe('conforms');
      expect(model.capabilities.native_dialect).toBe('gemini');
      expect(ids).toEqual(
        expect.arrayContaining(['ai-sdk', 'mastra', 'typescript', 'python', 'curl'])
      );
      expect(mastra.files[0].content).toContain('model: "neon/gemini-3-5-flash"');
      expect(mastra.files[0].content).not.toContain('neon(');
      expect(curl.endpoint).toBe('/v1/chat/completions');
    });

    it.each(['gpt-oss-20b', 'gpt-oss-120b', 'qwen35-122b-a10b'])(
      'serves OpenAI SDK examples for conforming %s',
      async (id) => {
        const res = await GET(request(`?model=${id}`));
        const { model } = await body(res);
        const ids = model.examples.map((e) => e.id);
        const mastra = model.examples.find((e) => e.id === 'mastra');
        const curl = model.examples.find((e) => e.id === 'curl');

        expect(model.capabilities.chat).toBe('conforms');
        expect(model.capabilities.native_dialect).toBe('none');
        expect(ids).toEqual(
          expect.arrayContaining(['ai-sdk', 'mastra', 'typescript', 'python', 'curl'])
        );
        expect(mastra.files[0].content).toContain(`model: "neon/${id}"`);
        expect(mastra.files[0].content).not.toContain('neon(');
        expect(curl.endpoint).toBe('/v1/chat/completions');
      }
    );

    it('explains the array on cURL when an array-content model has no native dialect', async () => {
      const { models } = await body(await GET(request()));
      const chatOnly = models.filter(
        (m) => m.capabilities.chat === 'array-content' && m.capabilities.native_dialect === 'none'
      );
      expect(chatOnly.map((m) => m.id)).toContain('gemini-helium');

      for (const { id } of chatOnly) {
        const { model } = await body(await GET(request(`?model=${id}`)));
        expect(model.examples.map((e) => e.id)).toEqual(['ai-sdk', 'mastra', 'curl']);
        const curl = model.examples.find((e) => e.id === 'curl');
        expect(curl.endpoint).toBe('/v1/chat/completions');
        expect(curl.variantReason).toMatch(/array/);
      }
    });

    it('points cURL at Anthropic Messages for a Claude model that returns array content', async () => {
      const res = await GET(request('?model=claude-opus-5-5'));
      const { model } = await body(res);
      const ids = model.examples.map((e) => e.id);
      const curl = model.examples.find((e) => e.id === 'curl');

      // Only when it reasons, but the OpenAI SDKs cannot express "sometimes a string".
      expect(model.capabilities.chat).toBe('array-content');
      expect(ids).not.toContain('typescript');
      expect(ids).not.toContain('python');
      expect(curl.endpoint).toBe('/anthropic/v1/messages');
      expect(curl.variantReason).toBeTruthy();
    });

    // It returns a string for a trivial prompt, so only a reasoning probe catches it.
    it('serves no OpenAI SDK chat examples for claude-fable-5-1, which returns array content once it reasons', async () => {
      const res = await GET(request('?model=claude-fable-5-1'));
      const { model } = await body(res);
      const ids = model.examples.map((e) => e.id);
      const curl = model.examples.find((e) => e.id === 'curl');

      expect(model.capabilities.chat).toBe('array-content');
      expect(ids).not.toContain('typescript');
      expect(ids).not.toContain('python');
      expect(curl.endpoint).toBe('/anthropic/v1/messages');
    });

    it('keeps cURL on chat completions for a conforming Claude model', async () => {
      const res = await GET(request('?model=claude-haiku-4-5'));
      const { model } = await body(res);
      const curl = model.examples.find((e) => e.id === 'curl');

      // A native dialect alone is not a reason to leave the portable route.
      expect(model.capabilities.chat).toBe('conforms');
      expect(model.capabilities.native_dialect).toBe('anthropic');
      expect(curl.endpoint).toBe('/v1/chat/completions');
    });

    it('gives Mastra a provider instance when the neon/ string cannot work', async () => {
      const res = await GET(request('?model=claude-opus-5-5'));
      const { model } = await body(res);
      const mastra = model.examples.find((e) => e.id === 'mastra');

      expect(model.capabilities.chat).toBe('array-content');
      expect(mastra.dependencies).toContain('@neon/ai-sdk-provider');
      expect(mastra.files[0].content).toContain('model: neon(');
    });

    it('uses the neon/ string for a conforming model', async () => {
      const res = await GET(request('?model=gpt-5-4-mini'));
      const { model } = await body(res);
      const mastra = model.examples.find((e) => e.id === 'mastra');

      expect(mastra.dependencies).toEqual(['@mastra/core']);
      expect(mastra.files[0].content).toContain('model: "neon/gpt-5-4-mini"');
    });

    it('routes codex through the Responses API', async () => {
      const res = await GET(request('?model=gpt-5-3-codex'));
      const { model } = await body(res);
      const ts = model.examples.find((e) => e.id === 'typescript');

      expect(model.capabilities.chat).toBe('not-served');
      expect(ts.endpoint).toBe('/openai/v1/responses');
      expect(ts.files[0].content).toContain('client.responses.create');
    });
  });

  describe('unsupported use cases', () => {
    it('explains why rather than returning examples that would fail', async () => {
      const res = await GET(request('?model=gemini-3-5-flash&use_case=web-search'));
      const { model } = await body(res);

      expect(model.examples).toEqual([]);
      expect(model.unsupported).toMatch(/web_search/);
    });

    it('returns image examples for a model that supports the tool', async () => {
      const res = await GET(request('?model=gpt-5-4-nano&use_case=image-generation'));
      const { model } = await body(res);

      expect(model.unsupported).toBeUndefined();
      expect(model.examples.map((e) => e.id)).toEqual(['ai-sdk', 'mastra', 'typescript', 'python']);
    });

    it.each([
      'gemini-3-pro-image',
      'gemini-3-1-flash-image',
      'gemini-nano-banana-2-1',
      'gemini-nano-banana-3',
    ])('returns native image examples for %s, which returns the image itself', async (id) => {
      const res = await GET(request(`?model=${id}&use_case=image-generation`));
      const { model } = await body(res);

      expect(model.unsupported).toBeUndefined();
      expect(model.capabilities.image_output).toBe(true);
      expect(model.examples.map((e) => [e.id, e.endpoint])).toEqual([
        ['ai-sdk', '/v1/chat/completions (via provider)'],
        ['typescript', `/gemini/v1beta/models/${id}:generateContent`],
        ['python', `/gemini/v1beta/models/${id}:generateContent`],
        ['curl', '/v1/chat/completions'],
      ]);
      for (const example of model.examples) {
        expect(example.files[0].content).not.toContain('image_generation');
      }
    });

    it.each([
      ['gemini-nano-banana-2-1', 'png'],
      ['gemini-nano-banana-3', 'jpeg'],
    ])('saves %s images with the .%s extension it returns', async (id, extension) => {
      const res = await GET(request(`?model=${id}&use_case=image-generation`));
      const { model } = await body(res);

      for (const example of model.examples) {
        const [, saved] = example.files[0].content.match(/image(?:-\$?\{i\})?\.(png|jpeg)/);
        expect(saved).toBe(extension);
      }
    });

    it('does not mark tool-only image models as returning images themselves', async () => {
      const res = await GET(request('?model=gpt-5-4-nano&use_case=image-generation'));
      const { model } = await body(res);

      expect(model.capabilities.image_output).toBe(false);
    });

    it('carries the provider-executed tool in the Mastra tool examples', async () => {
      for (const useCase of ['image-generation', 'web-search']) {
        const res = await GET(request(`?model=gpt-5-4-nano&use_case=${useCase}`));
        const { model } = await body(res);
        const mastra = model.examples.find((e) => e.id === 'mastra');

        // The tool factory lives in the provider package even though the model is a router string.
        expect(mastra.dependencies).toContain('@neon/ai-sdk-provider');
        expect(mastra.files[0].content).toContain('model: "neon/gpt-5-4-nano"');
        expect(mastra.files[0].content).toContain('neon.tools.');
      }
    });
  });

  describe('systemone', () => {
    it.each(['typesafeai-jev-1-14-0', 'openjev-qwen35-4b'])(
      'serves AI SDK, TypeScript, Python and cURL decision examples for %s',
      async (id) => {
        const res = await GET(request(`?model=${id}&use_case=systemone`));
        const { model } = await body(res);

        expect(model.unsupported).toBeUndefined();
        expect(model.capabilities.decision).toBe(true);
        expect(model.examples.map((e) => e.id)).toEqual(['ai-sdk', 'typescript', 'python', 'curl']);
        for (const example of model.examples) {
          expect(example.endpoint).toMatch(/^\/typesafe\/v1\/systemone/);
          expect(example.files[0].content).toContain(id);
        }
        const [aiSdk, typescript, python] = model.examples;
        expect(aiSdk.files[0].content).toContain(`neon.decisionModel("${id}")`);
        expect(aiSdk.dependencies).toEqual(['ai@7', '@neon/ai-sdk-provider']);
        expect(typescript.dependencies).toEqual(['@typesafe-ai/sdk']);
        expect(python.dependencies).toEqual(['typesafe-sdk']);
      }
    );

    it('refuses systemone for a chat model', async () => {
      const res = await GET(request('?model=gpt-5-4-mini&use_case=systemone'));
      const { model } = await body(res);

      expect(model.examples).toEqual([]);
      expect(model.unsupported).toMatch(/not a System One decision model/);
    });

    it('refuses chat for a decision model with a message pointing at the systemone use case', async () => {
      const res = await GET(request('?model=typesafeai-jev-1-14-0'));
      const { model } = await body(res);

      expect(model.examples).toEqual([]);
      expect(model.unsupported).toMatch(/systemone use case/);
      expect(model.capabilities.chat).toBe('not-served');
    });
  });

  describe('embeddings', () => {
    it('serves AI SDK/Mastra/TypeScript/Python/cURL examples for an embedding model', async () => {
      const res = await GET(request('?model=qwen3-embedding-0-6b&use_case=embeddings'));
      const { model } = await body(res);
      const byId = Object.fromEntries(model.examples.map((e) => [e.id, e]));

      expect(model.unsupported).toBeUndefined();
      expect(Object.keys(byId)).toEqual(['ai-sdk', 'mastra', 'typescript', 'python', 'curl']);
      for (const example of model.examples) {
        expect(example.endpoint).toMatch(/^\/v1\/embeddings/);
        expect(example.files[0].content).toContain('qwen3-embedding-0-6b');
      }
      expect(byId['ai-sdk'].files[0].content).toContain(
        'neon.embeddingModel("qwen3-embedding-0-6b")'
      );
      expect(byId.mastra.files[0].content).toContain(
        'new ModelRouterEmbeddingModel("neon/qwen3-embedding-0-6b")'
      );
      for (const id of ['typescript', 'python', 'curl']) {
        expect(byId[id].files[0].content).toContain('encoding_format');
      }
    });

    it('refuses embeddings for a chat model rather than returning examples that would fail', async () => {
      const res = await GET(request('?model=gpt-5-4-mini&use_case=embeddings'));
      const { model } = await body(res);

      expect(model.examples).toEqual([]);
      expect(model.unsupported).toMatch(/not an embedding model/);
    });

    it('refuses chat completions for an embedding model with a message pointing at the right use case', async () => {
      const res = await GET(request('?model=gte-large-en'));
      const { model } = await body(res);

      expect(model.examples).toEqual([]);
      expect(model.unsupported).toMatch(/embedding model/);
      expect(model.capabilities.chat).toBe('not-served');
    });

    // Embeddings bill on input tokens only — there is no completion to charge for, so
    // neither model has an output rate.
    it('carries dimensions and an input-only cost, no invented output rate', () => {
      expect(catalog.neon.models['qwen3-embedding-0-6b'].cost).toEqual({ input: 0.02 });
      expect(catalog.neon.models['gte-large-en'].cost).toEqual({ input: 0.13 });
      for (const id of ['qwen3-embedding-0-6b', 'gte-large-en']) {
        expect(catalog.neon.models[id].type).toBe('embedding');
        expect(catalog.neon.models[id].dimensions).toBe(1024);
        expect(catalog.neon.models[id].cost.output).toBeUndefined();
      }
    });
  });

  it('every example is self-describing enough to run', async () => {
    const res = await GET(request());
    const { models } = await body(res);

    for (const model of models) {
      for (const example of model.examples) {
        expect(example.files.length).toBeGreaterThan(0);
        expect(example.files[0].content.length).toBeGreaterThan(0);
        expect(example.envVars).toContain('NEON_AI_GATEWAY_TOKEN');
        expect(example.endpoint).toEqual(expect.any(String));
        expect(Array.isArray(example.dependencies)).toBe(true);
      }
    }
  });
});
