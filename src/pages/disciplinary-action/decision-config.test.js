import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blankDecision,
  selectDecision,
  decisionDescriptions,
  decisionFields,
  decisionError,
  putDecision,
  removeDecision,
} from './decision-config.js';
import {
  persistCommitteeReport,
  requiredInvestigationFields,
  saveDecisions,
  applyCaseAction,
  managementCases,
  getInitiatedCases,
} from './disciplinary-action.mock.js';

const report = {
  version: 1,
  ready: true,
  'Overall Finding Outcome': 'Partially Substantiated',
  allegations: [
    { reference: 'A', 'Finding Outcome': 'Not Substantiated' },
    { reference: 'B', 'Finding Outcome': 'Inconclusive' },
    { reference: 'C', 'Finding Outcome': 'Substantiated' },
  ],
};
function valid(type, description) {
  const row = {
    ...selectDecision(blankDecision(), type),
    description,
    scope: type === 'Exonerated' ? 'A' : type === 'Further Investigation' ? 'B' : 'C',
  };
  if (type === 'Others') row.custom = 'Record a bespoke follow-up.';
  for (const k of decisionFields[type] || [])
    row.fields[k] = /Date|Deadline/.test(k) ? '2026-12-05' : /Amount/.test(k) ? '50' : 'Sample';
  if (type === 'Suspension')
    Object.assign(row.fields, {
      'Duration in Days': 1,
      'Pay Status': description === 'Suspension With Pay' ? 'With pay' : 'Without pay',
    });
  return row;
}
for (const [type, options] of Object.entries(decisionDescriptions)) {
  test(type + ' descriptions, required fields, edit and removal', () => {
    for (const description of options.length ? options : ['']) {
      const row = valid(type, description);
      assert.equal(decisionError(row, [], report), '');
      assert.ok(decisionError({ ...row, description: 'Invalid', custom: '   ' }, [], report));
      for (const k of decisionFields[type] || []) {
        const err = decisionError({ ...row, fields: { ...row.fields, [k]: '' } }, [], report);
        assert.equal(Boolean(err), k !== 'Warning Expiry Date', k);
      }
      const added = putDecision([], row, report);
      assert.throws(() => putDecision(added, { ...row, id: 'duplicate' }, report));
      const edited = putDecision(added, { ...row, additional: 'Revised' }, report);
      assert.equal(edited.length, 1);
      assert.equal(edited[0].additional, 'Revised');
      assert.deepEqual(removeDecision(edited, row.id), []);
      const switched = selectDecision(row, 'Verbal Warning');
      assert.equal(switched.custom, '');
      assert.equal(switched.description, '');
      assert.deepEqual(switched.fields, {});
    }
  });
}
test('finding consistency, scope conflicts, dates and money', () => {
  const dismissal = valid('Dismissal', decisionDescriptions.Dismissal[0]),
    clear = valid('Exonerated', decisionDescriptions.Exonerated[0]);
  assert.equal(putDecision([clear], dismissal, report).length, 2);
  assert.throws(() => putDecision([clear], { ...dismissal, scope: 'A' }, report));
  assert.throws(() => putDecision([clear], { ...dismissal, scope: 'Overall Case' }, report));
  assert.throws(() => putDecision([], { ...dismissal, scope: 'missing' }, report));
  const follow = valid('Further Investigation', decisionDescriptions['Further Investigation'][0]);
  assert.throws(() => putDecision([], { ...follow, scope: 'C' }, report));
  const suspension = valid('Suspension', decisionDescriptions.Suspension[0]);
  for (const [key, value] of [
    ['Suspension End Date', '2026-12-04'],
    ['Duration in Days', 3],
    ['Resumption Date', '2026-12-01'],
    ['Pay Status', 'Without pay'],
  ]) {
    assert.ok(decisionError({ ...suspension, fields: { ...suspension.fields, [key]: value } }, [], report));
  }
  const restitution = valid('Restitution', decisionDescriptions.Restitution[0]);
  for (const key of ['Confirmed Loss Amount', 'Approved Restitution Amount'])
    assert.ok(decisionError({ ...restitution, fields: { ...restitution.fields, [key]: -1 } }, [], report));
  const warning = valid('Written Warning', decisionDescriptions['Written Warning'][0]);
  assert.ok(decisionError({ ...warning, fields: { ...warning.fields, 'Warning Expiry Date': '2026-11-01' } }, [], report));
});
test('shared draft, review and approval lifecycle', () => {
  const user = { email: 'test-hr@gmail.com' },
    role = 'hr-officer',
    store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  const source = managementCases(user, role).find((c) => c.status === 'RETURNED_FOR_EDIT');
  const investigation = {
    ...Object.fromEntries(requiredInvestigationFields.map((key) => [key, 'Recorded'])),
    ...report,
    'Employee notified': 'No',
    'Employee attended hearing': 'Yes',
    'Opportunity to respond': 'Yes',
    'Financial loss established': 'No',
    allegations: report.allegations.map((a) => ({
      ...a,
      'Allegation Description': 'Mock allegation',
      'Investigation Findings': 'Mock finding',
      'Justification for Finding': 'Mock evidence',
    })),
  };
  const c = {
    ...source,
    status: 'AWAITING_REPORT',
    reportDraft: null,
    submittedReports: [],
    dcDecisions: null,
    approvalTasks: [],
    approvalHistory: [],
    reportNotifications: [],
    investigation,
    findings: 'Mock findings',
    hearings: [{ reference: 'H1', status: 'Completed', members: [{ role: 'Chairperson' }, { role: 'Secretary' }] }],
  };
  store.set('orbit360.disciplinary.mock.v1', JSON.stringify([c]));
  const row = valid('Others', '');
  assert.throws(() => saveDecisions(user, 'hr-manager', c, [row], null, true));
  assert.throws(() => saveDecisions({ email: 'other@example.com' }, role, c, [row], null, true));
  const draft = saveDecisions(user, role, c, [], row, false);
  assert.deepEqual(draft.dcDecisions.editor, row);
  assert.throws(() => saveDecisions(user, role, c, [row], null, true));
  assert.throws(() => saveDecisions(user, role, draft, [], null, true));
  assert.throws(() => saveDecisions(user, role, draft, [row], row, true));
  const ready = saveDecisions(user, role, draft, [row], null, true);
  assert.throws(() => applyCaseAction(user, role, c.id, 'Submit Report for Approval'));
  assert.throws(() => applyCaseAction(user, role, c.id, 'Submit Report for Approval', { reviewedVersion: ready.updatedAt }));
  const saved = persistCommitteeReport(user, role, c.id, { reviewedVersion: ready.updatedAt });
  assert.throws(() => persistCommitteeReport(user, role, c.id, { reviewedVersion: 'stale', confirmed: true }, true));
  const submitted = applyCaseAction(user, role, c.id, 'Submit Report for Approval', {
    reviewedVersion: saved.updatedAt,
    confirmed: true,
  });
  assert.equal(submitted.status, 'PENDING_HR_APPROVAL');
  assert.equal(submitted.submittedReports[0].createdAt, saved.reportDraft.createdAt);
  assert.equal(submitted.submittedReports[0].sections.length, 22);
  assert.equal(submitted.approvalTasks[0].recipient, 'test-hr-manager@gmail.com');
  assert.equal(submitted.reportNotifications[0].taskId, submitted.approvalTasks[0].id);
  assert.equal(submitted.events.at(-1).label, 'Report submitted');
  assert.throws(() => persistCommitteeReport(user, role, c.id, { reviewedVersion: submitted.updatedAt }));
  assert.equal(getInitiatedCases(c.initiatedByEmail).find((r) => r.id === c.id).submittedReports, undefined);
  assert.equal(managementCases(user, 'hr-manager').find((r) => r.id === c.id).dcDecisions.rows[0].custom, row.custom);
  assert.equal(getInitiatedCases(c.initiatedByEmail).find((r) => r.id === c.id).dcDecisions, undefined);
  assert.throws(() => saveDecisions(user, role, ready, [], null, false));
});
