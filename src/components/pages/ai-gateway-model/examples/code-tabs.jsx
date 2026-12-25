'use client';

import PropTypes from 'prop-types';
import { useId, useRef, useState } from 'react';

import { cn } from 'utils/cn';
import sendGtagEvent from 'utils/send-gtag-event';

// Tab strip over server-rendered code blocks. The parent renders one highlighted
// CodeBlock per tab and passes them as children in the same order as `tabs`; this
// component only decides which one is visible, so highlighting stays on the server.
const CodeTabs = ({ tabs, groupLabel, children }) => {
  const groupId = useId();
  const tabRefs = useRef([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedTab = tabs[selectedIndex] ?? tabs[0];

  const select = (index) => {
    setSelectedIndex(index);
    sendGtagEvent('Tab Clicked', {
      text: tabs[index].label,
      tab_label: tabs[index].label,
      tag_name: 'AiGatewayModelCodeTab',
    });
  };

  const handleKeyDown = (event, index) => {
    let nextIndex;

    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (index - 1 + tabs.length) % tabs.length;
        break;
      case 'ArrowRight':
        nextIndex = (index + 1) % tabs.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="dark min-w-0 self-start border border-gray-new-20 bg-black-pure">
      <div
        className="no-scrollbars flex h-11 gap-5 overflow-x-auto border-b border-gray-new-20 bg-gray-new-10 pr-5 pl-5.5"
        role="group"
        aria-label={groupLabel}
      >
        {tabs.map(({ key, label }, index) => {
          const selected = index === selectedIndex;

          return (
            <button
              className={cn(
                'relative -mx-0.5 mb-0 cursor-pointer border-b px-0.5 pt-2.5 pb-3.25 text-sm leading-none font-medium tracking-extra-tight whitespace-nowrap transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-green-45 [&:focus:not(:focus-visible)]:outline-none',
                selected ? 'border-white text-white' : 'border-transparent text-gray-new-60'
              )}
              id={`${groupId}-${key}-tab`}
              key={key}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              aria-controls={`${groupId}-panel`}
              aria-pressed={selected}
              onClick={() => select(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <div
        className="min-h-80 md:min-h-72"
        id={`${groupId}-panel`}
        role="region"
        aria-labelledby={`${groupId}-${selectedTab.key}-tab`}
      >
        {children[selectedIndex]}
      </div>
    </div>
  );
};

CodeTabs.propTypes = {
  tabs: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
    })
  ).isRequired,
  groupLabel: PropTypes.string.isRequired,
  children: PropTypes.arrayOf(PropTypes.node).isRequired,
};

export default CodeTabs;
