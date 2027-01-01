'use server';

import { getAllChangelogs } from 'utils/api-docs';

import ChangelogPost from './changelog-post';
import { CHANGELOG_BATCH_SIZE } from './constants';

// Renders the next batch of changelog entries for the infinite scroll on
// /docs/changelog. Returns the rendered entries and the offset of the batch
// after it, or null when there are no older entries.
export async function loadChangelogPosts(offset) {
  const start = Number.isInteger(offset) && offset >= 0 ? offset : 0;
  const posts = await getAllChangelogs();
  const batch = posts.slice(start, start + CHANGELOG_BATCH_SIZE);
  const end = start + batch.length;

  return {
    items: batch.map((post) => <ChangelogPost key={post.slug} {...post} />),
    nextOffset: end < posts.length ? end : null,
  };
}
