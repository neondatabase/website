import { createRequire } from 'module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const {
  renderExamplesIndexMarkdown,
  renderExampleMarkdown,
} = require('./generate-examples-markdown.js');

const example = (slug, extra = {}) => ({
  slug,
  name: `${slug} name`,
  title: `${slug} title`,
  tagline: `${slug} tagline`,
  description: `${slug} description`,
  about: `${slug} about`,
  howItWorks: [`${slug} step`],
  services: ['postgres'],
  image: `/images/pages/examples/${slug}.png`,
  ...extra,
});

describe('renderExamplesIndexMarkdown', () => {
  const markdown = renderExamplesIndexMarkdown([
    example('chat', {
      services: ['postgres', 'functions'],
      liveUrl: 'https://chat.example.com',
      repoUrl: 'https://github.com/neon-solutions/chat',
    }),
    example('evals', { liveUrl: 'https://evals.example.com' }),
  ]);

  it('groups examples under each service they use', () => {
    const functions = markdown.split('## Examples that use Functions')[1].split('## ')[0];
    expect(functions).toContain('[chat title](https://neon.com/examples/chat)');
    expect(functions).not.toContain('evals title');
  });

  it('skips services no example uses', () => {
    expect(markdown).not.toContain('## Examples that use Realtime');
  });

  it('lists only the links an example has', () => {
    const evals = markdown.split('### evals title')[1];
    expect(evals).toContain('- Live demo: https://evals.example.com');
    expect(evals).not.toContain('Source code');
  });
});

describe('renderExampleMarkdown', () => {
  const todos = example('todos', { related: ['factory', 'missing'] });
  const factory = example('factory', { repoUrl: 'https://github.com/neon-solutions/factory' });
  const markdown = renderExampleMarkdown(todos, [todos, factory]);

  it('uses the page title as the only h1', () => {
    expect(markdown.match(/^# /gm)).toHaveLength(1);
    expect(markdown).toContain('# todos title');
  });

  it('links related examples that exist and skips unknown slugs', () => {
    expect(markdown).toContain(
      '- [factory title](https://neon.com/examples/factory) (factory name)'
    );
    expect(markdown).not.toContain('missing');
  });

  it('points feedback at the page path', () => {
    expect(markdown).toContain('"path": "/examples/todos"');
  });
});
