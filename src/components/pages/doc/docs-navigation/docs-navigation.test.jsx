import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DocsNavigation from './docs-navigation';

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));

vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('components/shared/link', () => ({
  default: ({ to, children, onClick, className }) => (
    <a href={to} onClick={onClick} className={className}>
      {children}
    </a>
  ),
}));
vi.mock('../docs-header/images/chevron-down.inline.svg', () => ({ default: () => <svg /> }));
vi.mock('../menu/icon', () => ({ default: () => <svg /> }));

const navigation = [
  { nav: 'Get started', slug: '/docs' },
  { nav: 'Resources', subnav: [{ title: 'Changelog', slug: '/docs/changelog' }] },
];

const hoverRevealClasses = [
  'group-hover:pointer-events-auto',
  'group-hover:visible',
  'group-hover:transform-none',
  'group-hover:opacity-100',
];

const renderNavigation = () => <DocsNavigation navigation={navigation} basePath="/docs/" />;

beforeEach(() => {
  usePathname.mockReturnValue('/docs/reference/api-reference');
});

describe('DocsNavigation', () => {
  it('suppresses hover reveal after a pointer click until the pointer leaves the lane', () => {
    render(renderNavigation());
    const link = screen.getByRole('link', { name: 'Changelog' });
    const panel = link.closest('ul').parentElement;
    const lane = screen.getByRole('button', { name: 'Resources' }).closest('li');

    expect(panel).toHaveClass(...hoverRevealClasses);
    fireEvent.click(link, { detail: 1 });

    hoverRevealClasses.forEach((className) => expect(panel).not.toHaveClass(className));
    expect(panel).toHaveClass('group-has-focus-visible:opacity-100');

    fireEvent.mouseLeave(lane);
    expect(panel).toHaveClass(...hoverRevealClasses);
  });

  it('keeps hover reveal after a keyboard-style click', () => {
    render(renderNavigation());
    const link = screen.getByRole('link', { name: 'Changelog' });
    const panel = link.closest('ul').parentElement;

    fireEvent.click(link, { detail: 0 });

    expect(panel).toHaveClass(...hoverRevealClasses);
  });

  it.each([
    ['button', 'Resources'],
    ['link', 'Changelog'],
  ])('releases focus from the %s in a dropdown lane on a pathname change', (role, name) => {
    const { rerender } = render(renderNavigation());
    const focusedItem = screen.getByRole(role, { name });
    focusedItem.focus();

    rerender(renderNavigation());
    expect(focusedItem).toHaveFocus();

    usePathname.mockReturnValue('/docs/changelog');
    rerender(renderNavigation());

    expect(focusedItem).not.toHaveFocus();
  });

  it('leaves focus on a lane without a dropdown on a pathname change', () => {
    const { rerender } = render(renderNavigation());
    const link = screen.getByRole('link', { name: 'Get started' });
    link.focus();

    usePathname.mockReturnValue('/docs');
    rerender(renderNavigation());

    expect(link).toHaveFocus();
  });

  describe('More lane', () => {
    const lanes = [
      { nav: 'Get started', slug: '/docs' },
      {
        nav: 'Concepts',
        slug: 'concepts',
        items: [{ title: 'Object model', slug: 'concepts/model' }],
      },
      {
        nav: 'Platform',
        slug: 'manage/platform',
        subnav: [{ title: 'Monitoring', slug: 'introduction/monitoring' }],
      },
      {
        nav: 'Resources',
        slug: 'community',
        subnav: [
          { section: 'Support', items: [{ title: 'Changelog', slug: '/docs/changelog' }] },
          { title: 'Roadmap', slug: 'introduction/roadmap' },
        ],
      },
    ];

    const renderLanes = (visibleCount) => (
      <DocsNavigation navigation={lanes} basePath="/docs/" visibleCount={visibleCount} />
    );
    const getMoreLane = () => document.querySelector('[data-docs-lane-more]');
    const getLane = (name) =>
      Array.from(document.querySelectorAll('[data-docs-lane]')).find((lane) =>
        lane.textContent.startsWith(name)
      );

    it('stays out of the flow and hidden from assistive tech when every lane fits', () => {
      render(renderLanes(null));
      const more = getMoreLane();

      expect(more).toHaveAttribute('inert');
      expect(more).toHaveAttribute('aria-hidden', 'true');
      expect(more).toHaveClass('absolute', 'invisible');
      expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
      lanes.forEach(({ nav }) => expect(getLane(nav)).not.toHaveAttribute('inert'));
    });

    it('holds the lanes that do not fit, in order, and hides them from the bar', () => {
      render(renderLanes(2));
      const more = getMoreLane();

      expect(more).not.toHaveAttribute('inert');
      expect(within(more).getByRole('button', { name: 'More' })).toBeInTheDocument();
      expect(getLane('Get started')).not.toHaveAttribute('inert');
      expect(getLane('Concepts')).not.toHaveAttribute('inert');
      ['Platform', 'Resources'].forEach((name) => {
        expect(getLane(name)).toHaveAttribute('inert');
        expect(getLane(name)).toHaveAttribute('aria-hidden', 'true');
        expect(getLane(name)).toHaveClass('absolute', 'invisible');
      });

      // Group labels, then each lane's entries; Resources' section flattens in.
      const labels = Array.from(more.querySelectorAll('span.uppercase')).map((n) => n.textContent);
      expect(labels).toEqual(['Platform', 'Resources']);
      expect(within(more).getByRole('link', { name: 'Monitoring' })).toHaveAttribute(
        'href',
        '/docs/introduction/monitoring'
      );
      expect(within(more).getByRole('link', { name: 'Changelog' })).toHaveAttribute(
        'href',
        '/docs/changelog'
      );
      expect(within(more).getByRole('link', { name: 'Roadmap' })).toHaveAttribute(
        'href',
        '/docs/introduction/roadmap'
      );
    });

    it('lists a lane without a dropdown as a plain link', () => {
      render(renderLanes(1));
      expect(within(getMoreLane()).getByRole('link', { name: 'Concepts' })).toHaveAttribute(
        'href',
        '/docs/concepts'
      );
    });

    it('can hold every lane', () => {
      render(renderLanes(0));
      lanes.forEach(({ nav }) => expect(getLane(nav)).toHaveAttribute('inert'));
      expect(getMoreLane()).not.toHaveAttribute('inert');
    });

    it('highlights More, not the hidden lane, when the current page is inside it', () => {
      usePathname.mockReturnValue('/docs/introduction/monitoring');
      render(renderLanes(2));

      const moreButton = within(getMoreLane()).getByRole('button', { name: 'More' });
      expect(moreButton).toHaveClass('text-black-new');
      expect(getLane('Platform').firstChild).not.toHaveClass('text-black-new');
    });

    it('hands the highlight back to the lane when it fits again', () => {
      usePathname.mockReturnValue('/docs/introduction/monitoring');
      const { rerender } = render(renderLanes(2));
      rerender(renderLanes(null));

      expect(getLane('Platform').firstChild).toHaveClass('text-black-new');
      expect(within(getMoreLane()).queryByRole('button', { name: 'More' })).toBeNull();
      expect(getMoreLane().firstChild).not.toHaveClass('text-black-new');
    });

    it('highlights a page in a plain overflowed lane through its sidebar items', () => {
      usePathname.mockReturnValue('/docs/concepts/model');
      render(renderLanes(1));

      expect(within(getMoreLane()).getByRole('button', { name: 'More' })).toHaveClass(
        'text-black-new'
      );
    });
  });
});
