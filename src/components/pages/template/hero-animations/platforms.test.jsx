import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import PlatformsAnimation from './platforms';

// Keep the clock paused so only preference changes can advance the scene.
vi.mock('react-intersection-observer', () => ({ useInView: () => [null, false] }));

afterEach(() => {
  vi.restoreAllMocks();
});

it('restores the complete platform diagram when reduced motion changes without a reload', async () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.spyOn(window, 'matchMedia').mockReturnValue(media);
  const setReducedMotion = (matches) => {
    media.matches = matches;
    act(() => media.dispatchEvent(new Event('change')));
  };

  render(<PlatformsAnimation alt="Platform diagram" />);
  const diagram = screen.getByRole('img', { name: 'Platform diagram' });
  expect(screen.getByText('Full backend')).toBeInTheDocument();

  setReducedMotion(false);
  await waitFor(() => expect(diagram).not.toHaveAttribute('data-waiting'));
  expect(screen.queryByText('Full backend')).not.toBeInTheDocument();

  setReducedMotion(true);
  expect(await screen.findByText('Full backend')).toBeInTheDocument();
  expect(screen.getByText('Generated app')).toBeInTheDocument();
});
