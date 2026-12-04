import { createObjective } from './contracts.js';

export const departments = { 'department-operations': 'Operations', 'department-risk': 'Risk' };
export const people = {
  'employee-demo-1': 'Tola Akin',
  'employee-demo-2': 'Nora Bello',
  'employee-demo-3': 'Sam Okoro',
  'employee-demo-4': 'Ife Cole',
};
export const heads = { 'department-operations': 'employee-demo-4', 'department-risk': 'employee-demo-2' };
export const priorities = ['High', 'Medium', 'Low'];
export const categories = ['Financial', 'Customer', 'Internal process', 'Learning and growth', 'Custom'];
export const collection = (kind) => (kind === 'corporate' ? 'objectives' : 'departmentalObjectives');
export const blankObjective = () =>
  createObjective({
    code: '',
    departmentId: '',
    ownerEmployeeId: '',
    cycleId: '',
    parentId: '',
    priority: '',
    category: '',
    customCategory: '',
    executiveId: '',
    outcome: '',
    unit: '',
    baseline: '',
    target: '',
    weight: '',
    startDate: '',
    endDate: '',
    method: '',
    justification: '',
    documents: [],
  });
export const approved = (o) => ['APPROVED', 'ACTIVE'].includes(o.status);
export const has = (u, permission) => u?.permissions?.some((p) => String(p).toUpperCase() === permission);
export const departmentOf = (u) => u?.employeeData?.department?.id || u?.employeeData?.departmentId;
export const transitions = {
  save: [['DRAFT', 'RETURNED'], 'DRAFT'],
  submit: [['DRAFT', 'RETURNED'], 'SUBMITTED'],
  review: [['SUBMITTED'], 'UNDER_REVIEW'],
  approve: [['UNDER_REVIEW'], 'APPROVED'],
  decline: [['UNDER_REVIEW'], 'DECLINED'],
  return: [['UNDER_REVIEW'], 'RETURNED'],
  activate: [['APPROVED'], 'ACTIVE'],
  complete: [['ACTIVE'], 'COMPLETED'],
  archive: [['APPROVED', 'ACTIVE', 'COMPLETED', 'DECLINED'], 'ARCHIVED'],
};
export function canAct(u, kind, o, action) {
  const rule = transitions[action];
  if (!rule || !u?.id || !has(u, 'VIEW_KPI_' + kind.toUpperCase() + '_OBJECTIVES') || !rule[0].includes(o.status)) return false;
  const reviewer = ['review', 'approve', 'decline', 'return'].includes(action);
  if (!has(u, (reviewer ? 'REVIEW_' : 'MANAGE_') + kind.toUpperCase() + '_OBJECTIVES')) return false;
  if (reviewer) return o.submittedBy !== u.id;
  return kind === 'corporate' || (Boolean(departmentOf(u)) && o.departmentId === departmentOf(u));
}
const seedBase = {
  ...blankObjective(),
  organisationId: 'org-demo',
  cycleId: 'cycle-2026-q1',
  status: 'ACTIVE',
  priority: 'High',
  category: 'Customer',
  executiveId: 'employee-demo-2',
  ownerEmployeeId: 'employee-demo-4',
  startDate: '2026-01-01',
  endDate: '2026-03-31',
  baseline: 60,
  target: 90,
  unit: '%',
  weight: 50,
  description: 'Improve first-contact resolution for service requests.',
  outcome: 'Resolve nine in ten requests at first contact.',
};
export const corporateSeed = [
  { ...seedBase, id: 'strategy-service', code: 'STR-01', title: 'Resolve customer requests faster', actual: 88 },
  {
    ...seedBase,
    id: 'strategy-control',
    code: 'STR-02',
    title: 'Improve control review quality',
    description: 'Reduce defects found at secondary review.',
    category: 'Internal process',
    outcome: 'Meet the control quality threshold.',
    baseline: 70,
    target: 95,
    actual: 88,
  },
  {
    ...seedBase,
    id: 'strategy-learning',
    code: 'STR-03',
    title: 'Expand analyst certification',
    description: 'Increase the share of certified analysts.',
    outcome: 'Certify 80% of analysts.',
    category: 'Learning and growth',
    baseline: 20,
    target: 80,
    actual: 42,
  },
];
export const departmentalSeed = [
  {
    ...seedBase,
    id: 'dept-service',
    parentId: 'strategy-service',
    parentVersion: 1,
    departmentId: 'department-operations',
    code: 'OPS-01',
    title: 'Improve service desk resolution',
    method: 'Resolved at first contact divided by total requests',
    actual: 84,
  },
];

