// Pure helpers for the command palette: score the curated local items as the user types,
// and group the hits /api/search returns by section.

export const CATEGORY_LABELS = {
  docs: 'Docs',
  api: 'API Docs',
  guides: 'Guides',
  postgresql: 'PostgreSQL',
  changelog: 'Changelog',
  blog: 'Blog',
  faqs: 'FAQs',
  page: 'Pages',
};

// Lowercase, drop accents, and turn anything that isn't a letter or digit into a space.
export function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const toWords = (text) => {
  const normalized = normalizeText(text);
  return normalized === '' ? [] : normalized.split(' ');
};

// Points for one query word matching the start of a word in each field (exact word gets more).
const FIELD_WEIGHTS = {
  title: { prefix: 10, exact: 15 },
  keywords: { prefix: 6, exact: 9 },
  description: { prefix: 2, exact: 3 },
};
const TITLE_STARTS_WITH_QUERY = 40;
const KEYWORD_STARTS_WITH_QUERY = 20;

// Items are static, so their word lists are built once and cached per object.
const indexCache = new WeakMap();

function indexItem(item) {
  let index = indexCache.get(item);
  if (!index) {
    const keywords = Array.isArray(item.keywords) ? item.keywords : [];
    index = {
      title: normalizeText(item.title),
      keywordPhrases: keywords.map(normalizeText).filter(Boolean),
      words: {
        title: toWords(item.title),
        keywords: keywords.flatMap(toWords),
        description: toWords(item.description),
      },
    };
    indexCache.set(item, index);
  }
  return index;
}

function scoreWord(queryWord, words) {
  let best = 0;
  for (const field of Object.keys(FIELD_WEIGHTS)) {
    for (const word of words[field]) {
      if (word === queryWord) {
        best = Math.max(best, FIELD_WEIGHTS[field].exact);
      } else if (word.startsWith(queryWord)) {
        best = Math.max(best, FIELD_WEIGHTS[field].prefix);
      }
    }
  }
  return best;
}

// Every query word must match the start of some word in the title, keywords or description.
// Returns 0 when the item doesn't match.
export function scoreItem(query, item) {
  const normalizedQuery = normalizeText(query);
  if (normalizedQuery === '') return 0;
  const index = indexItem(item);
  let score = 0;
  for (const queryWord of normalizedQuery.split(' ')) {
    const wordScore = scoreWord(queryWord, index.words);
    if (wordScore === 0) return 0;
    score += wordScore;
  }
  if (index.title.startsWith(normalizedQuery)) {
    score += TITLE_STARTS_WITH_QUERY;
  } else if (index.keywordPhrases.some((phrase) => phrase.startsWith(normalizedQuery))) {
    score += KEYWORD_STARTS_WITH_QUERY;
  }
  return score;
}

// Items sorted by score, best first; ties keep their original order. An empty query matches nothing.
export function matchLocalItems(query, items, { limit } = {}) {
  if (normalizeText(query) === '' || !Array.isArray(items)) return [];
  const matches = [];
  items.forEach((item, position) => {
    const score = scoreItem(query, item);
    if (score > 0) matches.push({ item, score, position });
  });
  matches.sort((a, b) => b.score - a.score || a.position - b.position);
  const sorted = matches.map(({ item }) => item);
  return Number.isInteger(limit) && limit >= 0 ? sorted.slice(0, limit) : sorted;
}

// Marketing pages arrive with collection 'page' but category 'docs' (see site-search-pinned.js),
// so they get their own group.
export function hitGroup(hit) {
  return hit.collection === 'page' ? 'page' : hit.category;
}

// Groups keep the server's ranking: each group is placed by its best-ranked (earliest) hit,
// and hits keep their order inside a group. `total` counts every hit in the group.
export function groupServerHits(hits, { perGroup = 5 } = {}) {
  if (!Array.isArray(hits)) return [];
  const groups = new Map();
  for (const hit of hits) {
    const category = hitGroup(hit);
    let group = groups.get(category);
    if (!group) {
      group = { category, label: CATEGORY_LABELS[category] || category, hits: [], total: 0 };
      groups.set(category, group);
    }
    group.total += 1;
    if (group.hits.length < perGroup) group.hits.push(hit);
  }
  return [...groups.values()];
}
