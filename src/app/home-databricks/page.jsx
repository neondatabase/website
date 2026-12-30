import 'styles/theme-databricks.css';

import AgentPlatform from 'components/pages/home/agent-platform';
import Architecture from 'components/pages/home/architecture';
import Autoscaling from 'components/pages/home/autoscaling';
import BuildYourBackend from 'components/pages/home/build-your-backend';
import BuiltBy from 'components/pages/home/built-by';
import OperateWithAgents from 'components/pages/home/operate-with-agents';
import ScaleYourApp from 'components/pages/home/scale-your-app';
import TocWrapper from 'components/pages/home/toc-wrapper/toc-wrapper';
import CTA from 'components/pages/home-databricks/cta';
import Hero from 'components/pages/home-databricks/hero';
import JsonLd from 'components/shared/json-ld';
import Layout from 'components/shared/layout';
import SEO_DATA from 'constants/seo-data';
import { generateOrganizationSchema } from 'lib/schema';
import getMetadata from 'utils/get-metadata';

// Brand exploration: the homepage with Databricks branding leading. Not linked
// from anywhere and excluded from search. See src/styles/theme-databricks.css.

export const metadata = getMetadata({
  ...SEO_DATA.index,
  title: 'Databricks Neon — Postgres backends for apps and agents',
  pathname: '/home-databricks',
  robotsNoindex: 'noindex',
});

const HomeDatabricksPage = () => {
  const organizationSchema = generateOrganizationSchema();

  return (
    <div className="theme-databricks">
      <Layout isHeaderSticky isHeaderStickyOverlay logoVariant="databricks">
        <JsonLd data={organizationSchema} />
        <Hero />
        <BuildYourBackend />
        <OperateWithAgents />
        <ScaleYourApp />
        <TocWrapper>
          <Architecture />
          <Autoscaling />
          <BuiltBy />
        </TocWrapper>
        <AgentPlatform />
        <CTA />
      </Layout>
    </div>
  );
};

export default HomeDatabricksPage;

export const revalidate = false;
