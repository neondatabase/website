import { readFile } from 'node:fs/promises';
import path from 'node:path';

import parse from 'html-react-parser';
import PropTypes from 'prop-types';

import CodeBlockWrapper from 'components/shared/code-block-wrapper';
import Container from 'components/shared/container';
import Link from 'components/shared/link';
import highlight from 'lib/shiki';
import { cn } from 'utils/cn';

// Reads the same prompt file the product docs embed, so the page and the docs can't drift.
const AgentSetup = async ({ className, id, title, description, prompt, quickstart }) => {
  const code = (await readFile(path.join(process.cwd(), prompt.src), 'utf8')).trim();
  const highlightedCode = await highlight(code, 'text');

  return (
    <section
      className={cn('py-20 safe-paddings text-white lg:py-16 md:py-10', className)}
      id={id}
      aria-labelledby={`${id}-heading`}
    >
      <Container size="1344">
        <h2
          className="max-w-256 text-[3.25rem] leading-dense tracking-tighter xl:text-[2.75rem] lg:text-4xl md:text-[2rem]"
          id={`${id}-heading`}
        >
          {title}
        </h2>
        <p className="mt-6 max-w-200 text-xl leading-normal tracking-extra-tight text-gray-new-60 lg:text-lg md:text-base">
          {description}
        </p>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-8 border border-gray-new-20 bg-gray-new-8 px-8 py-6 lg:grid-cols-1 lg:gap-5 md:px-5">
          <div>
            <p className="text-lg font-medium tracking-extra-tight text-gray-new-98">
              {prompt.title}
            </p>
            <p className="mt-2 text-sm tracking-extra-tight text-pretty text-gray-new-60">
              {prompt.description}
            </p>
            <Link
              className="mt-5 text-sm tracking-extra-tight text-white hover:text-green-45"
              to={quickstart.url}
              withArrow
            >
              {quickstart.label}
            </Link>
          </div>
          <CodeBlockWrapper
            className={cn(
              'relative flex w-full min-w-0 flex-col border border-gray-new-20 bg-[#0c0d0d] [--shiki-foreground:#fff]',
              '[&_code]:[font-family:inherit] [&_pre]:m-0 [&_pre]:max-h-56 [&_pre]:min-w-full [&_pre]:overflow-y-auto [&_pre]:px-4 [&_pre]:py-5 [&_pre]:font-mono [&_pre]:text-[15px] [&_pre]:[line-height:1.6] [&_pre]:tracking-tighter md:[&_pre]:px-2.5 md:[&_pre]:text-[13px] [&_pre_[data-line]]:wrap-anywhere [&_pre_[data-line]]:whitespace-pre-wrap'
            )}
            copyCode={code}
            copyButtonClassName="visible top-1.5 right-3 opacity-100"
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
              Agent prompt
            </figcaption>
            {parse(highlightedCode)}
          </CodeBlockWrapper>
        </div>
      </Container>
    </section>
  );
};

AgentSetup.propTypes = {
  className: PropTypes.string,
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  prompt: PropTypes.shape({
    src: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
  }).isRequired,
  quickstart: PropTypes.shape({
    label: PropTypes.string.isRequired,
    url: PropTypes.string.isRequired,
  }).isRequired,
};

export default AgentSetup;
