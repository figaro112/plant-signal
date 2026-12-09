import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { api } from './api';
import { AppError, messageFor } from './errors';
import { connectLive } from './live';
import type { Pot } from './pot';

const POLL_MS = 60_000;
const DEBOUNCE_MS = 300;

type PotsValue = {
  /** null until the first answer */
  pots: Pot[] | null;
  /** Why the last refresh failed. The pots are then the last known ones. */
  error: string | null;
  updatedAt: number;
  refresh: () => Promise<void>;
};

const PotsContext = createContext<PotsValue | null>(null);

// The server works out everything that is shown (next watering, totals), so a live message only means
// "load again". The slow poll covers a WebSocket that died without the phone noticing.
export function PotsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<PotsValue, 'refresh'>>({ pots: null, error: null, updatedAt: 0 });
  const lastRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++lastRequest.current;
    try {
      const pots = await api<Pot[]>('GET', '/pots');
      if (request === lastRequest.current) setState({ pots, error: null, updatedAt: Date.now() });
    } catch (e) {
      if (request === lastRequest.current) setState((old) => ({ ...old, error: messageFor(e) }));
    }
  }, []);

  // Connected only while the app is on screen.
  useEffect(() => {
    let stop: (() => void) | null = null;

    function start() {
      if (stop) return;
      let debounce: ReturnType<typeof setTimeout> | undefined;
      const soon = () => {
        clearTimeout(debounce);
        debounce = setTimeout(refresh, DEBOUNCE_MS);
      };
      refresh();
      const disconnect = connectLive(soon);
      const poll = setInterval(refresh, POLL_MS);
      stop = () => {
        disconnect();
        clearInterval(poll);
        clearTimeout(debounce);
        stop = null;
      };
    }

    if (AppState.currentState !== 'background') start();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') start();
      else if (next === 'background') stop?.();
    });
    return () => {
      subscription.remove();
      stop?.();
    };
  }, [refresh]);

  return <PotsContext value={{ ...state, refresh }}>{children}</PotsContext>;
}

export function usePots() {
  const value = use(PotsContext);
  if (!value) throw new Error('usePots needs a PotsProvider');
  return value;
}

/** GET path, loaded again after every refresh of the list. null until the first answer. */
export function usePotData<T>(path: string): T | null {
  const { updatedAt } = usePots();
  const [loaded, setLoaded] = useState<{ path: string; data: T } | null>(null);

  useEffect(() => {
    if (!updatedAt) return;
    let current = true;
    api<T>('GET', path)
      .then((data) => current && setLoaded({ path, data }))
      .catch((e) => {
        // The list shows connection problems and removed pots.
        if (!(e instanceof AppError)) console.error(e);
      });
    return () => {
      current = false;
    };
  }, [path, updatedAt]);

  return loaded?.path === path ? loaded.data : null;
}
