export const DISCIPLINARY_ROLE_SIMULATION_KEY = 'orbit360.disciplinary-action.role-simulation';
export const DISCIPLINARY_ROLE_CHANGE_EVENT = 'orbit360:disciplinary-action-role-change';

export const DISCIPLINARY_ROLES = {
  INTERNAL_CONTROL: 'internal-control',
  INTERNAL_AUDIT: 'internal-audit',
  HR_OFFICER: 'hr-officer',
  HR_MANAGER: 'hr-manager',
};

const DISCIPLINARY_PERMISSIONS = {
  dashboard: ['INITIATE_DISCIPLINARY', 'VIEW_DISCIPLINARY', 'MANAGE_DISCIPLINARY', 'APPROVE_DISCIPLINARY'],
  initiate: ['INITIATE_DISCIPLINARY'],
  mine: ['INITIATE_DISCIPLINARY'],
  manage: ['MANAGE_DISCIPLINARY', 'APPROVE_DISCIPLINARY'],
  hearing: ['MANAGE_DISCIPLINARY'],
  investigation: ['MANAGE_DISCIPLINARY'],
  decisions: ['MANAGE_DISCIPLINARY'],
  approvals: ['APPROVE_DISCIPLINARY'],
  history: ['VIEW_DISCIPLINARY', 'MANAGE_DISCIPLINARY', 'APPROVE_DISCIPLINARY'],
  reports: ['VIEW_DISCIPLINARY', 'MANAGE_DISCIPLINARY', 'APPROVE_DISCIPLINARY'],
  settings: ['ADMINISTER_DISCIPLINARY'],
};

const ROLE_CAPABILITIES = {
  [DISCIPLINARY_ROLES.INTERNAL_CONTROL]: ['dashboard', 'initiate', 'mine'],
  [DISCIPLINARY_ROLES.INTERNAL_AUDIT]: ['dashboard', 'initiate', 'mine'],
  [DISCIPLINARY_ROLES.HR_OFFICER]: ['dashboard', 'initiate', 'mine', 'manage', 'hearing', 'investigation', 'decisions', 'history', 'reports'],
  [DISCIPLINARY_ROLES.HR_MANAGER]: ['dashboard', 'manage', 'approvals', 'history', 'reports'],
};

const normalise = (value) => value?.toString().trim().toUpperCase() ?? '';

const userPermissions = (user) => (user?.permissions ?? []).map(normalise);

const hasPermission = (user, permissions) => {
  const granted = userPermissions(user);
  return permissions.some((permission) => granted.includes(permission));
};

const roleFromUser = (user) => {
  const roleTitle = normalise(user?.employeeData?.jobRole?.title ?? user?.employeeData?.jobRole?.name);

  if (/INTERNAL CONTROL/.test(roleTitle)) return DISCIPLINARY_ROLES.INTERNAL_CONTROL;
  if (/INTERNAL AUDIT/.test(roleTitle)) return DISCIPLINARY_ROLES.INTERNAL_AUDIT;
  if (/HUMAN RESOURCES MANAGER|HR MANAGER/.test(roleTitle)) return DISCIPLINARY_ROLES.HR_MANAGER;
  if (/HUMAN RESOURCES OFFICER|HR OFFICER/.test(roleTitle)) return DISCIPLINARY_ROLES.HR_OFFICER;

  if (hasPermission(user, ['APPROVE_DISCIPLINARY'])) return DISCIPLINARY_ROLES.HR_MANAGER;
  if (hasPermission(user, ['MANAGE_DISCIPLINARY'])) return DISCIPLINARY_ROLES.HR_OFFICER;
  return null;
};

export const getDevelopmentRoleSimulation = () => {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return null;
  return window.localStorage.getItem(DISCIPLINARY_ROLE_SIMULATION_KEY) || null;
};

export const setDevelopmentRoleSimulation = (role) => {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return;

  if (role) window.localStorage.setItem(DISCIPLINARY_ROLE_SIMULATION_KEY, role);
  else window.localStorage.removeItem(DISCIPLINARY_ROLE_SIMULATION_KEY);

  window.dispatchEvent(new Event(DISCIPLINARY_ROLE_CHANGE_EVENT));
};

export const getDisciplinaryRole = (user) => {
  const simulatedRole = getDevelopmentRoleSimulation();
  if (simulatedRole) return simulatedRole;

  const authenticatedRole = roleFromUser(user);
  if (authenticatedRole) return authenticatedRole;

  return null;
};

export const canAccessDisciplinaryCapability = (user, capability) => {
  if (!user?.email) return false;
  if (capability === 'settings') return hasPermission(user, DISCIPLINARY_PERMISSIONS.settings);
  const simulated = getDevelopmentRoleSimulation();
  const role = simulated || roleFromUser(user);
  if (!ROLE_CAPABILITIES[role]?.includes(capability)) return false;
  return Boolean(simulated || hasPermission(user, DISCIPLINARY_PERMISSIONS[capability] || []));
};

export const canViewDisciplinarySettings = (user) => {
  return hasPermission(user, DISCIPLINARY_PERMISSIONS.settings);
};


export function canDecideDisciplinaryReport(user) {
  const simulated = getDevelopmentRoleSimulation();
  return Boolean(user?.email && (simulated || roleFromUser(user)) === 'hr-manager' &&
    (hasPermission(user, DISCIPLINARY_PERMISSIONS.approvals) ||
      (simulated === 'hr-manager' && user.email.toLowerCase() === 'test-hr-manager@gmail.com')));
}
