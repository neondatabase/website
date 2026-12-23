import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import getMarkdownFaqItems from './get-markdown-faq-items';

describe('getMarkdownFaqItems', () => {
  it('turns links and paragraphs into HTML and keeps a plain-text answer', () => {
    const items = getMarkdownFaqItems(
      '<FaqItem question="Who pays?">\nNeon, through [GitHub Sponsors](https://github.com/sponsors).\n\nEvery month.\n</FaqItem>'
    );

    expect(items).toEqual([
      {
        question: 'Who pays?',
        answer:
          '<p>Neon, through <a href="https://github.com/sponsors">GitHub Sponsors</a>.</p><p>Every month.</p>',
        text: 'Neon, through GitHub Sponsors. Every month.',
      },
    ]);
  });

  it('reads every question of the Open Source Program page', () => {
    const content = readFileSync('content/pages/programs/open-source.md', 'utf8');
    const questionsCount = content.match(/<FaqItem /g).length;

    expect(getMarkdownFaqItems(content)).toHaveLength(questionsCount);
  });
});
