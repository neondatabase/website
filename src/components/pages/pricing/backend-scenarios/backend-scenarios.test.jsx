import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import BackendScenarios from './backend-scenarios';
import scenarios from './data/scenarios';
import formatUsd from './format-usd';

vi.mock('icons/chevron-down.inline.svg', () => ({ default: () => null }));

const markdown = readFileSync(join(process.cwd(), 'public', 'pricing.md'), 'utf8');
const section = document.createElement('div');
section.innerHTML = renderToStaticMarkup(<BackendScenarios />);

describe('backend estimates without client JavaScript', () => {
  it.each(scenarios)('exposes the complete $name card in HTML and Markdown', (app) => {
    const card = section.querySelector(`article#${app.id}`);
    const heading = `#### ${app.name} (${app.load})`;
    expect(markdown).toContain(heading);
    const details = markdown.split(heading)[1].split('\n###')[0].toLowerCase();
    expect(card.querySelector('h3').textContent.trim()).toBe(app.name);
    for (const text of [
      app.description,
      app.architecture,
      ...app.specs.map(({ value }) => value),
    ]) {
      expect(card.textContent).toContain(text);
      expect(details).toContain(text.toLowerCase());
    }
    for (const [label, plan] of [
      ['Launch', app.launch],
      ['Scale', app.scale],
    ]) {
      if (!plan) continue;
      expect(card.textContent).toContain(`${label} ${formatUsd(plan.total)}/mo`);
      expect(details).toContain(`${label.toLowerCase()}: ${formatUsd(plan.total)}/month`);
      expect(plan.total).toBe(
        Math.round(plan.database + plan.objectStorage + plan.functions + plan.egress)
      );
    }
  });

  it('matches every HTML cost cell to pricing.md, including cents and omitted plans', () => {
    const table = section.querySelector('table');
    const headers = [...table.querySelectorAll('thead th[scope="col"] a')];
    expect(headers.map((link) => link.hash)).toEqual(scenarios.map(({ id }) => `#${id}`));
    const rows = markdown
      .split('### Monthly cost per product')[1]
      .split('### The example apps')[0]
      .split('\n')
      .filter((line) => line.startsWith('|'))
      .slice(2);
    const body = [...table.querySelectorAll('tbody tr')];
    expect(body).toHaveLength(8);
    expect(rows).toHaveLength(body.length);
    body.forEach((row, index) => {
      expect(row.querySelector('th[scope="row"]')).not.toBeNull();
      const expected = rows[index]
        .split('|')
        .slice(2, -1)
        .map((cell) => cell.replaceAll('**', '').trim());
      const actual = [...row.querySelectorAll('td')].map(({ textContent }) =>
        textContent === '—' ? 'Not listed' : textContent.replace('/mo', '')
      );
      expect(actual).toEqual(expected);
    });
  });
});
