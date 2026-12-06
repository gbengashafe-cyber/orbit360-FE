import { useMemo } from 'react';

/**
 * Normalizes the user's permissions once (null-safe, case-insensitive)
 * so every check in the layout behaves the same way.
 */
export function usePermissions(user) {
  const permissionList = user?.permissions;

  return useMemo(() => {
    const set = new Set((permissionList ?? []).filter(Boolean).map((p) => String(p).toUpperCase()));

    return {
      has: (permission) => set.has(permission.toUpperCase()),
      hasAny: (permissions) => permissions.some((p) => set.has(p.toUpperCase())),
      hasPrefix: (prefix) => [...set].some((p) => p.startsWith(prefix.toUpperCase())),
    };
  }, [permissionList]);
}
