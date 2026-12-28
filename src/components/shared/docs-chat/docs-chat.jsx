'use client';

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';
import { LuUserRound } from 'react-icons/lu';

import LINKS from 'constants/links';
import CopyIcon from 'icons/copy.inline.svg';
import SendIcon from 'icons/send.inline.svg';
import SparksIcon from 'icons/sparks.inline.svg';
import ThumbIcon from 'icons/thumb.inline.svg';

import Answer from './answer';
import styles from './docs-chat.module.css';
import { submitOnEnter, useChat } from './use-chat';

function transportFor(snapshotId) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  const request = (action, body, signal) =>
    fetch('/api/docs-chat/' + action, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'omit',
      signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Thread ' + token },
      body: JSON.stringify(body),
    });
  return {
    request,
    async open(signal) {
      let messages = [];
      if (snapshotId) {
        const response = await request('snapshot', { snapshotId }, signal);
        if (!response.ok) throw new Error('Snapshot unavailable');
        ({ messages } = await response.json());
      }
      return { threadId: crypto.randomUUID(), messages, snapshotId, persisted: false };
    },
    clear: async () => {},
  };
}

export default function DocsChat({ settings, onClose, snapshotId }) {
  const [transport] = useState(() => transportFor(snapshotId));
  const chat = useChat(transport);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const input = useRef(null);
  const ready = chat.phase === 'ready';
  const { send } = chat;
  useEffect(() => {
    if (ready) settings.chatFunctionsRef?.({ submitMessage: (text) => send(text) });
  }, [ready, settings.chatFunctionsRef, send]);

  const submit = () => {
    if (ready && draft.trim()) {
      setNotice('');
      void send(draft);
      setDraft('');
    }
  };
  const action = async (perform, success) => {
    try {
      await perform();
      setNotice(success);
    } catch {
      setNotice('Could not complete this action. Try again.');
    }
  };
  const share = async () => {
    let id = chat.session.snapshotId;
    if (chat.session.persisted) {
      const response = await transport.request('share', { threadId: chat.session.threadId });
      if (!response.ok) throw new Error('Share failed');
      ({ snapshotId: id } = await response.json());
    }
    const url = new URL(LINKS.docsHome, window.location.origin);
    url.searchParams.set('conversationId', 'snapshot_' + id);
    return url.href;
  };
  const copyShare = () =>
    action(async () => {
      // Initiate the clipboard operation in the click handler (Safari user activation).
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/plain': share().then((url) => new Blob([url], { type: 'text/plain' })),
          }),
        ]);
      } else await navigator.clipboard.writeText(await share());
    }, 'Link copied');
  const vote = (m, rating) => action(() => chat.feedback(m, rating), 'Feedback saved');

  return (
    <Dialog open onClose={onClose} initialFocus={input} className={styles.dialog}>
      <DialogBackdrop className={styles.backdrop} />
      <div className={styles.position}>
        <DialogPanel className={styles.panel}>
          <DialogTitle className="sr-only">{settings.aiAssistantName}</DialogTitle>
          <div
            className={styles.log}
            role="log"
            aria-label={settings.aiAssistantName}
            aria-live="polite"
            ref={chat.viewport}
            onScroll={chat.onScroll}
          >
            <div className={styles.row}>
              <SparksIcon className={styles.avatar} />
              <div className={styles.intro}>
                {settings.introMessage.split(/\n\n+/).map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
                {!chat.messages.length && ready && (
                  <div className={styles.examples}>
                    {settings.exampleQuestions.map((q) => (
                      <button type="button" key={q} onClick={() => send(q)}>
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {chat.messages.map((m, i) => (
              <div className={m.role === 'user' ? styles.user : styles.row} key={m.id}>
                {m.role === 'user' ? (
                  <>
                    <LuUserRound className={styles.avatar} aria-hidden />
                    <p>{m.text}</p>
                  </>
                ) : (
                  <>
                    <SparksIcon className={styles.avatar} />
                    <div className={styles.message}>
                      <Answer text={m.text} />
                      {m.text && (i !== chat.messages.length - 1 || ready) && (
                        <div className={styles.actions}>
                          <button
                            aria-label="Copy Message"
                            onClick={() =>
                              action(() => navigator.clipboard.writeText(m.text), 'Message copied')
                            }
                          >
                            <CopyIcon />
                          </button>
                          <button
                            aria-label="Upvote Message"
                            aria-pressed={m.rating === 1}
                            onClick={() => vote(m, 1)}
                          >
                            <ThumbIcon />
                          </button>
                          <button
                            aria-label="Downvote Message"
                            aria-pressed={m.rating === -1}
                            onClick={() => vote(m, -1)}
                          >
                            <ThumbIcon className={styles.down} />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          {chat.phase === 'loadError' && <button onClick={chat.reload}>Retry loading chat</button>}
          {chat.phase === 'sendError' && (
            <button onClick={() => chat.send('', true)}>Retry sending message</button>
          )}
          <form
            className={styles.composer}
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <textarea
              rows={1}
              maxLength={16000}
              ref={input}
              aria-label={settings.placeholder}
              placeholder={settings.placeholder}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => submitOnEnter(e, submit)}
            />
            <button type="submit" aria-label="Send message" disabled={!ready || !draft.trim()}>
              <SendIcon />
            </button>
          </form>
          <div className={styles.footer}>
            <span className={styles.brand}>Powered by Neon</span>
            <Menu as="div" className={styles.help}>
              <MenuButton>Get help</MenuButton>
              <MenuItems className={styles.menu}>
                {settings.getHelpOptions.map((o) => (
                  <MenuItem
                    as="a"
                    key={o.name}
                    href={o.action.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {o.name}
                  </MenuItem>
                ))}
              </MenuItems>
            </Menu>
            {chat.phase === 'sending' ? (
              <button disabled={!chat.canStop} onClick={() => action(chat.stop, '')}>
                Stop
              </button>
            ) : (
              !!chat.messages.length && (
                <>
                  <button disabled={!ready} onClick={copyShare}>
                    Share
                  </button>
                  <button
                    disabled={chat.phase === 'clearing'}
                    onClick={() => {
                      void chat.clear();
                      setDraft('');
                      setNotice('');
                      input.current?.focus();
                    }}
                  >
                    Clear
                  </button>
                </>
              )
            )}
          </div>
          <span role="status" className={notice ? styles.notice : 'sr-only'}>
            {notice}
          </span>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
DocsChat.propTypes = {
  settings: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  snapshotId: PropTypes.string,
};
