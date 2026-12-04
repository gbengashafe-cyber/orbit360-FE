import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recordImplementation,
  closeDisciplinaryCase,
  employeeOutcomeSummary,
  scopedHistory,
} from './disciplinary-action.mock.js';
import { closureReady, historyRows, categories, today } from './implementation.js';
const officer = { permissions: ['MANAGE_DISCIPLINARY'], email: 'test-hr@gmail.com', employeeData: { jobRole: { title: 'HR Officer' } } };
const manager = { permissions: ['APPROVE_DISCIPLINARY'], email: 'test-hr-manager@gmail.com', employeeData: { jobRole: { title: 'HR Manager' } } };
function setup() {
  const store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  return scopedHistory(officer).find((r) => r.c.reference === 'DA-2026-0015');
}
test('assigned officer records evidence and closes only a resolved approved case', () => {
  const { c, key } = setup();
  const input = { status: 'Implemented', responsible: 'HR operations', target: today(), actual: today() };
  const save = (user, change) => recordImplementation(user, c.id, c.updatedAt, key, { ...input, ...change });
  assert.throws(() => save(manager, {}));
  assert.throws(() => save({ ...officer, email: 'other@example.com' }, {}));
  assert.throws(() => closeDisciplinaryCase(officer, c.id, c.updatedAt, today(), 'Complete'));
  assert.throws(() => save(officer, {}), /comments or supporting evidence/);
  assert.throws(() => save(officer, { status: 'Not Applicable', comments: 'Resolved' }), /authorisation/);
  const updated = save(officer, { files: [{ name: 'fictional-receipt.pdf', size: 1234 }] });
  assert.throws(() => save(officer, { comments: 'stale' }));
  const summary = employeeOutcomeSummary(officer, c.employeeId)[0];
  assert.deepEqual(
    Object.keys(summary).sort(),
    ['reference', 'decision', 'description', 'effective', 'approvalDate', 'status'].sort(),
  );
  assert.equal(summary.status, 'Implemented');
  assert.equal(closureReady(updated), true);
  assert.throws(() => closeDisciplinaryCase(officer, c.id, updated.updatedAt, today(), ' '));
  const closed = closeDisciplinaryCase(officer, c.id, updated.updatedAt, today(), 'Acknowledgement recorded.');
  assert.equal(closed.status, 'CLOSED');
  assert.equal(closed.closure.email, officer.email);
  assert.equal(closed.events.at(-1).label, 'Case closed');
  assert.deepEqual(closed.submittedReports, c.submittedReports);
  assert.throws(() => closeDisciplinaryCase(officer, c.id, closed.updatedAt, today(), 'Duplicate'));
});
test('mixed findings and further investigation, declines and exonerations stay distinct', () => {
  const { c } = setup();
  const project = (types, reviewStatus) => {
    const sections = c.submittedReports[0].sections.map((s) =>
      s.title === 'DC Decisions and Descriptions' ? { ...s, data: types.map((type) => ({ type })) } : s,
    );
    return historyRows({
      ...c,
      submittedReports: [{ ...c.submittedReports[0], sections }],
      approvalHistory: [{ ...c.approvalHistory[0], status: reviewStatus }],
    });
  };
  const mixed = project(['Written Warning', 'Exonerated'], 'Approved');
  assert.deepEqual(
    mixed.map((r) => r.category),
    categories.slice(0, 2),
  );
  assert.equal(mixed[1].applicable, false);
  for (const r of project(['Written Warning', 'Further Investigation'], 'Approved')) {
    assert.equal(r.category, categories[3]);
    assert.equal(r.final, false);
  }
  assert.equal(project(['Written Warning'], 'Declined')[0].category, categories[2]);
  assert.deepEqual(employeeOutcomeSummary(officer, 'EMP-1062'), []);
});
test('formal resolution needs a reference and unresolved sibling decisions prevent closure', () => {
  const { c, key } = setup();
  const updated = recordImplementation(officer, c.id, c.updatedAt, key, {
    status: 'Cancelled Through Authorised Process',
    responsible: 'HR operations',
    target: today(),
    comments: 'Authorised withdrawal recorded.',
    authority: 'MOCK-RES-42',
  });
  assert.equal(closureReady(updated), true);
  const sections = updated.submittedReports[0].sections.map((s) =>
    s.title === 'DC Decisions and Descriptions' ? { ...s, data: [...s.data, { type: 'Suspension' }] } : s,
  );
  assert.equal(closureReady({ ...updated, submittedReports: [{ ...updated.submittedReports[0], sections }] }), false);
  assert.equal(closureReady({ ...updated, status: 'UNDER_INVESTIGATION' }), false);
  assert.equal(closureReady({ ...updated, hearings: [{ status: 'Adjourned' }] }), false);
});
