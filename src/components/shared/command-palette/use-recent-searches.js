'use client';

import { useCallback, useMemo } from 'react';

import useLocalStorage from 'hooks/use-local-storage';

// Results the user picked in the command palette, newest first. Only the picked page's
// title, href and section are kept, never the text the user typed.
export const RECENT_SEARCHES_KEY = 'neon-command-palette-recent';
export const RECENT_SEARCHES_MAX = 5;

const MAX_TEXT_LENGTH = 200;

// Same-site paths or https URLs only, so a tampered entry can't become a javascript: link.
// Browsers read "/\host" like "//host", so a backslash after the slash is rejected too.
const isSafeHref = (href) =>
  typeof href === 'string' &&
  href.length <= 2048 &&
  ((href.startsWith('/') && !/^\/[/\\]/.test(href)) || href.startsWith('https://'));

const isText = (value) => typeof value === 'string' && value.trim() !== '';

export function toRecentItem(item) {
  if (typeof item !== 'object' || item === null) return null;
  const { title, href, section } = item;
  if (!isText(title) || !isSafeHref(href)) return null;
  const recent = { title: title.trim().slice(0, MAX_TEXT_LENGTH), href };
  if (isText(section)) recent.section = section.trim().slice(0, MAX_TEXT_LENGTH);
  return recent;
}

// Whatever is in storage (corrupt, hand-edited, an older shape) becomes a clean list.
export function sanitizeRecent(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const recent = [];
  for (const entry of value) {
    const item = toRecentItem(entry);
    if (item && !seen.has(item.href)) {
      seen.add(item.href);
      recent.push(item);
      if (recent.length === RECENT_SEARCHES_MAX) break;
    }
  }
  return recent;
}

export default function useRecentSearches() {
  const [stored, setStored] = useLocalStorage(RECENT_SEARCHES_KEY, []);

  const recent = useMemo(() => sanitizeRecent(stored), [stored]);

  const addRecent = useCallback(
    (item) => {
      const next = toRecentItem(item);
      if (!next) return;
      setStored((previous) => sanitizeRecent([next, ...sanitizeRecent(previous)]));
    },
    [setStored]
  );

  const clearRecent = useCallback(() => setStored([]), [setStored]);

  return { recent, addRecent, clearRecent };
}
