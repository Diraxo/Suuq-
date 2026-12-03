'use client';

// Lets a set of photos appear in the same moment instead of popping in one by one as each download finishes.
// Each photo reports when it has loaded; `revealed` turns true once all of them have, or after maxWaitMs so a slow or failed
// photo can never keep the rest hidden. Photos outside the group are unaffected.
import { useCallback, useEffect, useRef, useState } from 'react';

export type RevealGroup = { revealed: boolean; report: (id: string) => void };

export function useRevealTogether(ids: string[], maxWaitMs = 1800): RevealGroup {
  const key = ids.join('|');
  const [state, setState] = useState<{ key: string; revealed: boolean }>({ key, revealed: false });
  const loaded = useRef<{ key: string; set: Set<string> }>({ key, set: new Set() });
  if (loaded.current.key !== key) loaded.current = { key, set: new Set() };

  useEffect(() => {
    if (ids.length === 0) return;
    const id = setTimeout(() => setState({ key, revealed: true }), maxWaitMs);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, maxWaitMs]);

  const report = useCallback(
    (id: string) => {
      if (loaded.current.key !== key) return;
      loaded.current.set.add(id);
      if (loaded.current.set.size >= ids.length) setState((s) => (s.key === key && s.revealed ? s : { key, revealed: true }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return { revealed: state.key === key && state.revealed, report };
}
