import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideReport,
  managerApprovalQueue,
  persistCommitteeReport,
  getInitiatedCases,
  managementCases,
  saveInvestigation,
  saveDecisions,
} from './disciplinary-action.mock.js';
import { managerEmail } from './committee-report.js';

const account = (email, title, permissions = []) => ({ email, permissions, employeeData: { jobRole: { title } } });
const manager = account(managerEmail, 'HR Manager', ['APPROVE_DISCIPLINARY']);
const officer = account('test-hr@gmail.com', 'HR Officer');
const key = 'orbit360.disciplinary.mock.v1';
function setup() {
  const store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  const [entry] = managerApprovalQueue(manager);
  return { entry, store };
}
test('only the assigned permitted manager may confirm a pending version once', () => {
  const { entry, store } = setup();
  const { task, c } = entry;
  const approve = (user, input) => decideReport(user, task.id, 'Approve', input);
  for (const user of [
    officer,
    { ...manager, permissions: [] },
    { ...manager, email: 'unassigned@example.com' },
    account(managerEmail, 'Internal Audit', manager.permissions),
  ])
    assert.throws(() => approve(user, { confirmed: true }));
  assert.throws(() => approve(manager, {}));
  store.set(key, JSON.stringify([{ ...c, submittedReports: [{ ...entry.report, submittedBy: managerEmail.toUpperCase() }] }]));
  assert.throws(() => approve(manager, { confirmed: true }), /different manager/);
  store.clear();
  const updated = approve(manager, { confirmed: true });
  assert.equal(updated.status, 'PENDING_IMPLEMENTATION');
  assert.equal(updated.approvedOutcomes.length, 1);
  assert.deepEqual(updated.submittedReports, c.submittedReports);
  assert.equal(updated.approvalTasks[0].status, 'Approved');
  assert.equal(updated.reportNotifications.at(-1).recipient, officer.email);
  assert.throws(() => decideReport(manager, task.id, 'Decline', { confirmed: true, reason: 'Duplicate' }));
});
test('decline preserves evidence and records the reason without an outcome', () => {
  const {
    entry: { task, report },
  } = setup();
  assert.throws(() => decideReport(manager, task.id, 'Decline', { confirmed: true, reason: ' ' }));
  const c = decideReport(manager, task.id, 'Decline', { confirmed: true, reason: 'The reasoning needs clarification.' });
  assert.equal(c.status, 'DECLINED');
  assert.deepEqual(c.submittedReports[0], report);
  assert.equal(c.approvedOutcomes, undefined);
  assert.equal(c.approvalHistory[0].reason, 'The reasoning needs clarification.');
});
test('return opens the next version and isolates manager instructions from the initiator', () => {
  const {
    entry: { task, report },
  } = setup();
  const input = {
    confirmed: true,
    sections: ['Committee Conclusion'],
    reason: 'Explain the evidence.',
    comment: 'Include the relevant register.',
  };
  for (const override of [{ sections: [] }, { sections: ['unknown'] }, { reason: ' ' }])
    assert.throws(() => decideReport(manager, task.id, 'Return for Edit', { ...input, ...override }));
  const returned = decideReport(manager, task.id, 'Return for Edit', input);
  const view = getInitiatedCases(returned.initiatedByEmail).find((r) => r.id === returned.id);
  assert.equal(view.approvalHistory, undefined);
  assert.equal(view.reportNotifications, undefined);
  assert.equal(returned.reportDraft.version, 2);
  assert.throws(
    () =>
      persistCommitteeReport(
        officer,
        'hr-officer',
        returned.id,
        { reviewedVersion: returned.updatedAt, confirmed: true, correctionSummary: '  ' },
        true,
      ),
    /Corrections Made/,
  );
  const source = returned.form;
  const corrected = { ...returned.investigation, 'Committee Conclusion': 'The signed register supports corrective training.' };
  saveInvestigation(officer, 'hr-officer', returned.id, corrected, true);
  const working = managementCases(officer, 'hr-officer').find((c) => c.id === returned.id);
  const draft = persistCommitteeReport(officer, 'hr-officer', returned.id, {
    reviewedVersion: working.updatedAt,
    correctionSummary: 'Explained the signed register.',
  });
  const ready = saveDecisions(officer, 'hr-officer', draft, draft.dcDecisions.rows, null, true);
  const next = persistCommitteeReport(
    officer,
    'hr-officer',
    returned.id,
    { reviewedVersion: ready.updatedAt, confirmed: true },
    true,
  );
  assert.deepEqual(next.submittedReports[0], report);
  assert.equal(next.approvalTasks.at(-1).resubmitted, true);
  assert.equal(next.approvalTasks.at(-1).version, 2);
  assert.equal(next.status, 'RESUBMITTED');
  assert.equal(next.submittedReports[1].correctionSummary, 'Explained the signed register.');
  assert.deepEqual(next.form, source);
  const second = decideReport(manager, next.approvalTasks.at(-1).id, 'Return for Edit', {
    ...input,
    reason: 'Clarify the date.',
  });
  assert.equal(second.reportDraft.version, 3);
  assert.equal(second.approvalHistory[0].reason, input.reason);
  assert.deepEqual(second.submittedReports, next.submittedReports);
  const third = persistCommitteeReport(
    officer,
    'hr-officer',
    second.id,
    { reviewedVersion: second.updatedAt, confirmed: true, correctionSummary: 'Clarified the review date.' },
    true,
  );
  assert.equal(third.submittedReports.at(-1).version, 3);
  assert.equal(third.approvedOutcomes, undefined);
  assert.equal(third.reportNotifications.at(-1).recipient, managerEmail);
  assert.equal(third.events.at(-1).label, 'Report resubmitted');
  assert.throws(() => persistCommitteeReport(officer, 'hr-officer', third.id, { reviewedVersion: third.updatedAt }));
  assert.equal(decideReport(manager, third.approvalTasks.at(-1).id, 'Approve', { confirmed: true }).approvalHistory.length, 3);
  assert.throws(() => decideReport(manager, task.id, 'Approve', { confirmed: true }));
});
test('further investigation reopens findings and exoneration records a non-implementation outcome', () => {
  for (const type of ['Further Investigation', 'Exonerated']) {
    const {
      entry: { task, c, report },
      store,
    } = setup();
    const sections = report.sections.map((s) => (s.title === 'DC Decisions and Descriptions' ? { ...s, data: [{ type }] } : s));
    store.set(key, JSON.stringify([{ ...c, submittedReports: [{ ...report, sections }] }]));
    const result = decideReport(manager, task.id, 'Approve', { confirmed: true });
    assert.equal(result.status, type === 'Further Investigation' ? 'UNDER_INVESTIGATION' : 'APPROVED');
    if (type === 'Further Investigation') {
      assert.equal(result.approvedOutcomes, undefined);
      assert.equal(managementCases(officer, 'hr-officer').find((r) => r.id === c.id).investigation.ready, false);
    } else assert.equal(result.approvedOutcomes[0].implementation, false);
  }
});
