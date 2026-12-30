---
title: Find duplicate images in Postgres with perceptual hashes
subtitle: Store a 256-bit hash next to each image and catch resized, recompressed, and re-captioned copies with one SQL query
author: ed-relight
enableTableOfContents: true
createdAt: '2026-12-30T00:00:00.000Z'
---

A file checksum tells you when two files are identical. It stops working as soon as someone resizes the picture, screenshots it, or saves it as WebP. To a checksum, those are different files.

A perceptual hash describes what the picture looks like instead of which bytes it's made of. Two copies of one picture get hashes that differ in a few bits. Two unrelated pictures get hashes that differ in many. Postgres can store that hash in a `bit(256)` column and count the differing bits, so finding copies becomes a query.

I run [MemeStack](https://memestack.ai), a search engine for memes, where the same picture arrives again and again in different sizes and formats. A hash comparison like the one in this guide is the first step of its duplicate check. The second step matters as much: a meme with a new caption is a new meme, and the hash alone can't tell.

In this guide you'll:

- Compute a 256-bit perceptual hash in Node.js
- Store it in Postgres and find close matches with the `<~>` operator from `pgvector`
- Handle the pictures that break perceptual hashing, such as blank pages
- Separate true copies from edited versions
- Add an HNSW index when the table outgrows a full scan

## Choose the right kind of comparison

| You want to find                            | Store                               | Cost per image             |
| ------------------------------------------- | ----------------------------------- | -------------------------- |
| The same file                               | SHA-256 checksum                    | Negligible                 |
| The same picture, resized or recompressed   | Perceptual hash (this guide)        | One small resize, no model |
| Different pictures that show similar things | Embedding from a model such as CLIP | One model run              |

These work well together. For the last row, see [Build image search over CLIP embeddings with Lakebase Search](/guides/clip-image-search).

## Prerequisites

- Node.js 22 or newer
- A [Neon](https://console.neon.tech) account and a project

## Set up the project

Create a folder and install the [Neon serverless driver](/docs/serverless/serverless-driver) and `sharp`, which reads and resizes images:

```bash filename="Terminal"
mkdir image-duplicates && cd image-duplicates
npm init -y
npm pkg set type=module
npm install @neondatabase/serverless sharp
```

Copy your connection string from the **Connect** dialog in the Neon Console into a `.env` file:

```text filename=".env"
DATABASE_URL="postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
```

Then create the file that connects to the database:

```js filename="db.js"
import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL);
```

## Get some test images

This script downloads eight photos into `library`. It also makes four files in `uploads`. Three come from one photo: a small WebP copy, a captioned version, and a crop. The fourth is a blank page.

```js filename="samples.js"
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const caption = (text) =>
  Buffer.from(
    `<svg width="1200" height="800"><text x="600" y="90" font-size="72" font-family="Arial" font-weight="900" fill="#fff" stroke="#000" stroke-width="3" text-anchor="middle">${text}</text></svg>`
  );

await mkdir('library', { recursive: true });
await mkdir('uploads', { recursive: true });

for (const id of [10, 15, 28, 40, 57, 76, 96, 237]) {
  const response = await fetch(`https://picsum.photos/id/${id}/1200/800.jpg`);
  if (!response.ok) throw new Error(`Photo ${id}: HTTP ${response.status}`);
  await writeFile(`library/${id}.jpg`, Buffer.from(await response.arrayBuffer()));
}

await sharp('library/237.jpg').resize(400).webp({ quality: 50 }).toFile('uploads/small.webp');
await sharp('library/237.jpg')
  .composite([{ input: caption('MONDAY AGAIN') }])
  .jpeg()
  .toFile('uploads/captioned.jpg');
await sharp('library/237.jpg')
  .extract({ left: 120, top: 80, width: 960, height: 640 })
  .jpeg()
  .toFile('uploads/cropped.jpg');
await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#ffffff' } })
  .png()
  .toFile('uploads/blank.png');
```

```bash filename="Terminal"
node samples.js
```

## Compute the hash

The hash in this guide is a difference hash, or dHash. It shrinks the picture to 17 by 16 gray pixels. Then it asks one question 256 times: is this pixel brighter than its neighbor on the right? Each answer is one bit.

```js filename="hash.js"
import sharp from 'sharp';

const COLUMNS = 16;
const ROWS = 16;
// Neighbors closer than this (on a 0-255 scale) count as equal, so noise in flat areas doesn't flip bits.
const MARGIN = 3;

export async function perceptualHash(image) {
  const pixels = await sharp(image)
    .rotate()
    .flatten({ background: '#ffffff' })
    .grayscale()
    .resize(COLUMNS + 1, ROWS, { fit: 'fill', kernel: 'linear', fastShrinkOnLoad: false })
    .raw()
    .toBuffer();

  let bits = '';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      const i = y * (COLUMNS + 1) + x;
      bits += pixels[i] - pixels[i + 1] > MARGIN ? '1' : '0';
    }
  }
  return bits;
}
```

Three settings keep the bits stable:

- **`MARGIN`** ignores tiny differences. In a clear sky, neighboring pixels are almost equal, so recompressing the file can flip a bit at random. With a margin of 3, those bits stay 0.
- **`fastShrinkOnLoad: false`** makes `sharp` resize every format the same way. Its faster path for JPEG and WebP gives slightly different pixels.
- **`kernel: 'linear'`** averages neighboring pixels without sharpening edges, which the default kernel does.

I tested this on 12 photos, each resized to 300 pixels wide. With the default settings and no margin, a copy was up to 32 bits away from its original. With these three, the largest distance was 9.

## Create the table

Run this in the **SQL Editor** in the Neon Console:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE images (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  path text NOT NULL,
  sha256 text NOT NULL UNIQUE,
  phash bit(256) NOT NULL,
  usable boolean GENERATED ALWAYS AS (bit_count(phash) BETWEEN 16 AND 240) STORED
);
```

