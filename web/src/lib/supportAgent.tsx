'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getSupportAgentMe, SupportAgentMe, supportHeartbeat } from '@/services/admin';

// The signed-in staff member's support-agent state, provided once by app/admin/layout.tsx.
//  * "Available" is ON by default: an agent with a support profile who has the admin page open receives chats. They can
//    switch it off (remembered on this device) and it stays off until they switch it back on. While it is on, a
//    heartbeat tells the database "I'm here" every 25 s. The database - not the browser - decides who is online: 75 s
//    without a heartbeat (closed tab, laptop asleep, no network) and the agent is simply offline.
//  * Turning it off (or switching to another agent profile) sends one last "away" so waiting chats move on at once.
type Ctx = {
  me: SupportAgentMe | null;
  loaded: boolean;
  available: boolean;
  setAvailable: (on: boolean) => void;
  refresh: () => Promise<void>;
  /** Result of the latest heartbeat: how many chats are waiting in the queue. */
  queued: number;
};
const SupportAgentContext = createContext<Ctx | null>(null);
const STORAGE_KEY = 'suuqiye.supportAvailable';

export function SupportAgentProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [me, setMe] = useState<SupportAgentMe | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [available, setAvailableState] = useState(true);
  const [queued, setQueued] = useState(0);
  const hasAgent = !!me?.agent?.active;
  const availableRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setMe(await getSupportAgentMe());
    setLoaded(true);
  }, [enabled]);

  useEffect(() => {
    void refresh();
    try {
      // Only an explicit "off" is remembered; everyone else is available whenever they are online.
      setAvailableState(window.localStorage.getItem(STORAGE_KEY) !== '0');
    } catch {
      /* private mode: stays on */
    }
  }, [refresh]);

  const beat = useCallback(async (on: boolean) => {
    const r = await supportHeartbeat(on);
    if (r.ok) setQueued(r.queued ?? 0);
  }, []);

  // Heartbeat while available and the agent profile exists.
  useEffect(() => {
    availableRef.current = available && hasAgent;
    if (!enabled || !available || !hasAgent) return;
    void beat(true);
    const timer = setInterval(() => void beat(true), 25_000);
    const onVisible = () => document.visibilityState === 'visible' && void beat(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [enabled, available, hasAgent, beat]);

  const setAvailable = useCallback(
    (on: boolean) => {
      setAvailableState(on);
      try {
        window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
      } catch {
        /* ignore */
      }
      if (!on && hasAgent) void beat(false); // tell the database right away so waiting chats move to someone else
    },
    [hasAgent, beat],
  );

  const value = useMemo(() => ({ me, loaded, available: available && hasAgent, setAvailable, refresh, queued }), [me, loaded, available, hasAgent, setAvailable, refresh, queued]);
  return <SupportAgentContext.Provider value={value}>{children}</SupportAgentContext.Provider>;
}

export function useSupportAgent(): Ctx {
  const v = useContext(SupportAgentContext);
  if (!v) throw new Error('useSupportAgent must be used inside the admin layout');
  return v;
}
