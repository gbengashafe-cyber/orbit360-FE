export const ADMIN_MODULES = new Set(['users', 'job roles', 'departments', 'companies']);

export const isAdminModule = (moduleName) => ADMIN_MODULES.has(moduleName);

export const getRequestStatus = (item, moduleName) => (isAdminModule(moduleName) ? item?.requestStatus : item?.status);

export const TRAINING_STATUS = {
  PENDING_SUPERVISOR: 'PENDING_SUPERVISOR_APPROVAL',
  PENDING_HR: 'PENDING_HR_APPROVAL',
};

/** Tab label for a module name from the API: 'job roles' -> 'Job roles'. */
export const moduleLabel = (moduleName) => {
  const words = moduleName === 'staffMovement' ? 'staff movement' : moduleName;
  return words.charAt(0).toUpperCase() + words.slice(1);
};
