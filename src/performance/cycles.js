// Fictional directory for the shared performance adapter.
export const employees = [
  ['employee-demo-1', 'Lagos', 'Operations', 'G6', 'Analyst', 'Permanent'],
  ['employee-demo-2', 'Abuja', 'Risk', 'G7', 'Manager', 'Permanent'],
  ['employee-demo-3', 'Lagos', 'Risk', 'G6', 'Analyst', 'Probationary'],
  ['employee-demo-4', 'Abuja', 'Operations', 'G5', 'Associate', 'Contract'],
];
export const dimensions = ['Branch', 'Department', 'Grade', 'Job role', 'Employee category'];
export const choices = {
  type: ['Annual', 'Half-yearly', 'Quarterly', 'Monthly', 'Probationary', 'Custom'],
  frequency: ['Monthly', 'Quarterly', 'Half-yearly', 'At cycle end', 'Custom'],
  purpose: ['Regular performance review', 'Probation review', 'Development review'],
  officer: ['Ada Lawson', 'Emeka Cole'],
  workflow: ['HR officer → HR manager'],
  scale: ['Five-point scale', 'Four-point scale'],
  scoring: ['Weighted KPI average', 'Equal-weight average'],
  reminder: ['Off', '1 day before', '3 days before', '7 days before'],
};
export const labels = {
  name: 'Cycle name',
  code: 'Cycle code',
  description: 'Description',
  type: 'Cycle type',
  purpose: 'Cycle purpose',
  frequency: 'Performance reporting frequency',
  officer: 'Responsible HR officer',
  workflow: 'Approval workflow',
  scale: 'Rating scale',
  scoring: 'Scoring policy',
  reminder: 'Reminder configuration',
  startDate: 'Start date',
  endDate: 'End date',
  assignmentOpen: 'KPI assignment opens',
  assignmentClose: 'KPI assignment closes',
  acknowledge: 'KPI acknowledgement deadline',
  updates: 'Performance update deadline',
  validations: 'Manager validation deadline',
  midReview: 'Mid-cycle review date',
  selfOpen: 'Self-appraisal opens',
  selfClose: 'Self-appraisal closes',
  manager: 'Manager appraisal deadline',
  second: 'Second-level review deadline',
  calibration: 'Calibration deadline',
  final: 'Final approval deadline',
  employeeAck: 'Employee acknowledgement deadline',
  appeal: 'Appeal submission deadline',
};
export const milestones = [
  'assignmentOpen',
  'assignmentClose',
  'acknowledge',
  'midReview',
  'selfOpen',
  'selfClose',
  'manager',
  'second',
  'calibration',
  'final',
  'employeeAck',
  'appeal',
];
export const blankCycle = () => ({
  ...Object.fromEntries(Object.keys(labels).map((key) => [key, ''])),
  purpose: choices.purpose[0],
  scope: 'All employees',
  groups: {},
  periods: [{ updates: '', validations: '' }],
});
export function eligible(cycle) {
  return employees
    .filter(
      (employee) =>
        cycle.scope === 'All employees' ||
        dimensions.every((key, i) => !cycle.groups[key]?.length || cycle.groups[key].includes(employee[i + 1])),
    )
    .map(([id]) => id);
}
export function schedule(cycle) {
  return ['startDate', 'endDate', ...milestones]
    .map((key) => [labels[key], cycle[key]])
    .concat(
      cycle.periods.flatMap((period, i) => ['updates', 'validations'].map((key) => [labels[key] + ' ' + (i + 1), period[key]])),
    )
    .filter(([, date]) => date)
    .sort((a, b) => a[1].localeCompare(b[1]));
}
export function validateCycle(c, others, complete, override) {
  const errors = {};
  const date = (key, val) => {
    if (!val && !complete) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val) || !Number.isFinite(Date.parse(val)) || new Date(val).toISOString().slice(0, 10) !== val)
      errors[key] = 'Enter a valid date.';
  };
  const order = (key, val, min, strict = false) => {
    if (val && min && (val < min || (strict && val === min))) errors[key] = 'Choose a later date in the cycle schedule.';
  };
  for (const key of ['name', 'code', ...Object.keys(choices)]) {
    if ((complete || key === 'name') && !c[key]?.trim()) errors[key] = 'This field is required.';
    if (c[key] && choices[key] && !choices[key].includes(c[key])) errors[key] = 'Choose a listed option.';
  }
  for (const key of ['startDate', 'endDate', ...milestones]) date(key, c[key]);
  order('endDate', c.endDate, c.startDate, true);
  let previous = c.startDate;
  for (const key of milestones) {
    order(key, c[key], previous);
    if (c[key]) previous = c[key];
  }
  if (c.midReview && c.endDate && c.midReview > c.endDate) errors.midReview = 'Choose a date within the review period.';
  let priorValidation = c.acknowledge;
  if (!c.periods.length) errors.periods = 'Add a reporting period.';
  c.periods.forEach((p, i) => {
    for (const key of ['updates', 'validations']) date(key + i, p[key]);
    order('updates' + i, p.updates, priorValidation);
    order('validations' + i, p.validations, p.updates || priorValidation);
    order('selfOpen', c.selfOpen, p.validations || p.updates);
    priorValidation = p.validations || p.updates || priorValidation;
  });
  if (c.scope !== 'All employees' && (!Object.values(c.groups).some((v) => v.length) || !eligible(c).length))
    errors.scope = 'Select an eligible group containing at least one employee.';
  for (const other of others.filter((o) => o.id !== c.id)) {
    if (c.code.trim() && c.code.trim().toUpperCase() === other.code.toUpperCase()) errors.code = 'Cycle code already exists.';
    if (
      !override &&
      !['ARCHIVED', 'CLOSED'].includes(other.status) &&
      c.purpose === other.purpose &&
      c.startDate &&
      c.endDate &&
      c.startDate <= other.endDate &&
      other.startDate <= c.endDate &&
      eligible(c).some((id) => eligible(other).includes(id))
    )
      errors.scope = 'This period overlaps another cycle for the same purpose and employees.';
  }
  return errors;
}
export const grants = {
  view: 'VIEW_KPI_PERFORMANCE_CYCLES',
  manage: 'MANAGE_PERFORMANCE_CYCLES',
  approve: 'APPROVE_PERFORMANCE_CYCLES',
  override: 'OVERRIDE_PERFORMANCE_CYCLE_CONFLICTS',
};
export const permitted = (user, grant) => user?.permissions?.some((p) => String(p).toUpperCase() === grants[grant]);
const transitions = {
  save: [['DRAFT', 'RETURNED'], 'manage', 'DRAFT'],
  submit: [['DRAFT', 'RETURNED'], 'manage', 'PENDING_APPROVAL'],
  approve: [['PENDING_APPROVAL'], 'approve', 'APPROVED'],
  return: [['PENDING_APPROVAL'], 'approve', 'RETURNED'],
  activate: [['APPROVED'], 'manage', 'ACTIVE'],
  amend: [['ACTIVE'], 'manage', 'ACTIVE'],
  close: [['ACTIVE'], 'manage', 'CLOSED'],
  archive: [['CLOSED'], 'manage', 'ARCHIVED'],
};
export function allowed(user, cycle, action) {
  if (!user?.id || !user.isHR || !permitted(user, 'view')) return false;
  if (cycle?.amendment)
    return ['approve', 'return'].includes(action) && permitted(user, 'approve') && user.id !== cycle.submittedBy;
  const rule = transitions[action];
  return (
    rule &&
    permitted(user, rule[1]) &&
    rule[0].includes(cycle?.status || 'DRAFT') &&
    (!['approve', 'return'].includes(action) || user.id !== cycle.submittedBy)
  );
}
export function applyCycle(records, user, action, input, reason = '', requestOverride = false) {
  const old = records.cycles.find((c) => c.id === input.id);
  if ((input.id && !old) || !allowed(user, old, action)) throw Error('This action is unavailable.');
  if (old && old.version !== input.version) throw Error('The cycle changed. Reopen the current version.');
  if ((action === 'return' || action === 'amend' || requestOverride) && !reason.trim()) throw Error('Enter a reason.');
  const editable = ['save', 'submit', 'amend'].includes(action);
  const data = Object.fromEntries(Object.keys(blankCycle()).map((k) => [k, structuredClone(input[k] ?? blankCycle()[k])]));
  const candidate = editable ? { ...old, ...data } : old.amendment && action === 'approve' ? { ...old, ...old.amendment } : old;
  const override = editable
    ? requestOverride && permitted(user, 'override')
    : old.amendment && action === 'approve'
      ? old.amendment.override
      : old.override;
  if (editable || ['approve', 'activate'].includes(action)) {
    const errors = validateCycle(candidate, records.cycles, action !== 'save', override);
    if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors });
  }
  const amendmentDecision = Boolean(old?.amendment);
  const updated = {
    ...(action === 'amend' ? old : candidate),
    id: old?.id || crypto.randomUUID(),
    organisationId: 'org-demo',
    version: (old?.version || 0) + 1,
    status: amendmentDecision ? 'ACTIVE' : transitions[action][2],
    submittedBy: ['amend', 'submit'].includes(action) ? user.id : old?.submittedBy,
    amendment: action === 'amend' ? { ...data, override } : null,
    override: action === 'amend' ? old.override : override,
  };
  if (editable && action !== 'amend') updated.override = override;
  updated.reportingPeriod = updated.code;
  updated.reviewDeadline = updated.final;
  if (old) records.cycles[records.cycles.indexOf(old)] = updated;
  else records.cycles.push(updated);
  records.auditHistory.push({
    recordType: 'cycle',
    recordId: updated.id,
    organisationId: updated.organisationId,
    recordVersion: updated.version,
    actorUserId: user.id,
    action,
    reason,
    createdAt: new Date().toISOString(),
    before: structuredClone(old ?? null),
    after: structuredClone(updated),
  });
  return structuredClone(updated);
}
