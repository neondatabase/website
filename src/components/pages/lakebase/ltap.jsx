import { LuChartColumn, LuDatabase, LuShoppingCart } from 'react-icons/lu';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';
import { lakebasePageContent } from 'constants/backend-platform-page-content';

const { ltap } = lakebasePageContent;
const { diagram } = ltap;

const Ltap = () => (
  <section
    id="ltap"
    aria-labelledby="ltap-heading"
    className="scroll-mt-16 pt-20 safe-paddings pb-40 text-white xl:pt-16 xl:pb-32 lg:pt-12 lg:pb-24 md:pt-10 md:pb-20"
  >
    <Container size="1344">
      <div className="grid grid-cols-2 items-center gap-x-24 xl:gap-x-12 lg:grid-cols-1 lg:gap-y-12">
        <div>
          <SectionLabel theme="white">{ltap.label}</SectionLabel>
          <h2
            id="ltap-heading"
            className="mt-5 text-5xl leading-dense tracking-tighter text-pretty xl:text-4xl md:text-[1.75rem]"
          >
            {ltap.title}
          </h2>
          <p className="mt-6 text-xl leading-normal tracking-extra-tight text-gray-new-80 md:text-lg">
            {ltap.description}
          </p>
          <p className="mt-4 text-lg leading-normal tracking-extra-tight text-gray-new-60 md:text-base">
            {ltap.detail}
          </p>
          <p className="mt-6 border-l border-green-45 pl-5 leading-normal tracking-extra-tight text-gray-new-80">
            {ltap.benchmark}
          </p>
          <Link
            className="mt-6 gap-2 tracking-extra-tight"
            theme="green"
            to={ltap.docs.url}
            withArrow
          >
            {ltap.docs.label}
          </Link>
        </div>
        <div>
          <div
            className="border border-gray-new-20 bg-gray-new-8 p-10 xl:p-7 md:p-5 sm:p-3"
            aria-hidden="true"
          >
            <div className="grid grid-cols-2 gap-4 sm:gap-2">
              {[
                { Icon: LuShoppingCart, title: diagram.transactions, action: diagram.write },
                { Icon: LuChartColumn, title: diagram.analytics, action: diagram.read },
              ].map(({ Icon, title, action }) => (
                <div
                  key={title}
                  className="flex flex-col items-center border border-gray-new-30 bg-black-pure px-2 py-6 text-center tracking-extra-tight sm:py-4"
                >
                  <Icon className="mb-4 size-8 md:size-6" strokeWidth={1.25} />
                  <span className="text-xl sm:text-sm">{title}</span>
                  <span className="mt-1 text-sm text-gray-new-60 sm:text-xs">{action}</span>
                </div>
              ))}
            </div>
            <div className="mx-auto h-8 w-[calc(50%+0.5rem)] rounded-b-lg border-x border-b border-green-45 sm:w-[calc(50%+0.25rem)]" />
            <div className="mx-auto h-6 w-px bg-green-45" />
            <div className="border border-green-45/50 bg-green-45/5 py-5 text-center tracking-extra-tight sm:py-4">
              <div className="flex items-center justify-center gap-3 text-lg text-green-45 sm:gap-2 sm:text-sm">
                <LuDatabase className="size-6 shrink-0 sm:size-5" strokeWidth={1.5} />
                {diagram.storage}
              </div>
              <div className="mt-4 grid grid-cols-2 divide-x divide-green-45/30 text-base sm:text-sm">
                <div>
                  {diagram.pageservers}
                  <span className="mt-1 block text-sm text-gray-new-60 sm:text-xs">
                    {diagram.recent}
                  </span>
                </div>
                <div>
                  {diagram.objects}
                  <span className="mt-1 block text-sm text-gray-new-60 sm:text-xs">
                    {diagram.scans}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <ul className="mt-6 divide-y divide-gray-new-20 border-y border-gray-new-20">
            {ltap.posts.map(({ label, url }) => (
              <li key={url}>
                <Link
                  className="w-full! justify-between gap-4 py-4 text-lg tracking-extra-tight md:text-base"
                  theme="white"
                  to={url}
                  withArrow
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Container>
  </section>
);

export default Ltap;
