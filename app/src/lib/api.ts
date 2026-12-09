import { AppError } from './errors';
import { load, save } from './storage';

const SERVER_KEY = 'server';
const TIMEOUT_MS = 10_000;

// The address saved in the app, else the default from app/.env.
let server = load(SERVER_KEY) || process.env.EXPO_PUBLIC_SERVER || null;
let token: string | null = null;
let onSignedOut = () => {};

export const getServer = () => server;

export const getToken = () => token;

export const setToken = (value: string | null) => {
  token = value;
};

/** Called when the server no longer accepts the current token. */
export const setSignedOutHandler = (handler: () => void) => {
  onSignedOut = handler;
};

async function request(url: string, init: RequestInit = {}): Promise<{ status: number; ok: boolean; data: any }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: abort.signal });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // not JSON: handled by the caller
    }
    return { status: response.status, ok: response.ok, data };
  } catch (error) {
    throw new AppError('network', String(error));
  } finally {
    clearTimeout(timer);
  }
}

export async function api<T = void>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: object): Promise<T> {
  if (!server) throw new AppError('no_server');
  const usedToken = token;
  const headers: Record<string, string> = {};
  if (usedToken) headers.Authorization = `Bearer ${usedToken}`;
  if (body) headers['Content-Type'] = 'application/json';

  const { status, ok, data } = await request(server + path, { method, headers, body: body && JSON.stringify(body) });
  if (ok) return data as T;
  if (status === 401 && usedToken && usedToken === token) onSignedOut();
  throw new AppError(data?.error ?? 'unknown', data?.message, status);
}

/** Saves the address only when a PlantSignal server answers there. */
export async function saveServer(input: string) {
  const text = input.trim().replace(/\/+$/, '');
  const url = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  if (!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(url)) throw new AppError('bad_server');

  const { ok, data } = await request(`${url}/health`);
  if (!ok || data?.ok !== true) throw new AppError('not_plantsignal');
  save(SERVER_KEY, url);
  server = url;
}
