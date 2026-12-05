// Live-support hooks shared by the app and the website (identical copy at web/src/lib/useSupportLive.ts).
//  * useSupportTyping: the "is typing…" indicator, over a PRIVATE Realtime broadcast channel "support-typing:<case id>".
//    Nothing is stored. The channel is authorised in the database (0092 _support_can_type), so only the chat's user,
//    its agent and administrators can join. If the project has not enabled that, joining simply fails and no indicator
//    is shown - chatting itself never depends on it.
//  * useCaseAgents: who is on a chat and whether they are online, re-read every 25 s and whenever `refreshKey` changes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CaseAgent, fetchCaseAgents } from '@/lib/supportApi';

const SEND_EVERY_MS = 2500;
const EXPIRE_AFTER_MS = 5000;

export function useSupportTyping(caseId: string | undefined, self: 'user' | 'staff', enabled = true) {
  const [otherTyping, setOtherTyping] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastSent = useRef(0);
  const expiry = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!caseId || !enabled) return;
    let cancelled = false;
    const ch = supabase
      .channel(`support-typing:${caseId}`, { config: { private: true, broadcast: { self: false } } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (cancelled || !payload || payload.from === self) return;
        if (expiry.current) clearTimeout(expiry.current);
        setOtherTyping(payload.typing === true);
        if (payload.typing === true) expiry.current = setTimeout(() => setOtherTyping(false), EXPIRE_AFTER_MS);
      })
      .subscribe();
    channelRef.current = ch;
    return () => {
      cancelled = true;
      if (expiry.current) clearTimeout(expiry.current);
      channelRef.current = null;
      setOtherTyping(false);
      void supabase.removeChannel(ch);
    };
  }, [caseId, self, enabled]);

  const send = useCallback(
    (typing: boolean) => {
      const ch = channelRef.current;
      if (!ch) return;
      void ch.send({ type: 'broadcast', event: 'typing', payload: { from: self, typing } }).catch(() => {});
    },
    [self],
  );
  /** Call on every keystroke: sends at most one "typing" signal every 2.5 s. */
  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastSent.current < SEND_EVERY_MS) return;
    lastSent.current = now;
    send(true);
  }, [send]);
  /** Call when the message is sent or the box is emptied. */
  const stopTyping = useCallback(() => {
    lastSent.current = 0;
    send(false);
  }, [send]);

  return { otherTyping, notifyTyping, stopTyping };
}

export function useCaseAgents(caseId: string | undefined, refreshKey: unknown = 0) {
  const [agents, setAgents] = useState<CaseAgent[]>([]);
  useEffect(() => {
    if (!caseId) return;
    let alive = true;
    const run = () => void fetchCaseAgents(caseId).then((a) => alive && setAgents(a));
    run();
    const timer = setInterval(run, 25_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [caseId, refreshKey]);
  return agents;
}
