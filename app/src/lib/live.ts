import { api, getServer, getToken } from './api';

// Messages are listed in server/backend/README.md.
export type LiveMessage = { type: string; potId?: string; [key: string]: unknown };

const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

/** Keeps the WebSocket to the server open until the returned function is called. */
export function connectLive(onMessage: (message: LiveMessage) => void): () => void {
  let socket: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopped = false;

  function open() {
    const server = getServer();
    if (!server) return;
    const current = new WebSocket(`${server.replace(/^http/i, 'ws')}/live`);
    socket = current;
    current.onopen = () => current.send(JSON.stringify({ type: 'auth', token: getToken() }));
    current.onmessage = ({ data }) => {
      if (stopped) return;
      const message = JSON.parse(String(data)) as LiveMessage;
      if (message.type === 'ready') failures = 0;
      onMessage(message);
    };
    // Also called after a failed connection.
    current.onclose = ({ code }) => {
      if (stopped) return;
      if (code === 4401) api('GET', '/me').catch(() => {}); // signs out when the token is no longer valid
      timer = setTimeout(open, RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]);
    };
  }

  open();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket?.close();
  };
}
