import { useCallback, useEffect, useRef, useState } from 'react';
import type { Portfolio } from '../types';
import { fetchPortfolio, fetchVersion } from './api';

export type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Portfolio };

/** Loads the portfolio and quietly refreshes it when something is published in the admin dashboard. */
export function usePortfolio(preview: boolean) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const version = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchPortfolio(preview);
      setState({ status: 'ready', data });
      if (!preview) version.current = await fetchVersion().catch(() => null);
    } catch {
      setState((s) => (s.status === 'ready' ? s : { status: 'error' }));
    }
  }, [preview]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (preview) return;
    const check = async () => {
      if (document.hidden) return;
      try {
        const v = await fetchVersion();
        if (version.current && v !== version.current) await load();
      } catch {
        /* offline: keep what we have */
      }
    };
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [load, preview]);

  return { state, reload: load };
}
