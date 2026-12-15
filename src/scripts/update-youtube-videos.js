const fs = require('fs/promises');
const path = require('path');

const { glob } = require('glob');
const he = require('he');
const { htmlToDOM } = require('html-react-parser');

const ROOT = path.resolve(__dirname, '../..');
const MANIFEST_PATH = path.join(ROOT, 'src/utils/data/youtube-videos.json');
const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const DURATION_PATTERN = /^PT(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?$/;
const REQUEST_TIMEOUT_MS = 15000;
const FETCH_BATCH_SIZE = 4;
const WATCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en',
};

function extractEmbedIds(markdown) {
  const embeds = markdown.matchAll(/<YoutubeIframe(?=\s|\/?>)(?:[^"'<>]|"[^"]*"|'[^']*')*>/g);
  return Array.from(embeds).flatMap(([tag]) => {
    const attributes = tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g);
    const embedId = Array.from(attributes).find(([, name]) => name === 'embedId');
    return embedId ? [embedId[2] ?? embedId[3]] : [];
  });
}

function normalizeVideoId(embedId) {
  const [videoId] = embedId.split('?');
  return ID_PATTERN.test(videoId) ? videoId : null;
}

function truncateDescription(description = '') {
  const text = description.replace(/\s+/g, ' ').trim();
  const characters = Array.from(text);
  if (characters.length <= 300) return text;

  const prefix = characters.slice(0, 300).join('');
  const wordBoundary = prefix.lastIndexOf(' ');
  return (wordBoundary === -1 ? prefix : prefix.slice(0, wordBoundary)) + '…';
}

function findVideoObject(nodes) {
  for (const { attribs, children } of nodes) {
    const itemTypes = attribs?.itemtype?.split(/\s+/) ?? [];
    if (itemTypes.some((type) => /^https?:\/\/schema\.org\/VideoObject$/.test(type))) {
      return children;
    }

    const videoObject = children && findVideoObject(children);
    if (videoObject) return videoObject;
  }

  return null;
}

function collectVideoProperties(nodes, properties = new Map()) {
  for (const { attribs, children } of nodes) {
    if (!attribs || Object.hasOwn(attribs, 'itemscope')) continue;

    const { itemprop, content, datetime } = attribs;
    const value = content ?? datetime;
    if (itemprop && value !== undefined && !properties.has(itemprop)) {
      properties.set(itemprop, he.decode(value, { isAttributeValue: true }));
    }
    if (children) collectVideoProperties(children, properties);
  }

  return properties;
}

function parseWatchPage(html, expectedVideoId) {
  const videoObject = findVideoObject(htmlToDOM(html, { decodeEntities: false }));
  if (!videoObject) throw new Error('Watch page did not contain VideoObject microdata');

  const properties = collectVideoProperties(videoObject);
  const identifier = properties.get('identifier');
  const title = properties.get('name')?.trim();
  const uploadDate = properties.get('uploadDate')?.trim();
  const duration = properties.get('duration')?.trim();

  if (expectedVideoId && identifier && identifier !== expectedVideoId) {
    throw new Error('Watch page returned metadata for a different video');
  }
  if (
    !title ||
    !DATE_TIME_PATTERN.test(uploadDate) ||
    Number.isNaN(Date.parse(uploadDate)) ||
    !DURATION_PATTERN.test(duration)
  ) {
    throw new Error('Watch page did not contain a valid name, uploadDate and duration');
  }

  return {
    title,
    description: truncateDescription(properties.get('description')),
    uploadDate,
    duration,
  };
}

function serializeManifest(manifest) {
  const sorted = Object.fromEntries(
    Object.keys(manifest)
      .sort()
      .map((id) => [id, manifest[id]])
  );
  return JSON.stringify(sorted, null, 2) + '\n';
}

function getMissingVideoIds(videoIds, manifest) {
  return Array.from(new Set(videoIds))
    .filter((id) => !Object.hasOwn(manifest, id))
    .sort();
}

async function collectContentIds() {
  const files = await glob('content/**/*.md', { cwd: ROOT, nodir: true });
  const ids = new Set();

  for (const file of files) {
    const markdown = await fs.readFile(path.join(ROOT, file), 'utf8');
    for (const embedId of extractEmbedIds(markdown)) {
      const videoId = normalizeVideoId(embedId);
      if (videoId) ids.add(videoId);
    }
  }

  return Array.from(ids).sort();
}

async function readManifest() {
  try {
    return JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

async function fetchVideo(videoId) {
  const response = await fetch('https://www.youtube.com/watch?v=' + videoId, {
    headers: WATCH_HEADERS,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Watch page returned HTTP ' + response.status);
  }

  const metadata = parseWatchPage(await response.text(), videoId);
  const thumbnailBase = 'https://i.ytimg.com/vi/' + videoId;
  const thumbnail = await fetch(thumbnailBase + '/maxresdefault.jpg', {
    method: 'HEAD',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  return {
    ...metadata,
    thumbnailUrl:
      thumbnailBase + (thumbnail.status === 200 ? '/maxresdefault.jpg' : '/hqdefault.jpg'),
  };
}

async function main() {
  const [videoIds, manifest] = await Promise.all([collectContentIds(), readManifest()]);
  const missing = getMissingVideoIds(videoIds, manifest);

  if (process.argv.includes('--check')) {
    if (missing.length) {
      console.error('Missing YouTube manifest entries:\n' + missing.join('\n'));
      process.exitCode = 1;
    } else {
      console.log('All ' + videoIds.length + ' embedded YouTube videos have manifest entries.');
    }
    return;
  }

  const idsToFetch = process.argv.includes('--refresh') ? videoIds : missing;
  let updatedCount = 0;

  for (let start = 0; start < idsToFetch.length; start += FETCH_BATCH_SIZE) {
    const batch = idsToFetch.slice(start, start + FETCH_BATCH_SIZE);
    await Promise.all(
      batch.map(async (videoId) => {
        try {
          manifest[videoId] = await fetchVideo(videoId);
          updatedCount += 1;
        } catch (error) {
          console.error(
            videoId + ': ' + error.message + (error.cause ? ' (' + error.cause.message + ')' : '')
          );
          process.exitCode = 1;
        }
      })
    );
  }

  if (updatedCount) await fs.writeFile(MANIFEST_PATH, serializeManifest(manifest), 'utf8');
  console.log('Updated ' + updatedCount + ' YouTube video entries.');
}

module.exports = {
  extractEmbedIds,
  normalizeVideoId,
  parseWatchPage,
  truncateDescription,
  serializeManifest,
  getMissingVideoIds,
};

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
