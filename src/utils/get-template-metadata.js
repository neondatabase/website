import { TEMPLATE_PAGES_DIR_PATH } from 'constants/content';
import seoData from 'constants/seo-data';

import { getPostBySlug } from './api-content';
import getMetadata from './get-metadata';

export default function getTemplateMetadata(slug) {
  const post = getPostBySlug(slug, TEMPLATE_PAGES_DIR_PATH);
  if (!post) return null;

  // Older top-level pages keep their metadata in seo-data instead of frontmatter.
  const defaults = seoData[slug.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())];
  const { title, subtitle, seo, image, hero, updatedOn } = post.data;

  return getMetadata({
    title: seo?.title || defaults?.title || title,
    description: seo?.description || defaults?.description || subtitle,
    pathname: defaults?.pathname || `/${slug}`,
    type: defaults?.type || 'article',
    imagePath: image || defaults?.imagePath,
    imageAlt: hero?.alt,
    modifiedTime: updatedOn,
  });
}