The `sha256` constraint rejects identical files before you compare anything. The `vector` extension is [`pgvector`](/docs/extensions/pgvector). It isn't limited to embeddings: it also adds `<~>`, which counts the bits that differ between two bit strings (the Hamming distance).

The `usable` column handles the pictures that break this method. A blank page has no brightness differences, so its hash is all zeros. A line of black text on white isn't much better. I hashed two such images, one reading "Your order has shipped" and one reading "Error 502: bad gateway". Their hashes were 2 bits apart, which looks like a perfect match.

Those hashes give themselves away because almost every bit is the same. Counting the set bits and accepting only 16 to 240 keeps them out of every comparison. On MemeStack, about 4% of images fall outside that range.

## Store the images

```js filename="load.js"
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { sql } from './db.js';
import { perceptualHash } from './hash.js';

for (const name of await readdir('library')) {
  const path = `library/${name}`;
  const file = await readFile(path);
  const sha256 = createHash('sha256').update(file).digest('hex');
  const phash = await perceptualHash(file);

  await sql`
    INSERT INTO images (path, sha256, phash)
    VALUES (${path}, ${sha256}, ${phash}::bit(256))
    ON CONFLICT (sha256) DO NOTHING
  `;
}

const [{ count }] = await sql`SELECT count(*) FROM images`;
console.log(`${count} images stored`);
```

The hash travels as a string of zeros and ones, and `::bit(256)` turns it into a bit string.

```bash filename="Terminal"
node --env-file=.env load.js
```

```text filename="Output"
8 images stored
```

## Pick a threshold

To see how far apart copies are, I changed 12 photos in several ways and compared each result with its original:

| Change                     | Smallest | Median | Largest |
| -------------------------- | -------- | ------ | ------- |
| Converted to gray          | 0        | 2      | 7       |
| JPEG at quality 30         | 0        | 2      | 7       |
| Resized to 300 pixels wide | 1        | 5      | 9       |
| Caption added              | 1        | 7      | 10      |
| WebP at quality 50         | 3        | 6      | 13      |
| 20% brighter               | 2        | 6      | 20      |
| Cropped by 5% on each side | 22       | 48     | 66      |
| Mirrored                   | 24       | 93     | 127     |
| Two unrelated photos       | 79       | 111    | 136     |

Everything that kept the picture's framing stayed at 20 bits or fewer. No two unrelated photos came closer than 79. This guide uses 24. MemeStack looks as far as 48, because its second check decides every match.

Twelve photos can't settle this for your collection. Before you choose a number, run the same comparison on images like yours.

## Find copies of an upload

The query below returns the closest stored images within 24 bits:

```sql
SELECT path, phash <~> $1::bit(256) AS distance
FROM images
WHERE usable
  AND bit_count($1::bit(256)) BETWEEN 16 AND 240
  AND phash <~> $1::bit(256) <= 24
ORDER BY distance
LIMIT 3;
```

The `bit_count` condition applies the blank-page rule to the uploaded image too. If its own hash is unusable, the query returns nothing.

### Tell a copy from an edit

The table above shows a problem. A photo with a caption is about as close to its original as a recompressed copy is. If you delete everything under the threshold, you delete the edits too.

So treat the query as a way to find candidates, then compare those few pictures directly. The function below splits both into 64 tiles. It returns the difference in the tile that changed most:

```js filename="compare.js"
import sharp from 'sharp';

const SIZE = 128;
const TILE = 16;

async function thumbnail(image) {
  return sharp(image)
    .rotate()
    .flatten({ background: '#ffffff' })
    .grayscale()
    .resize(SIZE, SIZE, { fit: 'fill', kernel: 'linear', fastShrinkOnLoad: false })
    .raw()
    .toBuffer();
}

// The average brightness difference (0-255) in the tile that differs most.
export async function largestTileDifference(imageA, imageB) {
  const [a, b] = await Promise.all([thumbnail(imageA), thumbnail(imageB)]);
  let largest = 0;
  for (let top = 0; top < SIZE; top += TILE) {
    for (let left = 0; left < SIZE; left += TILE) {
      let sum = 0;
      for (let y = top; y < top + TILE; y++) {
        for (let x = left; x < left + TILE; x++) {
          sum += Math.abs(a[y * SIZE + x] - b[y * SIZE + x]);
        }
      }
      largest = Math.max(largest, sum / (TILE * TILE));
    }
  }
  return largest;
}
```

