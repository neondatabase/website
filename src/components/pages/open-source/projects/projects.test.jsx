import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Projects from './projects';

vi.mock('components/shared/button', () => ({ default: () => null }));

describe('Sponsored project grid', () => {
  it.each([
    [15, 5, 3],
    [16, 4, 4],
    [20, 5, 4],
    [24, 4, 4],
    [25, 5, 4],
  ])('lays out %i projects in %i desktop and %i tablet columns', (count, desktop, tablet) => {
    const projects = Array.from({ length: count }, (_, i) => ({
      id: `project-${i}`,
      name: `Project ${i}`,
      url: `https://example.com/${i}`,
    }));

    render(<Projects projects={projects} />);

    const grid = screen.getByRole('list');
    expect(grid.children).toHaveLength(count);
    expect(grid).toHaveClass(`grid-cols-${desktop}`, `lg:grid-cols-${tablet}`, 'md:grid-cols-2');
  });
});
