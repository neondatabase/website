'use client';

import { parseAsString, useQueryState } from 'nuqs';
import PropTypes from 'prop-types';
import { useMemo } from 'react';

import ExampleCard, { examplePropType } from 'components/pages/examples/example-card';
import { EXAMPLE_SERVICES } from 'constants/examples';
import { cn } from 'utils/cn';

const ALL_FILTER = 'all';

const FilterButton = ({ label, count, isActive, onClick }) => (
  <button
    type="button"
    aria-pressed={isActive}
    className={cn(
      'flex items-center gap-2.5 py-2 font-mono text-sm leading-snug tracking-tight uppercase transition-colors hover:text-white',
      isActive ? 'text-white' : 'text-gray-new-60'
    )}
    onClick={onClick}
  >
    {label}
    <span
      className={cn('tabular-nums', isActive ? 'text-green-45' : 'text-gray-new-50')}
      aria-hidden
    >
      {count}
    </span>
    <span className="sr-only">
      , {count} example{count === 1 ? '' : 's'}
    </span>
  </button>
);

FilterButton.propTypes = {
  label: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  isActive: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
};

const Catalog = ({ examples }) => {
  const [service, setService] = useQueryState('service', parseAsString.withDefault(ALL_FILTER));

  const filters = useMemo(
    () => [
      { id: ALL_FILTER, label: 'All', count: examples.length },
      ...Object.entries(EXAMPLE_SERVICES).map(([id, { label }]) => ({
        id,
        label,
        count: examples.filter((example) => example.services.includes(id)).length,
      })),
    ],
    [examples]
  );

  const activeService = filters.some((filter) => filter.id === service) ? service : ALL_FILTER;
  const items =
    activeService === ALL_FILTER
      ? examples
      : examples.filter((example) => example.services.includes(activeService));

  return (
    <>
      <nav
        className="flex flex-wrap gap-x-7 gap-y-1 border-b border-gray-new-20 pb-3 md:gap-x-5"
        aria-label="Filter examples by Neon service"
      >
        {filters
          .filter((filter) => filter.count > 0)
          .map((filter) => (
            <FilterButton
              key={filter.id}
              label={filter.label}
              count={filter.count}
              isActive={filter.id === activeService}
              onClick={() => setService(filter.id === ALL_FILTER ? null : filter.id)}
            />
          ))}
      </nav>
      <h2 className="sr-only">Examples</h2>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        Showing {items.length} of {examples.length} examples.
      </p>
      <ul className="mt-10 grid grid-cols-3 gap-5 lt:grid-cols-2 md:mt-8 sm:grid-cols-1">
        {items.map((example, index) => (
          <ExampleCard key={example.slug} example={example} eager={index < 3} />
        ))}
      </ul>
    </>
  );
};

Catalog.propTypes = {
  examples: PropTypes.arrayOf(examplePropType).isRequired,
};

export default Catalog;
