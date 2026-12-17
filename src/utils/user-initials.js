export function userInitials(user) {
  return [user?.firstName, user?.lastName]
    .map(value => value?.trim()?.[0] || '')
    .join('')
    .toUpperCase() || '—';
}

export function userFullName(user) {
  return [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() || 'Employee';
}
