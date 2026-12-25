'use client';

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from '@headlessui/react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import PropTypes from 'prop-types';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import Link from 'components/shared/link';
import {
  scrollToSection,
  scrollToSectionAfterNavigation,
} from 'components/shared/site-search/section-scroll';
import ChevronIcon from 'icons/chevron-down.inline.svg';
import SearchIcon from 'icons/search.inline.svg';
import SparksIcon from 'icons/sparks.inline.svg';
import { cn } from 'utils/cn';
import sendGtagEvent from 'utils/send-gtag-event';
import { siteSearchHighlightRanges } from 'utils/site-search-highlight';
import {
  parseSiteSearchHits,
  hrefFromSearchHit,
  SEARCH_QUERY_MAX_CHARS,
  SITE_SEARCH_CATEGORIES,
} from 'utils/site-search-request';
import { hitSections } from 'utils/site-search-section';

import { isCommandPaletteEnabled } from './is-command-palette-enabled';
import { PALETTE_ACTIONS, PALETTE_POPULAR, PALETTE_PRODUCTS } from './palette-items';
import { CATEGORY_LABELS, groupServerHits, hitGroup, matchLocalItems } from './palette-match';
import { isApplePlatform } from './palette-shortcut';
import useRecentSearches from './use-recent-searches';

const SEARCH_DEBOUNCE_MS = 250;

