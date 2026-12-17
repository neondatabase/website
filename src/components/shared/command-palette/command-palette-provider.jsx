'use client';

// STUB from the Triggers thread so the triggers can build before the Core
// thread lands. Core owns this file: replace it freely. It only follows the
// shared contract's shape; it doesn't open a palette.
import { createContext, useContext } from 'react';

const noop = () => {};

const NOOP_PALETTE = {
  open: noop,
  close: noop,
  toggle: noop,
  isOpen: false,
  prefetch: noop,
};

const CommandPaletteContext = createContext(NOOP_PALETTE);

export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

export default function CommandPaletteProvider({ children }) {
  return children;
}
