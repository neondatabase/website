import Benefits from 'components/pages/open-source/benefits';
import Hero from 'components/pages/open-source/hero';
import Projects from 'components/pages/open-source/projects';
import Requirements from 'components/pages/open-source/requirements';
import Tracks from 'components/pages/open-source/tracks';
import CTANew from 'components/shared/cta-new';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import Layout from 'components/shared/layout';
import { PROGRAMS_DIR_PATH } from 'constants/content';
import { FORM_ANCHOR, OPEN_SOURCE_PROGRAM_SLUG } from 'constants/open-source-program';
import { getPostBySlug } from 'utils/api-content';
import { slugifyHeading } from 'utils/get-heading-id';
import getMarkdownFaqItems from 'utils/get-markdown-faq-items';
import getTemplateMetadata from 'utils/get-template-metadata';

export const generateMetadata = () => getTemplateMetadata(`programs/${OPEN_SOURCE_PROGRAM_SLUG}`);

const OpenSourceProgramPage = () => {
  // The markdown file is the source of the hero, SEO fields, and FAQ. It also feeds the .md page.
  const { data, content } = getPostBySlug(OPEN_SOURCE_PROGRAM_SLUG, PROGRAMS_DIR_PATH);
  const faqItems = getMarkdownFaqItems(content);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map(({ question, text }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text },
    })),
  };

  return (
    <Layout
      className="bg-black-pure"
      headerClassName="h-15! lg:h-14!"
      isHeaderSticky
      isHeaderStickyOverlay
    >
      <JsonLd data={faqSchema} id="open-source-program-faq" />
      <Hero title={data.title} subtitle={data.subtitle} />
      <Benefits />
      <Requirements />
      <Projects />
      <Tracks />
      {/* The original markdown URL and the shared FAQ's #faq both point here. */}
      <div id="frequently-asked-questions">
        <Faq
          className="[&_li[id]]:scroll-mt-15 lg:[&_li[id]]:scroll-mt-0"
          items={faqItems.map(({ question, answer }) => ({
            id: slugifyHeading(question),
            question,
            answer,
          }))}
          titleLines={['Frequently', 'asked questions']}
          variant="light"
        />
      </div>
      <CTANew
        className="mt-0 bg-gray-new-10"
        label="Apply"
        title="Get your project sponsored."
        description="Tell us what you maintain. It doesn’t need to run on Neon."
        buttonText="Apply now"
        buttonUrl={FORM_ANCHOR}
      />
    </Layout>
  );
};

export default OpenSourceProgramPage;
