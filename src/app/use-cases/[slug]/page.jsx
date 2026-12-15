/* eslint-disable react/prop-types */
import { notFound } from 'next/navigation';

import TemplatePage from 'app/[slug]/pages/template-page';
import { USE_CASES_DIR_PATH } from 'constants/content';
import { getPostBySlug, getPostSlugs } from 'utils/api-content';
import getTemplateMetadata from 'utils/get-template-metadata';

export async function generateStaticParams() {
  const slugs = await getPostSlugs(USE_CASES_DIR_PATH);
  return slugs.map((slug) => ({
    slug: slug.slice(1),
  }));
}

export async function generateMetadata(props) {
  const { slug } = await props.params;
  return getTemplateMetadata(`use-cases/${slug}`);
}

const UseCasePage = async (props) => {
  const params = await props.params;
  const { slug } = params;
  const currentSlug = `use-cases/${slug}`;

  const post = getPostBySlug(slug, USE_CASES_DIR_PATH);
  if (!post) return notFound();

  return <TemplatePage params={{ slug: currentSlug }} />;
};

export default UseCasePage;
