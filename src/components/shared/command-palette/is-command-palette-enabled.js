// Build-time flag for the site-wide command palette: its triggers on marketing pages, the
// shortcut outside docs-style pages, and the empty state with products, actions and recents.
// Off, docs pages keep the search they have today. Next.js inlines NEXT_PUBLIC_ values at
// build time, so set it per Vercel environment and rebuild to change it.
export const isCommandPaletteEnabled = () =>
  process.env.NEXT_PUBLIC_SITE_COMMAND_PALETTE === 'true';

export default isCommandPaletteEnabled;
