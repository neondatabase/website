// README badges for the Open Source Program, as Copybook definitions (https://copybook.dev).
// GitHub picks the dark or light file from the reader's theme through <picture>.

import { defineSnippet } from '@copybook/core';

const BADGES_URL = 'https://neon.com/badges/open-source';

const getBadgeCode = (file, label) =>
  `<a href="https://neon.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="${BADGES_URL}/${file}-dark.svg">
    <img src="${BADGES_URL}/${file}-light.svg" alt="${label}" height="32">
  </picture>
</a>`;

export const sponsoredByNeonBadge = defineSnippet({
  id: 'website.programs.sponsored-by-neon-badge',
  title: 'Sponsored by Neon README badge',
  placements: ['programs/open-source-badges'],
  lang: 'html',
  code: getBadgeCode('sponsored-by-neon', 'Sponsored by Neon'),
});

export const poweredByNeonBadge = defineSnippet({
  id: 'website.programs.powered-by-neon-badge',
  title: 'Powered by Neon README badge',
  placements: ['programs/open-source-badges'],
  lang: 'html',
  code: getBadgeCode('powered-by-neon', 'Powered by Neon'),
});
