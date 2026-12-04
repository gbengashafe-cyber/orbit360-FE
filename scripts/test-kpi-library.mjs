import assert from 'node:assert/strict';
import { performanceMockService as service } from '../src/performance/mock-service.js';
import {
  grants,
  directions,
  formulas,
  score,
  validateKpi,
  librarySeed,
  eligibleKpi,
  advanceEffectiveVersions,
} from '../src/performance/kpi-library.js';
const editor = { id: 'editor', permissions: [grants.view, grants.manage] };
const reviewer = { id: 'reviewer', permissions: [grants.view, grants.approve] };
const seed = librarySeed[1];
const fixture = {
  ...seed,
  target: 10,
  baseline: 2,
  threshold: 5,
  stretch: 15,
  precision: 2,
  maxScore: 150,
  overachievement: 'Yes',
};
for (const [i, actual, overrides, expected] of [
  [0, 12, {}, 120],
  [1, 8, {}, 120],
  [2, 15, { rangeMax: 20 }, 100],
  [2, 30, { rangeMax: 20 }, 50],
  [3, 5, {}, 50],
  [4, 3, {}, 30],
  [5, 1, { target: 1 }, 100],
  [6, 3, { target: 5 }, 60],
  [7, 6, { formula: formulas[1] }, 50],
  [7, 6, { formula: formulas[0] }, 60],
]) {
  assert.equal(score({ ...fixture, ...overrides, direction: directions[i] }, actual).value, expected);
}
assert.equal(score({ ...fixture, overachievement: 'No' }, 15).value, 100);
assert.equal(score({ ...fixture, policy: 'Minimum threshold gate' }, 3).value, 0);
assert.equal(score({ ...fixture, zero: 'Treat as missing', missing: 'Score zero' }, 0).value, 0);
assert.equal(score(fixture, '').message, 'Awaiting data');
assert.ok(score({ ...fixture, direction: directions[5] }, 2).message);
assert.ok(score({ ...fixture, direction: directions[7], formula: 'alert(1)' }, 5).message);
const records = service.snapshot();
for (const [field, value] of Object.entries({
  code: seed.code,
  defaultWeight: 101,
  baseline: 'oops',
  stretch: 1,
  threshold: 200,
  maxScore: 50,
  minScore: -1,
  precision: 9,
  target: 0,
  owner: 'missing',
  effectiveDate: '2026-02-30',
})) {
  assert.ok(validateKpi({ ...fixture, id: undefined, [field]: value }, records, true)[field], field);
}
const card = await service.getEmployeeScorecard('employee-demo-1', 'cycle-2026-q1');
const change = (user, action, value, comment) => service.changeKpi(user, action, value, comment);
assert.throws(() => change(editor, 'save', seed));
let draft = change(editor, 'version', seed);
assert.equal(draft.version, 2);
assert.throws(() => change(editor, 'version', seed));
draft = change(editor, 'submit', { ...draft, name: 'Updated control standard', target: 97 });
assert.throws(() => change({ ...reviewer, id: editor.id }, 'approve', draft));
assert.throws(() => change(reviewer, 'return', draft));
draft = change(reviewer, 'return', draft, 'Explain the standard');
draft = change(editor, 'submit', draft);
const active = change(reviewer, 'approve', draft);
assert.equal(active.status, 'ACTIVE');
assert.deepEqual(await service.getEmployeeScorecard('employee-demo-1', 'cycle-2026-q1'), card);
const assignment = service.draftAlignedKpi(
  { ...editor, permissions: ['VIEW_KPI_KPI_ASSIGNMENT', 'MANAGE_KPI_ASSIGNMENTS'] },
  { employeeId: 'employee-demo-4', cycleId: 'cycle-2026-q1', kpiDefinitionId: active.id, objectiveId: 'dept-service' },
);
assert.equal(assignment.kpiVersion, 2);
assert.equal(assignment.targetValue, 97);
assert.ok(!eligibleKpi(active, ['employee', 'branch', 'Risk', 'G6', 'Analyst']));
const inactive = change(editor, 'deactivate', active);
assert.equal(change(editor, 'archive', inactive).status, 'ARCHIVED');
assert.deepEqual(await service.getEmployeeScorecard('employee-demo-1', 'cycle-2026-q1'), card);
const future = change(editor, 'submit', { ...librarySeed[0], id: null, code: 'FUTURE', effectiveDate: '2099-01-01' });
assert.equal(change(reviewer, 'approve', future).status, 'SCHEDULED');
const scheduled = { ...future, status: 'SCHEDULED', effectiveDate: '2000-01-01', version: 2 };
const old = { ...scheduled, status: 'ACTIVE', version: 1 };
advanceEffectiveVersions({ kpis: [old, scheduled] });
assert.equal(old.status, 'SUPERSEDED');
assert.equal(scheduled.status, 'ACTIVE');
console.log('Passed KPI scoring, validation, approval, effective dates, assignment scope and pinned scorecard regressions.');
