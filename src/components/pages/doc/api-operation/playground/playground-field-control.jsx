'use client';

import PropTypes from 'prop-types';
import { useId } from 'react';

import { cn } from 'utils/cn';

const inputBaseClass =
  'w-full border border-gray-new-80 bg-white px-2.5 py-1.5 font-mono text-xs text-black-pure placeholder:text-gray-new-50 focus:border-green-45 focus:outline-none dark:border-gray-new-20 dark:bg-black-pure dark:text-white dark:placeholder:text-gray-new-60';

const PlaygroundFieldControl = ({
  name,
  type = 'string',
  required = false,
  enumValues = null,
  placeholder = '',
  min,
  max,
  value = '',
  included = false,
  error = null,
  showError = false,
  onChange,
  onToggleIncluded,
}) => {
  const inputId = useId();
  const isIncluded = required || included;
  const isJsonField = type === 'array' || type === 'object';
  const resolvedPlaceholder =
    placeholder ||
    (type === 'integer' || type === 'number'
      ? '0'
      : type === 'array'
        ? '[]'
        : type === 'object'
          ? '{}'
          : `Enter ${name}`);

  return (
    <div className="mt-3 border border-gray-new-80 bg-gray-new-98 p-2.5 dark:border-gray-new-20 dark:bg-gray-new-8">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-[11px] font-medium tracking-tight text-gray-new-40 dark:text-gray-new-60"
        >
          {required ? 'Required value' : 'Include in request'}
        </label>
        {!required && (
          <input
            type="checkbox"
            aria-label={`Include ${name}`}
            checked={isIncluded}
            onChange={(e) => onToggleIncluded(e.target.checked)}
            className="size-3.5 cursor-pointer accent-green-45"
          />
        )}
      </div>

      {enumValues?.length > 0 ? (
        <select
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={!isIncluded}
          className={cn(inputBaseClass, !isIncluded && 'opacity-50')}
        >
          {!required && <option value="">— unset —</option>}
          {enumValues.map((optionVal) => (
            <option key={String(optionVal)} value={String(optionVal)}>
              {String(optionVal)}
            </option>
          ))}
        </select>
      ) : type === 'boolean' ? (
        <select
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={!isIncluded}
          className={cn(inputBaseClass, !isIncluded && 'opacity-50')}
        >
          {!required && <option value="">— unset —</option>}
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      ) : isJsonField ? (
        <textarea
          id={inputId}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={resolvedPlaceholder}
          spellCheck={false}
          className={cn(inputBaseClass, 'resize-y leading-relaxed')}
        />
      ) : (
        <input
          id={inputId}
          type={type === 'integer' || type === 'number' ? 'number' : 'text'}
          min={min}
          max={max}
          step={type === 'integer' ? 1 : 'any'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={resolvedPlaceholder}
          spellCheck={false}
          className={inputBaseClass}
        />
      )}

      {showError && error && (
        <p
          role="alert"
          className="mt-1.5 text-[11px] font-medium text-[#E2301D] dark:text-[#FF5645]"
        >
          {error}
        </p>
      )}
    </div>
  );
};

PlaygroundFieldControl.propTypes = {
  name: PropTypes.string.isRequired,
  type: PropTypes.string,
  required: PropTypes.bool,
  enumValues: PropTypes.array,
  placeholder: PropTypes.string,
  min: PropTypes.number,
  max: PropTypes.number,
  value: PropTypes.string,
  included: PropTypes.bool,
  error: PropTypes.string,
  showError: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  onToggleIncluded: PropTypes.func.isRequired,
};

export default PlaygroundFieldControl;
