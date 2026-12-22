const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

const getVideoJsonLd = (embedId, manifest) => {
  const videoId = typeof embedId === 'string' ? embedId.split('?', 1)[0] : '';

  if (
    !/^[A-Za-z0-9_-]{11}$/.test(videoId) ||
    !manifest ||
    !Object.prototype.hasOwnProperty.call(manifest, videoId)
  ) {
    return null;
  }

  const { title, description, thumbnailUrl, uploadDate, duration } = manifest[videoId] ?? {};

  if (![title, thumbnailUrl, uploadDate].every(isNonEmptyString)) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: title,
    ...(isNonEmptyString(description) && { description }),
    thumbnailUrl: [thumbnailUrl],
    uploadDate,
    duration,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
    contentUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
};

export default getVideoJsonLd;
