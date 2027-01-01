---
title: Find duplicate images in Postgres with perceptual hashes
subtitle: Store a 256-bit hash next to each image and catch resized, recompressed, and re-captioned copies with one SQL query
author: ed-relight
enableTableOfContents: true
createdAt: '2026-12-30T00:00:00.000Z'
---

The usual way to block duplicate uploads is a checksum column with a `UNIQUE` constraint. Upload the same photo twice and Postgres refuses the second one:

```text filename="Output"
ERROR:  duplicate key value violates unique constraint "images_sha256_key"
```

Now save that photo as a smaller WebP and upload it again. This time there's no error. The file has a new checksum, so your table has two rows for the same dog.

![The same photo of a dog as the original, a smaller WebP, and a version with a caption, next to a different photo. All four SHA-256 checksums are different. Compared with the original, the WebP differs in 2 of 256 hash bits, the captioned version in 7, and the different photo in 114](/guides/images/find-duplicate-images-perceptual-hash/checksum-and-hash.jpg)

The last line under each picture comes from a perceptual hash, which is computed from what the picture looks like instead of the bytes in the file. The two copies of the dog are 2 and 7 bits away from the original. The other photo is 114 bits away. Postgres can store that hash in a `bit(256)` column and count the bits that differ, so finding copies takes one query.

The third picture is the tricky one. If your users post memes, a new caption makes a new picture, and its hash is almost the same as the original's. This guide finds the copies first, then adds a second check that tells a copy from an edit. It uses Node.js, `sharp`, and the [`pgvector`](/docs/extensions/pgvector) extension, with no model to run.

## Comparison methods

| You want to find                            | Store                               | Cost per image             |
| ------------------------------------------- | ----------------------------------- | -------------------------- |
| The same file                               | SHA-256 checksum                    | Negligible                 |
| The same picture, resized or recompressed   | Perceptual hash (this guide)        | One small resize, no model |
| Different pictures that show similar things | Embedding from a model such as CLIP | One model run              |

These work well together. For the last row, see [Build image search over CLIP embeddings with Lakebase Search](/guides/clip-image-search).

## Prerequisites

- Node.js 22 or newer
- A [Neon](https://console.neon.tech/signup) account
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`

## Set up the project

Create a folder and install the [Neon serverless driver](/docs/serverless/serverless-driver) and `sharp`, which reads and resizes images:

```bash filename="Terminal"
mkdir image-duplicates && cd image-duplicates
npm init -y
npm pkg set type=module
npm install @neondatabase/serverless sharp
```

## Create a Neon project

Log in to the Neon CLI. This opens a browser window:

```bash filename="Terminal"
neon login
```

Then create a project and link the folder to it:

```bash filename="Terminal"
# If your account has more than one organization, add --org-id <org-id> (see neon orgs list).
neon link --project-name image-duplicates --region-id aws-us-east-2
```

[`neon link`](/docs/cli/link) writes the project's connection string to `.env.local` as `DATABASE_URL`. It also writes a `.neon` file, so the other `neon` commands in this guide know which project to use.

If your shell already has a `DATABASE_URL`, unset it before you run the scripts. Node.js doesn't let `--env-file` replace a variable that's already set, so the scripts would connect to that other database.

Create the file that connects to the database:

```js filename="db.js"
import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL);
```

## Download the sample images

The examples and measurements in this guide use 12 photos from [Lorem Picsum](https://picsum.photos), a placeholder service that serves photos from [Unsplash](https://unsplash.com). The number under each photo is its Lorem Picsum ID:

![The 12 sample photos with their Lorem Picsum IDs: a forest by the sea (10), a waterfall (15), a river in a green valley (28), a cat's nose (40), a laptop on a table (48), a city street (57), a bicycle by a wooden wall (76), a game controller (96), a white desk (119), two people on a bench (129), a laptop with a notebook (180), and a black puppy (237)](/guides/images/find-duplicate-images-perceptual-hash/sample-photos.jpg)

The photographers are Paul Jarvis (10 and 15), Jerry Adney (28), Ryan Mcguire (40), Luke Chesser (48), Nicholas Swanson (57), Alexander Shustov (76), Pawel Kadysz (96), Nadir Balcikli (119), Charlie Foster (129), Galymzhan Abdugalimov (180), and André Spieker (237).

Two scripts in this guide add a caption to a picture, so that part gets its own file:

```js filename="caption.js"
// A line of white text across the top of a picture, as an SVG layer for sharp.
export const caption = (text, width, height) =>
  Buffer.from(
    `<svg width="${width}" height="${height}"><text x="50%" y="${height * 0.11}" font-size="${width * 0.06}" font-family="Arial" font-weight="900" fill="#fff" stroke="#000" stroke-width="3" text-anchor="middle">${text}</text></svg>`
  );
