import { formatActiveStatus } from '../shared/formatters';
export const companySchema = {
  module: 'companies',
  sections: [
    {
      title: 'Company changes',
      layout: 'comparison',
      fields: [
        { label: 'Name', currentPath: 'currentCompanyState.name', requestedPath: 'name' },
        { label: 'Description', currentPath: 'currentCompanyState.description', requestedPath: 'description' },
        {
          label: 'Status',
          currentPath: 'currentCompanyState.isActive',
          requestedPath: 'isActive',
          formatter: formatActiveStatus,
        },
      ],
    },
  ],
};
