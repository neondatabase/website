import { describe, expect, it } from 'vitest';

import { isApplePlatform, isPaletteShortcut, shortcutBelongsToTarget } from './palette-shortcut';

const keydown = (init) => new KeyboardEvent('keydown', { key: 'k', cancelable: true, ...init });

describe('isPaletteShortcut', () => {
  it('accepts Meta+K and Control+K', () => {
    expect(isPaletteShortcut(keydown({ metaKey: true }))).toBe(true);
    expect(isPaletteShortcut(keydown({ ctrlKey: true }))).toBe(true);
    expect(isPaletteShortcut(keydown({ metaKey: true, key: 'K' }))).toBe(true);
  });

  it('rejects K without a modifier, or with both Meta and Control', () => {
    expect(isPaletteShortcut(keydown({}))).toBe(false);
    expect(isPaletteShortcut(keydown({ metaKey: true, ctrlKey: true }))).toBe(false);
  });

  it('rejects Alt and Shift combinations', () => {
    expect(isPaletteShortcut(keydown({ metaKey: true, shiftKey: true }))).toBe(false);
    expect(isPaletteShortcut(keydown({ ctrlKey: true, altKey: true }))).toBe(false);
  });

  it('rejects other keys and key repeat', () => {
    expect(isPaletteShortcut(keydown({ metaKey: true, key: 'j' }))).toBe(false);
    expect(isPaletteShortcut(keydown({ metaKey: true, repeat: true }))).toBe(false);
  });

  it('leaves IME composition alone', () => {
    expect(isPaletteShortcut(keydown({ ctrlKey: true, isComposing: true }))).toBe(false);
    expect(isPaletteShortcut({ key: 'k', ctrlKey: true, keyCode: 229 })).toBe(false);
  });

  it('skips events another handler already took', () => {
    const event = keydown({ metaKey: true });
    event.preventDefault();
    expect(event.defaultPrevented).toBe(true);
    expect(isPaletteShortcut(event)).toBe(false);
  });
});

describe('shortcutBelongsToTarget', () => {
  const dispatchFrom = (element, init, options) => {
    let result;
    const listener = (event) => {
      result = shortcutBelongsToTarget(event, options);
    };
    document.addEventListener('keydown', listener);
    element.dispatchEvent(keydown({ bubbles: true, composed: true, ...init }));
    document.removeEventListener('keydown', listener);
    return result;
  };

  it('lets the palette take the shortcut on ordinary page content', () => {
    const button = document.createElement('button');
    document.body.append(button);
    expect(dispatchFrom(button, { metaKey: true })).toBe(false);
    button.remove();
  });

  it('leaves code editors their own Ctrl+K', () => {
    const editor = document.createElement('div');
    editor.className = 'cm-editor';
    const content = document.createElement('div');
    editor.append(content);
    document.body.append(editor);
    expect(dispatchFrom(content, { ctrlKey: true })).toBe(true);
    editor.remove();
  });

  it('leaves Ctrl+K in text fields to macOS, but not Cmd+K', () => {
    const input = document.createElement('input');
    document.body.append(input);
    expect(dispatchFrom(input, { ctrlKey: true }, { isApple: true })).toBe(true);
    expect(dispatchFrom(input, { metaKey: true }, { isApple: true })).toBe(false);
    expect(dispatchFrom(input, { ctrlKey: true }, { isApple: false })).toBe(false);
    input.remove();
  });

  it('leaves keys typed inside a shadow root (the chat widget) alone', () => {
    // Browsers retarget the event to the shadow host; happy-dom doesn't, so build the event.
    const host = document.createElement('div');
    const field = document.createElement('textarea');
    const event = { metaKey: true, target: host, composedPath: () => [field, host, document] };
    expect(shortcutBelongsToTarget(event)).toBe(true);
  });
});

describe('isApplePlatform', () => {
  it('reads the platform', () => {
    expect(isApplePlatform({ platform: 'MacIntel' })).toBe(true);
    expect(isApplePlatform({ userAgentData: { platform: 'macOS' } })).toBe(true);
    expect(isApplePlatform({ platform: 'Win32' })).toBe(false);
    expect(isApplePlatform(null)).toBe(false);
  });
});