Looking at the worst tile matters because an edit is often local. A caption changes one strip and leaves the rest alone, so an average over the whole picture hides it. On the same 12 photos, copies that were only resized or only recompressed never went above 2.2. Added captions never went below 21.

Now put both steps together:

```js filename="check.js"
import { readFile } from 'node:fs/promises';
import { largestTileDifference } from './compare.js';
import { sql } from './db.js';
import { perceptualHash } from './hash.js';

const MAX_DISTANCE = 24;
const MAX_TILE_DIFFERENCE = 5;

const file = await readFile(process.argv[2]);
const phash = await perceptualHash(file);

const matches = await sql`
  SELECT path, phash <~> ${phash}::bit(256) AS distance
  FROM images
  WHERE usable
    AND bit_count(${phash}::bit(256)) BETWEEN 16 AND 240
    AND phash <~> ${phash}::bit(256) <= ${MAX_DISTANCE}
  ORDER BY distance
  LIMIT 3
`;

if (matches.length === 0) console.log('No match');

for (const { path, distance } of matches) {
  const difference = await largestTileDifference(file, await readFile(path));
  const verdict = difference <= MAX_TILE_DIFFERENCE ? 'same picture' : 'edited version';
  console.log(`${path}: ${verdict} (distance ${distance}, tile difference ${difference.toFixed(1)})`);
}
```

Try it on the four uploads:

```bash filename="Terminal"
node --env-file=.env check.js uploads/small.webp
node --env-file=.env check.js uploads/captioned.jpg
node --env-file=.env check.js uploads/cropped.jpg
node --env-file=.env check.js uploads/blank.png
```

```text filename="Output"
library/237.jpg: same picture (distance 2, tile difference 2.8)
library/237.jpg: edited version (distance 7, tile difference 44.9)
No match
No match
```

The small WebP is a copy, the captioned one is flagged as an edit, and the blank page matches nothing. The crop is a real miss, covered in [What this method misses](#what-this-method-misses).

The tile check is strict. A copy that's 20% brighter counts as edited, because every tile changed. That's the safer mistake if a match leads to a deletion. MemeStack's version also tries several offsets and scales before it compares, so a slightly shifted copy still lines up with its original.

## List the duplicates you already have

To check a table against itself, join it to itself:

```sql
SELECT a.path, b.path AS copy, a.phash <~> b.phash AS distance
FROM images AS a
JOIN images AS b
  ON b.id > a.id
  AND a.phash <~> b.phash <= 24
WHERE a.usable AND b.usable
ORDER BY distance;
```

The condition `b.id > a.id` lists each pair once. This compares every image with every other, so the work grows with the square of the table. 2,000 images need 2 million comparisons, and 20,000 need 200 million. For larger tables, add the index below first and look up each image's nearest neighbors instead.

## Add an index when you need one

You may not need an index for a while. On MemeStack's Neon database, comparing one hash against 22,000 images takes about 15 ms with a sequential scan.

When a scan gets too slow, add an HNSW index for Hamming distance:

```sql
CREATE INDEX images_phash_idx
ON images USING hnsw (phash bit_hamming_ops)
WHERE usable;
```

The index can only help a query that sorts by distance and has a `LIMIT`. Fetch the nearest rows first, then apply the threshold outside:

```sql
SELECT path, distance
FROM (
  SELECT path, phash <~> $1::bit(256) AS distance
  FROM images
  WHERE usable
  ORDER BY phash <~> $1::bit(256)
  LIMIT 20
) AS nearest
WHERE distance <= 24
ORDER BY distance;
```

Keep `WHERE usable` in the inner query. The index covers only those rows, so Postgres can't use it without that condition. The check on the uploaded image's own bits moves to your application code or the outer query.

HNSW is approximate, so it can miss a match that a full scan finds. In a test with 20,000 random hashes, it found 196 of 200 planted copies at the default settings. Raising `hnsw.ef_search` finds more and takes longer. See [Optimize pgvector search](/docs/ai/ai-vector-search-optimization) for how to tune it.

Run `EXPLAIN ANALYZE` on your own query to confirm that Postgres chose `images_phash_idx`.

## What this method misses

- **Crops.** Cutting 10% off each side moved the test photos 50 to 103 bits away. You can catch many of these by also storing the hash of the center 80% of each picture and comparing all four combinations. MemeStack does this.
- **Mirrored and rotated copies.** Hash the flipped version of the upload as well and run the query twice.
- **Redrawn or restyled pictures.** Those need an embedding. [Build image search over CLIP embeddings with Lakebase Search](/guides/clip-image-search) shows how to store one in the same database.
