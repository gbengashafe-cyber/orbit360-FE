import { canAccessDisciplinaryCapability, getDisciplinaryRole } from './disciplinary-action.access.js';
import { managementCases, getRoleScopedCases, mockEmployees } from './disciplinary-action.mock.js';
import { historyRows, categories } from './implementation.js';
import { approvalOverdue } from './configuration.js';

export const dimensions = {
  department: 'Department',
  branch: 'Branch',
  grade: 'Employee Grade',
  category: 'Misconduct Category',
  severity: 'Severity',
  finding: 'Finding Outcome',
  decisions: 'DC Decision',
  status: 'Case Status',
  origin: 'Initiating Department',
};
export const columns = {
  reference: 'Case Reference',
  employee: 'Employee Name',
  employeeId: 'Employee ID',
  submitted: 'Date Submitted',
  ...dimensions,
  closed: 'Closure Date',
  duration: 'Resolution Days',
};
const unknown = 'Unrecorded';
const pending = (s) => ['PENDING_HR_APPROVAL', 'PENDING_APPROVAL', 'RESUBMITTED'].includes(s);
const roleDepartments = {
  'internal-control': 'Internal Control',
  'internal-audit': 'Internal Audit',
  'hr-officer': 'Human Resources',
};

export function reportingCases(user) {
  if (!canAccessDisciplinaryCapability(user, 'reports')) throw Error('Reporting access required.');
  const role = getDisciplinaryRole(user),
    manage = canAccessDisciplinaryCapability(user, 'manage');
  const cases = manage ? managementCases(user, role) : getRoleScopedCases(user, role);
  return cases.map((c) => {
    const history = historyRows(c),
      approved = history.filter((h) => h.final),
      sanctions = approved.filter((h) => h.category === categories[0]);
    const closed =
      c.status === 'CLOSED' ? c.closure?.date || c.events?.findLast((e) => e.label === 'Case closed')?.date?.slice(0, 10) : null;
    const submitted = c.dateSubmitted?.slice(0, 10),
      days = (Date.parse(closed) - Date.parse(submitted)) / 86400000;
    const snapshot = c.submittedReports?.at(-1);
    const finding =
      snapshot?.sections.find((s) => s.title === 'Committee Conclusion')?.data?.['Overall Finding Outcome'] ||
      (c.investigation?.ready && c.investigation['Overall Finding Outcome']) ||
      unknown;
    const decisions = [
      ...new Set(
        (snapshot?.sections.find((s) => s.title === 'DC Decisions and Descriptions')?.data || c.dcDecisions?.rows || []).map(
          (d) => d.type,
        ),
      ),
    ];
    if (!decisions.length) decisions.push(...new Set(approved.map((h) => h.decision)));
    const task = c.approvalTasks?.at(-1);
    return {
      reference: c.reference,
      employee: c.employeeName,
      employeeId: c.employeeId,
      submitted,
      closed,
      duration: Number.isFinite(days) && days >= 0 ? days : null,
      department: c.department,
      branch: c.branch,
      grade: c.form?.employee?.grade || mockEmployees.find((e) => e.employeeId === c.employeeId)?.grade || unknown,
      category: c.category,
      severity: c.form?.['Severity Level'] || unknown,
      finding,
      decisions,
      status: c.status,
      origin: c.actor?.department || roleDepartments[c.initiatedByRole] || unknown,
      sanctions: sanctions.length,
      approved: approved.map((h) => h.decision),
      exonerated: approved.length > 0 && approved.every((h) => h.category === categories[1]),
      declined: c.approvalHistory?.filter((h) => h.status === 'Declined').length || Number(c.status === 'DECLINED'),
      established: sanctions.some((h) => ['Substantiated', 'Partially Substantiated'].includes(h.finding)),
      implementation: sanctions.filter((h) => h.applicable).map((h) => h.status),
      overdue:
        !['CLOSED', 'DECLINED'].includes(c.status) &&
        Boolean(
          c.overdue || (pending(c.status) && task && approvalOverdue(task.date)) || sanctions.some((h) => h.status === 'Overdue'),
        ),
      manage,
    };
  });
}
export function filterCases(rows, filters) {
  return rows.filter(
    (r) =>
      (!filters.from || r.submitted >= filters.from) &&
      (!filters.to || r.submitted <= filters.to) &&
      Object.keys(dimensions).every(
        (k) => !filters[k] || (Array.isArray(r[k]) ? r[k].includes(filters[k]) : r[k] === filters[k]),
      ),
  );
}
function group(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ({ name, value }));
}
export function summarize(rows) {
  const closed = rows.filter((r) => r.status === 'CLOSED'),
    timed = closed.filter((r) => r.duration !== null);
  const implementations = rows
    .flatMap((r) => r.implementation)
    .filter((s) => !['not applicable', 'cancelled through authorised process'].includes(s.toLowerCase()));
  const repeated = group(rows.filter((r) => r.established && r.employeeId).map((r) => r.employeeId)).reduce(
    (sum, r) => sum + r.value - 1,
    0,
  );
  const overdue = rows.filter((r) => r.overdue);
  return {
    metrics: [
      ['Total Cases Initiated', rows.length, 'Submitted cases in the selected submission period.'],
      ['Total Cases Concluded', closed.length, 'Cases formally closed.'],
      [
        'Cases Under Investigation',
        rows.filter((r) => r.status === 'UNDER_INVESTIGATION').length,
        'Cases currently in the investigation stage.',
      ],
      [
        'Pending Approvals',
        rows.filter((r) => pending(r.status)).length,
        'Cases awaiting manager review, including resubmissions.',
      ],
      [
        'Approved Sanctions',
        rows.reduce((n, r) => n + r.sanctions, 0),
        'Final approved sanction decisions. One case can have multiple decisions.',
      ],
      ['Exonerated Cases', rows.filter((r) => r.exonerated).length, 'Cases whose final approved decisions are all exonerations.'],
      [
        'Declined Reports',
        rows.reduce((n, r) => n + r.declined, 0),
        'Declined report versions, including recorded historical declines.',
      ],
      [
        'Average Case Resolution Time',
        timed.length ? (timed.reduce((n, r) => n + r.duration, 0) / timed.length).toFixed(1) + ' days' : '—',
        'Mean calendar days from submission to recorded closure. Missing or invalid intervals are excluded.',
      ],
      ['Overdue Cases', overdue.length, 'Open cases flagged overdue, beyond the approval SLA or with overdue implementation.'],
      [
        'Repeat Disciplinary Cases',
        repeated,
        'Additional cases per employee in this selection with a substantiated or partially substantiated finding and an approved sanction.',
      ],
      [
        'Sanction Implementation Rate',
        implementations.length
          ? Math.round((100 * implementations.filter((s) => s === 'Implemented').length) / implementations.length) + '%'
          : '—',
        'Implemented actions divided by applicable tracked sanctions, excluding authorised cancellations.',
      ],
    ],
    charts: [
      ['Monthly Disciplinary Case Trends', group(rows.map((r) => r.submitted.slice(0, 7)))],
      ...[
        ['Cases by Department', 'department'],
        ['Cases by Branch', 'branch'],
        ['Cases by Misconduct Category', 'category'],
        ['Investigation Outcomes', 'finding'],
      ].map(([title, k]) => [title, group(rows.map((r) => r[k]))]),
      ['Approved DC Decisions', group(rows.flatMap((r) => r.approved))],
      ['Case Resolution Time', timed.map((r) => ({ name: r.reference, value: r.duration }))],
      ['Overdue Cases by Workflow Stage', group(overdue.map((r) => r.status))],
    ],
  };
}
export const cell = (r, k) => (Array.isArray(r[k]) ? r[k].join(', ') : (r[k] ?? ''));
export function exportContent(rows, excel) {
  const matrix = [Object.values(columns), ...rows.map((r) => Object.keys(columns).map((k) => cell(r, k)))];
  if (!excel)
    return (
      '\uFEFF' +
      matrix
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v)
                  .replace(/^(?=\s*[=+@-])|^(?=[\t\r])/, "'")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(','),
        )
        .join('\r\n')
    );
  const escape = (v) =>
    String(v)
      // XML 1.0 excludes these control characters.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  return (
    '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Disciplinary Reports"><Table>' +
    matrix
      .map(
        (row) =>
          '<Row>' +
          row
            .map(
              (v) =>
                '<Cell><Data ss:Type="' + (typeof v === 'number' ? 'Number' : 'String') + '">' + escape(v) + '</Data></Cell>',
            )
            .join('') +
          '</Row>',
      )
      .join('') +
    '</Table></Worksheet></Workbook>'
  );
}
