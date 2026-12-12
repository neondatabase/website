import parse from 'html-react-parser';
import Image from 'next/image';

import CodeBlock from 'components/shared/code-block';
import Container from 'components/shared/container';
import NumberedSteps from 'components/shared/numbered-steps';
import SectionLabel from 'components/shared/section-label';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import { cn } from 'utils/cn';

import InsidePostgres from './architecture';
import QueryBenefits from './query-benefits';
import ReactiveDemo from './reactive-demo';
import TemplatePattern from './template-pattern';

const STACK_ICONS = {
  'Next.js': '/images/technology-logos/next-js-dark.svg',
  'TanStack Start': '/images/technology-logos/tanstack-dark.svg',
  'TanStack DB': '/images/technology-logos/tanstack-dark.svg',
  Mastra: '/images/technology-logos/mastra-dark.svg',
  Drizzle: '/images/technology-logos/drizzle-dark.svg',
  Kysely: '/images/technology-logos/kysely-dark.svg',
  // Official mark from better-auth/better-auth, docs/public/branding/svg.
  'Managed Better Auth': '/images/technology-logos/better-auth-dark.svg',
};

// Page-local adaptations of Functions' branching/compute columns and Configuration.
// Shared Neon components, tokens and responsive breakpoints stay in use.
const headingClassName =
  'max-w-256 text-[3.25rem] leading-dense tracking-tighter xl:text-[2.75rem] lg:text-4xl md:text-[2rem]';
const descriptionClassName =
  'mt-6 max-w-200 text-xl leading-normal tracking-extra-tight text-gray-new-60 lg:text-lg md:text-base';

const Setup = () => (
  <section
    className="pt-20 pb-20 text-white lg:py-16 md:py-10"
    id="realtime-agent-setup"
    aria-label="Set up Realtime"
    data-component-source="Neon NumberedSteps (reused) + code block"
  >
    <div className="safe-paddings">
      <Container size="1344">
        <h2 className={headingClassName}>{content.setup.title}</h2>
        <p className={descriptionClassName}>{content.setup.description}</p>
        <TemplatePattern className="mt-10 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-8 border border-gray-new-20 bg-gray-new-8 px-8 py-6 lg:grid-cols-1 lg:gap-5 md:px-5">
          <div className="relative z-10">
            <p className="text-lg font-medium tracking-extra-tight text-gray-new-98">
              Start from a template
            </p>
            <p className="mt-2 text-sm tracking-extra-tight text-gray-new-60">
              Realtime React starter
            </p>
          </div>
          <CodeBlock
            className="relative z-10 min-w-0 [--shiki-foreground:#c9cbcf] [&_code]:font-mono [&_code]:tracking-tighter md:[&_code_.line]:mx-0 [&_pre]:overflow-x-auto [&_pre]:pr-14 [&_pre]:pl-6 [&_pre]:font-mono [&_pre]:text-base md:[&_pre]:pl-4 md:[&_pre]:text-xs md:[&_pre]:wrap-anywhere md:[&_pre]:whitespace-pre-wrap"
            copyButtonClassName="visible opacity-100"
          >
            <code className="language-text">{content.setup.command}</code>
          </CodeBlock>
        </TemplatePattern>
      </Container>
    </div>
    <NumberedSteps
      className="pt-0! pb-0! [&_code]:rounded [&_code]:border [&_code]:border-gray-new-30 [&_code]:bg-black-new [&_code]:box-decoration-clone [&_code]:px-1 [&_code]:py-0.25 [&_code]:font-mono [&_code]:text-sm [&_code]:leading-[1.2] [&_code]:text-white [&_h2]:sr-only [&_h3]:text-2xl [&_h3]:leading-tight [&_ol]:mt-14 xl:[&_ol]:grid-cols-2 xl:[&_ol]:gap-y-10 md:[&_ol]:grid-cols-1 [&_p]:min-h-24 [&_p]:text-base [&_p]:leading-normal min-[1280px]:[&_p]:max-w-60 md:[&_p]:min-h-0"
      id="realtime-setup"
      title="Set up Realtime in four steps"
      highlightedTitle=""
      columns={4}
      items={content.setup.items.map((item) => ({
        ...item,
        description: parse(item.description),
      }))}
    />
  </section>
);

const ReactiveApp = () => (
  <section
    className="py-20 safe-paddings text-white lg:py-16 md:py-10"
    id="realtime-reactive"
    aria-labelledby="realtime-reactive-heading"
    data-component-source="Neon Functions BackendCompute layout (adapted); new coordinated Realtime demo"
  >
    <Container size="1344">
      <div className="grid grid-cols-[240px_656px_416px] gap-x-4 min-[1024px]:max-[1407px]:grid-cols-[200px_minmax(0,1.58fr)_minmax(0,1fr)] lg:grid-cols-1">
        <SectionLabel className="mt-3.5 lg:mt-0" theme="white">
          {content.reactive.label}
        </SectionLabel>
        <div className="col-span-2 col-start-2 lg:col-span-1 lg:col-start-1">
          <h2
            className="text-5xl leading-[1.125] tracking-tighter xl:text-[44px] lg:mt-5 lg:text-[40px] md:text-[32px]"
            id="realtime-reactive-heading"
          >
            {content.reactive.title}.{' '}
            <span className="text-gray-new-50">{content.reactive.highlightedTitle}</span>
          </h2>
        </div>
        <div className="col-span-2 col-start-2 mt-[72px] lg:col-span-1 lg:col-start-1 lg:mt-12">
          <ReactiveDemo items={content.reactive.items} />
        </div>
        <div className="col-span-2 col-start-2 mt-14 border-t border-gray-new-20 pt-[31px] lg:col-span-1 lg:col-start-1 lg:mt-8">
          <div className="flex items-start justify-between gap-8 lg:flex-col lg:gap-6">
            <p className="pt-1.5 text-xl leading-normal tracking-extra-tight text-gray-new-85 lg:pt-0 md:text-lg">
              Works with
            </p>
            <ul className="flex w-136 max-w-full flex-wrap justify-end gap-3.5 lg:w-full">
              {content.reactive.stack.map((label) => (
                <li
                  className="flex h-10 grow items-center justify-center gap-2 border border-gray-new-20 px-3.5 font-mono text-[15px] leading-none font-medium whitespace-nowrap text-gray-new-70 uppercase md:h-9 md:px-3 md:text-xs"
                  key={label}
                >
                  <Image
                    className={cn(
                      'size-4 shrink-0 object-contain grayscale',
                      label === 'Managed Better Auth' && 'invert'
                    )}
                    src={STACK_ICONS[label]}
                    width={16}
                    height={16}
                    alt=""
                  />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Container>
  </section>
);

export { QueryBenefits, Setup, ReactiveApp, InsidePostgres };