export function progress(o) {
  if (o.actual == null || Number(o.target) === Number(o.baseline)) return null;
  return Math.max(0, Math.min(100, Math.round((100 * (o.actual - o.baseline)) / (o.target - o.baseline))));
}
export function health(o) {
  const p = progress(o);
  return p === null ? 'Unmeasured' : p >= 90 ? 'On track' : p >= 60 ? 'At risk' : 'Behind target';
}
export function selectable(records, cycleId, departmentId) {
  return [...records.objectives, ...records.departmentalObjectives].filter(
    (o) => approved(o) && o.cycleId === cycleId && (!o.departmentId || o.departmentId === departmentId),
  );
}
export function validate(records, kind, o, complete, user) {
  const e = {};
  const required = [
    'title',
    ...(complete
      ? [
          'code',
          'description',
          'cycleId',
          'ownerEmployeeId',
          'baseline',
          'target',
          'endDate',
          ...(kind === 'corporate'
            ? ['priority', 'category', 'executiveId', 'outcome', 'unit', 'startDate']
            : ['departmentId', 'method', 'weight']),
        ]
      : []),
  ];
  for (const key of required) if (!String(o[key] ?? '').trim()) e[key] = 'This field is required.';
  if (
    o.code &&
    [...records.objectives, ...records.departmentalObjectives].some(
      (x) => x.id !== o.id && x.code.trim().toUpperCase() === o.code.trim().toUpperCase(),
    )
  )
    e.code = 'Choose a unique objective code.';
  const cycle = records.cycles.find((c) => c.id === o.cycleId);
  if (o.cycleId && (!cycle || !approved(cycle))) e.cycleId = 'Choose an approved or active cycle.';
  for (const key of ['baseline', 'target', 'weight'])
    if (o[key] !== '' && !Number.isFinite(Number(o[key]))) e[key] = 'Enter a number.';
  if (o.target !== '' && o.baseline !== '' && Number(o.target) === Number(o.baseline))
    e.target = 'Target must differ from baseline.';
  if (o.weight !== '' && (+o.weight <= 0 || +o.weight > 100)) e.weight = 'Enter a weight above 0 and up to 100.';
  for (const key of ['startDate', 'endDate'])
    if (
      o[key] &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(o[key]) ||
        !Number.isFinite(Date.parse(o[key])) ||
        new Date(o[key]).toISOString().slice(0, 10) !== o[key] ||
        (cycle && (o[key] < cycle.startDate || o[key] > cycle.endDate)))
    )
      e[key] = 'Enter a valid date within the cycle.';
  if (o.startDate && o.endDate && o.endDate < o.startDate) e.endDate = 'Deadline must follow the start date.';
  if (o.ownerEmployeeId && !people[o.ownerEmployeeId]) e.ownerEmployeeId = 'Choose a listed owner.';
  if (kind === 'corporate') {
    if (o.parentId || o.departmentId) e.parentId = 'Corporate objectives must be at the top of the hierarchy.';
    if (o.priority && !priorities.includes(o.priority)) e.priority = 'Choose a listed priority.';
    if (o.category && !categories.includes(o.category)) e.category = 'Choose a listed category.';
    if (o.category === 'Custom' && !o.customCategory.trim()) e.customCategory = 'Describe the category.';
    if (o.executiveId && !people[o.executiveId]) e.executiveId = 'Choose a listed executive.';
  } else {
    if (!departments[o.departmentId] || o.ownerEmployeeId !== heads[o.departmentId])
      e.ownerEmployeeId = 'Select the responsible departmental head.';
    if (
      o.parentId &&
      !records.objectives.some(
        (p) => p.id === o.parentId && approved(p) && p.cycleId === o.cycleId && p.organisationId === o.organisationId,
      )
    )
      e.parentId = 'Select an approved corporate objective in this cycle.';
    if (complete && !o.parentId && (!o.justification.trim() || !has(user, 'CREATE_OPERATIONAL_OBJECTIVES')))
      e.parentId = 'A corporate parent or a permitted operational justification is required.';
  }
  if (
    !Array.isArray(o.documents) ||
    o.documents.some((d) => !d.name || d.size <= 0 || !d.data?.startsWith('data:application/octet-stream;base64,')) ||
    o.documents.reduce((sum, d) => sum + d.size, 0) > 512 * 1024
  )
    e.documents = 'Use non-empty documents totalling up to 512 KB.';
  return e;
}
export function changeObjective(records, user, kind, action, input, comment = '') {
  const rows = records[collection(kind)];
  const old = rows.find((o) => o.id === input.id);
  const writable = ['save', 'submit'].includes(action);
  const base = old || { ...blankObjective(), departmentId: kind === 'departmental' ? departmentOf(user) : '' };
  if ((input.id && !old) || !canAct(user, kind, base, action)) throw Error('This action is unavailable.');
  if (old && input.version !== old.version) throw Error('Reopen the latest objective version.');
  if (['return', 'decline'].includes(action) && !comment.trim()) throw Error('Enter review comments.');
  const next = { ...base };
  if (writable) {
    for (const k of Object.keys(blankObjective()).filter((k) => !['id', 'organisationId', 'status', 'version'].includes(k)))
      next[k] = structuredClone(input[k] ?? base[k]);
    if (kind === 'departmental' && next.departmentId !== departmentOf(user)) throw Error('Department is outside your scope.');
    next.organisationId = 'org-demo';
    const errors = validate(records, kind, next, action === 'submit', user);
    if (Object.keys(errors).length) throw Object.assign(Error('Review the highlighted fields.'), { errors });
    next.parentVersion = records.objectives.find((o) => o.id === next.parentId)?.version ?? null;
  }
  if (
    ['approve', 'activate'].includes(action) &&
    next.parentId &&
    !records.objectives.some((o) => o.id === next.parentId && approved(o))
  )
    throw Error('The parent objective is no longer available.');
  next.id = old?.id || crypto.randomUUID();
  next.version = (old?.version || 0) + 1;
  next.status = transitions[action][1];
  if (action === 'submit') next.submittedBy = user.id;
  if (old) rows[rows.indexOf(old)] = next;
  else rows.push(next);
  records.objectiveHistory.push({
    record: structuredClone(next),
    action,
    comment,
    actor: user.id,
    date: new Date().toISOString(),
  });
  return structuredClone(next);
}
