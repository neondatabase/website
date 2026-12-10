'use client';

import PropTypes from 'prop-types';
import { useState } from 'react';

import Link from 'components/shared/link';
import { cn } from 'utils/cn';

import ServiceIcon from '../registry/service-icon';

const COLLAPSED_FEATURE_COUNT = 4;

const FeatureLink = ({ feature, className, withIcon = false }) => {
  const content = (
    <>
      {withIcon && (
        // 20px slot, the same as the Built by logo, so names in both rows start at the same x.
        <span className="flex size-5 shrink-0 items-center justify-center">
          <ServiceIcon id={feature.id} className="size-4" />
        </span>
      )}
      {feature.label}
    </>
  );

  return feature.href ? (
    <Link className={cn('transition-colors duration-200', className)} to={feature.href}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
};

FeatureLink.propTypes = {
  feature: PropTypes.shape({
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    href: PropTypes.string,
  }).isRequired,
  className: PropTypes.string,
  withIcon: PropTypes.bool,
};

const BuiltWithList = ({ features }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const hiddenCount = Math.max(features.length - COLLAPSED_FEATURE_COUNT, 0);

  return (
    <>
      <ul className="flex flex-col gap-3">
        {features.map((feature, index) => (
          <li
            key={feature.id}
            className={cn(!isExpanded && index >= COLLAPSED_FEATURE_COUNT && 'hidden')}
          >
            <FeatureLink
              feature={feature}
              className="inline-flex items-start gap-2.5 text-gray-new-80 hover:text-white"
              withIcon
            />
            {feature.types.length > 0 && (
              // The tree line runs down from the centre of the 20px icon slot (left 9.5px), and the
              // text starts at 30px (slot + 10px gap), in line with the feature names above.
              <ul className="mt-0.5 flex flex-col" aria-label={`${feature.label} types`}>
                {feature.types.map((type) => (
                  <li
                    key={type.id}
                    className="relative py-1.5 pl-[30px] before:absolute before:top-0 before:left-[9.5px] before:h-full before:w-px before:bg-gray-new-30 after:absolute after:top-1/2 after:left-[9.5px] after:h-px after:w-3.5 after:bg-gray-new-30 last:before:h-1/2"
                  >
                    <FeatureLink feature={type} className="text-gray-new-80 hover:text-white" />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          aria-expanded={isExpanded}
          className="mt-3 w-fit font-mono text-xs leading-none tracking-tight text-gray-new-50 uppercase underline-offset-4 transition-colors hover:text-white hover:underline"
          onClick={() => setIsExpanded((value) => !value)}
        >
          {isExpanded ? 'Show less' : `Show ${hiddenCount} more`}
        </button>
      )}
    </>
  );
};

const featureLinkShape = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  href: PropTypes.string,
};

BuiltWithList.propTypes = {
  features: PropTypes.arrayOf(
    PropTypes.shape({
      ...featureLinkShape,
      types: PropTypes.arrayOf(PropTypes.shape(featureLinkShape)).isRequired,
    })
  ).isRequired,
};

export default BuiltWithList;
