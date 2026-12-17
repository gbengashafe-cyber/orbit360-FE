import { userService } from '@/api';
import { logger } from '@/utils';
import { localStorageKeys, LocalStorageUtil } from '@/utils/local-storage.util';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';

const GlobalContext = createContext({
  currentUser: null,
  isMD: false,
  isAdmin: false,
  isLoadingUser: false,
  refreshUser: async () => {},
  clearUser: () => {},
});

export const useGlobalContext = () => useContext(GlobalContext);

const CURRENT_USER_KEY = ['currentUser'];
const STALE_TIME_MS = 5 * 60 * 1000;
const MD_ROLE_TITLE = 'MANAGING DIRECTOR';

// Cache shape: { user, fetchedAt }
const readCachedUser = () => {
  try {
    const raw = LocalStorageUtil.get(localStorageKeys.CURRENT_USER);
    if (!raw) {return null;}

    const { user, fetchedAt } = JSON.parse(raw);
    if (!user || !fetchedAt || Date.now() - fetchedAt > STALE_TIME_MS) {return null;}

    return { user, fetchedAt };
  } catch (error) {
    logger.error({ caller: 'Reading cached user', payload: error });
    return null;
  }
};

export const GlobalContextProvider = ({ children }) => {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const isLoginRoute = pathname.startsWith('/login');

  // Read once so initialData and initialDataUpdatedAt come from the same snapshot
  const cached = useMemo(readCachedUser, []);

  const {
    data: currentUser = null,
    isLoading: isLoadingUser,
    error,
    refetch,
  } = useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: async () => {
      const { data } = await userService.getCurrentUser();
      LocalStorageUtil.save({ user: data, fetchedAt: Date.now() }, localStorageKeys.CURRENT_USER);
      return data;
    },
    enabled: !isLoginRoute,
    staleTime: STALE_TIME_MS,
    initialData: cached?.user,
    initialDataUpdatedAt: cached?.fetchedAt,
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!error) {return;}
    logger.error({ caller: 'Loading current user', payload: error });
    toast.error('Error loading current user', {
      description: error.message ?? 'Failed to load user profile.',
    });
  }, [error]);

  const clearUser = useCallback(() => {
    LocalStorageUtil.remove(localStorageKeys.CURRENT_USER);
    queryClient.removeQueries({ queryKey: CURRENT_USER_KEY });
  }, [queryClient]);

  const isAdmin = Boolean(currentUser?.isAdmin);
  const isMD = currentUser?.employeeData?.jobRole?.title?.toUpperCase() === MD_ROLE_TITLE;

  const value = useMemo(
    () => ({ currentUser, isMD, isAdmin, isLoadingUser, refreshUser: refetch, clearUser }),
    [currentUser, isMD, isAdmin, isLoadingUser, refetch, clearUser],
  );

  return <GlobalContext.Provider value={value}>{children}</GlobalContext.Provider>;
};
