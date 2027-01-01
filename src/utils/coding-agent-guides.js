const fs = require('fs');
const path = require('path');

const HUB_PATH = 'content/docs/ai-gateway/coding-agents.md';

const SECTIONS = {
  agents: 'Supported agents',
  platforms: 'Hosted agent platforms',
};

const parseCards = (sectionBody) =>
  [...sectionBody.matchAll(/<a\s+([^>]*)>([^<]+)<\/a>/g)].map(([, attributes, title]) => {
    const attrs = Object.fromEntries(
      [...attributes.matchAll(/(\w+)="([^"]*)"/g)].map(([, name, value]) => [name, value])
    );

    return {
      title: title.trim(),
      href: attrs.href,
      description: attrs.description,
      icon: attrs.icon,
    };
  });

// The hub's card sections are the single list of coding agent guides, so a new
// guide only needs a card on the hub to show up on the AI Gateway page too.
const parseCodingAgentGuides = (markdown) => {
  const sections = Object.fromEntries(
    markdown
      .split(/^## /m)
      .slice(1)
      .map((section) => {
        const newline = section.indexOf('\n');
        return [section.slice(0, newline).trim(), section.slice(newline + 1)];
      })
  );

  return Object.fromEntries(
    Object.entries(SECTIONS).map(([key, heading]) => {
      const cards = sections[heading] ? parseCards(sections[heading]) : [];

      if (cards.length === 0) {
        throw new Error(
          `[coding-agent-guides] No cards found under "## ${heading}" in ${HUB_PATH}`
        );
      }

      return [key, cards];
    })
  );
};

const getCodingAgentGuides = () =>
  parseCodingAgentGuides(fs.readFileSync(path.join(process.cwd(), HUB_PATH), 'utf8'));

module.exports = { getCodingAgentGuides, parseCodingAgentGuides };
