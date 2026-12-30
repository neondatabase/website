'use client';

import PropTypes from 'prop-types';
import { useId, useMemo, useState } from 'react';

import CheckIcon from 'components/shared/code-block-wrapper/images/check.inline.svg';
import CopyIcon from 'components/shared/code-block-wrapper/images/copy.inline.svg';
import useCopyToClipboard from 'hooks/use-copy-to-clipboard';
import {
  buildCliCommandString,
  buildInitialCliState,
  validateCliState,
} from 'utils/cli-command-builder.mjs';
import { cn } from 'utils/cn';

const inputClassName =
  'w-full border border-gray-new-80 bg-white px-2.5 py-1.5 font-mono text-xs text-black-pure placeholder:text-gray-new-50 focus:border-green-45 focus:outline-none dark:border-gray-new-20 dark:bg-black-pure dark:text-white dark:placeholder:text-gray-new-60';

function OptionRow({ opt, value, included, error, onChange, onToggleIncluded }) {
  const fieldId = useId();
  const isIncluded = opt.required || included;

  return (
    <div className="border-b border-gray-new-90 py-3 last:border-b-0 dark:border-gray-new-20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {!opt.required && (
              <input
                type="checkbox"
                aria-label={`Include --${opt.name}`}
                checked={isIncluded}
                onChange={(e) => onToggleIncluded(opt.name, e.target.checked)}
                className="size-3.5 cursor-pointer accent-green-45"
              />
            )}
            <label
              htmlFor={fieldId}
              className="font-mono text-xs font-semibold text-black-pure dark:text-white"
            >
              --{opt.name}
            </label>
            {opt.alias && (
              <span className="rounded border border-gray-new-80 px-1 py-0.5 font-mono text-[11px] text-gray-new-50 dark:border-gray-new-20 dark:text-gray-new-60">
                -{opt.alias}
              </span>
            )}
            <span className="rounded border border-gray-new-80 bg-gray-new-98 px-1 py-0.5 font-mono text-[11px] text-gray-new-40 dark:border-gray-new-20 dark:bg-gray-new-8 dark:text-gray-new-70">
              {opt.type}
            </span>
            {opt.required && (
              <span className="rounded border border-green-52/40 bg-green-52/10 px-1 py-0.5 font-mono text-[11px] text-green-44 dark:text-green-52">
                required
              </span>
            )}
          </div>
          {opt.describe && (
            <p className="mt-1 text-xs leading-relaxed text-gray-new-40 dark:text-gray-new-60">
              {opt.describe}
            </p>
          )}
        </div>

        <div className="w-56 shrink-0 sm:w-full">
          {opt.choices?.length > 0 ? (
            <select
              id={fieldId}
              value={value}
              onChange={(e) => onChange(opt.name, e.target.value)}
              className={inputClassName}
            >
              {!opt.required && <option value="">— select —</option>}
              {opt.choices.map((choice) => (
                <option key={choice} value={choice}>
                  {choice}
                </option>
              ))}
            </select>
          ) : opt.type === 'boolean' ? (
            <select
              id={fieldId}
              value={value}
              onChange={(e) => onChange(opt.name, e.target.value)}
              className={inputClassName}
            >
              <option value="true">true (--{opt.name})</option>
              <option value="false">
                false ({opt.default === true ? `--no-${opt.name}` : `--${opt.name} false`})
              </option>
            </select>
          ) : (
            <input
              id={fieldId}
              type={opt.type === 'number' ? 'number' : 'text'}
              value={value}
              onChange={(e) => onChange(opt.name, e.target.value)}
              placeholder={opt.defaultText || `Enter ${opt.name}`}
              spellCheck={false}
              className={inputClassName}
            />
          )}
          {error && (
            <p
              role="alert"
              className="mt-1 text-[11px] font-medium text-[#E2301D] dark:text-[#FF5645]"
            >
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

OptionRow.propTypes = {
  opt: PropTypes.shape({
    name: PropTypes.string.isRequired,
    alias: PropTypes.string,
    type: PropTypes.string.isRequired,
    describe: PropTypes.string,
    required: PropTypes.bool,
    default: PropTypes.any,
    defaultText: PropTypes.string,
    choices: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  value: PropTypes.string.isRequired,
  included: PropTypes.bool.isRequired,
  error: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  onToggleIncluded: PropTypes.func.isRequired,
};

const CliCommandBuilder = ({ spec }) => {
  const [open, setOpen] = useState(false);
  const [showGlobal, setShowGlobal] = useState(false);
  const [state, setState] = useState(() => buildInitialCliState(spec));
  const { isCopied, handleCopy } = useCopyToClipboard(1800);
  const panelId = useId();

  const commandString = useMemo(() => buildCliCommandString(spec, state), [spec, state]);
  const validationErrors = useMemo(() => validateCliState(spec, state), [spec, state]);
  const errorCount = Object.keys(validationErrors).length;

  const isDirty = useMemo(() => {
    const initial = buildInitialCliState(spec);
    if (state.binary !== initial.binary || state.multiline !== initial.multiline) return true;
    if (state.includedOptions.size !== initial.includedOptions.size) return true;
    for (const key of state.includedOptions) {
      if (!initial.includedOptions.has(key)) return true;
    }
    for (const [k, v] of Object.entries(state.positionalValues)) {
      if (initial.positionalValues[k] !== v) return true;
    }
    for (const [k, v] of Object.entries(state.optionValues)) {
      if (initial.optionValues[k] !== v) return true;
    }
    return false;
  }, [spec, state]);

  const handlePositionalChange = (name, val) => {
    setState((prev) => ({
      ...prev,
      positionalValues: { ...prev.positionalValues, [name]: val },
    }));
  };

  const handleOptionChange = (name, val) => {
    setState((prev) => {
      const nextIncluded = new Set(prev.includedOptions);
      if (String(val).trim() !== '') nextIncluded.add(name);
      return {
        ...prev,
        optionValues: { ...prev.optionValues, [name]: val },
        includedOptions: nextIncluded,
      };
    });
  };

  const handleToggleOption = (name, checked) => {
    setState((prev) => {
      const nextIncluded = new Set(prev.includedOptions);
      if (checked) nextIncluded.add(name);
      else nextIncluded.delete(name);
      return { ...prev, includedOptions: nextIncluded };
    });
  };

  const handleReset = () => {
    setState(buildInitialCliState(spec));
  };

  return (
    <div className="not-prose mt-3 mb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={panelId}
          className={cn(
            'cursor-pointer border px-3 py-1.5 text-xs font-medium tracking-tight transition-colors',
            open
              ? 'border-green-45 bg-green-45 text-black-pure'
              : 'border-gray-new-80 bg-gray-new-98 text-black-pure hover:border-gray-new-60 dark:border-gray-new-20 dark:bg-gray-new-8 dark:text-white dark:hover:border-gray-new-40'
          )}
        >
          {open ? 'Hide command builder' : 'Build command'}
        </button>
      </div>

      {open && (
        <div
          id={panelId}
          className="mt-3 border border-gray-new-80 bg-white dark:border-gray-new-20 dark:bg-black-pure"
        >
          {/* Preview header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-new-80 bg-gray-new-98 px-3.5 py-2.5 dark:border-gray-new-20 dark:bg-gray-new-8">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="CLI binary"
                className="inline-flex border border-gray-new-80 bg-white p-0.5 dark:border-gray-new-20 dark:bg-black-pure"
              >
                {['neon', 'npx neonctl'].map((bin) => (
                  <button
                    key={bin}
                    type="button"
                    aria-pressed={state.binary === bin}
                    onClick={() => setState((prev) => ({ ...prev, binary: bin }))}
                    className={cn(
                      'cursor-pointer px-2 py-1 font-mono text-[11px] font-medium transition-colors',
                      state.binary === bin
                        ? 'bg-black-pure text-white dark:bg-white dark:text-black-pure'
                        : 'text-gray-new-40 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white'
                    )}
                  >
                    {bin}
                  </button>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-gray-new-40 dark:text-gray-new-60">
                <input
                  type="checkbox"
                  checked={state.multiline}
                  onChange={(e) => setState((prev) => ({ ...prev, multiline: e.target.checked }))}
                  className="size-3.5 accent-green-45"
                />
                <span>Multi-line</span>
              </label>

              {errorCount > 0 && (
                <span className="text-[11px] font-medium text-[#E2301D] dark:text-[#FF5645]">
                  {errorCount} required field{errorCount === 1 ? '' : 's'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isDirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="cursor-pointer border border-gray-new-80 bg-white px-2 py-1 text-xs text-gray-new-40 hover:text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-60 dark:hover:text-white"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopy(commandString)}
                aria-label={isCopied ? 'Copied command' : 'Copy command'}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 border border-gray-new-80 bg-white px-2.5 py-1 text-xs font-medium text-black-pure transition-colors hover:border-green-45 dark:border-gray-new-20 dark:bg-black-pure dark:text-white',
                  isCopied && 'border-green-45 text-[#00B87B] dark:text-green-45'
                )}
              >
                {isCopied ? (
                  <CheckIcon className="h-3.5 w-3.5 text-current" />
                ) : (
                  <CopyIcon className="h-3.5 w-3.5 text-current" />
                )}
                <span>{isCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Live command output */}
          <pre
            data-testid="cli-builder-output"
            className="overflow-x-auto border-b border-gray-new-80 bg-white p-3.5 font-mono text-xs leading-relaxed text-black-pure dark:border-gray-new-20 dark:bg-black-pure dark:text-gray-new-90"
          >
            <code>{commandString}</code>
          </pre>

          {/* Positional arguments */}
          {spec.positionals.length > 0 && (
            <div className="border-b border-gray-new-80 px-3.5 py-3 dark:border-gray-new-20">
              <h4 className="mb-2 text-xs font-semibold tracking-tight text-black-pure dark:text-white">
                Positional arguments
              </h4>
              <div className="space-y-3">
                {spec.positionals.map((pos) => (
                  <div key={pos.name} className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-black-pure dark:text-white">
                          &lt;{pos.name}&gt;
                        </span>
                        {pos.required && (
                          <span className="rounded border border-green-52/40 bg-green-52/10 px-1 py-0.5 font-mono text-[11px] text-green-44 dark:text-green-52">
                            required
                          </span>
                        )}
                      </div>
                      {pos.describe && (
                        <p className="mt-1 text-xs text-gray-new-40 dark:text-gray-new-60">
                          {pos.describe}
                        </p>
                      )}
                    </div>
                    <div className="w-56 shrink-0 sm:w-full">
                      <input
                        type="text"
                        aria-label={`Positional ${pos.name}`}
                        value={state.positionalValues[pos.name] ?? ''}
                        onChange={(e) => handlePositionalChange(pos.name, e.target.value)}
                        placeholder={`Enter ${pos.name}`}
                        spellCheck={false}
                        className={inputClassName}
                      />
                      {validationErrors[`pos:${pos.name}`] && (
                        <p
                          role="alert"
                          className="mt-1 text-[11px] font-medium text-[#E2301D] dark:text-[#FF5645]"
                        >
                          {validationErrors[`pos:${pos.name}`]}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Command options */}
          {spec.options.length > 0 && (
            <div className="px-3.5 py-2">
              <h4 className="pt-1 text-xs font-semibold tracking-tight text-black-pure dark:text-white">
                Command options
              </h4>
              {spec.options.map((opt) => (
                <OptionRow
                  key={opt.name}
                  opt={opt}
                  value={state.optionValues[opt.name] ?? ''}
                  included={state.includedOptions.has(opt.name)}
                  error={validationErrors[`opt:${opt.name}`] ?? null}
                  onChange={handleOptionChange}
                  onToggleIncluded={handleToggleOption}
                />
              ))}
            </div>
          )}

          {/* Global options */}
          {spec.globalOptions.length > 0 && (
            <div className="border-t border-gray-new-80 px-3.5 py-2.5 dark:border-gray-new-20">
              <button
                type="button"
                onClick={() => setShowGlobal((prev) => !prev)}
                className="cursor-pointer text-xs font-medium text-gray-new-40 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
              >
                {showGlobal
                  ? '− Hide global options'
                  : '+ Global options (--output, --api-key, ...)'}
              </button>
              {showGlobal && (
                <div className="mt-2">
                  {spec.globalOptions.map((opt) => (
                    <OptionRow
                      key={opt.name}
                      opt={opt}
                      value={state.optionValues[opt.name] ?? ''}
                      included={state.includedOptions.has(opt.name)}
                      error={validationErrors[`opt:${opt.name}`] ?? null}
                      onChange={handleOptionChange}
                      onToggleIncluded={handleToggleOption}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

CliCommandBuilder.propTypes = {
  spec: PropTypes.shape({
    command: PropTypes.string.isRequired,
    describe: PropTypes.string,
    positionals: PropTypes.array.isRequired,
    options: PropTypes.array.isRequired,
    globalOptions: PropTypes.array.isRequired,
  }).isRequired,
};

export default CliCommandBuilder;
