import {options} from './configuration.js';
import { decisionError } from './decision-config.js';

export const attestation =
  'I confirm that this report accurately reflects the investigation findings and decisions of the Disciplinary Committee.';
export const approvalBranches = ['Lagos Head Office', 'Abuja Branch'];
export const managerEmail = 'test-hr-manager@gmail.com';
const pick = (source, keys) => Object.fromEntries(keys.filter((k) => source?.[k] !== undefined).map((k) => [k, source[k]]));
const present = (value) =>
  value != null && (typeof value === 'object' ? Object.values(value).some(present) : String(value).trim() !== '');

export function assembleReport(c, hearings, errors, createdAt) {
  const f = c.form || {},
    r = c.investigation || {},
    rows = c.dcDecisions?.rows || [];
  const version = (c.submittedReports?.length || 0) + 1;
  const allegations = r.allegations || [];
  const completed = hearings.filter((h) => h.status === 'Completed');
  const section = (title, data, target, issues = []) => ({ title, data, target, issues, populated: present(data) });
  const investigation = (title, keys, target, pattern) =>
    section(
      title,
      pick(r, keys),
      target,
      errors.filter((e) => pattern.test(e)),
    );
  const attachments = pick(r, [
    'Investigation Report',
    'Signed DC Minutes',
    'Employee Written Response',
    'Witness Statements',
    'Supporting Documents',
    'Other Relevant Evidence',
  ]);
  const decisionsInvalid =
    !c.dcDecisions?.ready ||
    !rows.length ||
    c.dcDecisions.investigationVersion !== r.version ||
    rows.some((row) => decisionError(row, rows, r));
  const sections = [
    section(
      'Report Identification',
      { 'Case reference': c.reference, Version: version, 'Created on': createdAt },
      'manage',
      c.reference ? [] : ['Missing case reference'],
    ),
    section(
      'Employee Information',
      {
        'Employee ID': c.employeeId,
        Name: c.employeeName,
        Department: c.department,
        Branch: c.branch,
        ...pick(f.employee, ['designation', 'grade', 'employmentStatus', 'manager', 'hired']),
      },
      'manage',
      c.employeeId && c.employeeName ? [] : ['Missing employee identity'],
    ),
    section(
      'Original Allegations',
      {
        Category: c.category,
        Title: f['Incident Title'],
        Description: f['Detailed Incident Description'],
        'Alleged policy violations': f.policies,
      },
      'manage',
      f['Incident Title'] || f['Detailed Incident Description'] ? [] : ['Original submission is incomplete'],
    ),
    section(
      'Incident Summary',
      {
        ...pick(f, ['Incident Date', 'Incident Time', 'Incident Location', 'Severity Level']),
        ...pick(r, [
          'Investigation Start Date',
          'Investigation Completion Date',
          'Lead Investigator',
          'Investigation Team Members',
          'Investigation Scope',
          'Investigation Methodology',
          'Investigation Summary',
        ]),
      },
      'Investigation details',
      errors.filter((e) => /Investigation|Lead Investigator|Completion date/.test(e)),
    ),
    section(
      'Preliminary Findings',
      pick(f, [
        'Preliminary Investigation Summary',
        'Facts Currently Available',
        'Outstanding Information',
        'Reason for Referring the Employee to the Disciplinary Committee',
        'Additional Comments',
      ]),
      'manage',
    ),
    section(
      'DC Hearing Details',
      hearings.map((h) =>
        pick(h, [
          'reference',
          'status',
          'date',
          'time',
          'actual',
          'venue',
          'type',
          'purpose',
          'attendance',
          'employeeAttendance',
          'committeeAttendance',
          'proceedings',
          'minutes',
          'notice',
        ]),
      ),
      'hearing',
      completed.length && hearings.every((h) => ['Completed', 'Cancelled'].includes(h.status))
        ? []
        : ['Complete the committee hearing'],
    ),
    section(
      'Committee Members',
      completed.map((h) => ({ Hearing: h.reference, Members: h.members })),
      'hearing',
      completed.length &&
        completed.some((h) => ['Chairperson', 'Secretary'].every((role) => h.members?.some((m) => m.role === role)))
        ? []
        : ['Record a completed session with a chairperson and secretary'],
    ),
    investigation(
      'Employee Response and Defence',
      [
        'Employee notified',
        'Date of Notification',
        'Employee attended hearing',
        'Opportunity to respond',
        'Explanation for lack of opportunity',
        'Employee’s Written Response',
        'Employee’s Verbal Defence',
        'Explanation Provided by Employee',
        'Supporting Documents Submitted by Employee',
        'Additional Employee Comments',
      ],
      'Employee response and defence',
      /Employee|opportunity|Opportunity|Notification/,
    ),
    section('Witness Statements', { 'Original statements': f.witnesses, Interviews: r.witnesses }, 'Witness statements'),
    section(
      'Evidence Reviewed',
      {
        'Original evidence': f.attachments,
        'Original evidence reviews': r.originalReviews,
        'Additional evidence': r.evidence,
        'Email evidence': f['Relevant email content'],
        'Supplementary evidence': c.events
          ?.filter((e) => e.label === 'Evidence added')
          .map((e) => pick(e, ['date', 'author', 'description', 'attachment'])),
      },
      'Evidence review',
    ),
    section(
      'Established Facts',
      allegations.filter((a) => a['Established Facts']).map((a) => pick(a, ['reference', 'Established Facts'])),
      'Allegation-by-allegation findings',
    ),
    section(
      'Allegation-by-Allegation Findings',
      allegations,
      'Allegation-by-allegation findings',
      errors.filter((e) => /allegation/i.test(e)),
    ),
    section(
      'Established Policy Breaches',
      r.breaches,
      'Established policy breaches',
      errors.filter((e) => /breach/i.test(e)),
    ),
    investigation(
      'Financial Findings',
      [
        'Financial loss established',
        'Confirmed Financial Loss',
        'Confirmed Financial Exposure',
        'Amount Recovered',
        'Currency',
        'Basis of Financial Assessment',
        'Additional Financial Comments',
      ],
      'Financial findings',
      /financial|confirmed loss/i,
    ),
    section('Mitigating Factors', r['Mitigating Factors'], 'Mitigating and aggravating factors'),
    section('Aggravating Factors', r['Aggravating Factors'], 'Mitigating and aggravating factors'),
    investigation(
      'Committee Conclusion',
      [
        'Overall Committee Findings',
        'Overall Finding Outcome',
        'Committee Conclusion',
        'Basis for Conclusion',
        'Additional Recommendations',
      ],
      'Disciplinary Committee conclusion',
      /Overall|overall|Conclusion/,
    ),
    section(
      'DC Decisions and Descriptions',
      rows.map(row=>({...pick(row,['type','scope','description','custom','fields']), ...pick(options('DC Decisions').find(r=>r.name===row.type),['implementation','final'])})),
      'decisions',
      decisionsInvalid ? ['Complete decisions for the current investigation'] : [],
    ),
    section(
      'Additional Information',
      {
        'Relevant context': r['Relevant Context'],
        'Decision notes': rows.filter((row) => row.additional).map((row) => pick(row, ['type', 'scope', 'additional'])),
      },
      'decisions',
    ),
    section(
      'Proposed Implementation Dates',
      rows
        .map((row) => ({
          Decision: row.type,
          ...pick(
            row.fields,
            Object.keys(row.fields).filter((k) => /Date|Deadline/.test(k)),
          ),
        }))
        .filter((entry) => Object.keys(entry).length > 1),
      'decisions',
    ),
    section(
      'Supporting Attachments',
      {
        'Case submission': f.attachments,
        ...attachments,
        'Hearing attachments': hearings.flatMap((h) => h.attachments || []),
        'Investigation evidence': (r.evidence || []).flatMap((e) => e.Attachment || []),
      },
      'Attachments',
    ),
    section(
      'HR Officer Details',
      { Name: c.assignedHrOfficer, Email: c.assignedHrOfficerEmail },
      'manage',
      c.assignedHrOfficerEmail ? [] : ['Assign an HR Officer'],
    ),
  ];
  return { version, createdAt, reference: c.reference, sections };
}
