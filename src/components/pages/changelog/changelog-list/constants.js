// Entries rendered with the /docs/changelog page. Older entries load in
// batches as the reader scrolls, so the page and its RSC payload stay small
// (all ~280 entries made the HTML about 3 MB).
export const CHANGELOG_INITIAL_COUNT = 10;
export const CHANGELOG_BATCH_SIZE = 10;
