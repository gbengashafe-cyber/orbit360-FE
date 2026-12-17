import { formatActiveStatus } from '../shared/formatters';
const permissions = (value) => {
  if (!value) {return null;}
  let grants = value;
  if (typeof grants === 'string') {
    try {
      grants = JSON.parse(grants);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(grants)) {return null;}
  return (
    grants
      .map((grant) => (typeof grant === 'string' ? grant : grant.permission))
      .filter(Boolean)
      .sort()
      .join(', ') || null
  );
};
export const jobRoleSchema = {
  module: 'job roles',
  sections: [
    {
      title: 'Job role changes',
      layout: 'comparison',
      fields: [
        { label: 'Title', currentPath: 'currentRoleState.title', requestedPath: 'title' },
        { label: 'Description', currentPath: 'currentRoleState.description', requestedPath: 'description' },
        { label: 'Department', currentPath: 'currentRoleState.jobRoleDepartment.name', requestedPath: 'departmentName' },
        { label: 'Status', currentPath: 'currentRoleState.isActive', requestedPath: 'isActive', formatter: formatActiveStatus },
        {
          label: 'Permissions',
          currentPath: 'currentRoleState.permissions',
          requestedPath: 'permissions',
          formatter: permissions,
        },
      ],
    },
  ],
};
