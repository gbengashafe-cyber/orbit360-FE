import { createKpiDefinition } from './contracts.js';
import { has, people, approved } from './objectives.js';

export const directions = [
  'Higher is better',
  'Lower is better',
  'Target range',
  'Percentage completion',
  'Milestone achievement',
  'Binary achievement',
  'Qualitative rating',
  'Approved custom formula',
];
export const departments = ['HR', 'Finance', 'Sales', 'Operations', 'IT', 'Internal Control', 'Customer Service', 'Risk'];
export const formulas = ['Actual ÷ target × 100', 'Improvement from baseline (%)'];
export const sections = {
  'General information': [
    'code',
    'name',
    'description',
    'purpose',
    'category',
    'departments',
    'roles',
    'grades',
    'owner',
    'objectiveId',
    'effectiveDate',
  ],
  'Measurement configuration': [
    'unit',
    'direction',
    'frequency',
    'baseline',
    'threshold',
    'target',
    'rangeMax',
    'stretch',
    'defaultWeight',
    'minScore',
    'maxScore',
    'precision',
    'formula',
    'aggregation',
  ],
  'Data and evidence': ['source', 'sourceModule', 'dataOwner', 'evidence', 'evidenceTypes', 'instructions', 'validator'],
  'Scoring and governance': ['policy', 'missing', 'zero', 'overachievement', 'customTarget', 'acknowledgement', 'approval'],
};
export const fields = {
  code: 'KPI code',
  name: 'KPI name',
  description: 'Detailed description',
  purpose: 'KPI purpose',
  category: 'KPI category',
  departments: 'Applicable departments',
  roles: 'Applicable job roles',
  grades: 'Applicable job grades',
  owner: 'KPI owner',
  objectiveId: 'Linked objective',
  effectiveDate: 'Effective date',
  unit: 'Measurement unit',
  direction: 'Measurement direction',
  frequency: 'Measurement frequency',
  baseline: 'Baseline value',
  threshold: 'Minimum acceptable threshold',
  target: 'Standard target',
  rangeMax: 'Upper target boundary',
  stretch: 'Stretch target',
  defaultWeight: 'Default weight (%)',
  minScore: 'Minimum achievement score (%)',
  maxScore: 'Maximum achievement score (%)',
  precision: 'Decimal precision',
  formula: 'Measurement formula',
  aggregation: 'Period aggregation method',
  source: 'Data source',
  sourceModule: 'Source module or integration',
  dataOwner: 'Responsible data owner',
  evidence: 'Evidence required',
  evidenceTypes: 'Permitted evidence types',
  instructions: 'Evidence instructions',
  validator: 'Validation responsibility',
  policy: 'Scoring policy',
  missing: 'Treatment of missing data',
  zero: 'Treatment of zero values',
  overachievement: 'Permit overachievement',
  customTarget: 'Allow assignment target changes',
  acknowledgement: 'Employee acknowledgement required',
  approval: 'Approval requirements',
};
export const options = {
  category: ['People', 'Financial', 'Commercial', 'Operational', 'Technology', 'Control', 'Customer experience'],
  departments,
  roles: ['Analyst', 'Associate', 'Manager', 'Specialist'],
  grades: ['G5', 'G6', 'G7', 'G8'],
  direction: directions,
  frequency: ['Monthly', 'Quarterly', 'Half-yearly', 'Annual', 'Per milestone'],
  aggregation: ['Sum', 'Average', 'Weighted average', 'Latest value', 'Cumulative value', 'Milestone completion'],
  source: ['Manual entry', 'Existing Orbit360 module', 'Authorised external integration', 'Approved import'],
  evidenceTypes: ['Document', 'Spreadsheet', 'Image', 'System report'],
  policy: ['Target attainment', 'Minimum threshold gate'],
  missing: ['Await data', 'Score zero'],
  zero: ['Score as actual', 'Treat as missing'],
  approval: ['Independent reviewer approval'],
  ...Object.fromEntries(['evidence', 'overachievement', 'customTarget', 'acknowledgement'].map((k) => [k, ['Yes', 'No']])),
};
export const multi = ['departments', 'roles', 'grades', 'evidenceTypes'];
export const numbers = [
  'baseline',
  'threshold',
  'target',
  'rangeMax',
  'stretch',
  'defaultWeight',
  'minScore',
  'maxScore',
  'precision',
];
export const blankKpi = () => ({
  ...Object.fromEntries(Object.keys(fields).map((k) => [k, multi.includes(k) ? [] : ''])),
  status: 'DRAFT',
  version: 1,
  revision: 0,
  minScore: 0,
  maxScore: 100,
  precision: 1,
  evidence: 'No',
  overachievement: 'No',
  customTarget: 'No',
  acknowledgement: 'Yes',
  approval: options.approval[0],
  policy: options.policy[0],
  missing: options.missing[0],
  zero: options.zero[0],
});
export const relevant = (k, d) =>
  !(
    (k === 'rangeMax' && d.direction !== 'Target range') ||
    (k === 'sourceModule' && d.source === 'Manual entry') ||
    (['instructions', 'evidenceTypes'].includes(k) && d.evidence !== 'Yes')
  );
