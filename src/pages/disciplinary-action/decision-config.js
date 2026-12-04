export {decisionDescriptions,decisionFields} from './configuration-defaults.js';
import {names,fieldsFor} from './configuration.js';
export const blankDecision = () => ({
  id: crypto.randomUUID(),
  type: '',
  description: '',
  custom: '',
  additional: '',
  scope: 'Overall Case',
  fields: {},
});
export function selectDecision(row, type) {
  return { ...row, type, description: '', custom: '', fields: {} };
}
export function effectiveDate(row) {
  return (
    row.fields['Proposed Effective Date'] || row.fields['Warning Effective Date'] || row.fields['Suspension Start Date'] || '—'
  );
}
export function suspensionDays(start, end) {
  return start && end && end >= start ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1 : '';
}
export function decisionError(row, rows, report) {
  const { type, scope, fields } = row;
  if (!names('DC Decisions').includes(type)) return 'Choose a DC decision.';
  if (type === 'Others' ? !row.custom?.trim() : !names('Decision Descriptions',type).includes(row.description))
    return 'Enter a valid decision description.';
  const finding =
    scope === 'Overall Case'
      ? report['Overall Finding Outcome']
      : report.allegations?.find((a) => a.reference === scope)?.['Finding Outcome'];
  if (!finding) return 'Select a recorded finding or the overall case.';
  const established = ['Substantiated', 'Partially Substantiated'].includes(finding);
  if (type === 'Exonerated' && established) return 'Exoneration conflicts with the selected finding.';
  if (!['Others', 'Exonerated', 'Further Investigation'].includes(type) && !established)
    return 'A disciplinary sanction requires a substantiated finding for this scope.';
  if (type === 'Further Investigation' && !['Partially Substantiated', 'Inconclusive'].includes(finding))
    return 'Select a scope with unresolved findings.';
  for (const other of rows.filter((r) => r.id !== row.id)) {
    if (scope === other.scope && type === other.type) return 'This decision already exists for this allegation or case.';
    if (scope !== other.scope && scope !== 'Overall Case' && other.scope !== 'Overall Case') continue;
    if (
      type !== other.type &&
      (['Exonerated', 'Further Investigation'].some((t) => [type, other.type].includes(t)) ||
        ['Termination', 'Dismissal'].every((t) => [type, other.type].includes(t)))
    )
      return 'These decisions conflict for the selected scope.';
  }
  for (const k of fieldsFor(type)) {
    if (!String(fields[k] ?? '').trim() && k !== 'Warning Expiry Date') return 'Complete ' + k + '.';
    if (k.includes('Amount') && (!Number.isFinite(Number(fields[k])) || Number(fields[k]) < 0))
      return k + ' must be a non-negative amount.';
  }
  if (type === 'Suspension') {
    if (fields['Suspension End Date'] < fields['Suspension Start Date']) return 'Suspension end precedes the start.';
    if (Number(fields['Duration in Days']) !== suspensionDays(fields['Suspension Start Date'], fields['Suspension End Date']))
      return 'Check the suspension duration.';
    if (fields['Resumption Date'] < fields['Suspension End Date']) return 'Resumption precedes the suspension end.';
    if (fields['Pay Status'] !== (row.description === 'Suspension With Pay' ? 'With pay' : 'Without pay'))
      return 'Pay status must match the selected description.';
  }
  if (fields['Warning Expiry Date'] && fields['Warning Expiry Date'] < fields['Warning Effective Date'])
    return 'Warning expiry precedes its effective date.';
  return '';
}
export function putDecision(rows, row, report) {
  const error = decisionError(row, rows, report);
  if (error) throw new Error(error);
  return rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row];
}
export const removeDecision = (rows, id) => rows.filter((r) => r.id !== id);
