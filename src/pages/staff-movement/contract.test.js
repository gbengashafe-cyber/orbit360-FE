import test from 'node:test';
import assert from 'node:assert/strict';
import { paths, subjects, tabs, validate, display, findings, reasonRequired } from './contract.js';
import { notificationDestination } from '../../notifications/destination.js';
const o = {
  employeeId: 1,
  scopes: {},
  configure: false,
  employees: [
    { id: 1, departmentId: 1, name: 'Employee' },
    { id: 2, departmentId: 2, name: 'Second' },
    { id: 3, departmentId: 3, name: 'Third' },
  ],
  departments: [
    { id: 1, name: 'Current' },
    { id: 2, name: 'Receiving' },
  ],
};
test('employee and supervisor use personal views and locked voluntary subject', () => {
  assert.deepEqual(paths({ ...o, isSupervisor: true }), ['EMPLOYEE_VOLUNTARY']);
  assert.deepEqual(tabs(o, false, 0), ['initiated', 'incoming', 'drafts']);
  assert.deepEqual(
    subjects('EMPLOYEE_VOLUNTARY', o).map((p) => p.id),
    [1],
  );
  assert.ok(tabs(o, false, 1).includes('assigned'));
});
test('eligible HR and HOD paths follow explicit scopes', () => {
  const hr = { ...o, configure: true, scopes: { HR_OFFICER: [2], CURRENT_HOD: [3], RECEIVING_HOD: [2] } };
  assert.equal(paths(hr).length, 5);
  assert.deepEqual(
    subjects('HR_PLANNING', hr).map((p) => p.id),
    [2],
  );
  assert.deepEqual(
    subjects('CURRENT_HOD', hr).map((p) => p.id),
    [3],
  );
  assert.deepEqual(
    subjects('RECEIVING_HOD', hr).map((p) => p.id),
    [3],
  );
  assert.deepEqual(tabs(hr, true, 0), ['accessible', 'assigned', 'initiated', 'drafts', 'configuration']);
});
test('draft validation preserves fields and submission requires verification facts', () => {
  const d = {
    path: 'EXECUTIVE_DIRECTED',
    employeeId: 2,
    categoryId: 4,
    form: { departmentId: 2, effectiveDate: '2090-02-01', duration: 'TEMPORARY' },
  };
  const before = structuredClone(d);
  assert.deepEqual(validate(d, false), {});
  for (const key of ['endDate', 'designationId', 'compensationImplication', 'directiveReference', 'justification'])
    assert.ok(validate(d, true)[key]);
  assert.deepEqual(d, before);
  assert.equal(display('departmentId', 1, o), 'Current');
  assert.equal(display('departmentId', 2, o), 'Receiving');
  assert.equal(display('gradeId', null, o), 'Unavailable');
});
test('stage evidence and documented reasons for objections and independent decisions', () => {
  assert.ok(findings('FORWARD', { stage: 'HR_PRELIMINARY' }).includes('manualVerification'));
  assert.ok(findings('SUBMIT', { path: 'CURRENT_HOD' }).includes('earliestRelease'));
  for (const action of ['OBJECT', 'RESOLVE', 'CANCEL', 'RETURN', 'ESCALATE']) assert.ok(reasonRequired(action));
  assert.ok(reasonRequired('RESUBMIT', 'CLARIFICATION'));
  assert.deepEqual(findings('APPROVE', { stage: 'FINANCIAL' }), []);
});
test('movement notification destinations accept only registered events and positive record IDs', () => {
  const event = { eventType: 'MOVEMENT_REVIEW_REQUIRED', entityType: 'staff_movement', entityId: '22', audience: 'ACTOR_QUEUE' };
  assert.equal(notificationDestination(event), '/staff-movement/22');
  for (const entityId of ['../22', null, 0, 'NaN'])
    assert.equal(notificationDestination({ ...event, entityId }), '/notifications');
});

test('only subject, path and receiving scope are needed for an initial draft', () => {
  const draft = { employeeId: 1, path: 'EMPLOYEE_VOLUNTARY', form: {} };
  assert.deepEqual(validate(draft, false), {});
  assert.ok(validate(draft, true).categoryId);
  assert.ok(validate({ ...draft, path: 'RECEIVING_HOD' }, false).departmentId);
});
