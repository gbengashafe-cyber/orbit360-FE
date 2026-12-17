import { ADMIN_MODULES, TRAINING_STATUS } from './authorization-constants';

const APPROVAL_PERMISSIONS = {
  complaints: 'APPROVE_COMPLAINTS',
  loans: 'APPROVE_LOANS',
  payrolls: 'APPROVE_PAYROLLS',
  'payroll overrides': 'APPROVE_PAYROLL_OVERRIDE',
  employees: 'APPROVE_EMPLOYEES',
  'job postings': 'APPROVE_JOB_POSTINGS',
  exits: 'APPROVE_EXITS',
};
const TRAINING_FINAL_PERMISSION = 'APPROVE_TRAINING_REQUESTS';

export function canAuthorizeRequest(moduleName, item, user) {
  if (!item || !user) {return false;}

  if (ADMIN_MODULES.has(moduleName)) {
    const isUserAdmin = user.profileType === 'ADMIN' && user.permissionSet === 'USER_ADMIN';
    const makerIsChecker = Number(item.requestedBy) === Number(user.id);
    return isUserAdmin && !makerIsChecker;
  }

  if (moduleName === 'leaves') {return Boolean(user.isSupervisor);}
  if (moduleName === 'payroll overrides' && Number(item.requestedBy) === Number(user.id)) {return false;}
  if (moduleName === 'training requests' && item.status === TRAINING_STATUS.PENDING_SUPERVISOR) {return Boolean(user.isSupervisor);}

  const requiredPermission =
    moduleName === 'training requests' && item.status === TRAINING_STATUS.PENDING_HR
      ? TRAINING_FINAL_PERMISSION
      : APPROVAL_PERMISSIONS[moduleName];
  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  return Boolean(requiredPermission && permissions.some((permission) => String(permission).toUpperCase() === requiredPermission));
}
