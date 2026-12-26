import { useCallback, useEffect, useMemo, useState } from 'react';
import { authorizationService } from '@/api/authorization.service';
import { logger } from '@/utils';

const DEFAULT_MODULE = 'loans';
const DEFAULT_ROWS = 25;
const EMPTY_STATS = { total: 0, breakdown: {} };
const NO_ITEMS = [];

export function usePendingAuthorizations() {
  const [selectedModule, setActiveModule] = useState(DEFAULT_MODULE);
  const [rows, setRowsState] = useState(DEFAULT_ROWS);
  // Client state (which page the user asked for) is kept apart from server state (what came back).
  const [pageByModule, setPageByModule] = useState({});
  const [stats, setStats] = useState(EMPTY_STATS);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(null);
  const [itemsByModule, setItemsByModule] = useState({});
  const [paginationByModule, setPaginationByModule] = useState({});
  const [loadedKey, setLoadedKey] = useState(null);
  // The request that failed, so an error never shows for another tab, page or refresh.
  const [failed, setFailed] = useState({ key: null, error: null });
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((previous) => previous + 1), []);

  // The tab list comes from the API, so fall back to its first module if the selected one is absent.
  const modules = useMemo(() => Object.keys(stats.breakdown), [stats.breakdown]);
  const activeModule = modules.includes(selectedModule) ? selectedModule : (modules[0] ?? selectedModule);
  const page = pageByModule[activeModule] ?? 1;

  // A primitive on purpose: depending on `stats.breakdown` (a new object after every count
  // request) re-ran the items request each time the counts came back.
  const hasItems = (stats.breakdown[activeModule] ?? 0) > 0;
  const requestKey = hasItems ? `${activeModule}|${page}|${rows}|${refreshKey}` : null;

  useEffect(() => {
    let active = true;
    setStatsLoading(true);
    setStatsError(null);
    authorizationService
      .getPendingCount()
      .then((result) => {
        if (active) setStats(result.data ?? EMPTY_STATS);
      })
      .catch((error) => {
        if (!active) return;
        logger.error({ caller: 'List pending auth count', payload: error });
        // Old counts would pass for current ones.
        setStats(EMPTY_STATS);
        setStatsError(error);
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!requestKey) return undefined;
    let active = true;
    const apiModuleName = activeModule === 'staffMovement' ? 'staff movement' : activeModule;
    authorizationService
      .getModulePending(apiModuleName, { rows, page })
      .then((result) => {
        if (!active) return;
        const pages = result.pagination?.pages ?? 1;
        if (page > 1 && page > pages) {
          // The page no longer exists (e.g. its last item was just processed): step back and refetch.
          setPageByModule((previous) => ({ ...previous, [activeModule]: Math.max(pages, 1) }));
          return;
        }
        setItemsByModule((previous) => ({ ...previous, [activeModule]: result.data }));
        setPaginationByModule((previous) => ({ ...previous, [activeModule]: result.pagination }));
        setLoadedKey(requestKey);
      })
      .catch((error) => {
        if (!active) return;
        logger.error({ caller: `Load pending ${activeModule} items`, payload: error });
        setFailed({ key: requestKey, error });
        setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey, activeModule, page, rows]);

  const setPage = useCallback((value) => setPageByModule((previous) => ({ ...previous, [activeModule]: value })), [activeModule]);

  const setRows = useCallback((value) => {
    setRowsState(value);
    setPageByModule({});
  }, []);

  // A module with nothing pending shows nothing, whatever an earlier response left in the cache.
  const itemsError = requestKey !== null && failed.key === requestKey ? failed.error : null;
  const items = hasItems && !itemsError ? (itemsByModule[activeModule] ?? NO_ITEMS) : NO_ITEMS;
  const itemsLoading = requestKey !== null && loadedKey !== requestKey;
  const tabIsLoading = (statsLoading && modules.length === 0) || itemsLoading;

  return {
    stats,
    modules,
    activeModule,
    setActiveModule,
    items,
    page,
    setPage,
    pagination: paginationByModule[activeModule],
    rows,
    setRows,
    statsLoading,
    statsError,
    itemsError,
    tabIsLoading,
    refresh,
  };
}
