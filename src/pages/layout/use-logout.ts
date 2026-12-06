import { userService } from '@/api';
import { logger } from '@/utils';
import { localStorageKeys, LocalStorageUtil } from '@/utils/local-storage.util';
import { useCallback } from 'react';

// Single place that knows which keys make up a session.
// Reuse it from a 401 interceptor so the two paths can't drift apart.
export const clearSession = () => {
  LocalStorageUtil.remove(localStorageKeys.ACCESS_TOKEN);
  LocalStorageUtil.remove(localStorageKeys.ACCESS_TOKEN_EXPIRES_AT);
  LocalStorageUtil.remove(localStorageKeys.CURRENT_USER);
};

export function useLogout() {
  return useCallback(async () => {
    try {
      await userService.logout();
    } catch (error) {
      // Offline or token already expired: still clear the local session
      logger.error({ caller: 'Logging out', payload: error });
    } finally {
      clearSession();
      window.location.href = '/login'; // full reload also resets the in-memory query cache
    }
  }, []);
}
