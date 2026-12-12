import { readFile } from 'node:fs/promises';
import path from 'node:path';

import parse from 'html-react-parser';
import Image from 'next/image';
import PropTypes from 'prop-types';

import CodeBlockWrapper from 'components/shared/code-block-wrapper';
import ProductBenefits from 'components/shared/product-benefits';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import gatewayIcon from 'icons/home/hero/ai-gateway.svg';
import postgresIcon from 'icons/home/hero/database.svg';
import functionsIcon from 'icons/home/hero/lightning.svg';
import storageIcon from 'icons/home/hero/storage.svg';
import highlight from 'lib/shiki';
import { cn } from 'utils/cn';

const VISUAL_CLASSES =
  'flex @container aspect-[608/424] min-h-0 w-full min-w-0 flex-col items-center justify-center bg-gray-new-8 p-7 text-gray-new-80 xl:min-h-87 xl:p-5.5 md:h-87 md:aspect-auto md:p-5';
const STACK_ITEM_CLASSES =
  'flex h-7.5 items-center gap-1.75 border border-gray-new-30 bg-gray-new-10 px-3 text-[13px] text-[#e4f1eb] [&_img]:object-contain md:gap-1.25 md:px-2 md:text-[12px]';
const CONNECTOR_CLASSES = 'w-px shrink-0 bg-gray-new-30';

const SERVICES = [
  {
    title: 'Managed Better Auth',
    icon: '/images/technology-logos/better-auth-dark.svg',
    iconClassName: 'object-contain invert',
  },
  { title: 'Functions', icon: functionsIcon },
  { title: 'Object Storage', icon: storageIcon },
  { title: 'AI Gateway', icon: gatewayIcon },
];

// Configuration's terminal treatment, with the docs copy button for actionable prompts.
const Terminal = async ({ title, code, language, copyable = false, className }) => {
  const highlightedCode = await highlight(code, language);
  const Wrapper = copyable ? CodeBlockWrapper : 'figure';
  const copyProps = copyable
    ? { copyCode: code, copyButtonClassName: 'visible top-1.5 right-3 opacity-100' }
    : {};

  return (
    <Wrapper
      className={cn(
        'relative flex flex-col [&_pre]:min-w-full',
        'w-[calc(100%-24px)] max-w-124 min-w-0 border border-gray-new-20 bg-[#0c0d0d] [--shiki-foreground:#fff] [--shiki-token-constant:#fff] [--shiki-token-function:#f99d51] [--shiki-token-keyword:#34d59a] [--shiki-token-string-expression:#648dff] xl:w-full',
        '[&_code]:[font-family:inherit] [&_pre]:m-0 [&_pre]:overflow-x-auto [&_pre]:px-4 [&_pre]:font-mono [&_pre]:[line-height:1.6] [&_pre]:tracking-tighter md:[&_pre]:px-2.5 [&_pre_[data-line]]:wrap-anywhere [&_pre_[data-line]]:whitespace-pre-wrap',
        language === 'sql'
          ? '[&_pre]:py-5 [&_pre]:text-[clamp(12px,2.9cqw,16px)] md:[&_pre]:py-4'
          : '[&_pre]:py-[clamp(18px,5.5cqw,30px)] [&_pre]:text-[clamp(12px,3.1cqw,17px)]',
        className
      )}
      {...copyProps}
    >
      <figcaption className="relative flex h-10 shrink-0 items-center justify-center border-b border-gray-new-20 bg-gray-new-10 font-mono text-[12px] text-gray-new-80 md:h-9 md:text-[11px]">
        <span
          className="absolute left-3.5 flex gap-2 md:left-2.5 md:gap-1.25 [&_i]:size-2 [&_i]:rounded-full md:[&_i]:size-1.5"
          aria-hidden="true"
        >
          <i className="bg-[#ff5a48]" />
          <i className="bg-gray-new-20" />
          <i className="bg-green-44" />
        </span>
        {title}
      </figcaption>
      {parse(highlightedCode)}
    </Wrapper>
  );
};

