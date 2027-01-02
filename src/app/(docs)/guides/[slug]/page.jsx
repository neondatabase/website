/* eslint-disable react/prop-types */
import { notFound } from 'next/navigation';

import Post from 'components/pages/doc/post';
import JsonLd from 'components/shared/json-ld';
import VERCEL_URL from 'constants/base';
import { GUIDES_DIR_PATH } from 'constants/content';
import { GUIDES_BASE_PATH } from 'constants/guides';
import LINKS from 'constants/links';
import { getPostBySlug } from 'utils/api-content';
import {
  getGuideAuthors,
  getAllGuides,
  getGuideBreadcrumbs,
  getGuideNavigationItems,
  getGuideParent,
  getNavigationLinks,
} from 'utils/api-guides';
import getMetadata from 'utils/get-metadata';
import getTableOfContents from 'utils/get-table-of-contents';

export async function generateStaticParams() {
  const posts = await getAllGuides();
  if (!posts) return notFound();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata(props) {
  const params = await props.params;
  const { slug } = params;
  const post = getPostBySlug(slug, GUIDES_DIR_PATH);

  if (!post) return notFound();

  const {
    data: { title, subtitle, canonical, createdAt, updatedOn },
  } = post;

  const authors = getGuideAuthors(post.data);

  const encodedTitle = Buffer.from(title).toString('base64');

  return getMetadata({
    title: `${title} - Neon Guides`,
    description: subtitle,
    imagePath: `${VERCEL_URL}/api/og?title=${encodedTitle}`,
    pathname: `${LINKS.guides}/${slug}`,
    rssPathname: null,
    type: 'article',
    publishedTime: createdAt ?? null,
    modifiedTime: updatedOn ?? null,
    category: 'Guides',
    authors: authors.map(({ name }) => name),
    canonical,
  });
}

const GuidePost = async (props) => {
  const params = await props.params;
  const { slug } = params;
  const posts = await getGuideNavigationItems();
  const navigationLinks = getNavigationLinks(slug, posts);
  const gitHubPath = `${GUIDES_DIR_PATH}/${slug}.md`;
  const postBySlug = getPostBySlug(slug, GUIDES_DIR_PATH);
  if (!postBySlug) return notFound();
  const { data, content } = postBySlug;
  const authors = getGuideAuthors(data);
  const tableOfContents = getTableOfContents(content);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: data.title,
    url: `${VERCEL_URL}${LINKS.guides}/${slug}`,
    ...(data.createdAt && { datePublished: data.createdAt }),
    ...(data.updatedOn && { dateModified: data.updatedOn }),
    author: {
      '@type': 'Organization',
      name: 'Neon',
    },
    publisher: { '@type': 'Organization', name: 'Neon' },
  };
  const parent = getGuideParent(data);
  const breadcrumbsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'Guides', path: LINKS.guides },
      ...(parent ? [{ name: parent.title, path: `${LINKS.guides}/${parent.slug}` }] : []),
      { name: data.title, path: `${LINKS.guides}/${slug}` },
    ].map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: `${VERCEL_URL}${path}`,
    })),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbsJsonLd} />
      <Post
        content={content}
        data={data}
        breadcrumbs={getGuideBreadcrumbs(data)}
        navigationLinks={navigationLinks}
        navigationLinksBasePath={GUIDES_BASE_PATH}
        currentSlug={slug}
        gitHubPath={gitHubPath}
        tableOfContents={tableOfContents}
        authors={authors}
      />
    </>
  );
};

export default GuidePost;
