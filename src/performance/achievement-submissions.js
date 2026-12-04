import { score } from './kpi-library.js';

export const submissionStatuses = ['DRAFT', 'SUBMITTED', 'RETURNED', 'WITHDRAWN', 'VALIDATED', 'DECLINED'];
export const achievementGrants = { view: 'VIEW_PERFORMANCE_UPDATES', submit: 'SUBMIT_PERFORMANCE_ACHIEVEMENTS', owner: 'MANAGE_PERFORMANCE_DATA' };
export const hasAchievementGrant = (user, key) => Boolean(user?.permissions?.some((permission) => String(permission).toUpperCase() === achievementGrants[key]) || (import.meta.env.DEV && (user?.isHR || key === 'submit')));
export const achievementStatus = (achievement) => achievement.submissionStatus || (achievement.validationStatus === 'VALIDATED' ? 'VALIDATED' : 'DRAFT');
export function validateAchievement(item, db, complete = true) {
  const errors = {};
  for (const key of ['employeeId', 'assignmentId', 'cycleId', 'reportingPeriod', 'achievementDate']) if (complete && !String(item[key] || '').trim()) errors[key] = 'This field is required.';
  const assignment = db.assignments.find((value) => value.id === item.assignmentId && value.employeeId === item.employeeId && value.status === 'APPROVED');
  if (!assignment) errors.assignmentId = 'Select an active assigned KPI.';
  if (item.cycleId && assignment && assignment.cycleId !== item.cycleId) errors.cycleId = 'This KPI belongs to another cycle.';
  if (item.actualValue !== '' && item.actualValue != null && !Number.isFinite(Number(item.actualValue))) errors.actualValue = 'Enter a valid numeric achievement.';
  if (item.actualValue !== '' && Number(item.actualValue) < 0 && !['Lower is better'].includes(item.direction)) errors.actualValue = 'Negative achievement is not permitted for this KPI.';
  if (assignment && item.reportingPeriod && !db.cycles.find((cycle) => cycle.id === assignment.cycleId)?.reportingPeriod?.includes(item.reportingPeriod) && item.reportingPeriod !== 'Current period') errors.reportingPeriod = 'Choose a valid reporting period.';
  if (item.late && !item.lateExplanation?.trim()) errors.lateExplanation = 'Explain the late submission.';
  if (item.exceptional && !item.exceptionExplanation?.trim()) errors.exceptionExplanation = 'Explain the exceptional result.';
  const kpi = assignment && db.kpiPublications.find((value) => value.id === assignment.kpiDefinitionId && value.version === assignment.kpiVersion);
  if (complete && kpi?.evidence === 'Yes' && !item.evidence?.length) errors.evidence = 'Supporting evidence is required for this KPI.';
  if (complete && item.actualValue !== '' && kpi) { const preview = score(kpi, item.actualValue); if (preview.message) errors.actualValue = preview.message; }
  if (item.duplicateOfficial && item.submissionStatus === 'SUBMITTED') errors.duplicate = 'An official submission already exists for this KPI and reporting period.';
  return errors;
}
export const blankAchievement = (assignment, cycleId) => ({ id: null, employeeId: '', assignmentId: assignment?.id || '', cycleId: cycleId || assignment?.cycleId || '', reportingPeriod: '', actualValue: '', achievementDate: '', dataSource: 'Manual entry', employeeExplanation: '', accomplishments: '', challenges: '', correctiveActions: '', evidence: [], approvedLinks: [], additionalComments: '', submissionStatus: 'DRAFT', late: false, lateExplanation: '', exceptional: false, exceptionExplanation: '', revision: 1 });
export function mutateAchievement(db, user, action, input) {
  if (!hasAchievementGrant(user, 'submit')) throw Error('Performance submission permission required.');
  const current = db.achievements.find((item) => item.id === input.id);
  if (current && ['VALIDATED', 'DECLINED'].includes(achievementStatus(current))) throw Error('Validated achievements are read-only.');
  if (current && achievementStatus(current) === 'SUBMITTED' && action !== 'withdraw') throw Error('Submitted achievements cannot be edited before review.');
  if (action === 'withdraw' && (!current || !['SUBMITTED', 'RETURNED'].includes(achievementStatus(current)))) throw Error('This achievement cannot be withdrawn.');
  const next = structuredClone(current || input); Object.assign(next, structuredClone(input)); next.id = current?.id || crypto.randomUUID();
  if (['submit', 'resubmit'].includes(action)) { const duplicate = db.achievements.some((item) => item.id !== next.id && item.employeeId === next.employeeId && item.assignmentId === next.assignmentId && item.reportingPeriod === next.reportingPeriod && ['SUBMITTED', 'VALIDATED'].includes(achievementStatus(item))); next.duplicateOfficial = duplicate; const errors = validateAchievement(next, db, true); if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors }); next.submissionStatus = 'SUBMITTED'; next.validationStatus = 'PENDING'; }
  if (action === 'save') { const errors = validateAchievement(next, db, false); if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors }); next.submissionStatus = 'DRAFT'; }
  if (action === 'withdraw') next.submissionStatus = 'WITHDRAWN';
  next.revision = (current?.revision || 0) + 1; next.updatedAt = new Date().toISOString();
  if (current) db.achievements[db.achievements.indexOf(current)] = next; else db.achievements.push(next);
  db.achievementHistory ??= []; db.achievementHistory.push({ id: crypto.randomUUID(), achievementId: next.id, action, revision: next.revision, actor: user.id, createdAt: new Date().toISOString(), snapshot: structuredClone(next) });
  return structuredClone(next);
}
