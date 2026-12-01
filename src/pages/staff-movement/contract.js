export const label = (value) =>
  String(value ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (character) => character.toUpperCase())
    .replace(/\bhr\b/gi, 'HR')
    .replace(/\bsbu\b/gi, 'SBU');

export const actionLabel = {
  EDIT: 'Edit request',
  SUBMIT: 'Submit request',
  WITHDRAW: 'Withdraw request',
  AUTHORIZE: 'Authorize request',
  RETURN: 'Return for correction',
  RESUBMIT: 'Resubmit request',
  CANCEL: 'Cancel movement',
  ACCEPT: 'Accept movement',
  DECLINE: 'Decline movement',
  AUTHORIZE_RESUMPTION_DATE: 'Authorize early resumption',
  CONFIRM_RESUMPTION: 'Confirm resumption',
};

export const statuses = [
  'PENDING_HR_OFFICER_AUTHORIZATION',
  'PENDING_HR_MANAGER_AUTHORIZATION',
  'PENDING_RECEIVING_SUPERVISOR_ACCEPTANCE',
  'AWAITING_RESUMPTION',
  'RETURNED',
  'COMPLETED',
  'CANCELLED',
  'WITHDRAWN',
];

export const terminalStatuses = ['COMPLETED', 'CANCELLED', 'WITHDRAWN'];

export const message = (error) =>
  error?.message || error?.data?.message || 'The request could not be completed. Review the details and try again.';

export function validateDraft(draft, submit = false) {
  const errors = {};
  if (!draft.employeeId) errors.employeeId = 'Select an eligible direct report.';
  if (submit) {
    if (!draft.form.destinationCompanyId) errors.destinationCompanyId = 'Select the destination SBU.';
    if (!draft.form.destinationDepartmentId) errors.destinationDepartmentId = 'Select the destination department.';
    if (!draft.form.receivingSupervisorId) errors.receivingSupervisorId = 'Select an eligible receiving supervisor.';
    if (!draft.form.expectedResumptionDate) errors.expectedResumptionDate = 'Choose the expected resumption date.';
    if (!draft.form.reason?.trim()) errors.reason = 'Enter the reason for this movement.';
  }
  return errors;
}

export function availableTabs(options) {
  const { capabilities = {} } = options;
  if (capabilities.hrOfficer || capabilities.hrManager) {
    return [
      { key: 'assigned', label: 'Awaiting my authorization', view: 'assigned' },
      { key: 'inProgress', label: 'In progress', view: 'accessible', filter: 'inProgress' },
      { key: 'completed', label: 'Completed', view: 'history', status: 'COMPLETED' },
      { key: 'closed', label: 'Closed', view: 'history', filter: 'closed' },
      ...(capabilities.configure ? [{ key: 'configuration', label: 'Configuration' }] : []),
    ];
  }
  if (capabilities.initiate) {
    return [
      { key: 'outgoing', label: 'Outgoing requests', view: 'outgoing' },
      { key: 'incoming', label: 'Incoming requests', view: 'incoming' },
      { key: 'drafts', label: 'Drafts', view: 'drafts' },
      { key: 'history', label: 'Movement history', view: 'history' },
      ...(capabilities.configure ? [{ key: 'configuration', label: 'Configuration' }] : []),
    ];
  }
  return capabilities.configure ? [{ key: 'configuration', label: 'Configuration' }] : [];
}

export const isRevisionConflict = (error) => /stale|concurrent|revision|changed/i.test(message(error));

export function lagosDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
