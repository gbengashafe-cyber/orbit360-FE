import { formatActiveStatus } from '../shared/formatters';
export const departmentSchema = {
  module: 'departments',
  sections: [
    {
      title: 'Department changes',
      layout: 'comparison',
      fields: [
        { label: 'Name', currentPath: 'currentDepartmentState.name', requestedPath: 'name' },
        { label: 'Description', currentPath: 'currentDepartmentState.description', requestedPath: 'description' },
        { label: 'Company', currentPath: 'currentDepartmentState.company.name', requestedPath: 'companyName' },
        {
          label: 'Status',
          currentPath: 'currentDepartmentState.isActive',
          requestedPath: 'isActive',
          formatter: formatActiveStatus,
        },
      ],
    },
  ],
};
