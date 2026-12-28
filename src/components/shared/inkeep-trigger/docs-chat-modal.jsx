'use client';

import dynamic from 'next/dynamic';
import PropTypes from 'prop-types';
import { useState } from 'react';

import LINKS from 'constants/links';

const Modal = dynamic(() => import('@inkeep/cxkit-react').then((mod) => mod.InkeepModalChat), {
  ssr: false,
});
export const neonDocsChat = process.env.NEXT_PUBLIC_NEON_DOCS_CHAT === 'true';
export const isSnapshot = (id) =>
  /^snapshot_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);

const newThread = (snapshotId) => ({
  id: crypto.randomUUID(),
  token: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, ''),
  snapshotId,
  submissions: new Map(),
});

function NeonDocsChat({ baseSettings, aiChatSettings, modalSettings }) {
  const [thread, setThread] = useState(() =>
    newThread(isSnapshot(aiChatSettings.chatId) ? aiChatSettings.chatId : null)
  );
  const base = `${window.location.origin}/api/docs-chat/${thread.id}/${thread.snapshotId ?? 'new'}`;
  const { onInputMessageChange: _unused, ...chat } = aiChatSettings;
  return (
    <Modal
      key={thread.id}
      modalSettings={modalSettings}
      aiChatSettings={{
        ...chat,
        chatId: thread.snapshotId ?? undefined,
        shareChatUrlBasePath: window.location.origin + LINKS.docsHome,
      }}
      baseSettings={{
        ...baseSettings,
        apiKey: thread.token,
        aiApiBaseUrl: base,
        analyticsApiBaseUrl: base,
        // CXKit suppresses automatic event and transcript uploads in this mode while retaining the feedback controls.
        env: 'development',
        shouldBypassCaptcha: true,
        analyticsProperties: {
          toJSON: () => ({ submissions: Object.fromEntries(thread.submissions) }),
        },
        onEvent: (event) => {
          if (event.eventName === 'chat_clear_button_clicked') setThread(newThread(null));
          if (event.eventName === 'assistant_message_received') {
            const messages = event.properties?.conversation?.messages ?? [];
            const answer = messages.at(-1),
              question = messages.at(-2);
            if (answer?.role === 'assistant' && question?.role === 'user')
              thread.submissions.set(answer.id, question.id);
          }
        },
      }}
    />
  );
}

const props = {
  baseSettings: PropTypes.object.isRequired,
  aiChatSettings: PropTypes.object.isRequired,
  modalSettings: PropTypes.object.isRequired,
};
NeonDocsChat.propTypes = props;
export default function DocsChatModal(settings) {
  if (!neonDocsChat) return <Modal {...settings} />;
  return settings.modalSettings.isOpen ? <NeonDocsChat {...settings} /> : null;
}
DocsChatModal.propTypes = props;
