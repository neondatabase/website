import PropTypes from 'prop-types';
import { Children } from 'react';

import { cn } from 'utils/cn';

// Two stats or four stats sit in two columns, three stats in three.
const COLUMNS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

const StatGroup = ({ title, children }) => {
  const count = Children.toArray(children).filter(Boolean).length;

  return (
    <section className="stat-group not-prose my-10 border border-gray-new-20 md:my-8">
      {title && (
        <h3 className="border-b border-gray-new-20 px-6 py-4 font-mono text-sm leading-none font-medium tracking-normal text-gray-new-60 uppercase md:px-5">
          {title}
        </h3>
      )}
      <div
        className={cn(
          'grid gap-px bg-gray-new-20 sm:grid-cols-1',
          COLUMNS[count] ?? COLUMNS[2],
          '*:my-0! *:max-w-none *:bg-black-pure *:px-6 *:py-6 md:*:px-5',
          '[&_figcaption]:text-gray-new-60 [&_strong]:text-[40px] md:[&_strong]:text-4xl'
        )}
      >
        {children}
      </div>
    </section>
  );
};

StatGroup.propTypes = {
  title: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default StatGroup;
