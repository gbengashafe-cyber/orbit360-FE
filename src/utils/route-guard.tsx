import { Navigate, Outlet } from 'react-router';
import { useGlobalContext } from '@/state/context';

export function RequireAdmin({ loginPath = '/login', forbiddenPath = '/' }) {
  const { currentUser } = useGlobalContext();

  if (!currentUser) {
    return <Navigate to={loginPath} replace />;
  }

  const allowed = currentUser.profileType === 'ADMIN' && currentUser.permissionSet === 'USER_ADMIN';

  return allowed ? <Outlet /> : <Navigate to={forbiddenPath} replace />;
}
