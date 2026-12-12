import Image from 'next/image';

import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import branchingIcon from 'icons/pricing/features/branching.svg';

import ArchitectureDiagram from './architecture-diagram';
import costDescendingIcon from './images/cost-descending.svg';
import lightningBoltIcon from './images/lightning-bolt.svg';

const FEATURE_ICONS = [lightningBoltIcon, costDescendingIcon, branchingIcon];
const RealtimeArchitecture = () => (
  <section
    className="mt-20 scroll-mt-16 bg-[#E4F1EB] py-24 safe-paddings text-[#192d24] lg:mt-16 lg:py-20 md:mt-10 md:py-16"
    id="realtime-postgres"
    aria-labelledby="realtime-postgres-heading"
    data-component-source="Realtime architecture diagram from the Neon Website 3.5 Figma file, with hotspot motion from the homepage Lakebase architecture"
  >
    <Container size="1344">
      <SectionLabel theme="black">Architecture</SectionLabel>
      <h2
        className="mt-5 max-w-420 indent-24 text-[3.5rem] leading-dense font-normal tracking-tighter text-black-pure xl:max-w-240 xl:indent-16 xl:text-5xl lg:max-w-180 lg:text-[2.25rem] md:max-w-full md:indent-0 md:text-[2rem] sm:text-[1.75rem]"
        id="realtime-postgres-heading"
      >
        {content.postgres.title}{' '}
        <mark className="-mr-[0.15em] -ml-[0.1em] bg-transparent bg-[linear-gradient(to_bottom,transparent_0.15em,rgba(57,165,125,0.6)_0.15em)] box-decoration-clone pr-[0.15em] pl-[0.1em]">
          {content.postgres.highlightedTitle}
        </mark>{' '}
        {content.postgres.titleAfterHighlight}{' '}
        <span className="whitespace-nowrap">{content.postgres.titleEnding}</span>
      </h2>
      <div className="mt-10 md:mt-8 sm:mt-[2.125rem]">
        <ArchitectureDiagram />
      </div>
      <div className="mt-10 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-48 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-x-20 lg:grid-cols-1 lg:gap-y-8 md:mt-8">
        <p className="text-[40px] leading-dense tracking-extra-tight text-gray-new-40 xl:text-[32px] lg:max-w-180 lg:text-[1.75rem] md:text-[1.375rem] sm:text-xl/dense">
          <span className="text-black-new">{content.postgres.caption}</span>{' '}
          {content.postgres.secondaryCaption}{' '}
          <span className="whitespace-nowrap">{content.postgres.captionEnding}</span>
        </p>
        <ul className="flex flex-col gap-6 pt-2.5 lg:grid lg:grid-cols-3 lg:pt-0 md:grid-cols-1 sm:pt-2.5">
          {content.postgres.items.map(({ title, description }, index) => (
            <li className="text-[16px] tracking-extra-tight" key={title}>
              <h3 className="flex items-center gap-2 leading-none font-medium text-black-pure">
                <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
                  <Image
                    className="brightness-0"
                    src={FEATURE_ICONS[index]}
                    width={16}
                    height={16}
                    alt=""
                  />
                </span>
                {title}
              </h3>
              <p className="mt-2 leading-normal text-gray-new-40">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </Container>
  </section>
);

export default RealtimeArchitecture;
