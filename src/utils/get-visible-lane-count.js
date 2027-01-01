// How many lanes fit in `available` px, given each lane's width, the flex gap,
// and the width of the More lane that holds the rest. Lanes leave from the end,
// one at a time. `null` means every lane fits and More stays hidden. `-1` means
// not even More fits, so the lanes collapse into the overflow menu instead.
const getVisibleLaneCount = (laneWidths, gap, moreWidth, available) => {
  const total = laneWidths.reduce((sum, width) => sum + width, 0);
  // Half a pixel of slack absorbs subpixel rounding in the measured widths.
  if (total + gap * Math.max(laneWidths.length - 1, 0) <= available + 0.5) return null;

  let used = moreWidth;
  let count = 0;
  while (count < laneWidths.length && used + laneWidths[count] + gap <= available + 0.5) {
    used += laneWidths[count] + gap;
    count += 1;
  }

  return count === 0 && moreWidth > available + 0.5 ? -1 : count;
};

export default getVisibleLaneCount;
