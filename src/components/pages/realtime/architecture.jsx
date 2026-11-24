import Image from 'next/image';
import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import SectionLabel from 'components/shared/section-label';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import PlusIcon from 'icons/home/operate-with-agents/plus.inline.svg';
import branchingIcon from 'icons/pricing/features/branching.svg';
import { cn } from 'utils/cn';

import costDescendingIcon from './images/cost-descending.svg';
import lightningBoltIcon from './images/lightning-bolt.svg';

const FEATURE_ICONS = [lightningBoltIcon, costDescendingIcon, branchingIcon];
const NODE_CLASSES = 'border border-black-pure bg-[#cce5da]';
const ROUTE_CLASSES =
  'relative flex h-10 items-center justify-center font-mono text-[11px] text-black-pure';

const VideoPlaceholder = ({ name }) => (
  <span
    className="pointer-events-none absolute -top-2 -right-2 z-20 flex size-4 items-center justify-center border border-black-pure bg-[#f99d51] text-black-pure"
    data-video-placeholder={name}
    aria-hidden="true"
  >
    <PlusIcon className="size-3 [&_path]:stroke-current" />
  </span>
);

VideoPlaceholder.propTypes = {
  name: PropTypes.string.isRequired,
};

const DiagramNode = ({ label, children, detail, videoPlaceholder, className }) => (
  <div className={cn('relative flex min-w-0 flex-col', NODE_CLASSES, className)}>
    {videoPlaceholder && <VideoPlaceholder name={videoPlaceholder} />}
    <div className="border-b border-black-pure bg-[#e6f0ed] px-2 py-2 text-center text-xs leading-tight text-gray-new-40">
      {label}
    </div>
    <div className="flex flex-1 flex-col items-center justify-center gap-1 px-2 py-3 text-center text-base leading-tight tracking-extra-tight text-black-pure md:text-sm">
      {children}
      {detail && (
        <span className="font-mono text-[11px] leading-normal text-gray-new-40">{detail}</span>
      )}
    </div>
  </div>
);

DiagramNode.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  detail: PropTypes.string,
  videoPlaceholder: PropTypes.string,
  className: PropTypes.string,
};

