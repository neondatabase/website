'use client';

import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import PropTypes from 'prop-types';
import { useRef } from 'react';

import { aiChatSettings, getInkeepBaseSettings } from 'lib/inkeep-settings';
import sendGtagEvent from 'utils/send-gtag-event';

const InkeepModalChat = dynamic(
  () => import('@inkeep/cxkit-react').then((mod) => mod.InkeepModalChat),
  { ssr: false }
);

// The Ask Neon AI chat. The command palette provider mounts it (lazily) only while it's open,
// so every page can hand a search query over to it.
const InkeepChat = ({ isOpen, onOpenChange, takePendingQuery, chatId = null }) => {
  const { theme, systemTheme } = useTheme();
  const latestInputMessageRef = useRef('');
  const themeMode = theme === 'system' ? systemTheme : theme;

  const handleInkeepEvent = (event) => {
    if (event.eventName !== 'user_message_submitted') return;
    const payload = latestInputMessageRef.current ? { text: latestInputMessageRef.current } : {};
    sendGtagEvent('AI Chat Message Submitted', payload);
    latestInputMessageRef.current = '';
  };

  return (
    <InkeepModalChat
      baseSettings={getInkeepBaseSettings({ onEvent: handleInkeepEvent, themeMode })}
      modalSettings={{ isOpen, onOpenChange }}
      aiChatSettings={{
        ...aiChatSettings,
        onInputMessageChange: (message) => {
          latestInputMessageRef.current = message;
        },
        chatFunctionsRef: (fns) => {
          if (!fns) return;
          const pending = takePendingQuery();
          if (pending) fns.submitMessage(pending);
        },
        ...(chatId && { chatId }),
      }}
    />
  );
};

InkeepChat.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onOpenChange: PropTypes.func.isRequired,
  takePendingQuery: PropTypes.func.isRequired,
  chatId: PropTypes.string,
};

export default InkeepChat;
