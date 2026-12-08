import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DocsNavigation from './docs-navigation';

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));

vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('components/shared/link', () => ({
  default: ({ to, children }) => <a href={to}>{children}</a>,
}));
vi.mock('../docs-header/images/chevron-down.inline.svg', () => ({ default: () => <svg /> }));
vi.mock('../menu/icon', () => ({ default: () => <svg /> }));

const navigation = [
  { nav: 'Get started', slug: '/docs' },
  { nav: 'Resources', subnav: [{ title: 'Changelog', slug: '/docs/changelog' }] },
];

const renderNavigation = () => <DocsNavigation navigation={navigation} basePath="/docs/" />;

beforeEach(() => {
  usePathname.mockReturnValue('/docs/reference/api-reference');
});

describe('DocsNavigation', () => {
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
});
