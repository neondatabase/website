'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import PropTypes from 'prop-types';
import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import sendGtagEvent from 'utils/send-gtag-event';

import { isCommandPaletteEnabled } from './is-command-palette-enabled';
import { categoryIdsFor, pageSection, toCategoryOptions } from './palette-scope';
import { isApplePlatform, isPaletteShortcut, shortcutBelongsToTarget } from './palette-shortcut';

// The palette and the Ask Neon AI chat load on first use, in their own chunks. ssr:false
// only works from a Client Component, which is why the lazy imports live here.
const loadPalette = () => import('./command-palette');
const CommandPalette = dynamic(loadPalette, { ssr: false });
const InkeepChat = dynamic(() => import('components/shared/site-search/inkeep-chat'), {
  ssr: false,
});

const noop = () => {};

const NOOP_PALETTE = {
  open: noop,
  close: noop,
  toggle: noop,
  isOpen: false,
  prefetch: noop,
  openChat: noop,
  registerDefaults: () => noop,
};

const CommandPaletteContext = createContext(NOOP_PALETTE);

// Outside the provider every function is a no-op, so triggers never throw.
export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

// Pages whose header carries a docs search (InkeepTrigger) register their section's
// defaults here, so the shortcut opens the same scope as the button. The last one wins.
export function useCommandPaletteDefaults(options) {
  const { registerDefaults } = useCommandPalette();
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const key = JSON.stringify({
    ...options,
    onAskAi: typeof options?.onAskAi === 'function',
  });

  useEffect(
    () =>
      registerDefaults({
        ...optionsRef.current,
        // Always calls the latest handler without re-registering on every render.
        ...(optionsRef.current?.onAskAi && {
          onAskAi: (query) => optionsRef.current?.onAskAi?.(query),
        }),
      }),
    [registerDefaults, key]
  );
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]';

// Reports ?chatId= on the first load and on every client navigation that changes it. It sits
// in its own Suspense boundary, so reading search params doesn't opt the layout out of
// static rendering.
const SharedChatListener = ({ onChatId }) => {
  const chatId = useSearchParams().get('chatId');
  useEffect(() => {
    if (chatId) onChatId(chatId);
  }, [chatId, onChatId]);
  return null;
};

SharedChatListener.propTypes = {
  onChatId: PropTypes.func.isRequired,
};

