import fs from 'fs';
import path from 'path';

import { beforeAll, describe, expect, it } from 'vitest';

import nextConfig from '../next.config';

import { CONTENT_ROUTES } from './constants/content';

const PROJECT_ROOT = path.resolve(__dirname, '..');
const BLOG_POSTS_DIR_PATH = 'content/blog/posts';

const listMarkdownFiles = (dirPath) =>
  fs.readdirSync(dirPath, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) return listMarkdownFiles(entryPath);
    return entry.name.endsWith('.md') ? [entryPath] : [];
  });

const contentPagePaths = () =>
  Object.entries({ ...CONTENT_ROUTES, blog: BLOG_POSTS_DIR_PATH }).flatMap(([route, dirPath]) => {
    const absoluteDirPath = path.join(PROJECT_ROOT, dirPath);
    return listMarkdownFiles(absoluteDirPath).map(
      (filePath) => `/${route}/${path.relative(absoluteDirPath, filePath).replace(/\.md$/, '')}`
    );
  });

// The llms.txt indexes, sitemaps, and RSS feed list every content file, but a
// redirect from the file's own URL means the page is never served. Retire a
// page by deleting its file and keeping the redirect.
describe('content pages', () => {
  let redirectSources;

  beforeAll(async () => {
    redirectSources = new Set((await nextConfig.redirects()).map(({ source }) => source));
  });

  it('are not shadowed by a redirect from their own URL', () => {
    expect(contentPagePaths().filter((pagePath) => redirectSources.has(pagePath))).toEqual([]);
  });
});
