import PropTypes from 'prop-types';

import { cn } from 'utils/cn';
import { registryWebsiteUrl } from 'utils/function-registry';

// The same 4px dash / 4px gap as the "Lakebase" link in the homepage hero, drawn in the line's
// own text colour so it can go from gray to white on hover.
const DASHED_UNDERLINE_STYLE = {
  backgroundImage: 'repeating-linear-gradient(to right, currentColor 0 4px, transparent 4px 8px)',
};

const FunctionRegistryWebsiteLink = ({ template, className = null, children }) => {
  const href = registryWebsiteUrl(template.website);
  if (!href) return children;

  return (
    // Partner backlink: must stay followable (no nofollow/ugc/sponsored) and keep the referrer.
    // eslint-disable-next-line react/jsx-no-target-blank
    <a
      className={cn(
        'group/website relative text-gray-new-80 transition-colors duration-150 hover:text-white focus-visible:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38A57D]',
        className
      )}
      href={href}
      target="_blank"
      rel="noopener"
    >
      {children}
      <span
        className="pointer-events-none absolute -bottom-0.5 left-0 h-px w-full text-gray-new-40 transition-colors duration-150 group-hover/website:text-white group-focus-visible/website:text-white motion-reduce:transition-none"
        style={DASHED_UNDERLINE_STYLE}
        aria-hidden="true"
      />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
};

FunctionRegistryWebsiteLink.propTypes = {
  template: PropTypes.shape({
    website: PropTypes.string,
  }).isRequired,
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default FunctionRegistryWebsiteLink;