```

The next script downloads the photos into `library`. It also makes four files in `uploads`. Three come from photo 237: a small WebP copy, a captioned version, and a crop. The fourth is a blank page.

```js filename="samples.js"
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { caption } from './caption.js';

await mkdir('library', { recursive: true });
await mkdir('uploads', { recursive: true });

for (const id of [10, 15, 28, 40, 48, 57, 76, 96, 119, 129, 180, 237]) {
  const response = await fetch(`https://picsum.photos/id/${id}/1200/800.jpg`);
  if (!response.ok) throw new Error(`Photo ${id}: HTTP ${response.status}`);
  await writeFile(`library/${id}.jpg`, Buffer.from(await response.arrayBuffer()));
}

await sharp('library/237.jpg').resize(400).webp({ quality: 50 }).toFile('uploads/small.webp');
await sharp('library/237.jpg')
  .composite([{ input: caption('MONDAY AGAIN', 1200, 800) }])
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

## Compute the perceptual hash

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

I tested this on the 12 sample photos, each resized to 300 pixels wide. With the default settings and no margin, a copy was up to 32 bits away from its original. With these three, the largest distance was 9.

## Create the database schema

Save the schema as a file:

```sql filename="schema.sql"
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE images (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  path text NOT NULL,
  sha256 text NOT NULL UNIQUE,
  phash bit(256) NOT NULL,
  usable boolean GENERATED ALWAYS AS (bit_count(phash) BETWEEN 16 AND 240) STORED
);
```

Run it with [`neon psql`](/docs/cli/psql), which works even if you don't have `psql` installed:

```bash filename="Terminal"
neon psql -- -f schema.sql
```

The `sha256` constraint rejects identical files before you compare anything. The `vector` extension is [`pgvector`](/docs/extensions/pgvector). It isn't limited to embeddings: it also adds `<~>`, which counts the bits that differ between two bit strings (the Hamming distance).

The `usable` column handles the pictures that break this method. A blank page has no brightness differences, so its hash is all zeros. A line of black text on white isn't much better. I made two such images, one reading "Your order has shipped" and one reading "Error 502: bad gateway". Their hashes were 2 bits apart, which looks like a perfect match.

Those hashes give themselves away because almost every bit is the same. Counting the set bits and accepting only 16 to 240 keeps them out of every comparison. In my own collection of 22,000 images, about 4% fall outside that range.

## Load the images into Postgres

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
node --env-file=.env.local load.js
```

```text filename="Output"
12 images stored
```

## Choose a distance threshold

To see how far a copy drifts from its original, I changed each of the 12 sample photos in nine ways. This is photo 237 after each change, with the number of bits that differ from the original:

![Photo 237, a black puppy, after each change. Gray: 1 bit differs. JPEG at quality 30: 0. 300 pixels wide: 1. Caption added: 7. WebP at quality 50: 6. 20% brighter: 2. 5% cropped off each side: 48. 10% cropped off each side: 97. Mirrored: 67](/guides/images/find-duplicate-images-perceptual-hash/photo-changes.jpg)

Across all 12 photos, the distances were:

| Change                      | Smallest | Median | Largest |
| --------------------------- | -------- | ------ | ------- |
| Converted to gray           | 0        | 2      | 7       |
| JPEG at quality 30          | 0        | 2      | 7       |
| Resized to 300 pixels wide  | 1        | 5      | 9       |
| Caption added               | 1        | 5      | 9       |
| WebP at quality 50          | 3        | 5.5    | 13      |
| 20% brighter                | 2        | 6      | 20      |
| Cropped by 5% on each side  | 22       | 46     | 66      |
| Cropped by 10% on each side | 50       | 77     | 103     |
| Mirrored                    | 24       | 86     | 127     |
| Two unrelated photos        | 79       | 111    | 136     |

Everything that kept the picture's framing stayed at 20 bits or fewer. No two unrelated photos came closer than 79. This guide uses 24. A larger threshold works when a second check decides every match.

Twelve photos can't settle this for your collection. The script below printed the table. Run it on a folder of your own images before you choose a number:

<details>
<summary>distances.js</summary>

```js filename="distances.js"
import { readdir } from 'node:fs/promises';
import sharp from 'sharp';
import { caption } from './caption.js';
import { perceptualHash } from './hash.js';

const folder = process.argv[2];

const crop = (image, { width, height }, share) =>
  image.extract({
    left: Math.round(width * share),
    top: Math.round(height * share),
    width: Math.round(width * (1 - 2 * share)),
    height: Math.round(height * (1 - 2 * share)),
  });

