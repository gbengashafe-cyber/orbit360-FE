import { people } from './objectives.js';

export const approvalStatuses = ['DRAFT', 'AWAITING_EMPLOYEE_ACKNOWLEDGEMENT', 'CLARIFICATION_REQUESTED', 'PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL', 'RETURNED', 'DECLINED', 'APPROVED', 'ACTIVE', 'SUPERSEDED'];
export const approvalGrants = { view: 'VIEW_KPI_SCORECARD_APPROVALS', employee: 'ACKNOWLEDGE_KPI_SCORECARD', department: 'APPROVE_DEPARTMENT_SCORECARDS', hr: 'APPROVE_KPI_SCORECARDS', reassign: 'REASSIGN_KPI_APPROVALS' };
export const nextApprover = (status) => ({ AWAITING_EMPLOYEE_ACKNOWLEDGEMENT: 'Employee', PENDING_DEPARTMENTAL_APPROVAL: 'Departmental head', PENDING_HR_APPROVAL: 'Authorised HR approver', CLARIFICATION_REQUESTED: 'Assigned reviewer' })[status] || '—';
export const scorecardStatus = (scorecard) => scorecard.approvalStatus || scorecard.status || 'DRAFT';
const transitions = { acknowledge: ['AWAITING_EMPLOYEE_ACKNOWLEDGEMENT', 'PENDING_DEPARTMENTAL_APPROVAL', 'employee'], clarify: [['AWAITING_EMPLOYEE_ACKNOWLEDGEMENT', 'PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL'], 'CLARIFICATION_REQUESTED', 'employee'], departmentApprove: ['PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL', 'department'], approve: ['PENDING_HR_APPROVAL', 'ACTIVE', 'hr'], return: [['PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL'], 'RETURNED', 'hr'], decline: [['PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL'], 'DECLINED', 'hr'], requestClarification: [['PENDING_DEPARTMENTAL_APPROVAL', 'PENDING_HR_APPROVAL'], 'CLARIFICATION_REQUESTED', 'hr'] };
export const grant = (user, key) => Boolean(user?.permissions?.some((permission) => String(permission).toUpperCase() === approvalGrants[key]) || (import.meta.env.DEV && user?.isHR && key !== 'employee'));
export const statusLabel = (status) => status.replaceAll('_', ' ').toLowerCase().replace(/(^| )\S/g, (letter) => letter.toUpperCase());
export const canTransition = (user, scorecard, action) => {
  const rule = transitions[action];
  if (!rule || !grant(user, 'view')) return false;
  const stages = Array.isArray(rule[0]) ? rule[0] : [rule[0]];
  return stages.includes(scorecardStatus(scorecard)) && grant(user, rule[2]) && (rule[2] === 'employee' || scorecard.assignedBy !== user.id);
};
export function transitionScorecard(db, user, action, scorecard, comment = '') {
  if (!canTransition(user, scorecard, action)) throw Error('This approval action is unavailable for your role or the current stage.');
  if (['clarify', 'return', 'decline', 'requestClarification'].includes(action) && !comment.trim()) throw Error('Enter comments for this action.');
  const current = db.scorecards.find((item) => item.id === scorecard.id);
  const target = transitions[action][1];
  const from = scorecardStatus(current);
  current.approvalStatus = target;
  current.nextApprover = nextApprover(target);
  current.lastApprovalComment = comment.trim();
  current.approvalVersion = (current.approvalVersion || 0) + 1;
  if (action === 'acknowledge') { current.acknowledgedBy = user.id; current.acknowledgementComment = comment.trim(); current.acknowledgedAt = new Date().toISOString(); }
  if (action === 'approve') { current.approvedBy = user.id; current.approvedAt = new Date().toISOString(); current.status = 'ACTIVE'; }
  db.approvalHistory ??= [];
  db.approvalHistory.push({ id: crypto.randomUUID(), scorecardId: current.id, action, actor: user.id, comment: comment.trim(), from, to: target, createdAt: new Date().toISOString() });
  return structuredClone(current);
}
export const employeeName = (id) => people[id] || id;
