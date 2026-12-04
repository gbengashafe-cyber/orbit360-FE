import { createKpiAssignment, createKpiTemplate, createScorecard } from './contracts.js';
import { employees, eligible, choices } from './cycles.js';
import { options, librarySeed, validateKpi } from './kpi-library.js';
import { has, people } from './objectives.js';

export const templateScope = {
  departments: options.departments,
  roles: options.roles,
  grades: options.grades,
  categories: ['Permanent', 'Contract', 'Probationary'],
  cycleTypes: choices.type,
};
export const templateLabels = {
  name: 'Template name',
  code: 'Template code',
  description: 'Description',
  departments: 'Applicable departments',
  roles: 'Applicable job roles',
  grades: 'Applicable grades',
  categories: 'Employee category',
  cycleTypes: 'Applicable cycle types',
  effectiveDate: 'Effective date',
  owner: 'Template owner',
  workflow: 'Approval workflow',
};
export const workflow = 'Independent HR reviewer';
export const blankTemplate = () =>
  createKpiTemplate({
    status: 'DRAFT',
    active: false,
    revision: 0,
    name: '',
    code: '',
    description: '',
    departments: [],
    roles: [],
    grades: [],
    categories: [],
    cycleTypes: [],
    effectiveDate: '',
    owner: '',
    workflow,
    rows: [],
    duplicateReason: '',
  });
export const templateGrants = {
  view: 'VIEW_KPI_KPI_TEMPLATES',
  manage: 'MANAGE_KPI_TEMPLATES',
  approve: 'APPROVE_KPI_TEMPLATES',
  assign: 'MANAGE_KPI_ASSIGNMENTS',
  duplicate: 'ALLOW_DUPLICATE_TEMPLATE_KPIS',
  exception: 'WAIVE_MANDATORY_TEMPLATE_KPIS',
};
export const permits = (user, key) => Boolean(user?.id && has(user, templateGrants.view) && has(user, templateGrants[key]));
const rules = {
  save: ['manage', ['DRAFT'], 'DRAFT'],
  submit: ['manage', ['DRAFT'], 'SUBMITTED'],
  approve: ['approve', ['SUBMITTED'], 'APPROVED'],
  activate: ['manage', ['APPROVED'], 'ACTIVE'],
  archive: ['manage', ['ACTIVE', 'APPROVED'], 'ARCHIVED'],
  version: ['manage', ['APPROVED', 'ACTIVE', 'ARCHIVED'], 'DRAFT'],
};
export const allowed = (user, t, action) =>
  Boolean(
    rules[action] &&
    permits(user, rules[action][0]) &&
    rules[action][1].includes(t.status) &&
    (action !== 'approve' || user.id !== t.submittedBy),
  );
export const rowFromKpi = (k) => ({
  key: crypto.randomUUID(),
  kpiDefinitionId: k.id,
  kpiVersion: k.version,
  target: k.target,
  threshold: k.threshold,
  stretch: k.stretch,
  weight: k.defaultWeight,
  mandatory: true,
  customTarget: k.customTarget === 'Yes',
  customWeight: true,
});
export const templateSeed = {
  ...blankTemplate(),
  id: 'template-operations',
  organisationId: 'org-demo',
  revision: 1,
  code: 'OPS-SERVICE',
  name: 'Operations service scorecard',
  description: 'Customer service delivery and operational controls.',
  departments: ['Operations'],
  effectiveDate: '2026-01-01',
  owner: 'employee-demo-4',
  status: 'ACTIVE',
  active: true,
  kpiDefinitionIds: librarySeed.slice(0, 2).map((k) => k.id),
  rows: librarySeed.slice(0, 2).map((k, i) => ({ ...rowFromKpi(k), key: 'ops-' + i, mandatory: i === 0 })),
};
export const definition = (db, row) =>
  db.kpiPublications.find((k) => k.id === row.kpiDefinitionId && k.version === row.kpiVersion);
const cents = (n) => Math.round(Number(n) * 100);
export const totalWeight = (rows) => rows.reduce((n, r) => n + cents(r.weight), 0) / 100;
export function equalWeights(rows) {
  const base = Math.floor(10000 / rows.length),
    remainder = 10000 % rows.length;
  return rows.map((r, i) => ({ ...r, weight: (base + (i < remainder ? 1 : 0)) / 100 }));
}
const matches = (scope, value) => !scope.length || scope.includes(value);
export const matchesEmployee = (t, e) =>
  e && matches(t.departments, e[2]) && matches(t.roles, e[4]) && matches(t.grades, e[3]) && matches(t.categories, e[5]);
