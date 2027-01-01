import { describe, expect, it } from 'vitest';

import getVisibleLaneCount from './get-visible-lane-count';

// Six lanes of 80px with a 24px gap need 6 * 80 + 5 * 24 = 600px.
const LANES = [80, 80, 80, 80, 80, 80];
const GAP = 24;
const MORE = 60;

describe('getVisibleLaneCount', () => {
  it('returns null when every lane fits, so More stays hidden', () => {
    expect(getVisibleLaneCount(LANES, GAP, MORE, 600)).toBeNull();
    expect(getVisibleLaneCount(LANES, GAP, MORE, 900)).toBeNull();
  });

  it('absorbs subpixel rounding at the exact fit', () => {
    expect(getVisibleLaneCount(LANES, GAP, MORE, 599.6)).toBeNull();
  });

  it('moves one lane at a time into More as the space shrinks', () => {
    // 5 lanes + More: 5 * (80 + 24) + 60 = 580px.
    expect(getVisibleLaneCount(LANES, GAP, MORE, 599)).toBe(5);
    expect(getVisibleLaneCount(LANES, GAP, MORE, 580)).toBe(5);
    expect(getVisibleLaneCount(LANES, GAP, MORE, 579)).toBe(4);
    // 1 lane + More: 104 + 60 = 164px.
    expect(getVisibleLaneCount(LANES, GAP, MORE, 164)).toBe(1);
    expect(getVisibleLaneCount(LANES, GAP, MORE, 163)).toBe(0);
  });

  it('keeps More alone while it fits, then collapses everything', () => {
    expect(getVisibleLaneCount(LANES, GAP, MORE, 60)).toBe(0);
    expect(getVisibleLaneCount(LANES, GAP, MORE, 59)).toBe(-1);
  });

  it('fills in order, so a wide lane early on stops later lanes from showing', () => {
    expect(getVisibleLaneCount([200, 40, 40], GAP, MORE, 300)).toBe(1);
  });

  it('handles an empty lane list', () => {
    expect(getVisibleLaneCount([], GAP, MORE, 0)).toBeNull();
  });
});
