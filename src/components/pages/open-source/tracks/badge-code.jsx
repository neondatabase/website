'use client';

import PropTypes from 'prop-types';

import useCopyPrompt from 'hooks/use-copy-prompt';
import { cn } from 'utils/cn';
import sendGtagEvent from 'utils/send-gtag-event';

// Fades the code out where it meets the button instead of cutting it mid-glyph.
const TEXT_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
  WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
};

// A pill with the badge code and a copy button.
const BadgeCode = ({ title, code }) => {
  const { isCopied, copy } = useCopyPrompt(2000);

  const handleCopy = () =>
    copy(code, () =>
      sendGtagEvent('Button Clicked', {
        text: `Copy ${title} badge`,
        tag_name: 'Open Source Program Badge',
      })
    );

  return (
    <div className="flex h-14 w-full items-center gap-x-3.5 rounded-full border border-white/10 bg-black-pure/50 py-2 pr-2 pl-6 md:gap-x-2 md:pl-5">
      <code
        className="min-w-0 flex-1 overflow-hidden font-mono text-[15px] leading-normal tracking-tight whitespace-nowrap text-gray-new-80 md:text-sm"
        style={TEXT_FADE_STYLE}
      >
        {code.replace(/\s*\n\s*/g, '')}
      </code>
      <button
        className={cn(
          'grid h-10 shrink-0 cursor-pointer place-items-center rounded-full px-5 text-sm leading-none font-medium tracking-extra-tight transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
          isCopied ? 'bg-green-45 text-black' : 'bg-white text-black hover:bg-gray-new-80'
        )}
        type="button"
        aria-label={isCopied ? `${title} badge code copied` : `Copy the ${title} badge code`}
        aria-live="polite"
        onClick={handleCopy}
      >
        {/* Both labels share one grid cell, so the button keeps its width when they swap. */}
        <span className={cn('col-start-1 row-start-1', isCopied && 'invisible')}>Copy badge</span>
        <span
          className={cn('col-start-1 row-start-1', !isCopied && 'invisible')}
          aria-hidden={!isCopied}
        >
          Copied
        </span>
      </button>
    </div>
  );
};

BadgeCode.propTypes = {
  title: PropTypes.string.isRequired,
  code: PropTypes.string.isRequired,
};

export default BadgeCode;