const standardFormulas = [
  'Actual ÷ target × 100',
  '100 + (target − actual) ÷ |target| × 100',
  '100 inside range; proportional penalty outside',
  'Actual ÷ target × 100',
  'Completed milestones ÷ target × 100',
  'Achieved = 100; otherwise 0',
  'Rating ÷ target × 100',
];
export const formulaText = (d) =>
  d.direction === directions[7]
    ? d.formula
    : standardFormulas[directions.indexOf(d.direction)] || 'Select a measurement direction';

export function validateKpi(d, records, complete) {
  const errors = {};
  for (const k of Object.keys(fields)) {
    if (!relevant(k, d)) continue;
    const v = d[k],
      empty = v == null || String(v).trim() === '';
    const required =
      !['objectiveId', 'departments', 'roles', 'grades'].includes(k) && (k !== 'formula' || d.direction === directions[7]);
    if (empty && (k === 'name' || (complete && required))) errors[k] = 'This field is required.';
    if (empty) continue;
    if (options[k] && !(multi.includes(k) ? Array.isArray(v) && v.every((x) => options[k].includes(x)) : options[k].includes(v)))
      errors[k] = 'Choose a listed option.';
    if (numbers.includes(k) && !Number.isFinite(Number(v))) errors[k] = 'Enter a finite number.';
  }
  if (d.code && records.kpis.some((k) => k.id !== d.id && k.code.trim().toUpperCase() === d.code.trim().toUpperCase()))
    errors.code = 'This code is already in use.';
  if (
    d.effectiveDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(d.effectiveDate) ||
      !Number.isFinite(Date.parse(d.effectiveDate)) ||
      new Date(d.effectiveDate).toISOString().slice(0, 10) !== d.effectiveDate)
  )
    errors.effectiveDate = 'Choose a valid date.';
  for (const k of ['owner', 'dataOwner', 'validator']) if (d[k] && !people[d[k]]) errors[k] = 'Select a listed employee.';
  if (
    d.objectiveId &&
    ![...records.objectives, ...records.departmentalObjectives].some((o) => o.id === d.objectiveId && approved(o))
  )
    errors.objectiveId = 'Select an approved objective.';
  const hasValue = (k) => d[k] !== '' && d[k] != null;
  if (hasValue('defaultWeight') && (+d.defaultWeight <= 0 || +d.defaultWeight > 100))
    errors.defaultWeight = 'Weight must be above zero and at most 100.';
  if (hasValue('precision') && (!Number.isInteger(+d.precision) || +d.precision < 0 || +d.precision > 4))
    errors.precision = 'Choose 0 to 4 decimal places.';
  if (+d.minScore < 0 || +d.minScore > 100) errors.minScore = 'Minimum must be between 0 and 100.';
  if (hasValue('maxScore') && (+d.maxScore < 100 || +d.maxScore < +d.minScore))
    errors.maxScore = 'Maximum must allow a 100% target score.';
  const reverse = d.direction === directions[1];
  if (hasValue('target') && +d.target <= 0) errors.target = 'Use a positive standard target.';
  if (hasValue('target') && hasValue('threshold') && (reverse ? +d.threshold < +d.target : +d.threshold > +d.target))
    errors.threshold = 'Threshold must be no harder than the standard target.';
  if (hasValue('target') && hasValue('stretch') && (reverse ? +d.stretch > +d.target : +d.stretch < +d.target))
    errors.stretch = 'Stretch must be at least as demanding as the target.';
  if (d.direction === 'Target range' && hasValue('rangeMax') && +d.rangeMax <= +d.target)
    errors.rangeMax = 'Upper boundary must exceed the standard target.';
  if (d.direction === directions[7] && d.formula && !formulas.includes(d.formula)) errors.formula = 'Choose an approved formula.';
  if (d.direction === directions[7] && d.formula === formulas[1] && hasValue('target') && +d.baseline >= +d.target)
    errors.baseline = 'Improvement requires a baseline below target.';
  for (const k of ['baseline', 'threshold', 'target', 'stretch']) {
    if (!hasValue(k)) continue;
    const v = Number(d[k]);
    if (d.direction === directions[3] && (v < 0 || v > 100)) errors[k] = 'Enter a percentage between 0 and 100.';
    if ([directions[4], directions[5], directions[6]].includes(d.direction) && (!Number.isInteger(v) || v < 0))
      errors[k] = 'Enter a non-negative whole number.';
    if (d.direction === directions[5] && ![0, 1].includes(v)) errors[k] = 'Binary values must be 0 or 1.';
    if (d.direction === directions[6] && (v < 1 || v > 5)) errors[k] = 'Use the five-point rating scale.';
  }
  return errors;
}
export function score(d, input) {
  const missing = input == null || String(input).trim() === '' || (+input === 0 && d.zero === 'Treat as missing');
  if (missing) return d.missing === 'Score zero' ? { value: 0 } : { message: 'Awaiting data' };
  const a = Number(input),
    t = Number(d.target),
    method = directions.indexOf(d.direction);
  if (!Number.isFinite(a) || !Number.isFinite(t) || t <= 0 || method < 0)
    return { message: 'Enter a valid actual and positive target.' };
  if (
    (method === 3 && (a < 0 || a > 100)) ||
    (method === 5 && ![0, 1].includes(a)) ||
    (method === 4 && (!Number.isInteger(a) || a < 0)) ||
    (method === 6 && (!Number.isInteger(a) || a < 1 || a > 5))
  )
    return { message: 'Actual is outside the measurement scale.' };
  let raw = (100 * a) / t;
  if (method === 1) raw = 100 + (100 * (t - a)) / t;
  if (method === 2) {
    if (+d.rangeMax <= t) return { message: 'Set the upper target boundary.' };
    raw = a < t ? (100 * a) / t : a > +d.rangeMax ? 100 - (100 * (a - d.rangeMax)) / d.rangeMax : 100;
  }
  if (method === 5) raw = a * 100;
  if (method === 7) {
    if (!formulas.includes(d.formula)) return { message: 'Select an approved formula.' };
    if (d.formula === formulas[1]) {
      if (+d.baseline >= t) return { message: 'Baseline must be below target.' };
      raw = (100 * (a - d.baseline)) / (t - d.baseline);
    }
  }
  if (d.policy === 'Minimum threshold gate' && (method === 1 ? a > +d.threshold : a < +d.threshold)) return { value: 0 };
  const cap = d.overachievement === 'Yes' ? +d.maxScore : Math.min(100, +d.maxScore);
  if (!Number.isInteger(+d.precision) || +d.precision < 0 || +d.precision > 4 || cap < +d.minScore)
    return { message: 'Check score bounds and precision.' };
  return { value: Number(Math.min(cap, Math.max(+d.minScore, raw)).toFixed(+d.precision)) };
}
const examples = [
  [
    'kpi-customer-resolution',
    'CUSTOMER-RESOLUTION',
    'Customer issue resolution rate',
    'Customer Service',
    'Customer experience',
    '%',
    90,
    40,
    'ACTIVE',
  ],
  ['kpi-control-quality', 'CONTROL-QUALITY', 'Control review quality', 'Operations', 'Operational', '%', 95, 60, 'ACTIVE'],
  ['hr-retention', 'HR-RET', 'Employee retention rate', 'HR', 'People', '%', 92, 25, 'ACTIVE'],
  ['finance-close', 'FIN-CLOSE', 'Month-end close duration', 'Finance', 'Financial', 'days', 5, 20, 'ACTIVE'],
  ['sales-revenue', 'SAL-REV', 'Quarterly sales revenue', 'Sales', 'Commercial', 'NGN', 5000000, 35, 'PENDING_APPROVAL'],
  ['it-uptime', 'IT-UP', 'Service availability', 'IT', 'Technology', '%', 99, 30, 'DRAFT'],
  ['audit-reviews', 'IC-REV', 'Control reviews completed', 'Internal Control', 'Control', 'reviews', 20, 20, 'ARCHIVED'],
];
export const librarySeed = examples.map(([id, code, name, dept, category, unit, target, defaultWeight, status]) => {
  const lower = id === 'finance-close';
  return createKpiDefinition({
    ...blankKpi(),
    id,
    code,
    name,
    category,
    unit,
    target,
    defaultWeight,
    status,
    organisationId: 'org-demo',
    active: status === 'ACTIVE',
    version: 1,
    revision: 1,
    description: name + ' for the reporting period.',
    purpose: 'Monitor ' + name.toLowerCase() + ' against the agreed departmental standard.',
    departments: [dept, ...(id === 'kpi-customer-resolution' ? ['Operations'] : [])],
    owner: 'employee-demo-4',
    dataOwner: 'employee-demo-1',
    validator: 'employee-demo-2',
    objectiveId: id === 'kpi-customer-resolution' ? 'strategy-service' : '',
    effectiveDate: '2026-01-01',
    direction: lower ? directions[1] : directions[0],
    targetDirection: lower ? 'AT_MOST' : 'AT_LEAST',
    measurementType: unit === '%' ? 'PERCENTAGE' : 'NUMBER',
    frequency: 'Monthly',
    baseline: lower ? 8 : 0,
    threshold: lower ? 7 : target * 0.8,
    stretch: lower ? 4 : unit === '%' ? 100 : target * 1.2,
    aggregation: unit === '%' ? 'Average' : 'Latest value',
    source: 'Manual entry',
    submittedBy: 'mock-officer',
  });
});
export const grants = { view: 'VIEW_KPI_KPI_LIBRARY', manage: 'MANAGE_KPI_LIBRARY', approve: 'APPROVE_KPI_LIBRARY' };
const rules = {
  save: ['manage', ['DRAFT', 'RETURNED'], 'DRAFT'],
  submit: ['manage', ['DRAFT', 'RETURNED'], 'PENDING_APPROVAL'],
  approve: ['approve', ['PENDING_APPROVAL'], 'ACTIVE'],
  return: ['approve', ['PENDING_APPROVAL'], 'RETURNED'],
  deactivate: ['manage', ['ACTIVE', 'SCHEDULED'], 'INACTIVE'],
  archive: ['manage', ['INACTIVE', 'DRAFT', 'RETURNED'], 'ARCHIVED'],
  version: ['manage', ['ACTIVE', 'INACTIVE'], 'DRAFT'],
};
export function allowedKpi(user, d, action) {
  const rule = rules[action];
  return Boolean(
    user?.id &&
    has(user, grants.view) &&
    rule &&
    has(user, grants[rule[0]]) &&
    rule[1].includes(d.status) &&
    (!['approve', 'return'].includes(action) || d.submittedBy !== user.id),
  );
}
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Lagos' });
export function advanceEffectiveVersions(records) {
  for (const next of records.kpis.filter((k) => k.status === 'SCHEDULED' && k.effectiveDate <= today())) {
    for (const prior of records.kpis.filter(
      (k) => k.id === next.id && k.version < next.version && ['ACTIVE', 'INACTIVE'].includes(k.status),
    )) {
      prior.status = 'SUPERSEDED';
      prior.active = false;
      prior.revision++;
    }
    next.status = 'ACTIVE';
    next.active = true;
    next.revision++;
  }
}
export const eligibleKpi = (k, e) =>
  k.status === 'ACTIVE' &&
  k.effectiveDate <= today() &&
  e &&
  [
    [k.departments, e[2]],
    [k.roles, e[4]],
    [k.grades, e[3]],
  ].every(([list, v]) => !list.length || list.includes(v));
