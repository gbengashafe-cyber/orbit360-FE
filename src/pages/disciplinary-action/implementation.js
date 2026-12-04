import { effectiveDate } from './decision-config.js';

export const implementationStatuses = [
  'Not Started',
  'In Progress',
  'Implemented',
  'Overdue',
  'Cancelled Through Authorised Process',
  'Not Applicable',
];
export const categories = [
  'Approved Disciplinary Sanctions',
  'Exonerated Cases',
  'Declined Reports',
  'Cases Requiring Further Investigation',
];
export const resolved = (status) => ['Implemented', 'Cancelled Through Authorised Process', 'Not Applicable'].includes(status);
export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

export function historyRows(c) {
  const rows = [];
  for (const review of c.approvalHistory || []) {
    if (!['Approved', 'Declined'].includes(review.status)) continue;
    const report = c.submittedReports?.find((r) => r.version === review.version);
    if (!report) continue;
    const decisions = report.sections.find((s) => s.title === 'DC Decisions and Descriptions')?.data || [];
    const further = decisions.some((d) => d.final === false || d.type === 'Further Investigation');
    const final = c.approvedOutcomes?.some((o) => o.version === report.version);
    const finding = report.sections.find((s) => s.title === 'Committee Conclusion')?.data?.['Overall Finding Outcome'];
    decisions.forEach((d, index) => {
      const category =
        review.status === 'Declined'
          ? categories[2]
          : further
            ? categories[3]
            : d.type === 'Exonerated'
              ? categories[1]
              : categories[0];
      if (!final && !further && review.status === 'Approved') return;
      const key = report.version + '-' + index,
        action = c.implementationActions?.[key] || {};
      const applicable = category === categories[0] && d.implementation !== false;
      const status = applicable ? action.status || 'Not Started' : 'Not Applicable';
      const effective = effectiveDate({ ...d, fields: d.fields || {} });
      const target = action.target ?? (d.fields?.['Completion Deadline'] || (effective === '—' ? '' : effective));
      rows.push({
        key,
        version: report.version,
        category,
        decision: d.type,
        description: d.custom || d.description,
        finding,
        reviewDate: review.date,
        reviewer: review.reviewer,
        effective,
        target,
        status: !resolved(status) && target && target < today() ? 'Overdue' : status,
        action,
        applicable,
        final: !!final && !further && review.status === 'Approved',
        report,
      });
    });
  }
  // Older mock summaries have no approval snapshot, implementation log or recorded approver.
  if (!rows.length && c.outcome && ['APPROVED', 'CLOSED', 'DECLINED'].includes(c.status)) {
    const declined = c.status === 'DECLINED',
      exonerated = /exonerated|no case to answer/i.test(c.outcome);
    rows.push({
      key: 'legacy',
      category: declined ? categories[2] : exonerated ? categories[1] : categories[0],
      decision: c.outcome,
      final: !declined,
      status: declined || exonerated ? 'Not Applicable' : 'Unrecorded',
      action: {},
      applicable: false,
    });
  }
  return rows;
}

export function closureReady(c) {
  const report = c.submittedReports?.at(-1);
  if (
    !report ||
    c.investigation?.ready === false ||
    c.hearings?.some((h) => !['Completed', 'Cancelled'].includes(h.status)) ||
    !['APPROVED', 'PENDING_IMPLEMENTATION'].includes(c.status) ||
    !c.approvedOutcomes?.some((o) => o.version === report.version) ||
    !c.approvalHistory?.some((h) => h.version === report.version && h.status === 'Approved')
  )
    return false;
  const rows = historyRows(c).filter((r) => r.version === report.version);
  return rows.length > 0 && rows.every((r) => r.final && resolved(r.status));
}
