import { useCallback, useState } from 'react';

import { messageFor } from './errors';

/** Runs a form action: `busy` while it runs, `error` as text when it fails. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(problem: string | null, action: () => Promise<void>) {
    if (busy) return;
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  const clearError = useCallback(() => setError(null), []);

  return { busy, error, submit, clearError };
}