const CommandPaletteProvider = ({ children }) => {
  const [palette, setPalette] = useState({ isOpen: false, options: {} });
  const [hasRequested, setHasRequested] = useState(false);
  const [chat, setChat] = useState({ isOpen: false, chatId: null });
  const isOpenRef = useRef(false);
  const isChatOpenRef = useRef(false);
  const defaultsRef = useRef([]);
  const pendingAskRef = useRef('');
  const returnFocusRef = useRef(null);
  const lastPointerTargetRef = useRef(null);
  const prefetchedRef = useRef(false);

  isChatOpenRef.current = chat.isOpen;

  const prefetch = useCallback(() => {
    if (prefetchedRef.current) return;
    prefetchedRef.current = true;
    loadPalette().catch(() => {
      prefetchedRef.current = false;
    });
  }, []);

  const open = useCallback((options = {}) => {
    const registered = defaultsRef.current[defaultsRef.current.length - 1] ?? {};
    const merged = { ...registered, ...options };
    const wasOpen = isOpenRef.current;
    isOpenRef.current = true;
    setHasRequested(true);
    setPalette({ isOpen: true, options: merged });
    if (wasOpen) return;

    // Headless UI returns focus to the trigger itself, but it only starts tracking focus once
    // its chunk has loaded, and Safari doesn't focus a clicked button. Keep a fallback.
    const active = document.activeElement;
    returnFocusRef.current =
      active && active !== document.body
        ? active
        : merged.source !== 'shortcut'
          ? lastPointerTargetRef.current
          : null;

    const path = window.location.pathname;
    sendGtagEvent('Command Palette Opened', {
      source: merged.source ?? 'shortcut',
      path,
      section: pageSection(path),
    });
  }, []);

  const close = useCallback(() => {
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    setPalette((current) => ({ ...current, isOpen: false }));
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    // Runs after the dialog has unmounted and Headless UI has had its turn.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if ((!active || active === document.body) && target?.isConnected) {
          target.focus({ preventScroll: true });
        }
      })
    );
  }, []);

  const toggle = useCallback(
    (options) => (isOpenRef.current ? close() : open(options)),
    [close, open]
  );

  const openChat = useCallback(
    (query = '') => {
      pendingAskRef.current = typeof query === 'string' ? query.trim() : '';
      close();
      setChat((current) => ({ ...current, isOpen: true }));
    },
    [close]
  );

  const takePendingQuery = useCallback(() => {
    const pending = pendingAskRef.current;
    pendingAskRef.current = '';
    return pending;
  }, []);

  const onChatOpenChange = useCallback((isOpen) => {
    if (!isOpen) pendingAskRef.current = '';
    setChat((current) => ({ ...current, isOpen }));
  }, []);

  const registerDefaults = useCallback((options) => {
    const entry = { ...options };
    defaultsRef.current = [...defaultsRef.current, entry];
    return () => {
      defaultsRef.current = defaultsRef.current.filter((candidate) => candidate !== entry);
    };
  }, []);

  // A shared chat link (?chatId=...) opens the chat it points to. With the flag off, only on
  // pages with a docs search, as before. The listener renders after the page, so the
  // triggers' effects have registered by the time it reports.
  const openSharedChat = useCallback((chatId) => {
    if (isCommandPaletteEnabled() || defaultsRef.current.length > 0) {
      setChat({ isOpen: true, chatId });
    }
  }, []);

  // The one Cmd/Ctrl+K listener on the site.
  useEffect(() => {
    const isApple = isApplePlatform();
    const handleKeyDown = (event) => {
      if (!isPaletteShortcut(event)) return;
      // The open chat keeps its own keys.
      if (isChatOpenRef.current) return;
      if (shortcutBelongsToTarget(event, { isApple })) return;
      // With the flag off, only pages with a docs search (registered defaults) answer it.
      if (!isCommandPaletteEnabled() && defaultsRef.current.length === 0 && !isOpenRef.current) {
        return;
      }
      event.preventDefault();
      toggle({ source: 'shortcut' });
    };
    const handlePointerDown = (event) => {
      lastPointerTargetRef.current =
        typeof event.target?.closest === 'function' ? event.target.closest(FOCUSABLE) : null;
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [toggle]);

  // Load the palette chunk once the page is idle, on pages that can open it.
  useEffect(() => {
    const run = () => {
      if (isCommandPaletteEnabled() || defaultsRef.current.length > 0) prefetch();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(run, 3000);
    return () => clearTimeout(timer);
  }, [prefetch]);

  const value = useMemo(
    () => ({
      open,
      close,
      toggle,
      isOpen: palette.isOpen,
      prefetch,
      openChat,
      registerDefaults,
    }),
    [open, close, toggle, palette.isOpen, prefetch, openChat, registerDefaults]
  );

  const { options } = palette;
  const customAskAi = options.onAskAi;
  const onAskAi = useMemo(() => {
    if (options.hideAskAi) return null;
    return (query) => {
      if (typeof customAskAi === 'function') {
        close();
        customAskAi(query);
      } else {
        openChat(query);
      }
    };
  }, [options.hideAskAi, customAskAi, close, openChat]);

  // Read at render time only once the palette has been asked for, which is client-only.
  const categoryOptions = hasRequested
    ? toCategoryOptions(options.categoryOptions ?? categoryIdsFor(window.location.pathname))
    : null;

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <SharedChatListener onChatId={openSharedChat} />
      </Suspense>
      {hasRequested && (
        <CommandPalette
          isOpen={palette.isOpen}
          source={options.source ?? 'shortcut'}
          defaultCategories={options.defaultCategories ?? []}
          categoryOptions={categoryOptions}
          onAskAi={onAskAi}
          onClose={close}
        />
      )}
      {chat.isOpen && (
        <InkeepChat
          isOpen={chat.isOpen}
          chatId={chat.chatId}
          takePendingQuery={takePendingQuery}
          onOpenChange={onChatOpenChange}
        />
      )}
    </CommandPaletteContext.Provider>
  );
};

CommandPaletteProvider.propTypes = {
  children: PropTypes.node,
};

export default CommandPaletteProvider;
