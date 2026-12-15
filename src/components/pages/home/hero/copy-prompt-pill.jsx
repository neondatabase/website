'use client';

import { render, toText } from '@copybook/core';
import PropTypes from 'prop-types';

import { agentSetup } from 'constants/agent-prompts.mjs';
import useCopyPrompt from 'hooks/use-copy-prompt';
import ClaudeMark from 'icons/docs/providers/claude.inline.svg';
import CursorMark from 'icons/docs/providers/cursor.inline.svg';
import OpenAiMark from 'icons/docs/providers/openai.inline.svg';
import { cn } from 'utils/cn';
import sendGtagEvent from 'utils/send-gtag-event';

// Defined in constants/agent-prompts.mjs, so the homepage copies the same text as the docs.
const PROMPT = toText(render(agentSetup));

// Overlapping vendor badges, alternating dark and light so each edge reads clearly. The
// dark badges get a hairline inner ring so they don't melt into the pill.
const DARK_BADGE = 'bg-gray-new-15 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]';
const BADGES = [
  { Mark: ClaudeMark, className: DARK_BADGE },
  { Mark: OpenAiMark, className: 'bg-white text-black-new' },
  { Mark: CursorMark, className: DARK_BADGE },
];

// Fades the prompt out where it meets the button instead of cutting it mid-glyph.
const TEXT_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
  WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
};

const CheckIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12l5 5L20 7" />
  </svg>
);

const CopyPromptPill = ({ className = null }) => {
  const { isCopied, copy } = useCopyPrompt(2000);

  const handleClick = () =>
    copy(PROMPT, () =>
      sendGtagEvent('Action Clicked', { text: 'Agent setup', tag_name: 'HomeHeroPrompt' })
    );

  return (
    <div
      className={cn(
        'flex h-16 w-full max-w-[730px] items-center gap-x-3.5 rounded-full border border-white/10 bg-gray-new-8/80 py-2 pr-2 pl-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md',
        'lg:h-14 lg:gap-x-3 sm:pl-2',
        className
      )}
    >
      <span className="flex shrink-0 items-center" aria-hidden="true">
        {BADGES.map(({ Mark, className: badgeClassName }, index) => (
          <span
            key={index}
            className={cn(
              'flex size-10 items-center justify-center rounded-full ring-2 ring-gray-new-8',
              'lg:size-9 sm:size-8',
              index > 0 && '-ml-3 sm:-ml-2.5',
              badgeClassName
            )}
          >
            <Mark className="size-[18px] lg:size-4 sm:size-3.5" />
          </span>
        ))}
      </span>

      <p
        className="min-w-0 flex-1 overflow-hidden font-mono text-[17px] leading-none tracking-tight whitespace-nowrap text-gray-new-80 select-all lg:text-[15px] sm:text-sm"
        style={TEXT_FADE_STYLE}
        title={PROMPT}
      >
        {PROMPT}
      </p>

      <button
        className={cn(
          'grid h-12 shrink-0 place-items-center rounded-full px-6 text-base leading-none font-medium tracking-extra-tight transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
          'lg:h-10 lg:px-5 lg:text-sm sm:px-4',
          isCopied ? 'bg-green-45 text-black' : 'bg-white text-black hover:bg-gray-new-80'
        )}
        type="button"
        data-test="home-copy-prompt"
        aria-label={isCopied ? 'Prompt copied' : 'Copy prompt'}
        aria-live="polite"
        onClick={handleClick}
      >
        {/* Both labels share one grid cell, so the button keeps the wider label's width
            and the prompt text doesn't shift when the label swaps. */}
        <span className={cn('col-start-1 row-start-1', isCopied && 'invisible')}>Copy prompt</span>
        <span
          className={cn(
            'col-start-1 row-start-1 flex items-center gap-x-1.5',
            !isCopied && 'invisible'
          )}
          aria-hidden={!isCopied}
        >
          <CheckIcon />
          Copied
        </span>
      </button>
    </div>
  );
};

CopyPromptPill.propTypes = {
  className: PropTypes.string,
};

export default CopyPromptPill;
