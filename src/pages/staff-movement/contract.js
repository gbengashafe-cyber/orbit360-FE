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

export function actionCta(action, record = {}) {
  if (action === 'AUTHORIZE' && record.status === 'PENDING_HR_MANAGER_AUTHORIZATION') {return 'Approve request';}
  return actionLabel[action] || label(action);
}

export function actionTitle(action, record = {}) {
  if (action === 'AUTHORIZE') {
    return record.status === 'PENDING_HR_MANAGER_AUTHORIZATION'
      ? 'Approve staff movement'
      : 'Authorize staff movement';
  }
  return {
    RETURN: 'Return movement for correction',
    ACCEPT: 'Accept staff movement',
    DECLINE: 'Decline staff movement',
    AUTHORIZE_RESUMPTION_DATE: 'Authorize early resumption',
    CONFIRM_RESUMPTION: 'Confirm actual resumption',
    CANCEL: 'Cancel staff movement',
    WITHDRAW: 'Withdraw staff movement',
  }[action] || actionCta(action, record);
}

export function actionDescription(action, record = {}) {
  if (action === 'AUTHORIZE') {
    return record.status === 'PENDING_HR_MANAGER_AUTHORIZATION'
      ? 'This request will proceed to the receiving supervisor for acceptance.'
      : 'This request will proceed to the HR Manager for authorization.';
  }
  return {
    RETURN: 'This request will return to the initiating supervisor for correction.',
    ACCEPT: 'This request will move to Awaiting resumption without changing the employee assignment.',
    DECLINE: 'This request will return to the initiating supervisor with your reason.',
    AUTHORIZE_RESUMPTION_DATE: 'The receiving supervisor will be able to confirm the approved early resumption date.',
    CONFIRM_RESUMPTION: 'The approved organizational assignment will be applied after every safety check passes.',
    CANCEL: 'This movement will close without changing the employee assignment.',
    WITHDRAW: 'This request will close without changing the employee assignment.',
  }[action] || 'This decision will be recorded in the movement history.';
}

export function decisionHeading(decision = {}) {
  const stage = decision.stage;
  const action = decision.decision;
  if (stage === 'HR_OFFICER' && action === 'AUTHORIZE') {return 'Authorized by HR Officer';}
  if (stage === 'HR_MANAGER' && action === 'AUTHORIZE') {return 'Authorized by HR Manager';}
  if (stage === 'RECEIVING_SUPERVISOR' && action === 'ACCEPT') {return 'Accepted by Receiving Supervisor';}
  if (stage === 'RECEIVING_SUPERVISOR' && action === 'DECLINE') {return 'Declined by Receiving Supervisor';}
  if (stage === 'RESUMPTION_DATE' && action === 'AUTHORIZE_RESUMPTION_DATE') {return 'Early resumption authorized';}
  if (stage === 'HR_OFFICER' && action === 'RETURN') {return 'Returned by HR Officer';}
  if (stage === 'HR_MANAGER' && action === 'RETURN') {return 'Returned by HR Manager';}
  if (action === 'CANCEL') {return 'Movement cancelled';}
  return label(action);
}

export function auditActionLabel(entry = {}) {
  const action = entry.changes?.action || entry.action;
  return {
    CREATE_DRAFT: 'Created movement draft',
    EDIT: 'Updated movement draft',
    SUBMIT: 'Submitted movement request',
    RESUBMIT: 'Resubmitted movement request',
    AUTHORIZE: 'Authorized movement request',
    RETURN: 'Returned movement for correction',
    ACCEPT: 'Accepted movement',
    DECLINE: 'Declined movement',
    AUTHORIZE_RESUMPTION_DATE: 'Authorized early resumption',
    CONFIRM_RESUMPTION: 'Confirmed resumption',
    CANCEL: 'Cancelled movement',
    WITHDRAW: 'Withdrew movement',
    EMPLOYEE_UPDATED: 'Updated employee assignment',
  }[action] || label(action);
}

export function formatLagosDateTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {return '—';}
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} · ${parts.hour}:${parts.minute} ${parts.dayPeriod.toUpperCase()}`;
}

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
  if (!draft.employeeId) {errors.employeeId = 'Select an eligible direct report.';}
  if (submit) {
    if (!draft.form.destinationCompanyId) {errors.destinationCompanyId = 'Select the destination SBU.';}
    if (!draft.form.destinationDepartmentId) {errors.destinationDepartmentId = 'Select the destination department.';}
    if (!draft.form.receivingSupervisorId) {errors.receivingSupervisorId = 'Select an eligible receiving supervisor.';}
    if (!draft.form.expectedResumptionDate) {errors.expectedResumptionDate = 'Choose the expected resumption date.';}
    if (!draft.form.reason?.trim()) {errors.reason = 'Enter the reason for this movement.';}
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