Terminal.propTypes = {
  title: PropTypes.string.isRequired,
  code: PropTypes.string.isRequired,
  language: PropTypes.string.isRequired,
  copyable: PropTypes.bool,
  className: PropTypes.string,
};

const QueryVisual = () => (
  <div className={VISUAL_CLASSES} data-query-visual="sql">
    <Terminal title="unread-messages.sql" code={content.query.code} language="sql" />
  </div>
);

// New Realtime composition using the existing Neon service icons and stack logos.
const BackendVisual = () => (
  <div className={VISUAL_CLASSES} data-query-visual="backend">
    <ul className="flex flex-wrap justify-center gap-2" aria-label="Use your existing query tools">
      <li className={STACK_ITEM_CLASSES}>
        <span className="font-mono text-[9px] text-green-52" aria-hidden="true">
          &gt;_
        </span>
        Raw SQL
      </li>
      <li className={STACK_ITEM_CLASSES}>
        <Image src="/images/technology-logos/drizzle-dark.svg" width={16} height={16} alt="" />
        Drizzle
      </li>
      <li className={STACK_ITEM_CLASSES}>
        <Image src="/images/technology-logos/kysely-dark.svg" width={16} height={16} alt="" />
        Kysely
      </li>
    </ul>
    <div className={cn(CONNECTOR_CLASSES, 'h-6')} aria-hidden="true" />
    <div className="w-full border border-gray-new-20 bg-[#0c0d0d] p-5.5 xl:p-4.5 md:p-3.5">
      <div className="flex items-center justify-center gap-2.25 text-[clamp(14px,3.1cqw,18px)] leading-[1.35] tracking-tight text-[#e4f1eb] md:flex-wrap md:text-[14px]">
        <Image src={postgresIcon} width={20} height={20} alt="" />
        <span>Lakebase Postgres</span>
        <span className="border border-green-44 bg-[rgb(52_213_154_/_8%)] px-1.75 py-1 text-[12px] text-green-52">
          Realtime
        </span>
      </div>
      <ul
        className="mt-5.5 grid grid-cols-2 gap-2.5 border-t border-gray-new-15 pt-5 md:mt-4 md:gap-2 md:pt-4"
        aria-label="Works alongside your Neon backend"
      >
        {SERVICES.map(({ title, icon, iconClassName }) => (
          <li
            className="flex min-h-10 min-w-0 items-center gap-2 border border-gray-new-15 p-2 text-[clamp(11px,2.35cqw,13px)] leading-tight md:gap-1.5 md:p-1.75 md:text-[11px]"
            key={title}
          >
            <Image
              className={cn('shrink-0', iconClassName)}
              src={icon}
              width={16}
              height={16}
              alt=""
            />
            {title}
          </li>
        ))}
      </ul>
    </div>
  </div>
);

// Use the same unmodified prompt as the Realtime docs, keeping its source in one place.
const AgentVisual = async () => {
  const prompt = await readFile(
    path.join(process.cwd(), 'public/prompts/realtime-landing.md'),
    'utf8'
  );

  return (
    <div className={VISUAL_CLASSES} data-query-visual="agent">
      <Terminal
        title="Agent prompt"
        code={prompt}
        language="text"
        className="[&_pre]:max-h-56 [&_pre]:overflow-y-auto"
        copyable
      />
    </div>
  );
};

const QueryBenefits = () => (
  <div
    id="realtime-query"
    data-page-version="2"
    data-component-source="Object Storage ProductBenefits, SQL terminal, backend map, and docs copy button"
  >
    <ProductBenefits
      className="text-white max-[359px]:[&_h3+p]:text-sm!"
      {...content.queryBenefitsV2}
      itemVisuals={{
        'live-query': <QueryVisual />,
        'neon-backend': <BackendVisual />,
        'agent-ready': <AgentVisual />,
      }}
    />
  </div>
);

export default QueryBenefits;
