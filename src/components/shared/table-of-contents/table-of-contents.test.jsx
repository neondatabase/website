import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TABS_REVEAL_HASH_TARGET_EVENT } from 'constants/docs';

import TableOfContents from './table-of-contents';

vi.mock('utils/send-gtag-event', () => ({ default: vi.fn() }));

const ITEMS = [
  { id: 'first', title: 'First', level: 1, index: 0 },
  { id: 'in-hidden-tab', title: 'In hidden tab', level: 1, index: 1 },
  { id: 'last', title: 'Last', level: 1, index: 2 },
];

// happy-dom doesn't lay out the page, so give each heading a position. A heading in
// an inactive <Tabs> panel has no boxes and a zero rect, like in a browser.
const addHeading = (id, top, isRendered = true) => {
  const heading = document.createElement('h2');
  heading.id = id;
  heading.getBoundingClientRect = () => ({ top: isRendered ? top : 0 });
  heading.getClientRects = () => (isRendered ? [{ top }] : []);
  document.body.append(heading);
};

describe('TableOfContents', () => {
  let onHashChange;
  let onRevealHashTarget;

  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    window.scrollTo = vi.fn();
    onHashChange = vi.fn();
    onRevealHashTarget = vi.fn();
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener(TABS_REVEAL_HASH_TARGET_EVENT, onRevealHashTarget);

    addHeading('first', -50);
    addHeading('in-hidden-tab', 300, false);
    addHeading('last', 600);
  });

  afterEach(() => {
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener(TABS_REVEAL_HASH_TARGET_EVENT, onRevealHashTarget);
    document.querySelectorAll('h2[id]').forEach((heading) => heading.remove());
  });

  it("doesn't highlight a heading in an inactive tab panel", () => {
    render(<TableOfContents items={ITEMS} />);

    expect(screen.getByRole('link', { name: 'First' })).toHaveClass('text-black-pure');
    expect(screen.getByRole('link', { name: 'In hidden tab' })).not.toHaveClass('text-black-pure');
  });

  it('scrolls to a rendered heading', () => {
    render(<TableOfContents items={ITEMS} />);

    fireEvent.click(screen.getByRole('link', { name: 'Last' }));

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 600 + window.pageYOffset - 129,
      behavior: 'smooth',
    });
    expect(window.location.hash).toBe('#last');
    expect(onRevealHashTarget).not.toHaveBeenCalled();
  });

  it('asks Tabs to open the panel of a heading in an inactive tab instead of scrolling', () => {
    render(<TableOfContents items={ITEMS} />);

    fireEvent.click(screen.getByRole('link', { name: 'In hidden tab' }));

    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#in-hidden-tab');
    expect(onRevealHashTarget).toHaveBeenCalledTimes(1);
    // A synthetic hashchange could be read as navigation by analytics scripts
    expect(onHashChange).not.toHaveBeenCalled();
  });
});
