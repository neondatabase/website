'use client';

import PropTypes from 'prop-types';
import { useState } from 'react';

import { isMutatingMethod } from 'utils/api-ref-playground.mjs';
import { cn } from 'utils/cn';

const PlaygroundToolbar = ({
  mode,
  onModeChange,
  method,
  apiKey,
  onApiKeyChange,
  isDirty,
  onReset,
  isExecuting,
  validationErrorCount,
  onSendRequest,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [confirmMutating, setConfirmMutating] = useState(false);
  const isPlayground = mode === 'playground';
  const mutating = isMutatingMethod(method);

  const handleSendClick = () => {
    if (mutating && !confirmMutating) {
      setConfirmMutating(true);
      return;
    }
    setConfirmMutating(false);
    onSendRequest();
  };

  return (
    <div
      className="mt-6 border border-gray-new-80 bg-gray-new-98 p-3.5 dark:border-gray-new-20 dark:bg-gray-new-8"
      data-testid="api-playground-toolbar"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            role="group"
            aria-label="API documentation mode"
            className="inline-flex border border-gray-new-80 bg-white p-0.5 dark:border-gray-new-20 dark:bg-black-pure"
          >
            <button
              type="button"
              onClick={() => {
                setConfirmMutating(false);
                onModeChange('docs');
              }}
              aria-pressed={!isPlayground}
              className={cn(
                'cursor-pointer px-3 py-1.5 text-xs font-medium tracking-tight transition-colors',
                !isPlayground
                  ? 'bg-black-pure text-white dark:bg-white dark:text-black-pure'
                  : 'text-gray-new-40 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white'
              )}
            >
              Docs
            </button>
            <button
              type="button"
              onClick={() => onModeChange('playground')}
              aria-pressed={isPlayground}
              className={cn(
                'cursor-pointer px-3 py-1.5 text-xs font-medium tracking-tight transition-colors',
                isPlayground
                  ? 'bg-green-45 text-black-pure'
                  : 'text-gray-new-40 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white'
              )}
            >
              Try It
            </button>
          </div>

          <span className="text-xs text-gray-new-40 dark:text-gray-new-60">
            {isPlayground
              ? 'Edit fields below to update snippets live and test requests.'
              : 'Switch to Try It to edit parameters, body fields, and test requests.'}
          </span>
        </div>

        {isPlayground && isDirty && (
          <button
            type="button"
            onClick={() => {
              setConfirmMutating(false);
              onReset();
            }}
            className="cursor-pointer border border-gray-new-80 bg-white px-2.5 py-1 text-xs font-medium text-gray-new-30 transition-colors hover:border-gray-new-60 hover:text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-70 dark:hover:border-gray-new-40 dark:hover:text-white"
          >
            Reset to example
          </button>
        )}
      </div>

      {isPlayground && (
        <div className="mt-3.5 border-t border-gray-new-80 pt-3.5 dark:border-gray-new-20">
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="playground-api-key" className="sr-only">
              Neon API key
            </label>
            <div className="relative flex min-w-[240px] flex-1 items-center">
              <input
                id="playground-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => onApiKeyChange(e.target.value)}
                placeholder="Paste Neon API key (kept in memory only)"
                autoComplete="off"
                spellCheck={false}
                className="w-full border border-gray-new-80 bg-white py-1.5 pr-16 pl-3 font-mono text-xs text-black-pure placeholder:text-gray-new-50 focus:border-green-45 focus:outline-none dark:border-gray-new-20 dark:bg-black-pure dark:text-white dark:placeholder:text-gray-new-60"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2 cursor-pointer px-1.5 py-0.5 text-[11px] font-medium text-gray-new-40 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>

            <button
              type="button"
              disabled={isExecuting}
              onClick={handleSendClick}
              className={cn(
                'cursor-pointer px-4 py-1.5 text-xs font-semibold tracking-tight transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                confirmMutating
                  ? 'bg-[#E2301D] text-white hover:bg-[#c82817]'
                  : 'bg-green-45 text-black-pure hover:bg-green-52'
              )}
            >
              {isExecuting
                ? 'Sending...'
                : confirmMutating
                  ? `Confirm ${method.toUpperCase()} request`
                  : 'Send Request'}
            </button>

            {confirmMutating && (
              <button
                type="button"
                onClick={() => setConfirmMutating(false)}
                className="cursor-pointer border border-gray-new-80 bg-white px-2.5 py-1.5 text-xs text-gray-new-40 hover:text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-60 dark:hover:text-white"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-new-50 dark:text-gray-new-60">
            <span>
              Sent directly from your browser to{' '}
              <code className="font-mono">console.neon.tech/api/v2</code>. Keys are never saved or
              proxied.
            </span>
            {validationErrorCount > 0 && (
              <span className="font-medium text-[#E2301D] dark:text-[#FF5645]">
                {validationErrorCount} field{validationErrorCount === 1 ? '' : 's'} need attention
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

PlaygroundToolbar.propTypes = {
  mode: PropTypes.oneOf(['docs', 'playground']).isRequired,
  onModeChange: PropTypes.func.isRequired,
  method: PropTypes.string.isRequired,
  apiKey: PropTypes.string.isRequired,
  onApiKeyChange: PropTypes.func.isRequired,
  isDirty: PropTypes.bool.isRequired,
  onReset: PropTypes.func.isRequired,
  isExecuting: PropTypes.bool.isRequired,
  validationErrorCount: PropTypes.number.isRequired,
  onSendRequest: PropTypes.func.isRequired,
};

export default PlaygroundToolbar;
