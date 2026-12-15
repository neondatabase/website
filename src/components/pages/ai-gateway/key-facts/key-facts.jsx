import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import { aiGatewayPageContent } from 'constants/backend-platform-page-content';
import { cn } from 'utils/cn';

const { keyFacts } = aiGatewayPageContent;

const KeyFacts = () => (
  <section
    className="key-facts bg-black-pure safe-paddings pb-40 xl:pb-32 lg:pb-24 md:pb-20"
    aria-labelledby="ai-gateway-key-facts-heading"
  >
    <Container
      className="grid grid-cols-2 gap-x-32 xl:gap-x-16 lg:grid-cols-1 lg:gap-y-12"
      size="1344"
    >
      <div className="flex flex-col">
        <SectionLabel className="mb-5" theme="white">
          {keyFacts.label}
        </SectionLabel>
        <h2
          className="max-w-162.5 text-[3rem] leading-dense tracking-tighter text-pretty xl:text-[2.5rem] lg:text-[2rem]"
          id="ai-gateway-key-facts-heading"
        >
          {keyFacts.title}
        </h2>
        <p className="mt-auto max-w-165 text-[1.25rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 lg:mt-6 lg:text-[1.125rem] md:mt-5">
          {keyFacts.description}{' '}
          <Link className="text-white underline underline-offset-4" to={keyFacts.link.href}>
            {keyFacts.link.label}
          </Link>
          .
        </p>
      </div>

      <dl>
        {keyFacts.items.map(({ title, description }, index) => (
          <div
            className={cn(
              index === 0 && 'pt-8.5 xl:pt-6.5 lg:pt-0',
              index < keyFacts.items.length - 1 && 'border-b border-gray-new-20 py-8 xl:py-6',
              index === keyFacts.items.length - 1 && 'pt-8 xl:pt-6'
            )}
            key={title}
          >
            <dt className="inline text-[1.5rem] leading-snug tracking-extra-tight text-white xl:text-[1.25rem] lg:text-[1.125rem]">
              {title}
            </dt>{' '}
            <dd className="inline text-[1.5rem] leading-snug tracking-extra-tight text-pretty text-gray-new-60 xl:text-[1.25rem] lg:text-[1.125rem]">
              {description}
            </dd>
          </div>
        ))}
      </dl>
    </Container>
  </section>
);

export default KeyFacts;