function HighlightedText({ text, query }) {
  const ranges = siteSearchHighlightRanges(text, query);
  if (ranges.length === 0) {
    return text;
  }
  const nodes = [];
  let lastIndex = 0;
  for (const { start, end } of ranges) {
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }
    nodes.push(
      <mark
        key={start}
        className="rounded-[2px] bg-green-45/20 text-black-new dark:bg-green-45/15 dark:text-white"
      >
        {text.slice(start, end)}
      </mark>
    );
    lastIndex = end;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

// The heading path starts with the page H1, which usually repeats the title.
function sectionPath(heading, title) {
  const parts = heading.split(' > ');
  const rest = parts[0] === title ? parts.slice(1) : parts;
  return rest.join(' › ');
}

const Breadcrumb = ({ labels }) => (
  <span className="truncate text-[11px] leading-tight tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
    {labels.join(' › ')}
  </span>
);

Breadcrumb.propTypes = {
  labels: PropTypes.arrayOf(PropTypes.string).isRequired,
};

HighlightedText.propTypes = {
  text: PropTypes.string.isRequired,
  query: PropTypes.string.isRequired,
};

function categoryLabels(categories) {
  return SITE_SEARCH_CATEGORIES.filter((category) => categories.includes(category.id))
    .map((category) => category.label)
    .join(', ');
}

const CategoryFilter = ({ options, selected, onChange }) => {
  const toggle = (id) =>
    onChange(
      options
        .map((category) => category.id)
        .filter((candidate) =>
          candidate === id ? !selected.includes(id) : selected.includes(candidate)
        )
    );
  const chip = (pressed) =>
    cn(
      'shrink-0 rounded-full border px-2.5 py-1 text-[12px] leading-none tracking-extra-tight transition-colors',
      pressed
        ? 'border-green-45/60 bg-green-45/15 text-black-new dark:text-white'
        : 'border-gray-new-80 text-gray-new-30 hover:border-gray-new-60 dark:border-gray-new-20 dark:text-gray-new-70 dark:hover:border-gray-new-40'
    );
  return (
    <div className="border-b border-gray-new-90 px-4 py-2 dark:border-gray-new-15">
      <div className="flex flex-wrap gap-1.5 sm:hidden" role="group" aria-label="Search in">
        <button
          className={chip(selected.length === 0)}
          type="button"
          aria-pressed={selected.length === 0}
          onClick={() => onChange([])}
        >
          All
        </button>
        {options.map((category) => (
          <button
            key={category.id}
            className={chip(selected.includes(category.id))}
            type="button"
            aria-pressed={selected.includes(category.id)}
            data-test={`search-category-${category.id}`}
            onClick={() => toggle(category.id)}
          >
            {category.label}
          </button>
        ))}
      </div>
      <CategoryMenu options={options} selected={selected} onChange={onChange} />
    </div>
  );
};

const ALL = 'all';

// Phones get one menu instead of a row of chips that would wrap or scroll.
const CategoryMenu = ({ options: categoryOptions, selected, onChange }) => {
  const value = selected.length === 0 ? [ALL] : selected;
  const change = (next) => {
    const pickedAll = next.includes(ALL) && !value.includes(ALL);
    onChange(pickedAll ? [] : next.filter((id) => id !== ALL));
  };
  const options = [{ id: ALL, label: 'All' }, ...categoryOptions];
  return (
    <Listbox value={value} onChange={change} multiple>
      <ListboxButton
        className="group hidden w-full items-center justify-between gap-2 text-left text-[13px] tracking-extra-tight text-gray-new-30 dark:text-gray-new-70 sm:flex"
        data-test="search-category-menu"
      >
        <span className="truncate">
          Search in:{' '}
          <span className="text-black-new dark:text-white">
            {selected.length === 0 ? 'All' : categoryLabels(selected)}
          </span>
        </span>
        <ChevronIcon className="size-3.5 shrink-0 transition-transform duration-200 group-data-open:rotate-180" />
      </ListboxButton>
      <ListboxOptions
        anchor="bottom start"
        className="z-[110] w-(--button-width) border border-gray-new-80 bg-white p-1 text-[13px] text-gray-new-20 shadow-lg [--anchor-gap:var(--spacing-2)] focus:outline-none dark:border-gray-new-20 dark:bg-black-new dark:text-gray-new-90"
      >
        {options.map((option) => (
          <ListboxOption
            key={option.id}
            value={option.id}
            className="group flex min-h-9 cursor-pointer items-center gap-3 px-2.5 py-1.5 select-none data-focus:bg-gray-new-94 dark:data-focus:bg-gray-new-15"
          >
            <span>{option.label}</span>
            <svg
              viewBox="0 0 10 10"
              className="ml-auto size-2.5 shrink-0 text-secondary-8 opacity-0 group-data-selected:opacity-100 dark:text-primary-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              aria-hidden
            >
              <path d="M1.5 5 L4 7.5 L8.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
};

const categoryOptionsPropType = PropTypes.arrayOf(
  PropTypes.shape({ id: PropTypes.string.isRequired, label: PropTypes.string.isRequired })
);

CategoryMenu.propTypes = {
  options: categoryOptionsPropType.isRequired,
  selected: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
};

CategoryFilter.propTypes = {
  options: categoryOptionsPropType.isRequired,
  selected: PropTypes.arrayOf(PropTypes.string).isRequired,
  onChange: PropTypes.func.isRequired,
};

// Grouped results ask for more hits than the old flat list so "Show all N" has something to show.
const SERVER_LIMIT = 20;
const PER_GROUP = 5;
const LOCAL_PRODUCT_LIMIT = 4;
const LOCAL_ACTION_LIMIT = 3;

const GROUP_LABELS = {
  products: 'Products',
  actions: 'Quick actions',
  popular: 'Popular',
  recent: 'Recent',
};

// Products have no icon of their own, so each gets a two-letter badge.
const PRODUCT_BADGES = {
  lakebase: 'PG',
  'object-storage': 'OS',
  functions: 'FN',
  realtime: 'RT',
  auth: 'AU',
  'ai-gateway': 'AI',
  'data-api': 'DA',
  branching: 'BR',
  'lakebase-search': 'SE',
};

const FILTERABLE = new Set(SITE_SEARCH_CATEGORIES.map(({ id }) => id));

const badgeFor = ({ id, title }) =>
  PRODUCT_BADGES[id] ??
  title
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const isSameSite = (href) => typeof href === 'string' && href.startsWith('/');

const productOption = (product) => ({
  key: `products-${product.id}`,
  group: 'products',
  kind: 'product',
  id: product.id,
  title: product.title,
  description: product.description,
  href: product.href,
  docsHref: product.docsHref,
  badge: badgeFor(product),
});

const actionOption = (action) => ({
  key: `actions-${action.id}`,
  group: 'actions',
  kind: 'action',
  id: action.id,
  title: action.title,
  description: action.description,
  href: action.href,
  external: Boolean(action.external),
  action: action.action,
});

const popularOption = (page) => ({
  key: `popular-${page.id}`,
  group: 'popular',
  kind: 'popular',
  id: page.id,
  title: page.title,
  description: page.section,
  section: page.section,
  href: page.href,
});

const recentOption = (page) => ({
  key: `recent-${page.href}`,
  group: 'recent',
  kind: 'recent',
  title: page.title,
  description: page.section,
  section: page.section,
  href: page.href,
  external: !isSameSite(page.href),
});

const hitOption = (hit, group) => ({
  key: `${group}-${hit.url}-${hit.heading}`,
  group,
  kind: 'hit',
  hit,
  title: hit.title,
  href: hrefFromSearchHit(hit.url),
});

const showAllOption = ({ category, label, total }) => ({
  key: `${category}-show-all`,
  group: category,
  kind: 'show-all',
  category,
  title: `Show all ${total} in ${label}`,
});

// Within one list, a page shows up once: the first group that has it keeps it.
function dedupeByHref(sections) {
  const seen = new Set();
  return sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (!item.href || section.id === 'recent') return true;
      if (seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    }),
  }));
}

const optionIcon = (option) => {
  if (option.action === 'ask_ai') return <SparksIcon className="size-3.5" />;
  if (option.action === 'toggle_theme') return '◐';
  if (option.kind === 'recent') return '↺';
  if (option.external) return '↗';
  return '→';
};

const OptionContent = ({ option, query }) => {
  if (option.kind === 'hit') {
    const { hit } = option;
    const section = sectionPath(hit.heading, hit.title);
    return (
      <span className="flex min-w-0 flex-col gap-1">
        {hit.breadcrumb.length > 0 && <Breadcrumb labels={hit.breadcrumb} />}
        <span className="text-[13px] font-medium tracking-extra-tight text-black-new dark:text-white">
          <HighlightedText text={hit.title} query={query} />
        </span>
        {section && (
          <span className="text-[12px] tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
            <HighlightedText text={section} query={query} />
          </span>
        )}
        {hit.excerpt && (
          <span className="line-clamp-2 text-[13px] leading-snug tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
            <HighlightedText text={hit.excerpt} query={query} />
          </span>
        )}
      </span>
    );
  }

  if (option.kind === 'show-all') {
    return (
      <span className="text-[13px] tracking-extra-tight text-[#157A55] dark:text-green-45">
        {option.title} →
      </span>
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-3">
      {option.kind === 'product' ? (
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-[4px] border border-gray-new-85 bg-white font-mono text-[10px] leading-none font-medium tracking-normal text-gray-new-20 dark:border-gray-new-20 dark:bg-gray-new-8 dark:text-gray-new-80"
          aria-hidden
        >
          {option.badge}
        </span>
      ) : (
        <span
          className="flex size-7 shrink-0 items-center justify-center text-[13px] leading-none text-gray-new-40 dark:text-gray-new-60"
          aria-hidden
        >
          {optionIcon(option)}
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[13px] font-medium tracking-extra-tight text-black-new dark:text-white">
          <HighlightedText text={option.title} query={query} />
        </span>
        {option.description && (
          <span className="truncate text-[12px] tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
            {option.description}
          </span>
        )}
      </span>
    </span>
  );
};

const optionPropType = PropTypes.shape({
  key: PropTypes.string.isRequired,
  group: PropTypes.string.isRequired,
  kind: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  section: PropTypes.string,
  href: PropTypes.string,
  badge: PropTypes.string,
  external: PropTypes.bool,
  action: PropTypes.string,
  hit: PropTypes.object,
});

OptionContent.propTypes = {
  option: optionPropType.isRequired,
  query: PropTypes.string.isRequired,
};

const KeyHints = () => {
  const mod = isApplePlatform() ? '⌘' : 'Ctrl';
  const hint = (keys, label) => (
    <span className="flex items-center gap-1">
      <kbd className="border border-gray-new-85 px-1 font-sans text-[11px] leading-4 dark:border-gray-new-20">
        {keys}
      </kbd>
      {label}
    </span>
  );
  return (
    <div
      className="flex items-center gap-4 border-t border-gray-new-90 px-4 py-2 text-[11px] tracking-extra-tight text-gray-new-40 dark:border-gray-new-15 dark:text-gray-new-60 sm:hidden"
      aria-hidden
    >
      {hint('↑↓', 'move')}
      {hint('↵', 'open')}
      {hint(`${mod} ↵`, 'new tab')}
      {hint('esc', 'clear or close')}
    </div>
  );
};

const CommandPalette = ({
  isOpen,
  onClose,
  onAskAi = null,
  defaultCategories = [],
  categoryOptions = SITE_SEARCH_CATEGORIES,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { resolvedTheme, setTheme, forcedTheme } = useTheme();
  const { recent, addRecent, clearRecent } = useRecentSearches();
  const isEnabled = isCommandPaletteEnabled();
  const inputId = useId();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [categories, setCategories] = useState(defaultCategories);
  const trimmedQuery = query.trim();
  const categoriesKey = categories.join(',');
  const defaultCategoriesKey = defaultCategories.join(',');
  const searchScope = categories.length === 0 ? 'all of neon.com' : categoryLabels(categories);
  const hasAskAi = typeof onAskAi === 'function';

  // A "Show all" row can pick a category the page doesn't offer, so it joins the filter.
  const visibleCategoryOptions = useMemo(() => {
    const ids = new Set([...categoryOptions.map(({ id }) => id), ...categories]);
    return SITE_SEARCH_CATEGORIES.filter(({ id }) => ids.has(id));
  }, [categoryOptions, categories]);

  // Pages that force dark (marketing) can't switch theme, so the action would only flip the
  // saved theme for docs.
  const actions = useMemo(
    () =>
      PALETTE_ACTIONS.filter(
        (action) =>
          (hasAskAi || action.action !== 'ask_ai') &&
          !(forcedTheme && action.action === 'toggle_theme')
      ),
    [hasAskAi, forcedTheme]
  );

  useEffect(() => {
    if (isOpen) {
      setCategories(defaultCategoriesKey === '' ? [] : defaultCategoriesKey.split(','));
      setQuery('');
      setHits([]);
      setStatus('idle');
      setError('');
      setActiveIndex(0);
    }
  }, [isOpen, defaultCategoriesKey]);

  // Local matches change with every keystroke, so the first option becomes active again.
  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery, categoriesKey]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || trimmed === '') {
      setHits([]);
      setStatus('idle');
      setError('');
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setActiveIndex(0);
      setStatus('loading');
      setError('');
      sendGtagEvent('Search Query Submitted', { text: trimmed, categories: categoriesKey });
      try {
        const response = await fetch('/api/search', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            ...(categoriesKey === '' ? {} : { categories: categoriesKey.split(',') }),
            ...(isEnabled && { limit: SERVER_LIMIT }),
          }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          if (response.status === 502 || response.status === 503) {
            throw new Error('Search is temporarily unavailable.');
          }
          const message =
            payload && typeof payload.error === 'string' && response.status === 400
              ? payload.error
              : 'Search failed.';
          throw new Error(message);
        }
        const nextHits = parseSiteSearchHits(payload);
        if (nextHits.length === 0) {
          sendGtagEvent('Command Palette No Results', { text: trimmed, categories: categoriesKey });
        }
        setHits(nextHits);
        setActiveIndex(0);
        setStatus('ok');
      } catch (err) {
        // A newer query aborted this one, possibly while its body was read (which the
        // .catch above turns into null), so it must not show an error.
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        setHits([]);
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Search failed.');
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query, categoriesKey, isEnabled]);

  const isSingleCategory = categories.length === 1;

  // Groups in display order; each item knows its flat index and its position in the group.
  const sections = useMemo(() => {
    let list;
    if (!isEnabled) {
      // Flag off: today's flat list of server hits.
      list = [
        { id: 'results', label: null, items: hits.map((hit) => hitOption(hit, hitGroup(hit))) },
      ];
    } else if (trimmedQuery === '') {
      list = dedupeByHref([
        { id: 'products', items: PALETTE_PRODUCTS.map(productOption) },
        { id: 'actions', items: actions.map(actionOption) },
        { id: 'popular', items: PALETTE_POPULAR.map(popularOption) },
        { id: 'recent', items: recent.map(recentOption), canClear: true },
      ]).map((section) => ({ ...section, label: GROUP_LABELS[section.id] }));
    } else {
      const local = [
        {
          id: 'products',
          label: GROUP_LABELS.products,
          items: matchLocalItems(trimmedQuery, PALETTE_PRODUCTS, {
            limit: LOCAL_PRODUCT_LIMIT,
          }).map(productOption),
        },
        {
          id: 'actions',
          label: GROUP_LABELS.actions,
          items: matchLocalItems(trimmedQuery, actions, { limit: LOCAL_ACTION_LIMIT }).map(
            actionOption
          ),
        },
      ];
      const server = groupServerHits(hits, {
        perGroup: isSingleCategory ? Infinity : PER_GROUP,
      }).map((group) => ({
        id: group.category,
        label: group.label,
        items: [
          ...group.hits.map((hit) => hitOption(hit, group.category)),
          ...(group.total > group.hits.length && FILTERABLE.has(group.category)
            ? [showAllOption(group)]
            : []),
        ],
      }));
      // A pinned hit for a product page would repeat the local product above it.
      list = dedupeByHref([...local, ...server]);
    }

    let index = 0;
    return list
      .filter((section) => section.items.length > 0)
      .map((section) => ({
        ...section,
        items: section.items.map((item, position) => {
          const indexed = { ...item, index, position: position + 1 };
          index += 1;
          return indexed;
        }),
      }));
  }, [isEnabled, trimmedQuery, hits, actions, recent, isSingleCategory]);

  const options = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const safeIndex = options.length === 0 ? -1 : Math.min(activeIndex, options.length - 1);
  const activeOption = safeIndex >= 0 ? options[safeIndex] : null;
  const optionId = (index) => `${listId}-${index}`;
  const showAskAi =
    hasAskAi &&
    trimmedQuery !== '' &&
    status !== 'idle' &&
    !(status === 'loading' && hits.length === 0);

  useEffect(() => {
    if (!activeOption) return;
    if (safeIndex === 0) {
      // Back at the top: show any message and the first heading too.
      document.getElementById(listId)?.parentElement?.scrollTo({ top: 0 });
      return;
    }
    // The first option of a group brings its heading along.
    if (activeOption.position === 1) {
      document
        .getElementById(`${listId}-group-${activeOption.group}`)
        ?.scrollIntoView({ block: 'nearest' });
    }
    document.getElementById(`${listId}-${safeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeOption, safeIndex, listId]);

  const samePageHit = useRef(null);

  // Waits for the dialog to close so its scroll lock can't restore the old position.
  useEffect(() => {
    if (isOpen || !samePageHit.current) return undefined;
    const frame = requestAnimationFrame(() => {
      const hit = samePageHit.current;
      samePageHit.current = null;
      if (hit && !scrollToSection(hit.sections)) router.push(hit.href);
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, router]);

  const goToHit = (hit) => {
    const href = hrefFromSearchHit(hit.url);
    const sections = hitSections(hit.heading, hit.title);
    const target = new URL(href, window.location.origin);
    onClose();
    if (sections.length === 0 || target.hash !== '' || target.search !== '') {
      router.push(href);
    } else if (target.pathname === pathname) {
      samePageHit.current = { sections, href };
    } else {
      scrollToSectionAfterNavigation(target.pathname, sections);
      router.push(href);
    }
  };

  const recordSelection = (option) => {
    sendGtagEvent('Command Palette Result Selected', {
      group: option.group,
      position: option.position,
      href: option.href ?? '',
      is_empty_state: trimmedQuery === '',
      query_length: trimmedQuery.length,
    });
    if (option.kind === 'action') {
      sendGtagEvent('Command Palette Action Run', { action: option.id });
    }
    // Recent picks are pages on this site, never the text the user typed.
    if (isEnabled && isSameSite(option.href) && !option.external) {
      addRecent({
        title: option.title,
        href: option.href,
        section: option.section ?? GROUP_LABELS[option.group] ?? CATEGORY_LABELS[option.group],
      });
    }
  };

  const selectOption = (option, { newTab = false } = {}) => {
    if (option.kind === 'show-all') {
      setCategories([option.category]);
      setActiveIndex(0);
      document.getElementById(inputId)?.focus();
      return;
    }
    recordSelection(option);
    if (option.action === 'ask_ai') {
      onAskAi?.(trimmedQuery);
      return;
    }
    if (option.action === 'toggle_theme') {
      setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
      onClose();
      return;
    }
    if (!option.href) return;
    if (newTab) {
      window.open(option.href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (option.kind === 'hit') {
      goToHit(option.hit);
      return;
    }
    onClose();
    if (isSameSite(option.href)) {
      router.push(option.href);
    } else {
      window.location.assign(option.href);
    }
  };

  const onOptionClick = (event, option) => {
    // Modified and non-primary clicks keep the browser's own behavior (new tab, new window).
    if (
      option.href &&
      (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    ) {
      if (option.kind !== 'show-all') recordSelection(option);
      return;
    }
    event.preventDefault();
    selectOption(option);
  };

  // The first Escape clears the query, wherever focus is in the panel. Headless UI skips an
  // Escape that's already handled, so the second one closes. An open filter menu handles
  // its own Escape first.
  const onPanelKeyDown = (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || query === '') return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    setQuery('');
    document.getElementById(inputId)?.focus();
  };

  const askAi = () => {
    onAskAi(trimmedQuery);
  };

  const onInputKeyDown = (event) => {
    // Enter and arrow keys confirm or move an IME candidate while composing.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const count = options.length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (count === 0) return;
      setActiveIndex((safeIndex + 1) % count);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (count === 0) return;
      setActiveIndex((safeIndex - 1 + count) % count);
      return;
    }
    if (event.key === 'Enter' && activeOption) {
      event.preventDefault();
      selectOption(activeOption, { newTab: event.metaKey || event.ctrlKey });
    }
  };

  const renderOption = (option) => {
    const isActive = option.index === safeIndex;
    const optionProps = {
      id: optionId(option.index),
      role: 'option',
      'aria-selected': isActive,
      tabIndex: -1,
      className: cn(
        'flex w-full px-4 py-2.5 text-left no-underline',
        option.kind === 'product' && option.docsHref && 'pr-16',
        option.kind !== 'hit' && 'py-1.5',
        isActive ? 'bg-gray-new-94 dark:bg-white/5' : 'hover:bg-gray-new-94 dark:hover:bg-white/5'
      ),
      // Keeps focus (and the caret) in the input, as a combobox should.
      onMouseDown: (event) => event.preventDefault(),
      'data-test': 'command-palette-item',
      'data-kind': option.kind,
      onMouseMove: () => {
        if (!isActive) setActiveIndex(option.index);
      },
      onClick: (event) => onOptionClick(event, option),
    };
    const content = <OptionContent option={option} query={trimmedQuery} />;
    const element = option.href ? (
      <Link to={option.href} prefetch={false} {...optionProps}>
        {content}
      </Link>
    ) : (
      <button type="button" {...optionProps}>
        {content}
      </button>
    );

    if (option.kind === 'product' && option.docsHref) {
      const docsOption = { ...option, href: option.docsHref, section: 'Docs' };
      return (
        <div key={option.key} className="relative">
          {element}
          {/* Pointer shortcut to the product's docs; keyboard users reach them by searching. */}
          <Link
            className="absolute top-1/2 right-4 flex h-6 min-w-6 -translate-y-1/2 items-center justify-center border border-gray-new-85 px-1.5 text-[11px] leading-none tracking-extra-tight text-gray-new-40 no-underline hover:border-gray-new-60 hover:text-black-new dark:border-gray-new-20 dark:text-gray-new-60 dark:hover:border-gray-new-40 dark:hover:text-white"
            to={option.docsHref}
            prefetch={false}
            tabIndex={-1}
            aria-hidden
            // Like the options, keeps focus in the input (a modified click leaves the palette open).
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => onOptionClick(event, docsOption)}
          >
            Docs
          </Link>
        </div>
      );
    }
    return <div key={option.key}>{element}</div>;
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="fixed inset-0 z-[100]">
      <DialogBackdrop className="fixed inset-0 bg-black-new/30 dark:bg-black/80" />
      <div className="fixed inset-0 overflow-y-auto p-4 pt-[12vh] sm:p-0">
        <DialogPanel
          onKeyDown={onPanelKeyDown}
          className={cn(
            'mx-auto flex w-full max-w-[640px] flex-col overflow-hidden rounded-lg border border-gray-new-80 bg-gray-new-98 shadow-[4px_4px_10px_0_rgba(0,0,0,0.06)] dark:border-gray-new-20 dark:bg-black-new dark:shadow-[4px_4px_10px_0_rgba(0,0,0,0.5)]',
            // Phones get a full-screen sheet with the input pinned at the top.
            'sm:h-full sm:max-w-none sm:rounded-none sm:border-0 sm:pt-[env(safe-area-inset-top)] sm:pb-[env(safe-area-inset-bottom)]'
          )}
        >
          <DialogTitle className="sr-only">Search Neon</DialogTitle>
          <div className="flex shrink-0 items-center gap-2.5 border-b border-gray-new-90 px-4 py-3 dark:border-gray-new-15">
            <SearchIcon className="size-4 shrink-0 text-gray-new-40 dark:text-gray-new-60" />
            <input
              id={inputId}
              // 16px keeps iOS Safari from zooming in on focus.
              className="h-8 w-full bg-transparent text-[16px] leading-none tracking-extra-tight text-black-new outline-hidden placeholder:text-gray-new-40 dark:text-white dark:placeholder:text-gray-new-50"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-controls={listId}
              aria-expanded={options.length > 0}
              aria-activedescendant={activeOption ? optionId(safeIndex) : undefined}
              autoComplete="off"
              spellCheck="false"
              maxLength={SEARCH_QUERY_MAX_CHARS}
              placeholder={`Search ${searchScope}…`}
              value={query}
              data-test="docs-search-input"
              data-autofocus
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKeyDown}
            />
            <kbd className="shrink-0 border border-gray-new-80 px-1.5 py-0.5 font-sans text-xs tracking-extra-tight text-gray-new-40 dark:border-gray-new-20 dark:text-gray-new-60 sm:hidden">
              esc
            </kbd>
            <button
              className="hidden shrink-0 text-[14px] tracking-extra-tight text-gray-new-30 dark:text-gray-new-70 sm:block"
              type="button"
              data-test="command-palette-close"
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
          <CategoryFilter
            options={visibleCategoryOptions}
            selected={categories}
            onChange={setCategories}
          />
          <div className="max-h-[min(64vh,32rem)] overflow-y-auto overscroll-contain sm:max-h-none sm:min-h-0 sm:flex-1">
            {!isEnabled && trimmedQuery === '' && (
              <p className="px-4 py-6 text-sm tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
                {`Searching ${searchScope}. Pick categories above to widen or narrow the search.`}
              </p>
            )}
            <div aria-live="polite" aria-atomic="true" role="status">
              {status === 'loading' && options.length === 0 && (
                <p className="px-4 py-6 text-sm tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
                  Searching…
                </p>
              )}
              {status === 'error' && (
                <p className="px-4 pt-4 pb-2 text-sm tracking-extra-tight text-secondary-1">
                  {options.length > 0 ? `${error} Showing quick results only.` : error}
                </p>
              )}
              {status === 'ok' && options.length === 0 && (
                <p className="px-4 py-6 text-sm tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
                  {`No results for "${trimmedQuery}" in ${searchScope}.`}
                </p>
              )}
              {status === 'ok' && options.length > 0 && (
                <span className="sr-only">
                  {options.length === 1 ? '1 result' : `${options.length} results`}
                </span>
              )}
            </div>
            <div
              id={listId}
              role="listbox"
              aria-label="Search results"
              className={cn(
                'py-2',
                options.length === 0 && 'hidden',
                status === 'loading' && hits.length > 0 && 'opacity-60'
              )}
            >
              {sections.map((section) =>
                section.label ? (
                  <div
                    key={section.id}
                    role="group"
                    aria-labelledby={`${listId}-group-${section.id}`}
                    data-test="command-palette-group"
                    data-group={section.id}
                    className="pb-1"
                  >
                    <div className="px-4 pt-2 pb-1">
                      <span
                        id={`${listId}-group-${section.id}`}
                        className="text-[11px] leading-none font-medium tracking-wide text-gray-new-40 uppercase dark:text-gray-new-60"
                        aria-hidden
                      >
                        {section.label}
                      </span>
                    </div>
                    {section.items.map(renderOption)}
                  </div>
                ) : (
                  <div key={section.id}>{section.items.map(renderOption)}</div>
                )
              )}
            </div>
            {/* Outside the listbox: a listbox may only hold options, and Tab reaches this. */}
            {sections.some((section) => section.canClear) && (
              <div className="px-4 pb-2">
                <button
                  className="flex h-6 items-center text-[12px] leading-none tracking-extra-tight text-gray-new-40 hover:text-black-new dark:text-gray-new-60 dark:hover:text-white"
                  type="button"
                  data-test="command-palette-clear-recent"
                  onClick={clearRecent}
                >
                  Clear recent
                </button>
              </div>
            )}
          </div>
          {showAskAi && (
            <button
              className="flex w-full shrink-0 items-center gap-2 border-t border-gray-new-90 px-4 py-3 text-left text-[13px] tracking-extra-tight text-gray-new-30 hover:bg-gray-new-94 dark:border-gray-new-15 dark:text-gray-new-70 dark:hover:bg-white/5"
              type="button"
              onClick={askAi}
            >
              <SparksIcon className="size-3.5 shrink-0" />
              <span>
                {`Ask Neon AI about "${
                  trimmedQuery.length > 80 ? `${trimmedQuery.slice(0, 77)}…` : trimmedQuery
                }"`}
              </span>
            </button>
          )}
          {isEnabled && <KeyHints />}
        </DialogPanel>
      </div>
    </Dialog>
  );
};

CommandPalette.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onAskAi: PropTypes.func,
  defaultCategories: PropTypes.arrayOf(PropTypes.string),
  categoryOptions: categoryOptionsPropType,
};

export default CommandPalette;
