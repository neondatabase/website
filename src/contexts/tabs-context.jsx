'use client';

import PropTypes from 'prop-types';
import { createContext, useCallback, useMemo, useState } from 'react';

import useLocalStorage from 'hooks/use-local-storage';

const TabsContext = createContext();

const TabsProvider = ({ children }) => {
  const [activeTab, setStoredTab] = useLocalStorage('defaultTab', '');
  // Counts the reader's tab clicks. The saved tab also changes activeTab when it loads
  // after mount, so this is how a <Tabs> showing a URL hash target tells the two apart.
  const [selectionCount, setSelectionCount] = useState(0);

  const setActiveTab = useCallback(
    (label) => {
      setStoredTab(label);
      setSelectionCount((count) => count + 1);
    },
    [setStoredTab]
  );

  const value = useMemo(
    () => ({ activeTab, setActiveTab, selectionCount }),
    [activeTab, setActiveTab, selectionCount]
  );

  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
};

TabsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export { TabsContext, TabsProvider };
