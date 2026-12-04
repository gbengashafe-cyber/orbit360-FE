import assert from 'node:assert/strict';
import { performanceMockService as service } from '../src/performance/mock-service.js';
import { blankCycle, grants, validateCycle, milestones, eligible, allowed } from '../src/performance/cycles.js';

const manager = { id: 'manager', isHR: true, permissions: [grants.view, grants.approve] };
const officer = { id: 'officer', isHR: true, permissions: [grants.view, grants.manage] };
const seed = service.snapshot().cycles[0];
const fresh = { ...seed, id: undefined, code: 'TEST', name: 'Quarterly control review', purpose: 'Development review' };
const change = (...args) => service.changeCycle(...args);
let cycle = change(officer, 'save', { ...blankCycle(), name: 'Planning draft' });
assert.equal(cycle.status, 'DRAFT');
assert.throws(() => change(officer, 'submit', cycle));
assert.throws(() => change({ ...officer, isHR: false }, 'save', cycle));
assert.throws(() => change({ ...officer, permissions: [grants.view] }, 'save', cycle));
assert.throws(() => change(manager, 'approve', cycle));
cycle = change(officer, 'submit', { ...cycle, ...fresh, id: cycle.id, version: cycle.version });
assert.throws(() => change({ ...manager, id: officer.id }, 'approve', cycle));
assert.throws(() => change(manager, 'return', cycle));
cycle = change(manager, 'return', cycle, 'Clarify the period.');
cycle = change(officer, 'submit', cycle);
const stale = cycle;
cycle = change(manager, 'approve', cycle);
assert.throws(() => change(officer, 'activate', stale));
cycle = change(officer, 'activate', cycle);
assert.throws(() => change(officer, 'save', cycle));
assert.throws(() => change(officer, 'delete', cycle));
assert.throws(() => change(officer, 'amend', cycle));
cycle = change(officer, 'amend', { ...cycle, name: 'Revised review' }, 'Approved planning request');
assert.equal(cycle.name, fresh.name);
assert.equal(cycle.amendment.name, 'Revised review');
assert.throws(() => change(officer, 'close', cycle));
cycle = change(manager, 'return', cycle, 'Revise scope');
assert.equal(cycle.name, fresh.name);
cycle = change(officer, 'amend', { ...cycle, name: 'Revised review' }, 'Revised plan');
cycle = change(manager, 'approve', cycle);
assert.equal(cycle.name, 'Revised review');
cycle = change(officer, 'close', cycle);
cycle = change(officer, 'archive', cycle);
assert.equal((await service.getCycle(cycle.id)).status, 'ARCHIVED');
assert.equal(service.snapshot().auditHistory.filter((e) => e.recordId === cycle.id).length, cycle.version);
assert.equal((await service.getAppraisal('appraisal-demo-1')).cycle.id, seed.id);
assert.deepEqual(validateCycle(fresh, [], true, false), {});
for (const key of [
  'code',
  'name',
  'purpose',
  'type',
  'frequency',
  'officer',
  'workflow',
  'scale',
  'scoring',
  'reminder',
  'startDate',
  'endDate',
  ...milestones,
]) {
  assert.ok(validateCycle({ ...fresh, [key]: '' }, [], true, false)[key], key);
}
for (const key of milestones) assert.ok(validateCycle({ ...fresh, [key]: '2000-01-01' }, [], true, false)[key], key);
assert.ok(validateCycle({ ...fresh, endDate: fresh.startDate }, [], true, false).endDate);
assert.ok(validateCycle({ ...fresh, midReview: '2026-02-30' }, [], true, false).midReview);
assert.ok(validateCycle({ ...fresh, periods: [] }, [], true, false).periods);
assert.ok(
  validateCycle({ ...fresh, periods: [{ updates: fresh.endDate, validations: fresh.startDate }] }, [], true, false).validations0,
);
assert.ok(validateCycle({ ...fresh, scope: 'Specific groups' }, [], true, false).scope);
const subset = { ...fresh, scope: 'Specific groups', groups: { Branch: ['Lagos'], Department: ['Risk'] } };
assert.deepEqual(eligible(subset), ['employee-demo-3']);
assert.ok(validateCycle({ ...fresh, code: seed.code.toLowerCase() }, [seed], true, false).code);
const overlaps = { ...subset, code: 'EXCEPTION', purpose: seed.purpose };
assert.throws(() => change(officer, 'submit', overlaps, 'Exception', true));
assert.ok(!validateCycle(overlaps, [{ ...seed, scope: 'Specific groups', groups: { Branch: ['Abuja'] } }], true, false).scope);
assert.equal(
  change({ ...officer, permissions: [...officer.permissions, grants.override] }, 'submit', overlaps, 'Approved exception', true)
    .status,
  'PENDING_APPROVAL',
);
assert.ok(!allowed(officer, cycle, 'activate'));
console.log('Cycle workflow, audit history, permissions, stale writes, eligibility, overlap and schedule validations passed.');
