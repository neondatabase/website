import PropTypes from 'prop-types';

import { cn } from 'utils/cn';
import { registryLanguageLabel, registryTemplateLanguage } from 'utils/function-registry';

// Same frame as the source label, without its colored marker, so the two read as one set.
const FunctionRegistryLanguageLabel = ({ template, className = null }) => (
  <span
    className={cn(
      'inline-flex shrink-0 items-center border border-[#303236] bg-white/[0.03] px-2 py-1 font-mono text-[11px] leading-[14px] font-medium tracking-[0.04em] whitespace-nowrap text-[#e4e5e7] uppercase',
      className
    )}
  >
    <span className="sr-only">Language: </span>
    {registryLanguageLabel(registryTemplateLanguage(template))}
  </span>
);

FunctionRegistryLanguageLabel.propTypes = {
  template: PropTypes.shape({
    runtime: PropTypes.string,
  }).isRequired,
  className: PropTypes.string,
};

export default FunctionRegistryLanguageLabel;
