import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { api, getToken, setSignedOutHandler, setToken } from './api';
import { load, remove, save } from './storage';

const SESSION_KEY = 'session';

export type User = { id: string; username: string; email: string };
type Session = { token: string; user: User };

type SessionValue = {
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  /** After a change of the profile */
  updateUser: (user: User) => void;
  signOut: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

function loadSession(): Session | null {
  const stored = load(SESSION_KEY);
  const session = stored ? (JSON.parse(stored) as Session) : null;
  setToken(session?.token ?? null);
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession);

  function start({ token, user }: Session) {
    save(SESSION_KEY, JSON.stringify({ token, user }));
    setToken(token);
    setSession({ token, user });
  }

  function updateUser(user: User) {
    const token = getToken();
    if (token) start({ token, user }); // not after a sign-out
  }

  function end() {
    setToken(null);
    setSession(null);
    remove(SESSION_KEY).catch(console.error);
  }

  useEffect(() => {
    setSignedOutHandler(end);
    // Checks the stored token: a 401 ends the session. Without a connection the user stays signed in.
    if (session) api<User>('GET', '/me').then(updateUser, () => {});
  }, []);

  const value: SessionValue = {
    user: session?.user ?? null,
    signIn: async (email, password) => start(await api<Session>('POST', '/auth/login', { email, password })),
    register: async (username, email, password) =>
      start(await api<Session>('POST', '/auth/register', { username, email, password })),
    updateUser,
    signOut: () => {
      // Works offline too: the server's copy of the session then expires by itself.
      api('POST', '/auth/logout').catch(() => {});
      end();
    },
  };

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession needs a SessionProvider');
  return value;
}