export function mutateKpi(records, user, action, input, comment = '') {
  const current = records.kpis.find((k) => k.id === input.id && k.version === input.version);
  const old = current || blankKpi();
  if ((input.id && !current) || !allowedKpi(user, old, action)) throw Error('This action is unavailable.');
  if (current && current.revision !== input.revision) throw Error('Reopen the latest revision.');
  if (action === 'return' && !comment.trim()) throw Error('Enter correction instructions.');
  const next = { ...old };
  if (['save', 'submit'].includes(action)) {
    for (const k of Object.keys(fields)) next[k] = structuredClone(input[k] ?? old[k]);
    const errors = validateKpi(next, records, action === 'submit');
    if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors });
  }
  const siblings = records.kpis.filter((k) => k.id === old.id);
  if (action === 'version' && siblings.some((k) => ['DRAFT', 'RETURNED', 'PENDING_APPROVAL', 'SCHEDULED'].includes(k.status)))
    throw Error('A working version already exists.');
  if (action === 'approve') {
    const errors = validateKpi(old, records, true);
    if (Object.keys(errors).length) throw Error('Return this definition for correction before approval.');
    if (old.effectiveDate <= today())
      for (const k of siblings.filter((k) => ['ACTIVE', 'INACTIVE'].includes(k.status))) {
        k.status = 'SUPERSEDED';
        k.active = false;
        k.revision++;
      }
  }
  next.id = current?.id || crypto.randomUUID();
  next.organisationId = 'org-demo';
  next.version = action === 'version' ? Math.max(...siblings.map((k) => k.version)) + 1 : old.version;
  next.revision = action === 'version' ? 1 : old.revision + 1;
  next.status = rules[action][2];
  next.targetDirection =
    next.direction === directions[1] ? 'AT_MOST' : next.direction === directions[0] ? 'AT_LEAST' : next.direction;
  next.measurementType = next.unit === '%' ? 'PERCENTAGE' : 'NUMBER';
  if (action === 'submit') next.submittedBy = user.id;
  if (action === 'return') next.reviewComment = comment.trim();
  if (action === 'approve') {
    records.kpiPublications.push({ ...structuredClone(next), active: true });
    if (next.effectiveDate > today()) next.status = 'SCHEDULED';
  }
  next.active = next.status === 'ACTIVE';
  if (!current || action === 'version') records.kpis.push(next);
  else records.kpis[records.kpis.indexOf(current)] = next;
  return structuredClone(next);
}
