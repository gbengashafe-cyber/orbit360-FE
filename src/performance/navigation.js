// Explicit session grants. Each destination can be provisioned independently.
function group(segment, title, entries) {
  const items = entries.map(([label, description]) => {
    const slug = label.toLowerCase().replaceAll(' ', '-');
    const permission = 'VIEW_' + (segment + '_' + slug).toUpperCase().replaceAll('-', '_');
    return { title: label, description, group: title, url: '/' + segment + '/' + slug, permission };
  });
  return { title, items };
}

export const corporateGroups = [
  group('kpi', 'KPI Management', [
    ['Dashboard', 'Review KPI planning and assignment progress for the current cycle.'],
    ['Performance Cycles', 'See the reporting periods used for KPI planning.'],
    ['Corporate Objectives', 'Review the objectives set for the organisation.'],
    ['Departmental Objectives', 'See how department objectives support corporate goals.'],
    ['KPI Library', 'Browse indicator definitions and measurement criteria.'],
    ['KPI Templates', 'Find reusable sets of indicators for employee assignments.'],
    ['KPI Assignment', 'Review employee indicators, targets and weights.'],
    ['KPI Approvals', 'Review assignments awaiting authorisation.'],
    ['KPI Amendments', 'Track proposed changes to approved assignments.'],
    ['Reports', 'Review KPI coverage across departments and cycles.'],
  ]),
  group('performance', 'Performance Management', [
    ['Dashboard', 'Review achievement and validation activity across the cycle.'],
    ['Employee Scorecards', 'View scorecards based on approved KPI assignments.'],
    ['Performance Updates', 'Review achievement updates against assigned targets.'],
    ['Performance Validation', 'Review reported achievements awaiting validation.'],
    ['Feedback', 'Review feedback shared during the performance cycle.'],
    ['Performance Check-ins', 'Review scheduled conversations and agreed follow-up actions.'],
    ['Improvement Plans', 'Track improvement goals, milestones and review dates.'],
    ['Analytics', 'Explore performance trends from validated achievements.'],
  ]),
  group('appraisal', 'Appraisal Management', [
    ['Dashboard', 'Review appraisal progress and outstanding reviews.'],
    ['Appraisal Cycles', 'Review appraisal periods and submission windows.'],
    ['Competency Library', 'Browse competencies and assessment criteria.'],
    ['Appraisal Templates', 'Review assessment structures and rating scales.'],
    ['Appraisal Reviews', 'Track assessments through the review process.'],
    ['360-Degree Feedback', 'Review feedback from designated appraisal participants.'],
    ['Calibration', 'Review ratings submitted for calibration.'],
    ['Final Results', 'View finalised appraisal results by cycle.'],
    ['Appeals', 'Track requests to reconsider appraisal results.'],
    ['Development Plans', 'Review development goals agreed after appraisal.'],
    ['Reports', 'Review appraisal completion and outcomes.'],
  ]),
];

export const employeeGroup = group('employee', 'Employee portal', [
  ['My KPIs', 'View your approved indicators and targets for each cycle.'],
  ['My Performance', 'Track your achievements against your approved scorecard.'],
  ['My Appraisals', 'Review your assessments and finalised appraisal results.'],
]);

export const performancePages = [...corporateGroups, employeeGroup].flatMap(({ items }) => items);

export function canOpenPerformancePage(user, page) {
  // Development-only visibility lets local HR users review the unfinished screens.
  // API permissions remain authoritative when the app is built for production.
  if (import.meta.env.DEV && user?.isHR) return true;
  return user?.permissions?.some((grant) => typeof grant === 'string' && grant.toUpperCase() === page.permission) ?? false;
}
