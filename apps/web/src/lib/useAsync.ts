'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error };

/** Run an async loader whenever `deps` change; exposes loading / success / error, a retry,
 *  and a refresh that keeps the current data on screen while it loads (and if it fails). */
export function useAsync<T>(load: (() => Promise<T>) | null, deps: readonly unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ status: load ? 'loading' : 'idle' });
  const run = useRef(0);

  const execute = useCallback(() => {
    if (!load) {
      setState({ status: 'idle' });
      return;
    }
    const id = ++run.current;
    setState({ status: 'loading' });
    load().then(
      (data) => id === run.current && setState({ status: 'success', data }),
      (error: unknown) =>
        id === run.current &&
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    execute();
  }, [execute]);

  const refresh = useCallback(() => {
    if (!load) return;
    const id = ++run.current;
    load().then(
      (data) => id === run.current && setState({ status: 'success', data }),
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { state, retry: execute, refresh };
}
