import { describe, expect, it } from 'vitest';

import { renderAiGatewayModelIndex } from './model-markdown';

const createRow = ({ id, inputs, isImageCapable }) => ({
  id,
  name: id,
  lab: 'openai',
  labName: 'OpenAI',
  provider: 'databricks',
  providerName: 'Databricks',
  inputs,
  inputsLabel: inputs.join(', '),
  contextLabel: '1K',
  releaseLabel: 'Sep 2026',
  reasoning: false,
  costInputLabel: '$1',
  costOutputLabel: '$2',
  endpoints: ['openai/responses'],
  openWeights: false,
  isImageCapable,
  hasMeasuredCapabilities: true,
});

describe('AI Gateway model Markdown index', () => {
  it('uses the same text and image predicates as the interactive catalog', () => {
    const markdown = renderAiGatewayModelIndex([
      createRow({ id: 'text-model', inputs: ['text'], isImageCapable: false }),
      createRow({ id: 'image-only-model', inputs: ['image'], isImageCapable: true }),
      createRow({ id: 'audio-only-model', inputs: ['audio'], isImageCapable: false }),
    ]);
    const [textSection, afterText] = markdown.split('### Image models');
    const [imageSection, otherSection] = afterText.split('### Other models');

    expect(textSection).toContain('#### OpenAI');
    expect(textSection).toContain('| `text-model` | text |');
    expect(markdown).not.toContain('Databricks');
    expect(textSection).not.toContain('image-only-model');
    expect(textSection).not.toContain('audio-only-model');
    expect(imageSection).toContain('image-only-model');
    expect(imageSection).not.toContain('audio-only-model');
    expect(otherSection).toContain('audio-only-model');
  });

  it('escapes dynamic values without breaking the model table', () => {
    const row = {
      ...createRow({ id: 'model|`next', inputs: ['text'], isImageCapable: false }),
      name: 'Model | [Next]\nLine',
      inputsLabel: 'text \\| image\npdf',
      endpoints: ['openai/responses | beta'],
      hasMeasuredCapabilities: false,
    };

    const markdown = renderAiGatewayModelIndex([row]);

    expect(markdown).toContain(
      '[Model \\| \\[Next\\] Line](https://neon.com/docs/ai-gateway/models/model%7C%60next.md)'
    );
    expect(markdown).toContain('<code>model&#124;&#96;next</code>');
    expect(markdown).toContain('text \\\\\\| image<br>pdf');
    expect(markdown).toContain('openai/responses \\| beta');
    expect(markdown).toContain(
      'Verified code examples are not currently available for: <code>model&#124;&#96;next</code>.'
    );
  });

  it('shows the image output price next to the text output price only when there is one', () => {
    const markdown = renderAiGatewayModelIndex([
      createRow({ id: 'text-model', inputs: ['text'], isImageCapable: false }),
      {
        ...createRow({ id: 'image-output-model', inputs: ['text'], isImageCapable: false }),
        costOutputLabel: '$12',
        costOutputImageLabel: '$120',
      },
    ]);

    expect(markdown).toContain('| $1 | $2 | openai/responses |');
    expect(markdown).toContain('| $1 | $12 (image $120) | openai/responses |');
  });

  it('gives embedding models their own section, out of Text and Other', () => {
    const embeddingRow = {
      ...createRow({ id: 'qwen3-embedding-0-6b', inputs: [], isImageCapable: false }),
      dimensions: 1024,
      isEmbedding: true,
      endpoints: ['embeddings'],
    };
    const markdown = renderAiGatewayModelIndex([
      createRow({ id: 'text-model', inputs: ['text'], isImageCapable: false }),
      embeddingRow,
    ]);
    const [textSection, embeddingSection] = markdown.split('### Embedding models');

    expect(textSection).not.toContain('qwen3-embedding-0-6b');
    expect(embeddingSection).toContain('qwen3-embedding-0-6b');
    expect(embeddingSection).toContain('| `qwen3-embedding-0-6b` | OpenAI | 1024 |');
  });

  it('gives decision models their own section, out of Text and Other', () => {
    const decisionRow = {
      ...createRow({ id: 'example-decision', inputs: [], isImageCapable: false }),
      isDecision: true,
      endpoints: [],
    };
    const markdown = renderAiGatewayModelIndex([
      createRow({ id: 'text-model', inputs: ['text'], isImageCapable: false }),
      decisionRow,
    ]);
    const [beforeDecision, decisionSection] = markdown.split('### Decision models');

    expect(beforeDecision).not.toContain('example-decision');
    expect(beforeDecision).not.toContain('### Other models');
    expect(decisionSection).toContain('| `example-decision` | OpenAI | 1K | Sep 2026 |');
  });

  it('index rows append Retiring <date> only when set', () => {
    const textRow = createRow({ id: 'text-model', inputs: ['text'], isImageCapable: false });
    const embeddingRow = {
      ...createRow({ id: 'embedding-model', inputs: [], isImageCapable: false }),
      dimensions: 1024,
      isEmbedding: true,
    };
    const decisionRow = {
      ...createRow({ id: 'decision-model', inputs: [], isImageCapable: false }),
      isDecision: true,
    };
    const link = (id) => `[${id}](https://neon.com/docs/ai-gateway/models/${id}.md)`;
    const render = (over) =>
      renderAiGatewayModelIndex([
        { ...textRow, ...over },
        { ...embeddingRow, ...over },
        { ...decisionRow, ...over },
      ]);

    const retiring = render({ expirationLabel: 'Jan 5, 2027' });
    for (const id of ['text-model', 'embedding-model', 'decision-model']) {
      expect(retiring).toContain(`| ${link(id)} (Retiring Jan 5, 2027) |`);
    }

    for (const over of [{ expirationLabel: null }, {}]) {
      const plain = render(over);
      expect(plain).not.toContain('Retiring');
      for (const id of ['text-model', 'embedding-model', 'decision-model']) {
        expect(plain).toContain(`| ${link(id)} |`);
      }
    }
  });
});
