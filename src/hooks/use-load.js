import { logger } from '@/utils';
import { useCallback, useEffect, useRef, useState } from 'react';

const LOADING = { loading: true, data: null, error: null };

/**
 * Loads page data and keeps loading, error and data apart, so a failed request never looks like an empty list.
 * `fetcher` must be stable (useCallback); a new one, for example for another page, replaces the request in progress.
 * Only the latest request may update the page (the fetcher gets an AbortSignal to cancel the older one), and earlier data is cleared when a request starts or fails.
 *
 * const { data, loading, error, reload } = useLoad(useCallback(() => loanService.getMyLoans({ page, rows }), [page, rows]));
 *
 * `enabled: false` waits in the loading state. `reload({ silent: true })` keeps the current data until the reply arrives.
 */
export function useLoad(fetcher, { enabled = true } = {}) {
  const [state, setState] = useState(LOADING);
  const latest = useRef(null);

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      latest.current?.abort();
      const controller = new AbortController();
      latest.current = controller;
      setState((previous) => (silent === true ? { ...previous, error: null } : LOADING));
      try {
        const data = await fetcher(controller.signal);
        if (!controller.signal.aborted) setState({ loading: false, data, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        logger.error({ caller: 'Load page data', payload: error });
        setState({ loading: false, data: null, error: error ?? new Error('Request failed') });
      }
    },
    [fetcher],
  );

  useEffect(() => {
    if (enabled) reload();
    else setState(LOADING);
    return () => latest.current?.abort();
  }, [enabled, reload]);

  return { ...state, reload };
}
