import { createKpiAssignment, createScorecard } from './contracts.js';
import { people } from './objectives.js';

export const amendmentTypes = ['Target change', 'Weight change', 'KPI addition', 'KPI removal', 'Measurement change', 'Reassignment', 'Other'];
export const amendmentStatuses = ['DRAFT', 'SUBMITTED', 'EMPLOYEE_REVIEW', 'MANAGER_REVIEW', 'HR_APPROVAL', 'RETURNED', 'DECLINED', 'EFFECTIVE'];
export const amendmentGrants = { view: 'VIEW_KPI_AMENDMENTS', request: 'REQUEST_KPI_AMENDMENTS', review: 'REVIEW_KPI_AMENDMENTS', approve: 'APPROVE_KPI_AMENDMENTS', retrospective: 'APPROVE_RETROSPECTIVE_KPI_CHANGES' };
export const hasGrant = (user, key) => Boolean(user?.permissions?.some((permission) => String(permission).toUpperCase() === amendmentGrants[key]) || (import.meta.env.DEV && user?.isHR));
export const statusLabel = (value) => value.replaceAll('_', ' ').toLowerCase().replace(/(^| )\S/g, (letter) => letter.toUpperCase());
export const validEffectiveDate = (date, cycle) => Boolean(date && cycle && date >= cycle.startDate && date <= cycle.endDate);
export const changed = (current, proposed) => current !== proposed;
export function validateAmendment(request, db) {
  const errors = {};
  for (const key of ['employeeId', 'cycleId', 'scorecardId', 'assignmentId', 'type', 'reason', 'effectiveDate', 'scoringTreatment']) if (!String(request[key] || '').trim()) errors[key] = 'This field is required.';
  if (request.cycleId && request.scorecardId && !db.scorecards.some((card) => card.id === request.scorecardId && card.cycleId === request.cycleId && card.employeeId === request.employeeId && card.status === 'ACTIVE')) errors.scorecardId = 'Select an active approved scorecard for this employee and cycle.';
  const cycle = db.cycles.find((item) => item.id === request.cycleId);
  if (request.effectiveDate && !validEffectiveDate(request.effectiveDate, cycle)) errors.effectiveDate = 'Effective date must be inside the performance cycle.';
  if (request.type === 'Other' && !request.proposedValue.trim()) errors.proposedValue = 'Describe the proposed change.';
  if (request.type === 'Weight change' && (!Number.isFinite(Number(request.proposedValue)) || Number(request.proposedValue) <= 0 || Number(request.proposedValue) > 100)) errors.proposedValue = 'Enter a weight between 0 and 100.';
  if (request.type === 'Target change' && (!Number.isFinite(Number(request.proposedValue)) || Number(request.proposedValue) < 0)) errors.proposedValue = 'Enter a valid target.';
  if (request.impact === 'Retrospective' && !request.policyApproval) errors.policyApproval = 'Policy approval is required for retrospective changes.';
  return errors;
}
export function allowed(user, request, action) {
  const rules = { save: ['request', ['DRAFT', 'RETURNED']], submit: ['request', ['DRAFT', 'RETURNED']], employeeReview: ['review', ['EMPLOYEE_REVIEW']], managerReview: ['review', ['MANAGER_REVIEW']], approve: ['approve', ['HR_APPROVAL']], return: ['review', ['EMPLOYEE_REVIEW', 'MANAGER_REVIEW', 'HR_APPROVAL']], decline: ['review', ['EMPLOYEE_REVIEW', 'MANAGER_REVIEW', 'HR_APPROVAL']] };
  const rule = rules[action];
  return Boolean(rule && hasGrant(user, rule[0]) && rule[1].includes(request.status) && (action !== 'approve' || request.requestedBy !== user.id));
}
export function mutateAmendment(db, user, action, input, comment = '') {
  const current = db.kpiAmendments.find((request) => request.id === input.id);
  const request = current || { ...input, id: crypto.randomUUID(), status: 'DRAFT', version: 1 };
  if (!allowed(user, request, action)) throw Error('This amendment action is unavailable.');
  if (['return', 'decline'].includes(action) && !comment.trim()) throw Error('Comments are required for this action.');
  if (['save', 'submit'].includes(action)) {
    Object.assign(request, structuredClone(input));
    if (action === 'submit') { const errors = validateAmendment(request, db); if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors }); request.requestedBy = user.id; }
  }
  const target = { save: 'DRAFT', submit: request.employeeReviewRequired ? 'EMPLOYEE_REVIEW' : 'MANAGER_REVIEW', employeeReview: 'MANAGER_REVIEW', managerReview: 'HR_APPROVAL', approve: 'EFFECTIVE', return: 'RETURNED', decline: 'DECLINED' }[action];
  if (action === 'approve') applyApprovedAmendment(db, request, user);
  request.status = target; request.version += 1; request.lastComment = comment.trim(); request.updatedAt = new Date().toISOString();
  if (!current) db.kpiAmendments.push(request);
  if (!db.amendmentHistory) db.amendmentHistory = [];
  db.amendmentHistory.push({ id: crypto.randomUUID(), amendmentId: request.id, action, actor: user.id, comment: comment.trim(), createdAt: new Date().toISOString(), version: request.version });
  return structuredClone(request);
}
function applyApprovedAmendment(db, request, user) {
  const old = db.scorecards.find((card) => card.id === request.scorecardId);
  const oldAssignments = old.assignmentIds.map((id) => db.assignments.find((assignment) => assignment.id === id));
  const revised = oldAssignments.map((assignment) => ({ ...assignment }));
  const row = revised.find((assignment) => assignment.id === request.assignmentId);
  if (!row) throw Error('The selected KPI is no longer in the approved scorecard.');
  if (request.type === 'Target change') row.targetValue = Number(request.proposedValue);
  if (request.type === 'Weight change') row.weight = Number(request.proposedValue);
  const total = revised.reduce((sum, assignment) => sum + Number(assignment.weight || 0), 0);
  if (total !== 100) throw Error('The approved amendment must leave the scorecard at exactly 100% weight.');
  const version = (old.scorecardVersion || 1) + 1;
  const assignments = revised.map((assignment) => createKpiAssignment({ ...assignment, id: crypto.randomUUID(), scorecardVersion: version, status: 'APPROVED' }));
  db.assignments.push(...assignments);
  const next = createScorecard({ ...old, id: crypto.randomUUID(), assignmentIds: assignments.map((assignment) => assignment.id), scorecardVersion: version, previousScorecardId: old.id, status: 'ACTIVE', approvedBy: user.id, amendmentId: request.id });
  old.status = 'SUPERSEDED';
  db.scorecards.push(next);
  request.approvedBy = user.id; request.approvedScorecardId = next.id; request.originalScorecardId = old.id;
}
export const employeeName = (id) => people[id] || id;