const changes = {
  'Converted to gray': (image) => image.grayscale().jpeg(),
  'JPEG at quality 30': (image) => image.jpeg({ quality: 30 }),
  'Resized to 300 pixels wide': (image) => image.resize(300).jpeg(),
  'Caption added': (image, { width, height }) =>
    image.composite([{ input: caption('MONDAY AGAIN', width, height) }]).jpeg(),
  'WebP at quality 50': (image) => image.webp({ quality: 50 }),
  '20% brighter': (image) => image.modulate({ brightness: 1.2 }).jpeg(),
  'Cropped by 5% on each side': (image, size) => crop(image, size, 0.05).jpeg(),
  'Cropped by 10% on each side': (image, size) => crop(image, size, 0.1).jpeg(),
  Mirrored: (image) => image.flop().jpeg(),
};

const differingBits = (a, b) => [...a].filter((bit, i) => bit !== b[i]).length;

function summarize(distances) {
  const sorted = distances.sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2;
  return { smallest: sorted[0], median, largest: sorted.at(-1) };
}

const originals = [];
for (const name of await readdir(folder)) {
  const path = `${folder}/${name}`;
  originals.push({ path, size: await sharp(path).metadata(), phash: await perceptualHash(path) });
}

const results = {};
for (const [name, change] of Object.entries(changes)) {
  const distances = [];
  for (const { path, size, phash } of originals) {
    const changed = await change(sharp(path), size).toBuffer();
    distances.push(differingBits(phash, await perceptualHash(changed)));
  }
  results[name] = summarize(distances);
}

results['Two unrelated photos'] = summarize(
  originals.flatMap((a, i) => originals.slice(i + 1).map((b) => differingBits(a.phash, b.phash)))
);

console.table(results);
```

</details>

```bash filename="Terminal"
node distances.js library
```

## Query for matching images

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

### Distinguish copies from edited versions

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

Looking at the worst tile matters because an edit is often local. A caption changes one strip and leaves the rest alone, so an average over the whole picture hides it. On the 12 sample photos, copies that were only resized or only recompressed never went above 2.2. Added captions never went below 19.5.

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
node --env-file=.env.local check.js uploads/small.webp
node --env-file=.env.local check.js uploads/captioned.jpg
node --env-file=.env.local check.js uploads/cropped.jpg
node --env-file=.env.local check.js uploads/blank.png
```

```text filename="Output"
library/237.jpg: same picture (distance 2, tile difference 2.8)
library/237.jpg: edited version (distance 7, tile difference 43.0)
No match
No match
```

The small WebP is a copy, the captioned one is flagged as an edit, and the blank page matches nothing. The crop is a real miss, covered in [Limitations](#limitations).

The tile check is strict. A copy that's 20% brighter counts as edited, because every tile changed. That's the safer mistake if a match leads to a deletion. You can also try several offsets and scales before you compare, so a slightly shifted copy still lines up with its original.

## Find duplicates in existing data

To check a table against itself, join it to itself:

```sql filename="duplicates.sql"
SELECT a.path, b.path AS copy, a.phash <~> b.phash AS distance
FROM images AS a
JOIN images AS b
  ON b.id > a.id
  AND a.phash <~> b.phash <= 24
WHERE a.usable AND b.usable
ORDER BY distance;
```

```bash filename="Terminal"
neon psql -- -f duplicates.sql
```

The 12 sample photos are all different, so this returns no rows for them.

The condition `b.id > a.id` lists each pair once. This compares every image with every other, so the work grows with the square of the table. 2,000 images need 2 million comparisons, and 20,000 need 200 million. For larger tables, add the index below first and look up each image's nearest neighbors instead.

## Add an HNSW index

You may not need an index for a while. I added 20,000 random hashes to this table on Neon, and comparing one hash against every row took about 2 ms with a sequential scan. Wider rows take longer to scan.

When a scan gets too slow, add an HNSW index for Hamming distance:

```sql filename="index.sql"
CREATE INDEX images_phash_idx
ON images USING hnsw (phash bit_hamming_ops)
WHERE usable;
```

```bash filename="Terminal"
neon psql -- -f index.sql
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

HNSW is approximate, so it can miss a match that a full scan finds. To measure that, I took 200 of the 20,000 random hashes, flipped 12 bits in each, and looked them up. The index found 192 of the 200 originals at the default `hnsw.ef_search` of 40, and all 200 at 100. A higher value takes longer. See [Optimize pgvector search](/docs/ai/ai-vector-search-optimization) for how to tune it.

Run `EXPLAIN ANALYZE` on your own query to confirm that Postgres chose `images_phash_idx`.

## Limitations

- **Crops.** Cutting 10% off each side moved the sample photos 50 to 103 bits away. You can catch many of these by also storing the hash of the center 80% of each picture and comparing all four combinations.
- **Mirrored and rotated copies.** Hash the flipped version of the upload as well and run the query twice.
- **Redrawn or restyled pictures.** Those need an embedding. [Build image search over CLIP embeddings with Lakebase Search](/guides/clip-image-search) shows how to store one in the same database.
