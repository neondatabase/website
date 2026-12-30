import { useCallback, useEffect, useRef, useState } from 'react';

// Shared by the Docs modal and Console Ask AI. Each host supplies its authenticated
// request and initial history. The browser sends only the current question.
async function readReply(response, onMeta, accept) {
  if (!response.ok || !response.body) throw new Error('Chat request failed');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let replyId;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Incomplete reply');
      pending += value;
      let separator;
      while ((separator = /\r?\n\r?\n/.exec(pending))) {
        const block = pending.slice(0, separator.index);
        pending = pending.slice(separator.index + separator[0].length);
        const event = /^event: ?(\w+)/m.exec(block)?.[1];
        if (!event) continue; // Keep-alive comment.
        const data = JSON.parse(/^data: ?(.+)$/m.exec(block)?.[1] ?? 'null');
        if (event === 'meta') {
          replyId = data.replyId;
          onMeta();
        } else if (event === 'text' && replyId) accept(replyId, data.text);
        else if (event === 'stopped' && replyId === data.replyId) accept(replyId, data.text, true);
        else if (event === 'done' && replyId && data.replyId === replyId) return;
        else throw new Error('Invalid reply');
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export function submitOnEnter(event, submit) {
  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
    event.preventDefault();
    submit();
  }
}

export function useChat(transport) {
  const [messages, setMessages] = useState([]);
  const [phase, setPhase] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [canStop, setCanStop] = useState(false);
  const live = useRef(null);
  const stream = useRef(null);
  const thread = useRef(null);
  const pending = useRef(null);
  const busy = useRef(true);
  const viewport = useRef(null);
  const pinned = useRef(true);
  const votes = useRef(new Set());

  useEffect(() => {
    const controller = new AbortController();
    live.current = controller;
    busy.current = true;
    thread.current = null;
    pending.current = null;
    stream.current = null;
    setCanStop(false);
    setPhase('loading');
    setMessages([]);
    transport
      .open(controller.signal)
      .then((session) => {
        if (controller.signal.aborted) return;
        thread.current = session;
        busy.current = false;
        setMessages(session.messages);
        setPhase('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          transport.report?.('load');
          setPhase('loadError');
        }
      });
    return () => controller.abort();
  }, [transport, attempt]);

  useEffect(() => {
    if (viewport.current && pinned.current)
      viewport.current.scrollTop = viewport.current.scrollHeight;
  }, [messages]);

  const send = useCallback(
    async (draft, retry = false) => {
      const session = thread.current;
      const signal = live.current?.signal;
      if (!session || !signal || signal.aborted || busy.current) return false;
      if ((retry && !pending.current) || (!retry && (pending.current || !draft.trim())))
        return false;
      const turn = retry ? pending.current : { id: crypto.randomUUID(), text: draft.trim() };
      const active = { turn, length: 0, stopping: false };
      stream.current = active;
      pending.current = turn;
      busy.current = true;
      pinned.current = true;
      setPhase('sending');
      const placeholder = { id: turn.id + '-pending', role: 'assistant', text: '' };
      setMessages((previous) => [
        ...(retry ? previous.slice(0, -2) : previous),
        { ...turn, role: 'user' },
        placeholder,
      ]);
      try {
        const response = await transport.request(
          'send',
          {
            threadId: session.threadId,
            messageId: turn.id,
            text: turn.text,
            ...(!session.persisted && { newThread: true }),
            ...(session.snapshotId && { snapshotId: session.snapshotId }),
          },
          signal
        );
        if (response.status === 409 && transport.reloadOnConflict) {
          setPhase('conflict');
          return false;
        }
        let text = '';
        let lastAnswer;
        await readReply(
          response,
          () => {
            if (!signal.aborted) setCanStop(true);
          },
          (replyId, delta, stopped) => {
            text = stopped ? delta : text + delta;
            active.length = text.length;
            const answer = { id: replyId, role: 'assistant', text };
            lastAnswer = answer;
            if (!signal.aborted && (!active.stopping || stopped))
              setMessages((previous) => [...previous.slice(0, -1), answer]);
          }
        );
        if (!signal.aborted) {
          if (active.stopping && lastAnswer)
            setMessages((previous) => [...previous.slice(0, -1), lastAnswer]);
          session.persisted = true;
          pending.current = null;
          setPhase('ready');
        }
      } catch {
        if (!signal.aborted) {
          transport.report?.('send');
          setPhase('sendError');
        }
      } finally {
        if (!signal.aborted) {
          busy.current = false;
          stream.current = null;
          setCanStop(false);
        }
      }
      return true;
    },
    [transport]
  );

  const stop = async () => {
    const active = stream.current;
    if (!active || active.stopping || !canStop) return;
    active.stopping = true;
    setCanStop(false);
    try {
      const response = await transport.request(
        'stop',
        {
          threadId: thread.current.threadId,
          messageId: active.turn.id,
          length: active.length,
        },
        live.current.signal
      );
      if (!response.ok) throw new Error('Stop failed');
    } catch (err) {
      if (stream.current === active && !live.current.signal.aborted) {
        active.stopping = false;
        setCanStop(true);
        throw err;
      }
    }
  };

  const clear = async () => {
    const session = thread.current;
    const signal = live.current?.signal;
    if (!session || !signal || busy.current) return;
    busy.current = true;
    setPhase('clearing');
    try {
      await transport.clear(session, signal);
      if (signal.aborted) return;
      thread.current = { threadId: crypto.randomUUID(), messages: [], persisted: false };
      pending.current = null;
      setMessages([]);
      setPhase('ready');
    } catch {
      if (!signal.aborted) {
        transport.report?.('clear');
        setPhase('clearError');
      }
    } finally {
      if (!signal.aborted) busy.current = false;
    }
  };
  const feedback = async (message, rating) => {
    const session = thread.current;
    if (!session || votes.current.has(message.id)) return;
    votes.current.add(message.id);
    try {
      const source = session.snapshotId && session.messages.some((m) => m.id === message.id);
      const response = await transport.request(
        source ? 'snapshot-feedback' : 'feedback',
        {
          ...(source ? { snapshotId: session.snapshotId } : { threadId: session.threadId }),
          replyId: message.id,
          rating,
        },
        live.current.signal
      );
      if (!response.ok) throw new Error('Feedback failed');
      if (session === thread.current) {
        setMessages((previous) =>
          previous.map((m) => (m.id === message.id ? { ...m, rating } : m))
        );
      }
    } finally {
      votes.current.delete(message.id);
    }
  };
  return {
    messages,
    phase,
    send,
    stop,
    canStop,
    clear,
    feedback,
    session: thread.current,
    viewport,
    reload: () => setAttempt((n) => n + 1),
    onScroll: () => {
      const el = viewport.current;
      if (el) pinned.current = el.scrollHeight - el.clientHeight - el.scrollTop < 80;
    },
  };
}
