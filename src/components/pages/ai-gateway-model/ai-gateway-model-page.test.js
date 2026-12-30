import { describe, expect, it } from 'vitest';

import capabilities from 'app/models/capabilities.json';
import modelsData from 'app/models.json/data.json';
import { gemini4NeonPageContent } from 'constants/ai-gateway-model-page-content';

import { formatMonth, formatPricePerMillion, formatTokens } from './format';
import getFaqPageJsonLd, { htmlToText } from './get-faq-page-json-ld';
import getModelPageData from './get-model-page-data';
import { buildSpecItems } from './specs/specs';

describe('format helpers', () => {
  it('formats catalog token limits the way the catalog page does', () => {
    expect(formatTokens(1048576)).toBe('1M');
    expect(formatTokens(65536)).toBe('64K');
    expect(formatTokens(undefined)).toBeNull();
  });

  it('formats USD per million tokens without trailing zeros', () => {
    expect(formatPricePerMillion(3)).toBe('$3');
    expect(formatPricePerMillion(15)).toBe('$15');
    expect(formatPricePerMillion(0.15)).toBe('$0.15');
    expect(formatPricePerMillion(0)).toBe('Free');
    expect(formatPricePerMillion(undefined)).toBeNull();
  });

  it('formats catalog months and dates as month and year', () => {
    expect(formatMonth('2026-03')).toBe('March 2026');
    expect(formatMonth('2026-11-18')).toBe('November 2026');
    expect(formatMonth(null)).toBeNull();
  });
});

describe('getModelPageData', () => {
  it('reads gemini-4-neon from the committed catalog with verified examples', () => {
    const data = getModelPageData(gemini4NeonPageContent.modelId);

    expect(data).not.toBeNull();
    expect(data.row.name).toBe('Gemini 4 Neon');
    expect(data.row.endpoints).toEqual(['chat/completions', 'gemini']);
    expect(data.examples.length).toBeGreaterThan(0);
    // The hero shows the first example; it must be the AI SDK one.
    expect(data.examples[0].key).toBe('aisdk');
    expect(data.examples[0].code).toContain(`neon("${gemini4NeonPageContent.modelId}")`);
    data.examples.forEach((example) => {
      expect(example.code).toContain(gemini4NeonPageContent.modelId);
    });
  });

  it('returns null for a model the gateway does not serve', () => {
    expect(getModelPageData('not-a-model')).toBeNull();
  });

  it('builds the spec grid from catalog values only', () => {
    const data = getModelPageData('gemini-4-neon');
    const items = buildSpecItems(data);
    const byId = Object.fromEntries(items.map((item) => [item.id, item.value]));
    const model = modelsData.neon.models['gemini-4-neon'];

    expect(byId['model-id']).toBe('gemini-4-neon');
    expect(byId.lab).toBe('Google');
    expect(byId.context).toBe(`${formatTokens(model.limit.context)} tokens`);
    expect(byId['input-price']).toBe(formatPricePerMillion(model.cost.input));
    expect(byId['output-price']).toBe(formatPricePerMillion(model.cost.output));
    expect(byId.endpoints).toBe('Chat completions, Gemini (native)');
    items.forEach((item) => expect(item.value).toBeTruthy());
  });
});

describe('gemini4NeonPageContent', () => {
  const allText = JSON.stringify(gemini4NeonPageContent);

  it('matches a model the catalog and capabilities both list', () => {
    expect(modelsData.neon.models[gemini4NeonPageContent.modelId]).toBeDefined();
    expect(capabilities.models.some(({ id }) => id === gemini4NeonPageContent.modelId)).toBe(true);
  });

  it('follows the style rules: no em dashes, no hard-coded prices', () => {
    expect(allText).not.toContain('—');
    // Prices are read from the catalog so they can't drift; copy must not restate them.
    expect(allText).not.toMatch(/\$\d+(\.\d+)?\s*(per|\/)\s*(million|1M|M)/i);
  });

  it('has a secondary action that resolves to the model docs link key', () => {
    expect(gemini4NeonPageContent.hero.secondaryAction.linkKey).toBe('aiGatewayGemini4NeonDocs');
  });

  it('renders FAQ answers as plain text in the FAQPage schema', () => {
    const jsonLd = getFaqPageJsonLd(gemini4NeonPageContent.faqItems);

    expect(jsonLd['@type']).toBe('FAQPage');
    expect(jsonLd.mainEntity).toHaveLength(gemini4NeonPageContent.faqItems.length);
    jsonLd.mainEntity.forEach(({ name, acceptedAnswer }) => {
      expect(name).toBeTruthy();
      expect(acceptedAnswer.text).not.toMatch(/<[^>]+>/);
      expect(acceptedAnswer.text).not.toContain('&apos;');
    });
    expect(htmlToText('<p>Google&apos;s <code>x</code></p>')).toBe("Google's x");
  });
});