const isoDate = (v) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Lagos' });

export function validateRows(db, rows, complete) {
  const keys = new Set();
  for (const row of rows) {
    const k = definition(db, row);
    if (!k || !row.key || keys.has(row.key))
      throw Error('Each row must reference a published KPI version and have a distinct row identifier.');
    keys.add(row.key);
    if (['mandatory', 'customWeight', 'customTarget'].some((key) => typeof row[key] !== 'boolean'))
      throw Error('Choose valid customisation settings.');
    if (k.customTarget !== 'Yes' && (row.customTarget || Number(row.target) !== Number(k.target)))
      throw Error(k.name + ' has a locked target.');
    const errors = validateKpi(
      { ...k, threshold: row.threshold, target: row.target, stretch: row.stretch, defaultWeight: row.weight },
      db,
      true,
    );
    for (const key of ['target', 'threshold', 'stretch', 'defaultWeight', 'rangeMax', 'direction', 'frequency', 'precision'])
      if (errors[key]) throw Error(k.name + ' · ' + errors[key]);
    if (Math.abs(cents(row.weight) - Number(row.weight) * 100) > 0.000001) throw Error('Weights allow up to two decimal places.');
  }
  if (complete && (!rows.length || totalWeight(rows) !== 100)) throw Error('Select KPIs with a total weight of exactly 100%.');
}
export function mutateTemplate(db, user, action, input) {
  const rows = db.kpiTemplates;
  const old = rows.find((t) => t.id === input.id && t.version === input.version);
  if ((input.id && !old) || !allowed(user, old || blankTemplate(), action)) throw Error('This action is unavailable.');
  if (old && old.revision !== input.revision) throw Error('Reopen the current template revision.');
  const next = structuredClone(old || blankTemplate());
  if (['save', 'submit'].includes(action)) {
    for (const k of [...Object.keys(templateLabels), 'rows', 'duplicateReason']) next[k] = structuredClone(input[k] ?? next[k]);
    if (!next.name.trim()) throw Error('Enter a template name.');
    if (next.code.trim() && rows.some((t) => t.id !== next.id && t.code.trim().toUpperCase() === next.code.trim().toUpperCase()))
      throw Error('Template code already exists.');
    if (
      action === 'submit' &&
      (!next.description.trim() ||
        !next.code.trim() ||
        !people[next.owner] ||
        !isoDate(next.effectiveDate) ||
        next.workflow !== workflow)
    )
      throw Error('Complete the code, description, owner, effective date and approval workflow.');
    if (next.effectiveDate && !isoDate(next.effectiveDate)) throw Error('Enter a valid effective date.');
    for (const [key, values] of Object.entries(templateScope))
      if (!Array.isArray(next[key]) || next[key].some((v) => !values.includes(v)))
        throw Error('Invalid selection for ' + templateLabels[key] + '.');
    validateRows(db, next.rows, action === 'submit');
    for (const r of next.rows) {
      if (
        !old?.rows.some((p) => p.kpiDefinitionId === r.kpiDefinitionId && p.kpiVersion === r.kpiVersion) &&
        !db.kpis.some((k) => k.id === r.kpiDefinitionId && k.version === r.kpiVersion && k.status === 'ACTIVE')
      )
        throw Error('Choose an active published KPI.');
    }
    const duplicated = new Set(next.rows.map((r) => r.kpiDefinitionId)).size !== next.rows.length;
    if (duplicated && (!permits(user, 'duplicate') || !next.duplicateReason.trim()))
      throw Error('Duplicate KPI rows require exception permission and a reason.');
  }
  if (action === 'version') {
    if (rows.some((t) => t.id === old.id && ['DRAFT', 'SUBMITTED', 'APPROVED'].includes(t.status) && t.version !== old.version))
      throw Error('Another version is awaiting activation.');
    next.version = Math.max(...rows.filter((t) => t.id === old.id).map((t) => t.version)) + 1;
  }
  if (action === 'activate') {
    if (rows.some((t) => t.id === next.id && t.version > next.version && ['ACTIVE', 'APPROVED', 'ARCHIVED'].includes(t.status)))
      throw Error('A newer approved template version exists.');
    if (next.effectiveDate > today()) throw Error('Activation is available on the effective date.');
    for (const prior of rows.filter(
      (t) => t.id === old.id && t.version < next.version && ['ACTIVE', 'APPROVED'].includes(t.status),
    )) {
      prior.status = 'ARCHIVED';
      prior.active = false;
      prior.revision++;
    }
  }
  next.id = old?.id || crypto.randomUUID();
  next.organisationId = 'org-demo';
  next.status = rules[action][2];
  next.active = next.status === 'ACTIVE';
  next.revision = action === 'version' ? 1 : (old?.revision || 0) + 1;
  next.kpiDefinitionIds = next.rows.map((r) => r.kpiDefinitionId);
  if (action === 'submit') next.submittedBy = user.id;
  if (action === 'approve') next.approvedBy = user.id;
  if (!old || action === 'version') rows.push(next);
  else rows[rows.indexOf(old)] = next;
  return next;
}

