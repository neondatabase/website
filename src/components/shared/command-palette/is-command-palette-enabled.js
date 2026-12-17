// STUB from the Triggers thread so the triggers can build before the Core
// thread lands. Core owns this file: replace it freely.
export const isCommandPaletteEnabled = () =>
  process.env.NEXT_PUBLIC_SITE_COMMAND_PALETTE === 'true';

export default isCommandPaletteEnabled;
