export const userSchema = {
  module: 'users',
  sections: [
    {
      title: 'Account changes',
      layout: 'comparison',
      fields: [
        { label: 'First name', currentPath: 'currentUserState.firstName', requestedPath: 'firstName' },
        { label: 'Last name', currentPath: 'currentUserState.lastName', requestedPath: 'lastName' },
        { label: 'Email', currentPath: 'currentUserState.email', requestedPath: 'email' },
        { label: 'Profile image', currentPath: 'currentUserState.profileImage', requestedPath: 'profileImage' },
        { label: 'Employee ID', currentPath: 'currentUserState.employeeId', requestedPath: 'employeeId' },
        { label: 'Profile type', currentPath: 'currentUserState.profileType', requestedPath: 'profileType' },
        { label: 'Permission set', currentPath: 'currentUserState.permissionSet', requestedPath: 'permissionSet' },
        { label: 'Account status', currentPath: 'currentUserState.status', requestedPath: 'status' },
      ],
    },
  ],
};
