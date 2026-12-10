import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';
import { cn } from 'utils/cn';

// Same two-column layout as the Compatibility section on /ai-gateway.
const GatewayBenefits = ({ content }) => (
  <section
    className="gateway-benefits mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20"
    aria-labelledby="ai-gateway-model-benefits-heading"
  >
    <Container
      className="grid grid-cols-2 gap-x-32 xl:gap-x-16 lg:grid-cols-1 lg:gap-y-12"
      size="1344"
    >
      <div className="flex flex-col">
        <SectionLabel className="mb-5" theme="white">
          {content.label}
        </SectionLabel>
        <h2
          className="max-w-162.5 text-[3rem] leading-dense tracking-tighter text-pretty xl:text-[2.5rem] lg:text-[2rem]"
          id="ai-gateway-model-benefits-heading"
        >
          {content.title}
        </h2>
        <p className="mt-auto max-w-165 text-[1.25rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 lg:mt-6 lg:text-[1.125rem] md:mt-5">
          {content.description}
        </p>
      </div>

      <ul>
        {content.items.map(({ title, description }, index) => (
          <li
            className={cn(
              index === 0 && 'pt-8.5 xl:pt-6.5 lg:pt-0',
              index < content.items.length - 1 && 'border-b border-gray-new-20 py-8 xl:py-6',
              index === content.items.length - 1 && 'pt-8 xl:pt-6'
            )}
            key={title}
          >
            <p className="text-[1.5rem] leading-snug tracking-extra-tight text-pretty text-gray-new-60 xl:text-[1.25rem] lg:text-[1.125rem]">
              <strong className="font-normal text-white">{title}</strong> {description}
            </p>
          </li>
        ))}
      </ul>
    </Container>
  </section>
);

GatewayBenefits.propTypes = {
  content: PropTypes.shape({
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    items: PropTypes.arrayOf(
      PropTypes.shape({
        title: PropTypes.string.isRequired,
        description: PropTypes.string.isRequired,
      })
    ).isRequired,
  }).isRequired,
};

export default GatewayBenefits;
