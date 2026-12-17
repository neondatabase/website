import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CommandPaletteTrigger from './command-palette-trigger';

const { open, prefetch } = vi.hoisted(() => ({ open: vi.fn(), prefetch: vi.fn() }));

vi.mock('./command-palette-provider', () => ({
  useCommandPalette: () => ({ open, prefetch, close: vi.fn(), toggle: vi.fn(), isOpen: false }),
}));
vi.mock('icons/search.inline.svg', () => ({ default: () => <svg /> }));
vi.mock('icons/docs/header/search.inline.svg', () => ({ default: () => <svg /> }));

const setPlatform = (platform) => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
};

beforeEach(() => {
  setPlatform('MacIntel');
});

afterEach(() => {
  vi.restoreAllMocks();
  open.mockClear();
  prefetch.mockClear();
});

describe('CommandPaletteTrigger', () => {
  it('opens the palette from the marketing header', () => {
    render(<CommandPaletteTrigger />);
    const trigger = screen.getByRole('button', { name: 'Search Neon' });

    expect(trigger).toHaveAttribute('data-test', 'command-palette-trigger');
    expect(trigger).toHaveAttribute('aria-keyshortcuts', 'Meta+K Control+K');

    fireEvent.click(trigger);
    expect(open).toHaveBeenCalledWith({ source: 'header' });
  });

  it('prefetches the palette on pointer enter and focus', () => {
    render(<CommandPaletteTrigger variant="mobile" />);
    const trigger = screen.getByRole('button', { name: 'Search Neon' });

    fireEvent.pointerEnter(trigger);
    fireEvent.focus(trigger);
    expect(prefetch).toHaveBeenCalledTimes(2);
    expect(open).not.toHaveBeenCalled();
  });

  it('passes the section options through to the palette', () => {
    const onAskAi = vi.fn();
    render(
      <CommandPaletteTrigger
        variant="docs"
        defaultCategories={['docs', 'api']}
        categoryOptions={['docs', 'api', 'guides']}
        onAskAi={onAskAi}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(open).toHaveBeenCalledWith({
      source: 'docs',
      defaultCategories: ['docs', 'api'],
      categoryOptions: ['docs', 'api', 'guides'],
      onAskAi,
    });
  });

  it('keeps the docs selector on the docs and 404 buttons', () => {
    const { container, rerender } = render(<CommandPaletteTrigger variant="docs" />);
    const docsButton = screen.getByRole('button', { name: 'Search' });

    expect(docsButton).toHaveAttribute('data-test', 'docs-search-trigger');
    expect(container.querySelector('[data-test="command-palette-trigger"]')).toContainElement(
      docsButton
    );

    rerender(<CommandPaletteTrigger variant="notFound" hideAskAi />);
    const notFoundButton = screen.getByRole('button', { name: 'Search for another page' });
    expect(notFoundButton).toHaveAttribute('data-test', 'docs-search-trigger');

    fireEvent.click(notFoundButton);
    expect(open).toHaveBeenCalledWith({ source: '404', hideAskAi: true });
  });

  it('shows ⌘K on Apple platforms and Ctrl K elsewhere', () => {
    const { unmount } = render(<CommandPaletteTrigger />);
    expect(screen.getByText('⌘K')).not.toHaveClass('invisible');
    unmount();

    setPlatform('Win32');
    render(<CommandPaletteTrigger />);
    expect(screen.getByText('Ctrl K')).not.toHaveClass('invisible');
  });

  it('renders a hidden placeholder label on the server', () => {
    setPlatform('Win32');
    const html = renderToString(<CommandPaletteTrigger />);

    expect(html).not.toContain('Ctrl K');
    expect(html).toMatch(/<kbd[^>]*class="[^"]*invisible/);
  });
});
