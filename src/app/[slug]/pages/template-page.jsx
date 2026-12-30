/* eslint-disable react/prop-types */
import { notFound } from 'next/navigation';

import Aside from 'components/pages/doc/aside';
import IllustratedHero from 'components/pages/template/illustrated-hero';
import Post from 'components/pages/template/post';
import Container from 'components/shared/container';
import Layout from 'components/shared/layout';
import { TEMPLATE_PAGES_DIR_PATH } from 'constants/content';
import { getPostBySlug } from 'utils/api-content';
import getTableOfContents from 'utils/get-table-of-contents';
import getTemplateMetadata from 'utils/get-template-metadata';

export function generateMetadata({ params }) {
  return getTemplateMetadata(params.slug);
}

const TemplatePage = async ({ params }) => {
  const { slug } = params;

  const post = getPostBySlug(slug, TEMPLATE_PAGES_DIR_PATH);
  if (!post) return notFound();
  const { data, content } = post;
  if (slug === 'migration-assistance') {
    const { default: MigrationPage } = await import('components/pages/migration-assistance/page');
    return <MigrationPage data={data} content={content} />;
  }
  const tableOfContents = getTableOfContents(content);
  const gitHubPath = `${TEMPLATE_PAGES_DIR_PATH}/${slug}.md`;

  return (
    <Layout isHeaderSticky>
      <div className="flex flex-1 flex-col safe-paddings dark:bg-black-pure dark:text-white lg:block">
        {data.hero && (
          <IllustratedHero title={data.title} subtitle={data.subtitle} hero={data.hero} />
        )}
        <Container
          className="grid w-full flex-1 grid-cols-12 gap-x-8 pt-[88px] pb-[116px] 2xl:gap-x-7 xl:pt-[62px] xl:pb-24 lg:block lg:gap-x-5 lg:pt-12 lg:pb-20 md:pb-[72px]"
          size="1600"
        >
          <Post content={content} data={data} currentSlug={slug} />
          <Aside
            tableOfContents={tableOfContents}
            gitHubPath={gitHubPath}
            isTemplate
            enableTableOfContents
          />
        </Container>
      </div>
    </Layout>
  );
};

export default TemplatePage;
