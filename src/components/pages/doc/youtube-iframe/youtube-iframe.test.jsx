// @vitest-environment node
import he from 'he';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import manifest from 'utils/data/youtube-videos.json';

import getVideoJsonLd from './get-video-json-ld';
import YoutubeIframe from './youtube-iframe';

vi.mock('utils/data/youtube-videos.json', () => {
  const video = {
    title: 'Demo </script> title',
    description: 'A video about branching.',
    thumbnailUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
    uploadDate: '2026-08-14T00:00:00Z',
    duration: 'PT1M5S',
  };

  return {
    default: {
      abcdefghijk: video,
      emptyDesc00: { ...video, description: '' },
      blankDesc00: { ...video, description: ' \t\n' },
      noDescr0000: { ...video, description: undefined },
      noTitle0000: { ...video, title: undefined },
      noDate00000: { ...video, uploadDate: undefined },
      noThumb0000: { ...video, thumbnailUrl: undefined },
      'too-short': video,
    },
  };
});

const videoId = 'abcdefghijk';
const expectedData = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: manifest[videoId].title,
  description: manifest[videoId].description,
  thumbnailUrl: [manifest[videoId].thumbnailUrl],
  uploadDate: manifest[videoId].uploadDate,
  duration: manifest[videoId].duration,
  embedUrl: 'https://www.youtube.com/embed/abcdefghijk',
  contentUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
};

describe('getVideoJsonLd', () => {
  it('returns the manifest metadata for a video ID with a query string', () => {
    expect(getVideoJsonLd(`${videoId}?si=example`, manifest)).toEqual(expectedData);
  });

  it('ignores inherited entries even when their keys are valid video IDs', () => {
    expect(getVideoJsonLd(videoId, Object.create(manifest))).toBeNull();
  });

  it.each(['title', 'uploadDate', 'thumbnailUrl'])('rejects a blank %s', (field) => {
    expect(
      getVideoJsonLd(videoId, { [videoId]: { ...manifest[videoId], [field]: ' ' } })
    ).toBeNull();
  });
});

describe('YoutubeIframe', () => {
  it('preserves existing parameters while applying playback settings and a start time', () => {
    const html = renderToStaticMarkup(
      <YoutubeIframe
        embedId="s4vIMI9rXeg?si=example&start=10"
        title="Database branching demo"
        start={60}
        autoplay
        muted
        controls={false}
      />
    );
    const url = new URL(he.decode(html.match(/src="([^"]+)"/)[1]));

    expect(html).toContain('title="Database branching demo"');
    expect(url.pathname).toBe('/embed/s4vIMI9rXeg');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      si: 'example',
      start: '60',
      autoplay: '1',
      playsinline: '1',
      mute: '1',
      controls: '0',
    });
    expect(html).toContain('loading="eager"');
    expect(html).not.toContain('application/ld+json');
  });

  it.each([videoId, `${videoId}?si=example&start=10`])(
    'renders one escaped VideoObject for %s',
    (embedId) => {
      const html = renderToStaticMarkup(<YoutubeIframe embedId={embedId} title="Iframe title" />);
      const scripts = [
        ...html.matchAll(/<script id="([^"]+)" type="application\/ld\+json">([^]*?)<\/script>/g),
      ];

      expect(html).toContain('title="Iframe title"');
      expect(html.match(/<script\b/g)).toHaveLength(1);
      expect(scripts).toHaveLength(1);
      const [, id, payload] = scripts[0];
      expect(id).toBe(`video-${videoId}`);
      expect(payload).not.toContain('<');
      expect(JSON.parse(payload)).toEqual(expectedData);
    }
  );

  it.each(['unknown0000', 'too-short', 'constructor', 'noTitle0000', 'noDate00000', 'noThumb0000'])(
    'renders only the original figure and iframe for %s',
    (embedId) => {
      const html = renderToStaticMarkup(<YoutubeIframe embedId={embedId} />);

      expect(html).toBe(
        '<figure class="relative h-0 overflow-hidden pb-[56.25%] not-prose my-8">' +
          '<iframe class="absolute top-0 left-0 my-0! h-full w-full" width="796" height="447" ' +
          `src="https://www.youtube.com/embed/${embedId}" ` +
          'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" ' +
          'title="YouTube video" loading="lazy" allowFullScreen=""></iframe></figure>'
      );
    }
  );

  it.each(['emptyDesc00', 'blankDesc00', 'noDescr0000'])(
    'omits the description when it has no text for %s',
    (embedId) => {
      const html = renderToStaticMarkup(<YoutubeIframe embedId={embedId} />);
      const [, payload] = html.match(/type="application\/ld\+json">([^]*?)<\/script>/);

      expect(JSON.parse(payload)).not.toHaveProperty('description');
    }
  );
});
