import PropTypes from 'prop-types';

import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import Faq from 'components/shared/faq';
import { sharedBackendPlatformContent } from 'constants/backend-platform-page-content';

import Examples from './examples';
import GatewayBenefits from './gateway-benefits';
import Hero from './hero';
import ModelOverview from './model-overview';
import Specs from './specs';

// Landing page for one model in the Neon AI Gateway catalog. Copy comes from
// `content`; every number comes from `data` (see get-model-page-data.js).
const AiGatewayModelPage = ({ content, data, docsUrl }) => {
  const { row, model, examples } = data;

  return (
    <BackendPlatformPage>
      <Hero content={content.hero} example={examples[0]} modelName={row.name} />
      <Specs content={content.specs} row={row} model={model} />
      <ModelOverview content={content.overview} />
      <GatewayBenefits content={content.gatewayBenefits} />
      <Examples
        content={content.examples}
        examples={examples}
        modelName={row.name}
        docsUrl={docsUrl}
      />
      <Faq
        className="mt-40 xl:mt-32 lg:mt-24 md:mt-20"
        updatedOn={content.updatedOn}
        items={content.faqItems}
        titleLines={sharedBackendPlatformContent.faqTitleLines}
        variant="light"
      />
      <BackendServices />
    </BackendPlatformPage>
  );
};

AiGatewayModelPage.propTypes = {
  content: PropTypes.shape({
    updatedOn: PropTypes.string.isRequired,
    hero: PropTypes.object.isRequired,
    specs: PropTypes.object.isRequired,
    overview: PropTypes.object.isRequired,
    gatewayBenefits: PropTypes.object.isRequired,
    examples: PropTypes.object.isRequired,
    faqItems: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  data: PropTypes.shape({
    row: PropTypes.object.isRequired,
    model: PropTypes.object.isRequired,
    examples: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  docsUrl: PropTypes.string.isRequired,
};

export default AiGatewayModelPage;
