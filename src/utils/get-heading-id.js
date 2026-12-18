import slugify from 'slugify';

const CUSTOM_ID_PATTERN = /\s*(?:\(#([^)]+)\)|\{#([^}]+)\})$/;

const extractCustomId = (text) => {
  const match = text.match(CUSTOM_ID_PATTERN);
  if (match) {
    return match[1] || match[2];
  }
  return null;
};

const stripCustomId = (text) => text.replace(CUSTOM_ID_PATTERN, '').trim();

const slugifyHeading = (text) =>
  slugify(text, {
    lower: true,
    strict: true,
    remove: /[*+~.()'"!:@]/g,
  }).replace(/_/g, '');

// Returns the anchor id for a heading's plain text: the custom `(#id)` / `{#id}`
// suffix when present, otherwise the slugified text.
const getHeadingId = (text) => extractCustomId(text) || slugifyHeading(stripCustomId(text));

// <Tabs> renders every panel, so a heading repeated across panels would repeat its id.
// Headings outside tab panels always keep their id, so pass all of those ids in
// `reservedIds`. Then call `claim` for each heading inside a tab panel, in document
// order. The first one to use a free id keeps it. Later ones get a suffix from their
// tab label (`update-a-snapshots-expiration-api`), or a counter when the label is
// empty. The remark plugin that sets the rendered ids and the table of contents
// both use this, so their ids match.
const createHeadingIdClaimer = (reservedIds = []) => {
  const usedIds = new Set(reservedIds);

  return (id, tabLabel) => {
    if (!usedIds.has(id)) {
      usedIds.add(id);
      return id;
    }

    const labelSlug = tabLabel ? slugifyHeading(tabLabel) : '';
    let candidate = labelSlug ? `${id}-${labelSlug}` : `${id}-2`;
    let counter = 2;

    while (usedIds.has(candidate)) {
      counter += 1;
      candidate = labelSlug ? `${id}-${labelSlug}-${counter}` : `${id}-${counter}`;
    }

    usedIds.add(candidate);
    return candidate;
  };
};

export {
  CUSTOM_ID_PATTERN,
  createHeadingIdClaimer,
  extractCustomId,
  stripCustomId,
  slugifyHeading,
};
export default getHeadingId;
