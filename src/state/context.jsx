import { userService } from '@/api';
import { logger } from '@/utils';
import { localStorageKeys, LocalStorageUtil } from '@/utils/local-storage.util';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

const CACHE_TTL_MS = 5 * 60 * 1000;
const MD_ROLE_TITLE = 'MANAGING DIRECTOR';

const loadCachedUser = () => {
  try {
    const raw = LocalStorageUtil.get(localStorageKeys.CURRENT_USER);
    if (!raw) return null;

    const saved = JSON.parse(raw);
    const age = Date.now() - new Date(saved.lastFetched).getTime();
    return age > CACHE_TTL_MS ? null : saved;
  } catch (error) {
    logger.error({ caller: 'Reading cached user', payload: error });
    return null;
  }
};

export const GlobalContextProvider = ({ children }) => {
  const location = useLocation();
  const isLoginRoute = location.pathname.startsWith('/login');

  const [currentUser, setCurrentUser] = useState(loadCachedUser);
  const [isLoadingUser, setIsLoadingUser] = useState(() => !loadCachedUser());

  const fetchUser = useCallback(async () => {
    setIsLoadingUser(true);
    try {
      const { data } = await userService.getCurrentUser();
      const user = { ...data, lastFetched: Date.now() };
      LocalStorageUtil.save(user, localStorageKeys.CURRENT_USER);
      setCurrentUser(user);
      return user;
    } catch (error) {
      logger.error({ caller: 'Loading current user', payload: error });
      toast.error('Error loading current user', {
        description: error.message ?? 'Failed to load user profile.',
      });
    } finally {
      setIsLoadingUser(false);
    }
  }, []);

  const clearUser = useCallback(() => {
    LocalStorageUtil.remove(localStorageKeys.CURRENT_USER);
    setCurrentUser(null);
  }, []);

  // Fetch once when we have no user and aren't on the login page.
  useEffect(() => {
    if (isLoginRoute) return;
    if (currentUser) {
      setIsLoadingUser(false);
      return;
    }
    fetchUser();
  }, [isLoginRoute, currentUser, fetchUser]);

  const isAdmin = Boolean(currentUser?.isAdmin);
  const isMD = currentUser?.employeeData?.jobRole?.title?.toUpperCase() === MD_ROLE_TITLE;

  const value = useMemo(
    () => ({ currentUser, isMD, isAdmin, isLoadingUser, refreshUser: fetchUser, clearUser }),
    [currentUser, isMD, isAdmin, isLoadingUser, fetchUser, clearUser],
  );

  return <GlobalContext.Provider value={value}>{children}</GlobalContext.Provider>;
};
