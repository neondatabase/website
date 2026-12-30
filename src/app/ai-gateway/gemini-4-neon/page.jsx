import { notFound } from 'next/navigation';

import AiGatewayModelPage from 'components/pages/ai-gateway-model';
import getFaqPageJsonLd from 'components/pages/ai-gateway-model/get-faq-page-json-ld';
import getModelPageData from 'components/pages/ai-gateway-model/get-model-page-data';
import JsonLd from 'components/shared/json-ld';
import { gemini4NeonPageContent } from 'constants/ai-gateway-model-page-content';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getWebPageJsonLd from 'utils/get-web-page-json-ld';

// Landing page for Google's Gemini 4 Neon on Neon AI Gateway. The model's catalog
// page lives at /docs/ai-gateway/models/gemini-4-neon; this page is the marketing
// entry point for the model name. Numbers come from the catalog, copy from
// constants/ai-gateway-model-page-content.js.

export const metadata = getMetadata(SEO_DATA.aiGatewayGemini4Neon);

const Gemini4NeonPage = () => {
  const data = getModelPageData(gemini4NeonPageContent.modelId);
  if (!data) return notFound();

  // One graph with the page and its FAQ; the WebPage node drops its own @context.
  const { '@context': webPageContext, ...webPage } = getWebPageJsonLd({
    ...SEO_DATA.aiGatewayGemini4Neon,
    updatedOn: gemini4NeonPageContent.updatedOn,
  });
  const jsonLd = {
    '@context': webPageContext,
    '@graph': [webPage, getFaqPageJsonLd(gemini4NeonPageContent.faqItems)],
  };

  return (
    <>
      <JsonLd data={jsonLd} id="ai-gateway-gemini-4-neon-json-ld" />
      <AiGatewayModelPage
        content={gemini4NeonPageContent}
        data={data}
        docsUrl={LINKS.aiGatewayGemini4NeonDocs}
      />
    </>
  );
};

export default Gemini4NeonPage;

export const revalidate = false;