export function assignTemplate(db, user, { id, version, employeeId, cycleId, selected, reason = '' }) {
  const t = db.kpiTemplates.find((t) => t.id === id && t.version === version && t.status === 'ACTIVE');
  const e = employees.find((e) => e[0] === employeeId),
    cycle = db.cycles.find((c) => c.id === cycleId);
  if (!permits(user, 'assign') || !t || t.effectiveDate > today())
    throw Error('An active, effective template and assignment permission are required.');
  if (
    !matchesEmployee(t, e) ||
    !cycle ||
    !['APPROVED', 'ACTIVE'].includes(cycle.status) ||
    !matches(t.cycleTypes, cycle.type) ||
    !eligible(cycle).includes(employeeId)
  )
    throw Error('Select an eligible employee and cycle.');
  if (db.scorecards.some((s) => s.employeeId === employeeId && s.cycleId === cycleId))
    throw Error('This employee already has a scorecard in the cycle.');
  const waived = [];
  const values = selected.map((edit) => {
    const original = t.rows.find((r) => r.key === edit.key);
    if (!original) throw Error('Unknown template row.');
    if (
      (!original.customTarget && Number(edit.target) !== Number(original.target)) ||
      (!original.customWeight && Number(edit.weight) !== Number(original.weight))
    )
      throw Error('This row has locked assignment settings.');
    return { ...original, target: edit.target, weight: edit.weight };
  });
  for (const row of t.rows) if (!values.some((r) => r.key === row.key) && row.mandatory) waived.push(row.key);
  if (waived.length && (!permits(user, 'exception') || !reason.trim()))
    throw Error('Removing a mandatory KPI requires an authorised exception and reason.');
  validateRows(db, values, true);
  const assignments = values.map((row) => {
    const k = definition(db, row);
    if (!matches(k.departments, e[2]) || !matches(k.roles, e[4]) || !matches(k.grades, e[3]))
      throw Error(k.name + ' does not apply to this employee.');
    if (db.assignments.some((a) => a.employeeId === employeeId && a.cycleId === cycleId && a.kpiDefinitionId === k.id))
      throw Error('An employee KPI already exists for this cycle.');
    return createKpiAssignment({
      ...row,
      id: crypto.randomUUID(),
      organisationId: t.organisationId,
      employeeId,
      departmentId: 'department-' + e[2].toLowerCase(),
      cycleId,
      templateId: id,
      templateVersion: version,
      targetValue: Number(row.target),
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      status: 'APPROVED',
    });
  });
  const card = createScorecard({
    id: crypto.randomUUID(),
    organisationId: t.organisationId,
    employeeId,
    cycleId,
    templateId: id,
    templateVersion: version,
    templateName: t.name,
    assignmentIds: assignments.map((a) => a.id),
    status: 'DRAFT',
    approvalStatus: 'AWAITING_EMPLOYEE_ACKNOWLEDGEMENT',
    nextApprover: 'Employee',
    assignedBy: user.id,
    waived,
    exceptionReason: waived.length ? reason.trim() : '',
  });
  db.assignments.push(...assignments);
  db.scorecards.push(card);
  return card;
}
