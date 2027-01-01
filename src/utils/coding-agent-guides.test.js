import { describe, expect, it } from 'vitest';

import { getCodingAgentGuides, parseCodingAgentGuides } from './coding-agent-guides';

const HUB = `---
title: Hub
---

Intro.

## Supported agents

<DetailIconCards cols={3}>

<a href="/guides/claude-code-neon-ai-gateway" description="Anthropic's coding agent." icon="claude-code">Claude Code</a>

<a href="/guides/codex-neon-ai-gateway" description="OpenAI's terminal coding agent." icon="codex">Codex CLI</a>

</DetailIconCards>

## Endpoints and base URLs

Some text with a [link](/docs/ai-gateway/chat-completions).

## Hosted agent platforms

<DetailIconCards>

<a href="/guides/boxd-coding-agents-neon-ai-gateway" description="Run agents on boxd." icon="lock-landscape">Coding agents on boxd</a>

</DetailIconCards>
`;

describe('parseCodingAgentGuides', () => {
  it('reads the agent and hosted platform cards from their sections', () => {
    expect(parseCodingAgentGuides(HUB)).toEqual({
      agents: [
        {
          title: 'Claude Code',
          href: '/guides/claude-code-neon-ai-gateway',
          description: "Anthropic's coding agent.",
          icon: 'claude-code',
        },
        {
          title: 'Codex CLI',
          href: '/guides/codex-neon-ai-gateway',
          description: "OpenAI's terminal coding agent.",
          icon: 'codex',
        },
      ],
      platforms: [
        {
          title: 'Coding agents on boxd',
          href: '/guides/boxd-coding-agents-neon-ai-gateway',
          description: 'Run agents on boxd.',
          icon: 'lock-landscape',
        },
      ],
    });
  });

  it('fails when a section is missing, so the page never renders an empty list', () => {
    expect(() =>
      parseCodingAgentGuides(HUB.replace('## Hosted agent platforms', '## Other'))
    ).toThrow(/Hosted agent platforms/);
  });
});

describe('getCodingAgentGuides', () => {
  it('reads every card on the live hub', () => {
    const { agents, platforms } = getCodingAgentGuides();

    expect(agents.length).toBeGreaterThanOrEqual(12);
    expect(platforms.length).toBeGreaterThanOrEqual(5);
    [...agents, ...platforms].forEach((guide) => {
      expect(guide.href).toMatch(/^\/guides\//);
      expect(guide.description).toBeTruthy();
    });
  });
});