const StorageArrow = ({ label }) => (
  <div
    className="pointer-events-none absolute top-1/2 right-full z-10 h-px w-[calc(3rem+0.75rem+1px)] bg-black-pure text-black-pure md:w-[calc(2.5rem+1px)]"
    data-storage-connection={label}
    aria-hidden="true"
  >
    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[#e4efea] px-0.5 font-mono text-[11px] leading-none md:text-[10px]">
      {label}
    </span>
    <svg
      className="absolute -top-1.5 right-0 h-3 w-2"
      viewBox="0 0 8 12"
      fill="none"
      stroke="currentColor"
    >
      <path d="m1 1 6 5-6 5" />
    </svg>
  </div>
);

StorageArrow.propTypes = {
  label: PropTypes.oneOf(['reads', 'writes']).isRequired,
};

const RealtimeDiagram = () => (
  <figure
    className="min-w-0 border-b border-gray-new-40 bg-[#d7e5dd] bg-[repeating-linear-gradient(90deg,transparent_0_6px,#c5d8cd40_6px_7px)] p-6 pb-8 md:px-3 md:pt-5 md:pb-6"
    aria-label="Realtime architecture. Application queries go to primary Postgres. Postgres writes to Safekeepers, and the live query engine on a replica reads from Pageserver in shared Lakebase storage. Changes reach browsers, servers, and agents through the Live SQL API. Child branches inherit Realtime."
    data-realtime-architecture
  >
    <div className="mx-auto flex w-[90%] flex-wrap items-center justify-center gap-3 border border-[#9ba5a0] bg-white px-3 py-3 md:w-full md:gap-2">
      <span className="mr-1 text-sm tracking-extra-tight">Your application</span>
      <ul
        className="flex gap-1.5 font-mono text-[11px] text-gray-new-40"
        aria-label="Realtime clients"
      >
        {['Browser', 'Server', 'Agent'].map((client) => (
          <li className="border border-[#9ba5a0] px-2 py-1" key={client}>
            {client}
          </li>
        ))}
      </ul>
    </div>

    <div className="relative grid grid-cols-[1fr_1fr_2fr] px-4 md:grid-cols-[1fr_3fr] md:pr-2 md:pl-6">
      <div className="relative flex items-center justify-center">
        <span className="absolute inset-y-0 left-1/2 border-l border-black-pure" />
        <span className="relative bg-[#d7e5dd] px-1 py-2 font-mono text-[11px] text-black-pure [writing-mode:vertical-rl]">
          app queries
        </span>
        <span className="absolute -bottom-22 left-1/2 z-10 h-22 border-l border-black-pure md:hidden" />
        <span
          className="absolute -bottom-24 left-1/2 z-10 -translate-x-1/2 text-lg text-black-pure md:hidden"
          aria-hidden="true"
        >
          ↓
        </span>
      </div>
      <div>
        <div className={ROUTE_CLASSES}>
          <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-black-pure" />
          <span className="relative bg-[#d7e5dd] px-2 py-1">↑ live results</span>
        </div>
        <DiagramNode label="Realtime" detail="holds subscriptions" videoPlaceholder="live-sql-api">
          Live SQL API
        </DiagramNode>
        <div className={ROUTE_CLASSES}>
          <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-black-pure" />
          <span className="relative bg-[#d7e5dd] px-2 py-1">↑ changed rows</span>
          <span className="absolute -bottom-22 left-1/2 z-10 h-22 border-l border-dashed border-black-pure md:hidden" />
        </div>
      </div>
    </div>

    <div className="border border-[#9ba5a0] bg-[#e4efea] p-4 md:p-3 md:pl-9">
      <p className="mb-3 text-sm">Lakebase</p>
      <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-12 md:grid-cols-1 md:gap-5">
        <div className="border border-dashed border-[#9ba5a0] bg-[#f5f8f6]/80 p-3 md:p-2.5">
          <p className="mb-3 font-mono text-xs text-black-pure">↗ Compute</p>
          <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)]">
            <DiagramNode label="App queries" detail="primary" videoPlaceholder="postgres-primary">
              Postgres
            </DiagramNode>
            <div className="flex flex-col items-center justify-center text-black-pure">
              <span className="font-mono text-[9px] [writing-mode:vertical-rl]">writes</span>
              <span aria-hidden="true">→</span>
            </div>
            <DiagramNode
              label="Live queries"
              detail="replica, updates on write"
              videoPlaceholder="live-query-engine"
            >
              Live query engine
            </DiagramNode>
          </div>
          <div className="relative mt-5 flex min-h-24 flex-col items-center justify-center gap-2 border border-[#9ba5a0] bg-[repeating-linear-gradient(135deg,transparent_0_7px,#c9dcd260_7px_8px)] px-3 text-center text-sm text-gray-new-40">
            <VideoPlaceholder name="child-branch" />
            <span>Postgres + live query engine</span>
            <span className="font-mono text-[10px]">child branch, Realtime inherited</span>
          </div>
        </div>
        <div className="relative border border-dashed border-[#9ba5a0] bg-[#f5f8f6]/80 p-3 md:p-2.5">
          <span
            className="pointer-events-none absolute -top-5 bottom-3 -left-7.5 hidden w-7.5 border-t border-l border-black-pure md:block"
            aria-hidden="true"
          />
          <p className="mb-3 font-mono text-xs text-black-pure">☁ Storage</p>
          <div className="grid grid-cols-[minmax(0,1.2fr)_20px_minmax(0,1fr)]">
            <div>
              <div className="relative">
                <StorageArrow label="reads" />
                <DiagramNode label="Serves reads" detail="NVMe">
                  Pageserver
                </DiagramNode>
              </div>
              <div className="flex h-8 items-center justify-center gap-2 font-mono text-[11px] text-black-pure">
                ↑ WAL
              </div>
              <div className="relative">
                <StorageArrow label="writes" />
                <DiagramNode label="Handles writes" detail="NVMe">
                  Safekeepers
                </DiagramNode>
              </div>
            </div>
            <div className="pt-10 text-center text-black-pure" aria-hidden="true">
              <span>↔</span>
            </div>
            <DiagramNode label="Page history" detail="Object Storage">
              Lake
            </DiagramNode>
          </div>
        </div>
      </div>
    </div>
  </figure>
);

const RealtimeArchitecture = () => (
  <section
    className="mt-20 scroll-mt-16 bg-[#E4F1EB] py-24 safe-paddings text-[#192d24] lg:mt-16 lg:py-20 md:mt-10 md:py-16"
    id="realtime-postgres"
    aria-labelledby="realtime-postgres-heading"
    data-component-source="New Realtime architecture diagram adapted from the client reference and Neon Lakebase styling"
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
      <div className="mt-10 md:mt-8">
        <RealtimeDiagram />
      </div>
      <div className="mt-10 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-48 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-x-20 lg:grid-cols-1 lg:gap-y-8 md:mt-8">
        <p className="text-[40px] leading-dense tracking-extra-tight text-gray-new-40 xl:text-[32px] lg:max-w-180 lg:text-[1.75rem] md:text-[1.375rem] sm:text-xl/dense">
          <span className="text-black-new">{content.postgres.caption}</span>{' '}
          {content.postgres.secondaryCaption}{' '}
          <span className="whitespace-nowrap">{content.postgres.captionEnding}</span>
        </p>
        <ul className="flex flex-col gap-6 pt-2.5 lg:grid lg:grid-cols-3 lg:pt-0 md:grid-cols-1">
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
