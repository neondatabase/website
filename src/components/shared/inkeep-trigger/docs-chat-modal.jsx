'use client';

import dynamic from 'next/dynamic';
import PropTypes from 'prop-types';

const LegacyModal = dynamic(
  () => import('@inkeep/cxkit-react').then((mod) => mod.InkeepModalChat),
  { ssr: false }
);
const DocsChat = dynamic(() => import('components/shared/docs-chat/docs-chat'), { ssr: false });
export const neonDocsChat = process.env.NEXT_PUBLIC_NEON_DOCS_CHAT === 'true';
export const isSnapshot = (id) =>
  /^snapshot_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
export default function DocsChatModal(props) {
  if (!neonDocsChat) return <LegacyModal {...props} />;
  const { aiChatSettings, modalSettings } = props;
  return modalSettings.isOpen ? (
    <DocsChat
      settings={aiChatSettings}
      snapshotId={isSnapshot(aiChatSettings.chatId) ? aiChatSettings.chatId.slice(9) : undefined}
      onClose={() => modalSettings.onOpenChange(false)}
    />
  ) : null;
}
DocsChatModal.propTypes = {
  aiChatSettings: PropTypes.object.isRequired,
  modalSettings: PropTypes.object.isRequired,
};
