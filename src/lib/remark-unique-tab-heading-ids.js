import getHeadingId, { createHeadingIdClaimer } from 'utils/get-heading-id';

// <Tabs> renders every panel into the page and hides the inactive ones with CSS.
// When two panels share a heading ("Update a snapshot's expiration" under both
// "CLI" and "API"), both copies would get the same `id`. This plugin gives a
// heading inside a tab panel a suffix built from the tab label
// (`update-a-snapshots-expiration-api`) when its id is already taken, falling back
// to a counter. Headings outside tabs always keep their ids, and the first tab
// heading to use a free id keeps it. The id is passed to AnchorHeading through
// `data.hProperties`. get-table-of-contents.js computes the same ids for its links.

const HEADING_TAG = /^h[1-6]$/;
const TOC_ONLY_PATTERN = /\s*\[toc-only\]\s*$/i;

const isJsxElement = (node, name) =>
  (node?.type === 'mdxJsxFlowElement' || node?.type === 'mdxJsxTextElement') && node.name === name;

const nodeToString = (node) => {
  if (!node) return '';
  if (typeof node.value === 'string' && node.type !== 'mdxFlowExpression') return node.value;
  if (Array.isArray(node.children)) return node.children.map(nodeToString).join('');
  return '';
};

const getTabLabels = (tabsNode) => {
  const attribute = tabsNode.attributes?.find(
    (attr) => attr.type === 'mdxJsxAttribute' && attr.name === 'labels'
  );
  const { value } = attribute ?? {};

  if (!value || typeof value === 'string') {
    return [];
  }

  const elements = value.data?.estree?.body?.[0]?.expression?.elements;
  if (Array.isArray(elements)) {
    return elements.map((element) => (typeof element?.value === 'string' ? element.value : ''));
  }

  try {
    const parsed = JSON.parse(value.value);
    return Array.isArray(parsed) ? parsed.map((label) => String(label)) : [];
  } catch {
    return [];
  }
};

const isHeading = (node) =>
  node.type === 'heading' || (node.type === 'mdxJsxFlowElement' && HEADING_TAG.test(node.name));

// Calls `onHeading(node, id, tabLabel)` for each markdown heading in document order.
// `tabLabel` is the label of the tab panel holding the heading, or null outside tabs.
const walkHeadings = (node, tabLabel, onHeading) => {
  if (!node) return;

  if (isHeading(node)) {
    if (node.type !== 'heading') return; // JSX headings have explicit markup; leave them alone

    const text = nodeToString(node);
    // `[toc-only]` headings render nothing, so they never claim an id in the DOM
    if (TOC_ONLY_PATTERN.test(text)) return;

    const id = getHeadingId(text);
    if (id) onHeading(node, id, tabLabel);
    return;
  }

  if (!Array.isArray(node.children)) return;

  if (isJsxElement(node, 'Tabs')) {
    const labels = getTabLabels(node);
    let panelIndex = 0;

    node.children.forEach((child) => {
      if (isJsxElement(child, 'TabItem')) {
        walkHeadings(child, labels[panelIndex] ?? '', onHeading);
        panelIndex += 1;
      } else {
        walkHeadings(child, tabLabel, onHeading);
      }
    });
    return;
  }

  node.children.forEach((child) => walkHeadings(child, tabLabel, onHeading));
};

const remarkUniqueTabHeadingIds = () => (tree) => {
  // Headings outside tabs keep their ids, wherever they are on the page
  const reservedIds = [];
  walkHeadings(tree, null, (node, id, tabLabel) => {
    if (tabLabel === null) reservedIds.push(id);
  });

  const claim = createHeadingIdClaimer(reservedIds);
  walkHeadings(tree, null, (node, id, tabLabel) => {
    if (tabLabel === null) return;

    const uniqueId = claim(id, tabLabel);
    if (uniqueId !== id) {
      node.data = node.data || {};
      node.data.hProperties = { ...node.data.hProperties, id: uniqueId };
    }
  });
};

export default remarkUniqueTabHeadingIds;
