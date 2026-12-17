// Decides whether a keydown is the command palette's Cmd/Ctrl+K. Pure, so it's unit tested.

// Code editors bind their own Ctrl+K (CodeMirror deletes to the end of the line on macOS).
const OWN_SHORTCUT_SELECTOR =
  '.cm-editor, .CodeMirror, .monaco-editor, [data-command-palette-ignore]';

export function isApplePlatform(nav = typeof navigator === 'undefined' ? null : navigator) {
  if (!nav) return false;
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

// Cmd+K or Ctrl+K and nothing else: no Alt or Shift, no IME composition, no key repeat.
export function isPaletteShortcut(event) {
  if (!event || event.defaultPrevented || event.repeat) return false;
  if (event.isComposing || event.keyCode === 229) return false;
  if (typeof event.key !== 'string' || event.key.toLowerCase() !== 'k') return false;
  if (event.altKey || event.shiftKey) return false;
  // Exactly one of Meta and Control.
  return Boolean(event.metaKey) !== Boolean(event.ctrlKey);
}

const isEditable = (element) =>
  Boolean(
    element &&
    (element.isContentEditable ||
      element.tagName === 'TEXTAREA' ||
      (element.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(element.type)))
  );

// True when the shortcut belongs to whatever has focus, so the palette should leave it alone.
export function shortcutBelongsToTarget(event, { isApple = false } = {}) {
  const { target } = event;
  // Keys typed inside a shadow root (the Inkeep chat widget, for one) are retargeted to its
  // host, so the first entry of the composed path differs from the target.
  const origin = typeof event.composedPath === 'function' ? event.composedPath()[0] : target;
  if (origin && target && origin !== target) return true;
  if (target && typeof target.closest === 'function' && target.closest(OWN_SHORTCUT_SELECTOR)) {
    return true;
  }
  // On macOS, Ctrl+K in a text field deletes to the end of the line.
  return isApple && event.ctrlKey && isEditable(target);
}
