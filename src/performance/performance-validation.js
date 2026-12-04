import { score } from './kpi-library.js';

export const validationStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'VALIDATED', 'RETURNED', 'ADDITIONAL_EVIDENCE_REQUIRED', 'DECLINED', 'DISPUTED'];
export const validationGrants = { view: 'VIEW_PERFORMANCE_VALIDATION', review: 'VALIDATE_PERFORMANCE_ACHIEVEMENTS', evidence: 'REQUEST_PERFORMANCE_EVIDENCE', adjust: 'ADJUST_VALIDATED_ACHIEVEMENTS', escalate: 'ESCALATE_DISPUTED_PERFORMANCE' };
export const canValidate = (user, achievement, action) => { const required = { review: 'review', validate: 'review', return: 'review', evidence: 'evidence', decline: 'review', adjust: 'adjust', escalate: 'escalate' }[action]; const permitted = user?.permissions?.some((permission) => String(permission).toUpperCase() === validationGrants[required]) || (import.meta.env.DEV && user?.isHR); return Boolean(required && permitted && ['SUBMITTED', 'UNDER_REVIEW', 'RETURNED', 'ADDITIONAL_EVIDENCE_REQUIRED', 'DISPUTED'].includes(achievement.submissionStatus || achievement.validationStatus)); };
export const validationLabel = (status) => String(status || '').replaceAll('_', ' ').toLowerCase().replace(/(^| )\S/g, (letter) => letter.toUpperCase());
export function validateAction(db, user, action, input) {
  if (!canValidate(user, input, action)) throw Error('This validation action is unavailable for your role or the current status.');
  if (['return', 'evidence', 'decline', 'adjust', 'escalate'].includes(action) && !input.reviewerComment?.trim()) throw Error('Reviewer comments are required for this action.');
  if (action === 'adjust' && (!input.proposedValidatedValue || !input.adjustmentReason?.trim() || !input.adjustmentEvidence?.length)) throw Error('Adjustment value, reason and supporting evidence are required.');
  const previous = input.validationStatus;
  const next = { validate: 'VALIDATED', return: 'RETURNED', evidence: 'ADDITIONAL_EVIDENCE_REQUIRED', decline: 'DECLINED', adjust: 'VALIDATED', escalate: 'DISPUTED', review: 'UNDER_REVIEW' }[action];
  if (action === 'validate' || action === 'adjust') { const assignment = db.assignments.find((item) => item.id === input.assignmentId); const kpi = db.kpiPublications.find((item) => item.id === assignment?.kpiDefinitionId && item.version === assignment?.kpiVersion); if (!score(kpi, action === 'adjust' ? input.proposedValidatedValue : input.achievedValue).value && Number(input.achievedValue) !== 0) throw Error('The validated achievement is outside the KPI measurement rules.'); }
  input.validationStatus = next; input.submissionStatus = next; input.validatedValue = action === 'adjust' ? Number(input.proposedValidatedValue) : Number(input.achievedValue); input.reviewerId = user.id; input.reviewerComment = input.reviewerComment?.trim() || ''; input.validationVersion = (input.validationVersion || 0) + 1; input.previousValidationStatus = previous; input.validatedAt = new Date().toISOString();
  db.achievementHistory ??= []; db.achievementHistory.push({ id: crypto.randomUUID(), achievementId: input.id, action, actor: user.id, from: previous, to: next, originalValue: input.achievedValue, validatedValue: input.validatedValue, comment: input.reviewerComment, createdAt: new Date().toISOString() });
  return structuredClone(input);
}
