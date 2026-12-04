import assert from 'node:assert/strict';
import { performanceMockService as service } from '../src/performance/mock-service.js';
import { blankObjective, corporateSeed, departmentalSeed, health } from '../src/performance/objectives.js';
const user = {
  id: 'inputter',
  employeeData: { departmentId: 'department-operations' },
  permissions: [
    'VIEW_KPI_CORPORATE_OBJECTIVES',
    'VIEW_KPI_DEPARTMENTAL_OBJECTIVES',
    'MANAGE_CORPORATE_OBJECTIVES',
    'MANAGE_DEPARTMENTAL_OBJECTIVES',
    'CREATE_OPERATIONAL_OBJECTIVES',
    'VIEW_KPI_KPI_ASSIGNMENT',
    'MANAGE_KPI_ASSIGNMENTS',
  ],
};
const reviewer = {
  ...user,
  id: 'reviewer',
  permissions: [...user.permissions, 'REVIEW_DEPARTMENTAL_OBJECTIVES', 'REVIEW_CORPORATE_OBJECTIVES'],
};
const change = (u, k, a, v, c) => service.changeObjective(u, k, a, v, c);
const draft = { ...corporateSeed[0], id: null, code: 'STR-NEW' };
assert.deepEqual(corporateSeed.map(health), ['On track', 'At risk', 'Behind target']);
assert.throws(() => change(user, 'corporate', 'submit', { ...draft, target: draft.baseline }));
assert.throws(() => change(user, 'corporate', 'submit', { ...draft, category: 'Custom' }));
assert.throws(() => change(user, 'corporate', 'submit', { ...draft, parentId: 'dept-service' }));
let obj = change(user, 'corporate', 'save', { ...blankObjective(), title: 'Improve turnaround' });
obj = change(user, 'corporate', 'submit', { ...draft, id: obj.id, version: obj.version });
assert.throws(() => change({ ...reviewer, id: user.id }, 'corporate', 'review', obj));
obj = change(reviewer, 'corporate', 'review', obj);
assert.throws(() => change(reviewer, 'corporate', 'return', obj));
obj = change(reviewer, 'corporate', 'return', obj, 'Specify the measurement.');
obj = change(user, 'corporate', 'submit', obj);
obj = change(reviewer, 'corporate', 'review', obj);
obj = change(reviewer, 'corporate', 'approve', obj, 'Measurement confirmed');
const dep = { ...departmentalSeed[0], id: null, code: 'OPS-NEW', parentId: obj.id };
assert.throws(() => change(user, 'departmental', 'submit', { ...dep, parentId: 'dept-service' }));
assert.throws(() => change(user, 'departmental', 'submit', { ...dep, cycleId: 'cycle-2028-q1' }));
assert.throws(() => change(user, 'departmental', 'submit', { ...dep, departmentId: 'department-risk' }));
assert.throws(() => change(user, 'departmental', 'submit', { ...dep, parentId: '' }));
assert.throws(() =>
  change(
    { ...user, permissions: user.permissions.filter((g) => g !== 'CREATE_OPERATIONAL_OBJECTIVES') },
    'departmental',
    'submit',
    { ...dep, parentId: '', justification: 'Local risk controls' },
  ),
);
let op = change(user, 'departmental', 'submit', { ...dep, parentId: '', justification: 'Local risk controls', code: 'OP-2' });
op = change(reviewer, 'departmental', 'review', op);
op = change(reviewer, 'departmental', 'decline', op, 'Outside review mandate');
let d = change(user, 'departmental', 'submit', dep);
d = change(reviewer, 'departmental', 'review', d);
d = change(reviewer, 'departmental', 'approve', d);
assert.ok(!service.objectivesForAssignment(d.cycleId, 'department-risk').some((o) => o.id === d.id));
const assigned = service.draftAlignedKpi(user, {
  cycleId: d.cycleId,
  employeeId: 'employee-demo-4',
  kpiDefinitionId: 'kpi-control-quality',
  objectiveId: d.id,
});
assert.equal(assigned.objectiveVersion, d.version);
assert.equal(assigned.status, 'DRAFT');
const stale = d;
d = change(user, 'departmental', 'activate', d);
assert.throws(() => change(user, 'departmental', 'complete', stale));
d = change(user, 'departmental', 'complete', d);
d = change(user, 'departmental', 'archive', d);
assert.ok(!service.objectivesForAssignment(d.cycleId, d.departmentId).some((o) => o.id === d.id));
const history = service.snapshot().objectiveHistory.filter((h) => h.record.id === d.id);
assert.equal(history.length, d.version);
assert.equal(history[0].record.status, 'SUBMITTED');
console.log('Objective alignment, validation, scope, decisions, historical versions and KPI linkage passed.');
