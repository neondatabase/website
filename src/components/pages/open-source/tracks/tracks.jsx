import { render, toText } from '@copybook/core';

import Container from 'components/shared/container';
import { poweredByNeonBadge, sponsoredByNeonBadge } from 'constants/open-source-badges.mjs';

import SectionHeading from '../section-heading';

import BadgeCode from './badge-code';

const TRACKS = [
  {
    id: 'sponsored-by-neon',
    label: 'Sponsored by Neon',
    title: 'For any sponsored project',
    description:
      'You can use this badge whatever database you use, even if your project doesn’t use one.',
    code: toText(render(sponsoredByNeonBadge)),
  },
  {
    id: 'powered-by-neon',
    label: 'Powered by Neon',
    title: 'For projects that run on Neon',
    description: 'Use this badge instead to show that your project runs on Neon.',
    code: toText(render(poweredByNeonBadge)),
  },
];

const Tracks = () => (
  <section
    className="tracks scroll-mt-14 bg-gray-new-8 py-40 safe-paddings xl:py-32 lg:py-24 md:py-20"
    id="badges"
  >
    <Container size="1344">
      <SectionHeading
        title="Two ways to join."
        description="Pick the badge that fits your project and show it in one agreed place: your site, docs, or README."
      />
      <ul className="mt-14 flex flex-col gap-y-14 lg:mt-12 lg:gap-y-12 md:mt-10 md:gap-y-10">
        {TRACKS.map(({ id, label, title, description, code }) => (
          <li
            className="grid grid-cols-[16rem_minmax(0,1fr)] gap-x-32 border-t border-gray-new-20 pt-6 xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-x-8 lg:grid-cols-1 lg:gap-y-6 md:gap-y-5"
            key={id}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="h-10 w-auto xl:h-9"
              src={`/badges/open-source/${id}-dark.svg`}
              alt={`${label} badge`}
            />
            <div className="grid grid-cols-[minmax(0,4fr)_minmax(0,5fr)] gap-x-24 xl:gap-x-8 md:grid-cols-1 md:gap-y-3">
              <h3 className="text-[2rem] leading-snug tracking-tighter text-pretty text-white xl:text-[1.75rem] lg:text-2xl md:text-xl">
                {title}
              </h3>
              <div className="min-w-0 pt-1.25 lg:pt-0">
                <p className="mb-8 text-xl leading-normal tracking-extra-tight text-pretty text-gray-new-70 xl:text-lg md:mb-6 md:text-base">
                  {description}
                </p>
                <BadgeCode title={label} code={code} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Container>
  </section>
);

export default Tracks;
