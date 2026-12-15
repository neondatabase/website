'use client';

import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

import scenarios from 'components/pages/pricing/backend-scenarios/data/scenarios';
import useClickOutside from 'hooks/use-click-outside';
import ChevronIcon from 'icons/chevron-down.inline.svg';
import { cn } from 'utils/cn';

const SIZE_IDS = ['small', 'medium', 'large', 'xlarge', '2xlarge'];

const toSizes = (planId) =>
  scenarios
    .map((scenario, index) => ({ ...scenario, id: SIZE_IDS[index], plan: scenario[planId] }))
    .filter(({ plan }) => plan)
    .map(({ id, name, load, cu, storage, plan }) => ({
      id,
      label: name,
      load,
      cu,
      storage,
      total: plan.total,
    }));

export const LAUNCH_RESOURCE_SIZES = toSizes('launch');

export const SCALE_RESOURCE_SIZES = toSizes('scale');

const getLoadType = (cuHours) => {
  if (cuHours < 187.5) return 'Intermittent load';
  if (cuHours < 375) return 'Low load';
  if (cuHours <= 750) return 'Medium load';
  if (cuHours <= 3000) return 'High load';
  return 'XL load';
};

const ResourceSizeSelect = ({ value, onChange, sizes = LAUNCH_RESOURCE_SIZES }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedOption = sizes?.find((size) => size.id === value) || sizes?.[1] || sizes?.[0];

  useClickOutside([containerRef], () => setIsOpen(false));

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelect = (optionId) => {
    onChange(optionId);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex flex-nowrap items-center gap-1.5 text-[15px] leading-snug text-gray-new-60">
        <span className="shrink-0 tracking-extra-tight whitespace-nowrap">Based on:</span>
        <button
          type="button"
          className="flex flex-1 items-center justify-between truncate border border-gray-new-30 bg-gray-new-8 py-1 pr-1 pl-2.5 text-left tracking-extra-tight text-gray-new-80 transition-colors hover:bg-gray-new-15 focus-visible:bg-gray-new-15 focus-visible:outline-hidden"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span className="truncate whitespace-nowrap text-gray-new-80">
            {selectedOption.label ||
              `${getLoadType(selectedOption.cu)}, ${selectedOption.storage} GB`}
          </span>
          <ChevronIcon
            className={cn(
              'size-[15px] shrink-0 text-white opacity-60 transition-transform duration-200',
              isOpen && 'rotate-180'
            )}
            aria-hidden
          />
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-[calc(100%-1px)] left-0 z-20 w-full border border-gray-new-30 bg-gray-new-8">
          <ul className="flex flex-col" role="listbox">
            {sizes.map((option) => {
              const isSelected = option.id === value;
              const loadType = option.load || getLoadType(option.cu);

              return (
                <li
                  className="border-x-0 border-t-0 border-b border-gray-new-30 bg-gray-new-8 text-gray-new-80 transition-colors last:border-b-0 hover:bg-gray-new-15"
                  key={option.id}
                >
                  <button
                    type="button"
                    className="w-full px-3.5 py-2 text-left text-[15px] leading-snug tracking-extra-tight transition-colors"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(option.id)}
                  >
                    {option.label ? (
                      <>
                        {option.label}
                        <span className="block text-[13px] text-gray-new-50">
                          {loadType} · ${option.total}/mo
                        </span>
                      </>
                    ) : (
                      `${loadType} / ${option.storage} GB Storage`
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

ResourceSizeSelect.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  sizes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      cu: PropTypes.number.isRequired,
      storage: PropTypes.number.isRequired,
    })
  ),
};

export default ResourceSizeSelect;
