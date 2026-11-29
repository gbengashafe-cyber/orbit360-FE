export const label = (value) =>
  String(value ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (x) => x.toUpperCase())
    .replace(/\bhod\b/gi, 'HOD')
    .replace(/\bhr\b/gi, 'HR');
export const flags = ['gradeChange', 'legalEntityChange', 'compensationImplication', 'policyException'];
export const lookup = {
  departmentId: 'departments',
  designationId: 'designations',
  positionId: 'positions',
  managerId: 'managers',
  branchId: 'branches',
  locationId: 'locations',
  gradeId: 'grades',
  costCentreId: 'costCentres',
  legalEntityId: 'legalEntities',
  employeeId: 'employees',
  categoryId: 'categories',
  hrUserId: 'users',
  userId: 'users',
  principalUserId: 'users',
  delegateUserId: 'users',
};
export const display = (key, value, o) =>
  value == null || value === ''
    ? 'Unavailable'
    : lookup[key]
      ? o[lookup[key]]?.find((row) => row.id === Number(value))?.name ||
        (key === 'employeeId' && o.managers?.find((row) => row.id === Number(value))?.name) ||
        '#' + value
      : typeof value === 'boolean'
        ? value
          ? 'Yes'
          : 'No'
        : String(value);
export function paths(o) {
  return [
    'EMPLOYEE_VOLUNTARY',
    ...(o.scopes.HR_OFFICER?.length ? ['HR_PLANNING', 'EXECUTIVE_DIRECTED'] : []),
    ...['CURRENT_HOD', 'RECEIVING_HOD'].filter((k) => o.scopes[k]?.length),
  ];
}
export function subjects(path, o) {
  return o.employees.filter((p) =>
    path === 'EMPLOYEE_VOLUNTARY'
      ? p.id === o.employeeId
      : p.id !== o.employeeId &&
        (path === 'RECEIVING_HOD'
          ? o.scopes.RECEIVING_HOD?.some((id) => id !== p.departmentId)
          : o.scopes[path === 'CURRENT_HOD' ? path : 'HR_OFFICER']?.includes(p.departmentId)),
  );
}
export const evidence = {
  HR_PRELIMINARY: [
    'eligibility',
    'headcount',
    'position',
    'competency',
    'pendingMatters',
    'compensation',
    'policy',
    'manualVerification',
    'recommendation',
  ],
  CURRENT_HOD: ['earliestRelease', 'handover', 'outstandingResponsibilities', 'replacement', 'operationalRisks', 'conditions'],
  RECEIVING_HOD: [
    'responsibilities',
    'jobDescription',
    'reporting',
    'suitability',
    'resumption',
    'costCentre',
    'kpis',
    'training',
    'conditions',
  ],
  HR_RECOMMENDATION: ['recommendation', 'conditions', 'policyExceptions', 'compensation', 'handoverDeadline'],
};
export function findings(action, r) {
  if (action === 'SUBMIT' || (action === 'RESUBMIT' && r.renewEndorsement)) return evidence[r.path] || [];
  return ['FORWARD', 'ENDORSE', 'CONDITIONAL_RELEASE', 'ACCEPT', 'RECOMMEND'].includes(action) ? evidence[r.stage] || [] : [];
}
export const reasonRequired = (action, status) =>
  ['OBJECT', 'RETURN', 'CLARIFY', 'DECLINE', 'ESCALATE', 'RESOLVE', 'CANCEL'].includes(action) ||
  (action === 'RESUBMIT' && status === 'CLARIFICATION');
export function validate(draft, submit) {
  const { form: f } = draft;
  const errors = {};
  for (const key of ['path', 'employeeId', ...(submit ? ['categoryId'] : [])]) if (!draft[key]) errors[key] = 'Select an option.';
  if ((submit || draft.path === 'RECEIVING_HOD') && !f.departmentId) errors.departmentId = 'Select a department.';
  if (submit && !f.effectiveDate) errors.effectiveDate = 'Choose an effective date.';
  if (submit) {
    for (const key of ['duration', 'reason', 'justification', 'replacementRequired', 'compensationImplication'])
      if (f[key] == null || String(f[key]).trim() === '') errors[key] = 'Complete this field.';
    if (!f.positionId && !f.designationId) errors.designationId = 'Choose a designation or position.';
    if (draft.path === 'EXECUTIVE_DIRECTED' && !f.directiveReference)
      errors.directiveReference = 'Enter the directive reference.';
    if (f.duration === 'TEMPORARY' && !f.endDate) errors.endDate = 'Choose an end date.';
  }
  if (f.endDate && f.endDate < f.effectiveDate) errors.endDate = 'Choose a date on or after the effective date.';
  return errors;
}
export function tabs(o, hr, assigned) {
  const reviewer = Object.keys(o.scopes).length > 0 || assigned > 0;
  const approvals = reviewer ? ['assigned'] : [];
  return [
    ...(hr ? ['accessible', ...approvals, 'initiated', 'drafts'] : ['initiated', 'incoming', 'drafts', ...approvals]),
    ...(o.configure ? ['configuration'] : []),
  ];
}
export const tabNames = {
  drafts: 'Drafts',
  accessible: 'All requests',
  initiated: 'My requests',
  incoming: 'Incoming movements',
  assigned: 'My approvals',
  configuration: 'Configuration',
};
export const statuses = [
  'DRAFT',
  'PENDING_HR_VALIDATION',
  'PENDING_CURRENT_HOD',
  'PENDING_RECEIVING_HOD',
  'PENDING_FINAL_HR_REVIEW',
  'PENDING_FINAL_APPROVAL',
  'PENDING_ADDITIONAL_APPROVAL',
  'CLARIFICATION',
  'RETURNED',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
  'CANCELLED',
];
export const message = (e) => e?.message || 'The request could not be completed. Try again.';
