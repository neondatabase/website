// @vitest-environment node
import { readFileSync } from 'fs';
import { createRequire } from 'module';

import { describe, expect, it } from 'vitest';

import manifest from '../utils/data/youtube-videos.json';

const require = createRequire(import.meta.url);
const {
  extractEmbedIds,
  getMissingVideoIds,
  normalizeVideoId,
  parseWatchPage,
  serializeManifest,
  truncateDescription,
} = require('./update-youtube-videos.js');

const markdown = readFileSync(new URL('./fixtures/youtube/embeds.md', import.meta.url), 'utf8');
const watchPage = readFileSync(new URL('./fixtures/youtube/watch.html', import.meta.url), 'utf8');

describe('YouTube manifest updater', () => {
  it('extracts quoted embed IDs from single-line and multiline tags', () => {
    expect(extractEmbedIds(markdown)).toEqual(['s4vIMI9rXeg?si=example&start=10', 'xwgdvbpVMG8']);
  });

  it.each([
    ['s4vIMI9rXeg?si=example&start=10', 's4vIMI9rXeg'],
    ['a_-01234567', 'a_-01234567'],
    ['XwgdvbpVMG', null],
    ['xwgdvbpVMG80', null],
    ['xwgdvbpVMG/', null],
    [' xwgdvbpVMG8', null],
  ])('normalizes %s to %s', (embedId, expected) => {
    expect(normalizeVideoId(embedId)).toBe(expected);
  });

  it('reads VideoObject microdata and decodes attribute entities once', () => {
    expect(parseWatchPage(watchPage, 's4vIMI9rXeg')).toEqual({
      title: "Postgres & You <Demo> '&lt;'",
      description: 'Learn how to branch & restore.',
      uploadDate: '2025-02-20T11:06:24-08:00',
      duration: 'PT15M27S',
    });
  });

  it('rejects missing or mismatched video metadata', () => {
    expect(() => parseWatchPage('<title>Video unavailable</title>')).toThrow('VideoObject');
    expect(() => parseWatchPage(watchPage, 'xwgdvbpVMG8')).toThrow('different video');
    expect(() => parseWatchPage(watchPage.replace('PT15M27S', '15:27'))).toThrow('duration');
  });

  it.each([
    [
      '<meta itemprop="description" content=" Learn&#10; how to branch &amp; restore.&nbsp; " />',
      '',
    ],
    [' Learn&#10; how to branch &amp; restore.&nbsp; ', ''],
    [' Learn&#10; how to branch &amp; restore.&nbsp; ', '  &#10;&nbsp; '],
  ])('treats absent, empty and whitespace-only descriptions the same', (original, replacement) => {
    expect(parseWatchPage(watchPage.replace(original, replacement)).description).toBe('');
  });

  it('collapses whitespace and truncates at the last word boundary before 300 characters', () => {
    const fullWords = 'Neon '.repeat(59).trim();
    expect(truncateDescription('  Neon \n\t Postgres ')).toBe('Neon Postgres');
    expect(truncateDescription('x'.repeat(300))).toBe('x'.repeat(300));
    expect(truncateDescription(fullWords + ' branching and restoring')).toBe(fullWords + '…');
    expect(truncateDescription('😀'.repeat(301))).toBe('😀'.repeat(300) + '…');
  });

  it('serializes the manifest with sorted IDs, two-space indentation and a trailing newline', () => {
    expect(
      serializeManifest({ xwgdvbpVMG8: { title: 'Second' }, A0_12345678: { title: 'First' } })
    ).toBe(
      '{\n  "A0_12345678": {\n    "title": "First"\n  },\n  "xwgdvbpVMG8": {\n    "title": "Second"\n  }\n}\n'
    );
  });

  it('lists missing IDs for --check without counting inherited entries or duplicates', () => {
    const snapshot = Object.assign(Object.create({ xwgdvbpVMG8: {} }), { s4vIMI9rXeg: {} });
    expect(
      getMissingVideoIds(['xwgdvbpVMG8', 's4vIMI9rXeg', 'A0_12345678', 'xwgdvbpVMG8'], snapshot)
    ).toEqual(['A0_12345678', 'xwgdvbpVMG8']);
    expect(getMissingVideoIds(['s4vIMI9rXeg'], snapshot)).toEqual([]);
  });

  it('validates the shape of every checked-in manifest entry', () => {
    for (const [id, video] of Object.entries(manifest)) {
      expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(video.title).toEqual(expect.any(String));
      expect(video.title.trim()).not.toBe('');
      expect(video.description).toEqual(expect.any(String));
      expect(video.uploadDate).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
      );
      expect(Date.parse(video.uploadDate)).not.toBeNaN();
      expect(video.duration).toMatch(/^PT(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?$/);
      expect(video.thumbnailUrl).toMatch(/^https:\/\/i\.ytimg\.com\//);
    }
  });
});
