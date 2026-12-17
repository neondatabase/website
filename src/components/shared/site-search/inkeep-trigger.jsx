'use client';

import { usePathname } from 'next/navigation';
import PropTypes from 'prop-types';

import {
  useCommandPalette,
  useCommandPaletteDefaults,
} from 'components/shared/command-palette/command-palette-provider';
import CommandPaletteTrigger from 'components/shared/command-palette/command-palette-trigger';
import { isCommandPaletteEnabled } from 'components/shared/command-palette/is-command-palette-enabled';
import {
  categoryIdsFor,
  docsDefaultCategories,
} from 'components/shared/command-palette/palette-scope';

import InkeepAIButton from './inkeep-ai-button';
import InkeepSearch from './inkeep-search';

// Docs-style headers: the search field and the Ask AI button. Both open the site-wide
// command palette and chat from CommandPaletteProvider with this section's defaults.
const InkeepTrigger = ({
  className = null,
  isNotFoundPage = false,
  isDocsHeader = false,
  docPageType = null,
}) => {
  const pathname = usePathname();
  const { open, prefetch, openChat } = useCommandPalette();
  const isEnabled = isCommandPaletteEnabled();
  const defaultCategories = docsDefaultCategories(pathname, docPageType);
  const categoryOptions = categoryIdsFor(pathname);
  const source = isNotFoundPage ? '404' : 'docs';

  // The shortcut opens the same scope as this button. hideAskAi is always set, so a docs
  // 404's registered defaults can't hide Ask AI from the header search on the same page.
  useCommandPaletteDefaults({
    source,
    defaultCategories,
    categoryOptions,
    hideAskAi: isNotFoundPage,
  });

  const openSearch = () =>
    open({
      source,
      defaultCategories,
      categoryOptions,
      hideAskAi: isNotFoundPage,
    });

  return (
    <div className="flex items-center gap-x-2">
      {isEnabled && isDocsHeader ? (
        <CommandPaletteTrigger
          className={className}
          variant="docs"
          defaultCategories={defaultCategories}
          categoryOptions={categoryOptions}
          onAskAi={openChat}
        />
      ) : (
        <InkeepSearch
          className={className}
          handleClick={openSearch}
          handlePrefetch={prefetch}
          isNotFoundPage={isNotFoundPage}
          isDocsHeader={isDocsHeader}
          isCommandPalette={isEnabled}
        />
      )}
      {!isNotFoundPage && (
        <InkeepAIButton
          className="shrink-0"
          handleClick={() => openChat()}
          isDocsHeader={isDocsHeader}
        />
      )}
    </div>
  );
};

InkeepTrigger.propTypes = {
  className: PropTypes.string,
  isNotFoundPage: PropTypes.bool,
  isDocsHeader: PropTypes.bool,
  docPageType: PropTypes.string,
};

export default InkeepTrigger;
