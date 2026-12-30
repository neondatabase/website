import PropTypes from 'prop-types';

import Aside from 'components/pages/doc/aside';
import Container from 'components/shared/container';
import Content from 'components/shared/content';
import Layout from 'components/shared/layout';
import Link from 'components/shared/link';
import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import getTableOfContents from 'utils/get-table-of-contents';

import Hero from './hero';

const MigrationLink = ({ withArrow = false }) => (
  <Link
    to="#migration-form"
    theme="white-dashed"
    className="inline-flex w-fit items-center gap-2 tracking-tight"
  >
    Get migration help
    {withArrow && <ArrowRightIcon className="size-3.5 -rotate-90" aria-hidden />}
  </Link>
);

MigrationLink.propTypes = {
  withArrow: PropTypes.bool,
};

const MigrationPage = ({ data, content }) => (
  <Layout isHeaderSticky>
    <Hero title={data.title} subtitle={data.subtitle} />
    <Container
      className="flex w-full justify-between gap-16 pt-20 pb-16 xl:block xl:pt-14 lg:py-12"
      size="1280"
    >
      <article className="w-full max-w-[832px] min-w-0 lg:max-w-none">
        <Content
          className="migration-content sm:[&_.doc-cta]:pr-5 sm:[&_.doc-cta_a]:w-full sm:[&_.doc-cta_a]:px-3 sm:[&_.doc-cta_a]:text-center sm:[&_.doc-cta_div:has(>a)]:w-full sm:[&_.doc-cta_div:has(>a)]:gap-3 sm:[&_.doc-cta-dots-mask]:opacity-25 [&>h2:first-child]:mt-0!"
          content={content}
          isTemplate
        />
        <div className="mt-8 flex justify-center">
          <MigrationLink withArrow />
        </div>
      </article>
      <Aside
        className="ml-0 max-w-64"
        tableOfContents={getTableOfContents(content)}
        editAction={<MigrationLink />}
        isTemplate
        enableTableOfContents
      />
    </Container>
  </Layout>
);

MigrationPage.propTypes = {
  data: PropTypes.shape({
    title: PropTypes.string.isRequired,
    subtitle: PropTypes.string.isRequired,
  }).isRequired,
  content: PropTypes.string.isRequired,
};

export default MigrationPage;
