/* eslint-disable react/prop-types */
import { notFound } from 'next/navigation';

import TemplatePage from 'app/[slug]/pages/template-page';
import { PROGRAMS_DIR_PATH } from 'constants/content';
import { getPostBySlug, getPostSlugs } from 'utils/api-content';
import getTemplateMetadata from 'utils/get-template-metadata';

export async function generateStaticParams() {
  const slugs = await getPostSlugs(PROGRAMS_DIR_PATH);
  // /programs/open-source has its own route. Its markdown file feeds the .md mirror.
  return slugs
    .map((slug) => ({ slug: slug.slice(1) }))
    .filter(({ slug }) => slug !== 'open-source');
}

export async function generateMetadata(props) {
  const { slug } = await props.params;
  return getTemplateMetadata(`programs/${slug}`);
}

const ProgramPage = async (props) => {
  const params = await props.params;
  const { slug } = params;
  const currentSlug = `programs/${slug}`;

  const post = getPostBySlug(slug, PROGRAMS_DIR_PATH);
  if (!post) return notFound();

  return <TemplatePage params={{ slug: currentSlug }} />;
};

export default ProgramPage;
