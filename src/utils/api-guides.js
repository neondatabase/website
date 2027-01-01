import fs from 'fs';

import matter from 'gray-matter';

const { GUIDES_DIR_PATH } = require('../constants/content');
const { GUIDES_BASE_PATH } = require('../constants/guides');

const { getPostSlugs, getPostBySlug } = require('./api-content');

const getAuthors = () => {
  const authors = fs.readFileSync(`${process.cwd()}/${GUIDES_DIR_PATH}/authors/data.json`, 'utf8');
  return JSON.parse(authors);
};

const getAuthor = (id) => {
  try {
    const authorsData = getAuthors();
    const authorData = Object.hasOwn(authorsData, id) ? authorsData[id] : null;

    if (!authorData) return null;

    return {
      slug: id,
      ...authorData,
      photo: authorData.photo ?? `/guides/authors/${id}.jpg`,
    };
  } catch (_e) {
    return null;
  }
};

// A guide names its authors with `author: slug`, `author: [slug, ...]`, or `authors: [slug, ...]`.
const getGuideAuthorIds = (data) => [].concat(data?.authors ?? data?.author ?? []).filter(Boolean);

const getGuideAuthors = (data) => getGuideAuthorIds(data).map(getAuthor).filter(Boolean);

const getGuideFrontmatter = (slug) => {
  try {
    const source = fs.readFileSync(`${process.cwd()}/${GUIDES_DIR_PATH}/${slug}.md`, 'utf-8');
    const { data } = matter(source);
    return data;
  } catch (_e) {
    return null;
  }
};

// A guide in a series sets `parentGuide` to the slug of the series' main guide. URLs stay flat, and
// the parent shows up in the breadcrumbs. `breadcrumbTitle` is the short name used there.
const getGuideParent = ({ parentGuide } = {}) => {
  const parent = parentGuide ? getGuideFrontmatter(parentGuide) : null;
  if (!parent) return null;

  return { title: parent.breadcrumbTitle ?? parent.title, slug: parentGuide };
};

const getGuideBreadcrumbs = (data) => {
  const parent = getGuideParent(data);

  return [
    { title: 'Community', slug: 'community/community-intro' },
    { title: 'Guides', slug: 'guides' },
    ...(parent
      ? [
          { title: parent.title, href: `${GUIDES_BASE_PATH}${parent.slug}` },
          { title: data.breadcrumbTitle ?? data.title },
        ]
      : []),
  ];
};

const getGuideNavigationItems = async () => {
  const slugs = await getPostSlugs(GUIDES_DIR_PATH);
  return slugs
    .map((slug) => {
      const data = getGuideFrontmatter(slug);
      if (!data) return;

      const { title, createdAt, isDraft } = data;

      return {
        title,
        slug: slug.slice(1),
        createdAt,
        isDraft,
      };
    })
    .filter((item) => process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production' || !item.isDraft)
    .sort((a, b) => (new Date(a.createdAt).getTime() < new Date(b.createdAt).getTime() ? 1 : -1));
};

const getAllGuides = async () => {
  const slugs = await getPostSlugs(GUIDES_DIR_PATH);
  return slugs
    .map((slug) => {
      const data = getPostBySlug(slug, GUIDES_DIR_PATH);
      if (!data) return;

      const slugWithoutFirstSlash = slug.slice(1);
      const {
        data: { title, subtitle, createdAt, updatedOn, isDraft, redirectFrom, excludeFromBlog },
        excerpt,
      } = data;
      const authors = getGuideAuthors(data.data);

      return {
        title,
        subtitle,
        slug: slugWithoutFirstSlash,
        category: 'guides',
        authors,
        createdAt,
        updatedOn,
        date: createdAt,
        excerpt,
        isDraft,
        redirectFrom,
        excludeFromBlog,
      };
    })
    .filter(Boolean)
    .filter((item) => process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production' || !item.isDraft)
    .sort((a, b) => (new Date(a.createdAt).getTime() < new Date(b.createdAt).getTime() ? 1 : -1));
};

const getNavigationLinks = (slug, posts) => {
  const currentItemIndex = posts.findIndex((item) => item.slug === slug);

  const previousItem = posts[currentItemIndex - 1];
  const nextItem = posts[currentItemIndex + 1];

  return {
    previousLink: { title: previousItem?.title, slug: previousItem?.slug },
    nextLink: { title: nextItem?.title, slug: nextItem?.slug },
  };
};

export {
  getAllGuides,
  getAuthor,
  getAuthors,
  getGuideAuthorIds,
  getGuideAuthors,
  getGuideBreadcrumbs,
  getGuideNavigationItems,
  getGuideParent,
  getNavigationLinks,
};
