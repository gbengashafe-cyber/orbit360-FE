export const ADMIN_MODULES = new Set(['users', 'job roles', 'departments', 'companies']);

export const isAdminModule = (moduleName) => ADMIN_MODULES.has(moduleName);

export const getRequestStatus = (item, moduleName) => (moduleName === 'loans' && item?.eventRequests?.length ? item.eventRequests[0].status : isAdminModule(moduleName) ? item?.requestStatus : item?.status);

export const TRAINING_STATUS = {
  PENDING_SUPERVISOR: 'PENDING_SUPERVISOR_APPROVAL',
  PENDING_HR: 'PENDING_HR_APPROVAL',
};
