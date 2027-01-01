import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TABS_REVEAL_HASH_TARGET_EVENT } from 'constants/docs';
import { TabsProvider } from 'contexts/tabs-context';

import Tabs from './tabs';

vi.mock('utils/send-gtag-event', () => ({ default: vi.fn() }));

const renderTabs = () =>
  render(
    <TabsProvider>
      <Tabs labels={['Console', 'CLI', 'API']}>
        <div>
          <h4 id="console-heading">Console heading</h4>
        </div>
        <div>
          <h4 id="cli-heading">CLI heading</h4>
        </div>
        <div>
          <h4 id="api-heading">API heading</h4>
        </div>
      </Tabs>
    </TabsProvider>
  );

const isPanelVisible = (headingText) =>
  !screen
    .getByText(headingText)
    .closest('figure > div:not(:first-child)')
    .classList.contains('hidden');

describe('Tabs', () => {
  let scrollIntoView;

  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
  });

  it('renders every panel and shows only the first one by default', () => {
    renderTabs();

    expect(isPanelVisible('Console heading')).toBe(true);
    expect(isPanelVisible('CLI heading')).toBe(false);
    expect(isPanelVisible('API heading')).toBe(false);
  });

  it('opens the panel holding the URL hash target, over the saved tab', () => {
    localStorage.setItem('defaultTab', JSON.stringify('CLI'));
    window.history.replaceState(null, '', '/#api-heading');

    renderTabs();

    expect(isPanelVisible('API heading')).toBe(true);
    expect(isPanelVisible('CLI heading')).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    // Following a link doesn't change the reader's saved preference
    expect(JSON.parse(localStorage.getItem('defaultTab'))).toBe('CLI');
  });

  it('ignores hashes that point outside the tabs', () => {
    localStorage.setItem('defaultTab', JSON.stringify('CLI'));
    window.history.replaceState(null, '', '/#somewhere-else');

    renderTabs();

    expect(isPanelVisible('CLI heading')).toBe(true);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('switches panels on hashchange', () => {
    renderTabs();

    act(() => {
      window.history.replaceState(null, '', '/#cli-heading');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(isPanelVisible('CLI heading')).toBe(true);
    expect(isPanelVisible('Console heading')).toBe(false);
  });

  it('opens the panel of the URL hash target when the table of contents asks', () => {
    renderTabs();

    act(() => {
      window.history.pushState(null, '', '/#api-heading');
      window.dispatchEvent(new Event(TABS_REVEAL_HASH_TARGET_EVENT));
    });

    expect(isPanelVisible('API heading')).toBe(true);
    expect(isPanelVisible('Console heading')).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('syncs a block opened by the URL hash when another block is clicked', () => {
    window.history.replaceState(null, '', '/#api-heading');

    render(
      <TabsProvider>
        <Tabs labels={['Console', 'CLI', 'API']}>
          <div>
            <h4 id="console-heading">Console heading</h4>
          </div>
          <div>
            <h4 id="cli-heading">CLI heading</h4>
          </div>
          <div>
            <h4 id="api-heading">API heading</h4>
          </div>
        </Tabs>
        <Tabs labels={['Console', 'CLI', 'API']}>
          <div>Second Console</div>
          <div>Second CLI</div>
          <div>Second API</div>
        </Tabs>
      </TabsProvider>
    );

    expect(isPanelVisible('API heading')).toBe(true);
    expect(isPanelVisible('Second Console')).toBe(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'CLI' })[1]);

    expect(isPanelVisible('CLI heading')).toBe(true);
    expect(isPanelVisible('API heading')).toBe(false);
    expect(isPanelVisible('Second CLI')).toBe(true);
  });

  it("keeps the clicked tab bar in place when only other blocks' panels change", () => {
    render(
      <TabsProvider>
        <Tabs labels={['Console', 'CLI']}>
          <div>First Console</div>
          <div>First CLI</div>
        </Tabs>
        <Tabs labels={['CLI', 'API']}>
          <div>Second CLI</div>
          <div>Second API</div>
        </Tabs>
      </TabsProvider>
    );
    // The second block already shows CLI. Clicking it switches the first block to
    // CLI, which pushes the second block down 24px (happy-dom has no layout).
    const secondBlock = screen.getByText('Second CLI').closest('figure');
    secondBlock.getBoundingClientRect = vi
      .fn()
      .mockReturnValueOnce({ top: 300 })
      .mockReturnValue({ top: 324 });
    window.scrollBy = vi.fn();

    fireEvent.click(screen.getAllByRole('button', { name: 'CLI' })[1]);

    expect(isPanelVisible('First CLI')).toBe(true);
    expect(window.scrollBy).toHaveBeenCalledWith(0, 24);
  });

  it('lets a tab click take over from the hash target', () => {
    window.history.replaceState(null, '', '/#api-heading');
    renderTabs();

    fireEvent.click(screen.getByRole('button', { name: 'CLI' }));

    expect(isPanelVisible('CLI heading')).toBe(true);
    expect(isPanelVisible('API heading')).toBe(false);
    expect(JSON.parse(localStorage.getItem('defaultTab'))).toBe('CLI');
  });
});
