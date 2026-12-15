import { useRive } from '@rive-app/react-webgl2';
import { act, render, screen } from '@testing-library/react';
import { useReducedMotion } from 'framer-motion';
import PropTypes from 'prop-types';
import { useInView } from 'react-intersection-observer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AnimatedDiagram from './animated-diagram';

vi.mock('@rive-app/react-webgl2', () => ({
  Alignment: { Center: 'center' },
  Fit: { Contain: 'contain' },
  Layout: class {},
  RuntimeLoader: {
    getWasmUrl: () => 'https://unpkg.com/@rive-app/webgl2@2.54.0/rive.wasm',
    setWasmUrl: vi.fn(),
  },
  useRive: vi.fn(),
}));

vi.mock('framer-motion', () => ({ useReducedMotion: vi.fn() }));
vi.mock('react-intersection-observer', () => ({ useInView: vi.fn() }));
vi.mock('images/pages/lakebase/hero/hero-lakebase.jpg', () => ({
  default: '/hero-lakebase.jpg',
}));

const rive = { play: vi.fn(), pause: vi.fn() };
const TestCanvas = ({ className }) => <canvas className={className} data-testid="rive-canvas" />;

TestCanvas.propTypes = {
  className: PropTypes.string.isRequired,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    getExtension: () => null,
  });
  useReducedMotion.mockReturnValue(false);
  useInView.mockReturnValue([null, true]);
  useRive.mockReturnValue({ rive, RiveComponent: TestCanvas });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Lakebase hero animation', () => {
  it('keeps the static image visible while Rive loads and hides it on load', () => {
    render(<AnimatedDiagram />);

    const placeholder = screen.getByAltText('');
    const canvas = screen.getByTestId('rive-canvas');
    expect(placeholder).toHaveAttribute('draggable', 'false');
    expect(placeholder).not.toHaveClass('invisible');
    expect(canvas).toHaveClass('opacity-0');

    const [{ onLoad }] = useRive.mock.lastCall;
    act(onLoad);

    expect(canvas).toHaveClass('opacity-100');
    expect(placeholder).toHaveClass('invisible');
  });

  it('keeps the static image visible when Rive reports a load error', () => {
    render(<AnimatedDiagram />);

    const [{ onLoad, onLoadError }] = useRive.mock.lastCall;
    act(onLoad);
    act(onLoadError);

    expect(screen.getByAltText('')).not.toHaveClass('invisible');
    expect(screen.getByTestId('rive-canvas')).toHaveClass('opacity-0');
  });

  it('renders only the static image when reduced motion is requested', () => {
    useReducedMotion.mockReturnValue(true);

    render(<AnimatedDiagram />);

    expect(screen.getByAltText('')).not.toHaveClass('invisible');
    expect(useRive).not.toHaveBeenCalled();
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled();
  });

  it('renders only the static image when WebGL2 is unavailable', () => {
    HTMLCanvasElement.prototype.getContext.mockReturnValue(null);

    render(<AnimatedDiagram />);

    expect(screen.getByAltText('')).not.toHaveClass('invisible');
    expect(useRive).not.toHaveBeenCalled();
  });

  it('plays in view and pauses out of view after Rive loads', () => {
    const { rerender } = render(<AnimatedDiagram />);
    expect(rive.play).not.toHaveBeenCalled();

    const [{ onLoad }] = useRive.mock.lastCall;
    act(onLoad);
    expect(rive.play).toHaveBeenCalled();

    useInView.mockReturnValue([null, false]);
    rerender(<AnimatedDiagram />);
    expect(rive.pause).toHaveBeenCalled();
  });
});
