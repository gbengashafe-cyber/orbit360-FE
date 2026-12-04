import { localStorageKeys, LocalStorageUtil } from '@/utils/local-storage.util';

export const isLoggedIn = () => Boolean(LocalStorageUtil.get(localStorageKeys.ACCESS_TOKEN));

