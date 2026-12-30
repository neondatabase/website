'use client';

import PropTypes from 'prop-types';

import CheckIcon from 'components/shared/code-block-wrapper/images/check.inline.svg';
import CopyIcon from 'components/shared/code-block-wrapper/images/copy.inline.svg';
import { cn } from 'utils/cn';

import { JsonHighlightValue } from '../operation-shared';

function statusBadgeClass(entry) {
  if (entry.ok) {
    return 'border-green-52/40 bg-green-52/10 text-green-44 dark:text-green-52';
  }
  return 'border-[#E2301D]/40 bg-[#E2301D]/10 text-[#E2301D] dark:border-[#FF5645]/40 dark:text-[#FF5645]';
}

const PlaygroundResponsePanel = ({
  activeResponse,
  history,
  onSelectHistory,
  onClearHistory,
  copy,
  copiedId,
}) => {
  if (!activeResponse) {
    return (
      <div className="p-4 text-sm text-gray-new-50 dark:text-gray-new-60">
        Click <strong>Send Request</strong> in the Try It toolbar above to execute this endpoint and
        inspect the live response here.
      </div>
    );
  }

  const headerEntries = Object.entries(activeResponse.headers ?? {});
  const bodyCopyText = activeResponse.isJson
    ? JSON.stringify(activeResponse.body, null, 2)
    : String(activeResponse.body ?? '');

  return (
    <div className="divide-y divide-gray-new-90 dark:divide-gray-new-20">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-new-98 px-4 py-2.5 dark:bg-gray-new-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              'rounded border px-2 py-0.5 font-mono text-xs font-semibold',
              statusBadgeClass(activeResponse)
            )}
          >
            {activeResponse.status > 0
              ? `${activeResponse.status}${activeResponse.statusText ? ` ${activeResponse.statusText}` : ''}`
              : 'Network / CORS Error'}
          </span>
          <span className="font-mono text-xs text-gray-new-40 dark:text-gray-new-60">
            {activeResponse.durationMs} ms
          </span>
          <span className="max-w-[360px] truncate font-mono text-xs text-gray-new-50 dark:text-gray-new-70">
            {activeResponse.method} {activeResponse.url}
          </span>
        </div>

        {activeResponse.status > 0 && (
          <button
            type="button"
            onClick={() => copy('live-resp', bodyCopyText)}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 border border-gray-new-80 bg-white px-2 py-1 text-xs text-gray-new-40 transition-colors hover:text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-60 dark:hover:text-white',
              copiedId === 'live-resp' && 'border-green-45/40 text-[#00B87B] dark:text-green-45'
            )}
            aria-label={copiedId === 'live-resp' ? 'Copied response' : 'Copy response'}
          >
            {copiedId === 'live-resp' ? (
              <CheckIcon className="h-3.5 w-3.5 text-current" />
            ) : (
              <CopyIcon className="h-3.5 w-3.5 text-current" />
            )}
            <span>{copiedId === 'live-resp' ? 'Copied' : 'Copy'}</span>
          </button>
        )}
      </div>

      {headerEntries.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 font-mono text-xs text-gray-new-40 dark:text-gray-new-60">
          {headerEntries.map(([name, val]) => (
            <span key={name}>
              <strong className="font-medium text-black-pure dark:text-white">{name}:</strong> {val}
            </span>
          ))}
        </div>
      )}

      {activeResponse.networkError ? (
        <div className="space-y-3 p-4 text-sm text-gray-new-30 dark:text-gray-new-80">
          <p className="font-medium text-[#E2301D] dark:text-[#FF5645]">
            {activeResponse.networkError}
          </p>
          <p className="text-xs leading-relaxed text-gray-new-40 dark:text-gray-new-60">
            Browser requests to <code className="font-mono">console.neon.tech</code> can be blocked
            by CORS or network policies. You can copy the live{' '}
            <code className="font-mono">curl</code> command below and run it directly in your
            terminal.
          </p>
          <button
            type="button"
            onClick={() => copy('live-curl-fallback', activeResponse.curl)}
            className="cursor-pointer border border-gray-new-80 bg-white px-3 py-1.5 text-xs font-medium text-black-pure hover:border-green-45 dark:border-gray-new-20 dark:bg-black-pure dark:text-white"
          >
            {copiedId === 'live-curl-fallback' ? 'Copied curl!' : 'Copy curl command'}
          </button>
        </div>
      ) : (
        <pre className="max-h-[480px] overflow-auto bg-white p-4 font-mono text-sm leading-relaxed dark:bg-black-pure">
          {activeResponse.isJson ? (
            <JsonHighlightValue value={activeResponse.body} indent={0} />
          ) : (
            <span>{bodyCopyText || '(empty response body)'}</span>
          )}
        </pre>
      )}

      {history.length > 1 && (
        <div className="bg-gray-new-98 px-4 py-2.5 dark:bg-gray-new-8">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-tight text-gray-new-40 dark:text-gray-new-60">
              Session history ({history.length})
            </span>
            <button
              type="button"
              onClick={onClearHistory}
              className="cursor-pointer text-[11px] text-gray-new-50 underline hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {history.map((item) => {
              const isSelected = item.id === activeResponse.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHistory(item)}
                  className={cn(
                    'cursor-pointer border px-2 py-0.5 font-mono text-[11px] transition-colors',
                    isSelected
                      ? 'border-green-45 bg-green-45/10 text-black-pure dark:text-white'
                      : 'border-gray-new-80 bg-white text-gray-new-40 hover:text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-60 dark:hover:text-white'
                  )}
                >
                  {item.status || 'ERR'} · {item.durationMs}ms
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

PlaygroundResponsePanel.propTypes = {
  activeResponse: PropTypes.shape({
    id: PropTypes.string.isRequired,
    method: PropTypes.string.isRequired,
    url: PropTypes.string.isRequired,
    status: PropTypes.number.isRequired,
    statusText: PropTypes.string,
    ok: PropTypes.bool.isRequired,
    durationMs: PropTypes.number.isRequired,
    headers: PropTypes.object,
    body: PropTypes.any,
    isJson: PropTypes.bool,
    networkError: PropTypes.string,
    curl: PropTypes.string,
  }),
  history: PropTypes.array.isRequired,
  onSelectHistory: PropTypes.func.isRequired,
  onClearHistory: PropTypes.func.isRequired,
  copy: PropTypes.func.isRequired,
  copiedId: PropTypes.string,
};

export default PlaygroundResponsePanel;
