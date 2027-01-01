import getHeadingId, { createHeadingIdClaimer } from './get-heading-id';

const fs = require('fs');

const sharedMdxComponents = require('../../content/docs/shared-content');

const parseMDXHeading = require('./parse-mdx-heading');

const TOC_ONLY_PATTERN = /\s*\[toc-only\]\s*$/i;
// Wrap inlined shared content so its headings can be told apart from the page's own
const SHARED_CONTENT_START = '\u0000shared-content-start\u0000';
const SHARED_CONTENT_END = '\u0000shared-content-end\u0000';
const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;
const HEADING_LINE = /^(#+)\s(.*)$/;

const extractCustomId = (text) => {
  const match = text.match(/\(#([^)]+)\)$/);
  if (match) {
    return match[1];
  }
  return null;
};

const stripTocOnlyMarker = (text) => text.replace(TOC_ONLY_PATTERN, '').trim();

const buildNestedToc = (headings, currentLevel, currentIndex = 0) => {
  const toc = [];
  let numberedStep = 0;
  let localIndex = currentIndex;
  let currentStepsIndex = -1;

  while (headings.length > 0) {
    const currentHeading = headings[0];

    // Handle object format
    const { isNumbered, stepsIndex } = currentHeading;
    const depthMatch = currentHeading.title.match(/^#+/);
    const depth = (depthMatch ? depthMatch[0].length : 1) - 1;
    const title = stripTocOnlyMarker(currentHeading.title.replace(/(#+)\s/, ''));
    const customId = extractCustomId(title);
    const cleanedTitle = title.replace(/\(#[^)]+\)$/, '').trim();
    // CLI reference pages use full-path headings ("### neon branches
    // restore (#restore)") for unambiguous, copy-pasteable anchors. Keep the
    // right-rail label short: drop the binary and top-level command, leaving
    // "restore" (or "oauth-provider add" on nested pages). Double-gated on a
    // custom ID so ordinary headings that merely mention the CLI (e.g.
    // "### neon init" in prose docs) keep their full text. The legacy
    // `neonctl` binary name is still matched for older/back-compat headings.
    let displayTitle = cleanedTitle;
    if (customId && /^neon(ctl)?\s+\S+/.test(cleanedTitle)) {
      const rest = cleanedTitle.replace(/^neon(ctl)?\s+\S+\s*/, '').trim();
      displayTitle = rest || cleanedTitle.replace(/^neon(ctl)?\s+/, '');
    }
    const titleWithInlineCode = displayTitle.replace(/`([^`]+)`/g, '<code>$1</code>');

    if (depth === currentLevel) {
      if (isNumbered && stepsIndex !== currentStepsIndex) {
        numberedStep = 0;
        currentStepsIndex = stepsIndex;
      }

      const tocItem = {
        title: titleWithInlineCode,
        id: currentHeading.id,
        level: depth,
        numberedStep: isNumbered ? numberedStep + 1 : null,
        index: localIndex,
      };

      localIndex += 1;

      if (isNumbered) {
        numberedStep += 1;
      }

      headings.shift();

      if (headings.length > 0) {
        const nextDepth =
          typeof headings[0] === 'string'
            ? parseMDXHeading(headings[0])[0]
            : headings[0].title.match(/^#+/)?.[0]?.length - 1 || 1;

        if (nextDepth > currentLevel) {
          tocItem.items = buildNestedToc(headings, currentLevel + 1, localIndex);
          localIndex += tocItem.items.length;
        }
      }

      toc.push(tocItem);
    } else if (depth < currentLevel) {
      return toc;
    } else {
      headings.shift();
    }
  }

  return toc;
};

const parseProps = (propsString) => {
  if (!propsString) return {};

  const props = {};
  const propRegex = /(\w+)="([^"]+)"/g;
  let match;

  while ((match = propRegex.exec(propsString)) !== null) {
    const [, key, value] = match;
    props[key] = value;
  }

  return props;
};

// Same reading of `labels={["CLI", "API"]}` as remark-unique-tab-heading-ids: an array
// literal of strings. Anything else (a variable, a plain string) has no labels.
const getTabLabels = (tag) => {
  const match = tag.match(/\blabels=\{\s*\[([^\]]*)\]\s*\}/);
  if (!match) return [];
  return [...match[1].matchAll(/"([^"]*)"|'([^']*)'/g)].map(
    ([, double, single]) => double ?? single
  );
};

// Returns the page's headings in document order, each with the id it renders with.
// Ids follow the same rules as remark-unique-tab-heading-ids, so a heading repeated
// in another tab panel links to its own copy. That plugin only sees the page's MDX:
// shared content is rendered separately (IncludeBlock), so its headings keep their
// plain ids and don't take part.
const getHeadings = (content) => {
  const tabsStack = [];
  let sharedContentDepth = 0;
  const headings = [];

  content.split(LINE_BREAK).forEach((line) => {
    if (line === SHARED_CONTENT_START) {
      sharedContentDepth += 1;
      return;
    }
    if (line === SHARED_CONTENT_END) {
      sharedContentDepth = Math.max(sharedContentDepth - 1, 0);
      return;
    }

    const tag = line.trimStart();
    const tabs = tabsStack[tabsStack.length - 1];

    if (/^<Tabs\b/.test(tag) && !/\/>\s*$/.test(tag)) {
      tabsStack.push({ labels: getTabLabels(tag), panelIndex: -1, inPanel: false });
      return;
    }
    if (/^<\/Tabs>/.test(tag)) {
      tabsStack.pop();
      return;
    }
    if (tabs && /^<TabItem\b/.test(tag)) {
      tabs.panelIndex += 1;
      tabs.inPanel = !/(\/>|<\/TabItem>)\s*$/.test(tag);
      return;
    }
    if (tabs && /^<\/TabItem>/.test(tag)) {
      tabs.inPanel = false;
      return;
    }

    const match = line.match(HEADING_LINE);
    if (!match) return;

    const panel = [...tabsStack].reverse().find(({ inPanel }) => inPanel);

    headings.push({
      title: match[0],
      id: getHeadingId(stripTocOnlyMarker(match[2])),
      tabLabel: panel ? (panel.labels[panel.panelIndex] ?? '') : null,
      // `[toc-only]` headings don't render, so like shared content they don't take part
      isRendered: sharedContentDepth === 0 && !TOC_ONLY_PATTERN.test(match[2]),
    });
  });

  const isPageHeading = ({ id, isRendered }) => Boolean(id) && isRendered;
  const claim = createHeadingIdClaimer(
    headings
      .filter((heading) => isPageHeading(heading) && heading.tabLabel === null)
      .map(({ id }) => id)
  );

  return headings.map((heading) => ({
    title: heading.title,
    id:
      isPageHeading(heading) && heading.tabLabel !== null
        ? claim(heading.id, heading.tabLabel)
        : heading.id,
  }));
};

const getTableOfContents = (content) => {
  const mdxComponentRegex = /<(\w+)(?:\s+([^>]*))?\/>/g;
  let match;
  // check if the content has any mdx shared components
  while ((match = mdxComponentRegex.exec(content)) !== null) {
    const componentName = match[1];
    const propsString = match[2] || '';
    const props = parseProps(propsString);

    const fileName = sharedMdxComponents[componentName];
    const mdFilePath = `content/docs/${fileName}.md`;

    // Check if the MD file exists
    if (fs.existsSync(mdFilePath)) {
      const mdContent = fs.readFileSync(mdFilePath, 'utf8');
      // Replace any {propName} placeholders with their values
      const processedContent = Object.entries(props).reduce(
        (content, [key, value]) => content.replace(new RegExp(`{${key}}`, 'g'), value),
        mdContent
      );
      content = content.replace(
        new RegExp(`<${componentName}\\s*${propsString}\\/>`, 'g'),
        `\n${SHARED_CONTENT_START}\n${processedContent}\n${SHARED_CONTENT_END}\n`
      );
    }
  }

  const codeBlockRegex = /```[\s\S]*?```/g;
  const contentWithoutCodeBlocks = content.replace(codeBlockRegex, '');

  // Get all headings first
  const allHeadings = getHeadings(contentWithoutCodeBlocks);

  // Find steps sections
  const stepsRegex = /<Steps>([\s\S]*?)<\/Steps>/g;
  const stepsMatches = [...content.matchAll(stepsRegex)];

  // Convert headings to objects while preserving order
  const arr = allHeadings.map(({ title: heading, id }) => {
    // Check if this heading is inside any Steps section and is h2
    let stepsIndex = -1;
    const isInSteps = stepsMatches.some((match, index) => {
      const stepsContent = match[0];
      if (stepsContent.includes(heading) && /^##\s(.*)$/gm.test(heading)) {
        stepsIndex = index;
        return true;
      }
      return false;
    });

    return {
      title: heading,
      id,
      isNumbered: isInSteps,
      stepsIndex: isInSteps ? stepsIndex : -1,
    };
  });

  return buildNestedToc(arr, 1);
};

export default getTableOfContents;
