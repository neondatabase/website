import PropTypes from 'prop-types';

import { cn } from 'utils/cn';

const SectionHeading = ({ title, description = null, className = null }) => (
  <h2
    className={cn(
      'max-w-206 text-[2.75rem] leading-dense font-normal tracking-tighter text-pretty text-gray-new-50 xl:text-4xl lg:max-w-3xl lg:text-3xl md:text-[1.75rem]',
      className
    )}
  >
    <span className="text-white">{title}</span> {description}
  </h2>
);

SectionHeading.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.node,
  className: PropTypes.string,
};

export default SectionHeading;
