import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import Page from '@/pages/disciplinary-action/index.jsx';
import { DISCIPLINARY_ROUTES as routes } from '@/pages/disciplinary-action/disciplinary-action.routes';
import * as m from '@/pages/disciplinary-action/disciplinary-action.mock';
import { setDevelopmentRoleSimulation } from '@/pages/disciplinary-action/disciplinary-action.access';
import { blankDecision, putDecision, removeDecision } from '@/pages/disciplinary-action/decision-config';
function storage() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}
globalThis.sessionStorage = storage();
globalThis.window = { localStorage: storage(), dispatchEvent() {} };
function login(email, role) {
  globalThis.viewer = { email };
  setDevelopmentRoleSimulation(role);
  return globalThis.viewer;
}
function page(key, query = '') {
  const url = routes[key] + query;
  globalThis.location = new URL(url, 'http://localhost');
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Page />
    </MemoryRouter>,
  );
}
const ids = [];
for (const role of ['internal-control', 'internal-audit']) {
  const user = login(role + '@example.test', role),
    actor = { email: user.email, name: 'Fictional ' + role, department: role, role };
  assert.match(page('initiate'), /Incident information/i);
  const form = {
    id: crypto.randomUUID(),
    employee: m.mockEmployees[0],
    attachments: [{ id: 'E1', name: 'fictional.pdf', bytes: 123, type: 'application/pdf' }],
  };
  const draft = m.saveLocalCase(form, actor, false);
  assert.throws(() => m.changeOwnedDraft(draft.id, user.email, 'submit'));
  assert.match(page('initiate', '?draft=' + draft.id), /fictional.pdf/);
  const edited = {
    ...draft.form,
    'Incident Date': '2026-11-01',
    'Incident Location': 'Mock office',
    category: 'Negligence of Duty',
    subcategory: 'Missed control',
    'Severity Level': 'Minor Misconduct',
    'Incident Title': 'Fictional reconciliation delay',
    'Detailed Incident Description': 'A fictional review was late.',
  };
  m.saveLocalCase(edited, actor, false);
  const c = m.changeOwnedDraft(draft.id, user.email, 'submit');
  assert.match(page('mine'), /loading/i);
  assert.ok(m.getInitiatedCases(user.email).some((r) => r.reference === c.reference));
  assert.ok(!m.getRoleScopedCases(user, role).some((r) => ids.includes(r.id)));
  ids.push(c.id);
  for (const key of [
    'manage',
    'investigation',
    'decisions',
    'hearing',
    'reportReview',
    'history',
    'approvals',
    'reports',
    'settings',
  ])
    assert.match(page(key), /permission required|requires permission|access required/i, key);
  console.log(role, 'draft/reopen/submit/own listing and denied routes PASS');
}
const officer = login('test-hr@gmail.com', 'hr-officer'),
  role = 'hr-officer',
  id = ids[0];
const current = () => m.managementCases(officer, role).find((r) => r.id === id);
assert.ok(ids.every((id) => m.managementCases(officer, role).some((r) => r.id === id)));
m.applyCaseAction(officer, role, id, 'Accept Case for Review');
m.applyCaseAction(officer, role, id, 'Begin Investigation');
const hearing = m.saveHearing(
  officer,
  role,
  id,
  {
    date: '2026-11-05',
    time: '10:00',
    duration: 30,
    venue: 'Mock room',
    type: 'Physical',
    purpose: 'Review allegation',
    members: m.mockEmployees.slice(1, 3).map((e, i) => ({ ...e, role: i ? 'Secretary' : 'Chairperson' })),
  },
  'Schedule Hearing',
);
const ongoing = m.saveHearing(
  officer,
  role,
  id,
  { ...hearing, actual: hearing.date, proceedings: 'Heard the fictional employee.' },
  'Record Proceedings',
);
m.saveHearing(
  officer,
  role,
  id,
  {
    ...ongoing,
    attendance: 'Present',
    employeeAttendance: 'Present',
    committeeAttendance: 'All present',
    minutes: 'Fictional minutes',
  },
  'Mark Hearing Completed',
);
const seed = m.managementCases(officer, role).find((c) => c.reference === 'DA-2026-0016').investigation;
const investigation = {
  ...seed,
  version: 0,
  'Employee’s Written Response': 'Mock defence',
  witnesses: [{ 'Witness Name': 'Mock Witness', 'Witness Statement': 'Observed delay' }],
  evidence: [{ 'Evidence Title': 'Mock log' }],
};
m.saveInvestigation(officer, role, id, investigation, true);
assert.equal(current().investigation.witnesses[0]['Witness Statement'], 'Observed delay');
let rows = [];
for (const type of ['Written Warning', 'Others', 'Mandatory Training']) {
  const row = {
    ...blankDecision(),
    type,
    additional: 'Mock additional information',
    description:
      type === 'Written Warning' ? 'Violation of Company Policy' : type === 'Mandatory Training' ? 'Corrective Training' : '',
    fields:
      type === 'Written Warning'
        ? { 'Warning Effective Date': '2026-12-01', 'Expected Corrective Action': 'Review entries' }
        : type === 'Mandatory Training'
          ? {
              'Training Title': 'QA',
              'Training Objective': 'Review controls',
              'Completion Deadline': '2026-12-05',
              'Responsible Department': 'HR',
            }
          : {},
  };
  m.saveDecisions(officer, role, current(), rows, row, false);
  const html = page('decisions', '?case=' + current().reference);
  if (type === 'Others') {
    assert.match(html, /Custom Decision Description/);
    assert.doesNotMatch(html, /Select description/);
    assert.throws(() => putDecision(rows, row, investigation));
    row.custom = 'Mock tailored follow-up';
  } else assert.match(html, new RegExp(row.description));
  rows = putDecision(rows, row, investigation);
}
rows = putDecision(rows, { ...rows[0], additional: 'Edited' }, investigation);
rows = removeDecision(rows, rows[1].id);
assert.equal(rows.length, 2);
m.saveDecisions(officer, role, current(), rows, null, true);
const c = current();
m.persistCommitteeReport(officer, role, id, { reviewedVersion: c.updatedAt, confirmed: true }, true);
const manager = login('test-hr-manager@gmail.com', 'hr-manager');
const entry = m.managerApprovalQueue(manager).find((r) => r.c.id === id);
assert.match(page('approvals', '?task=' + entry.task.id), /Mock defence/);
m.decideReport(manager, entry.task.id, 'Approve', { confirmed: true });
assert.equal(m.scopedHistory(manager).filter((r) => r.c.id === id && r.final).length, 2);
console.log('hearing/investigation/rendered decision fields/multiple decisions/submission/manager review/history PASS');
login('test-hr@gmail.com', 'hr-officer');
const second = ids[1],
  nextCase = () => m.managementCases(officer, role).find((r) => r.id === second);
m.applyCaseAction(officer, role, second, 'Accept Case for Review');
m.applyCaseAction(officer, role, second, 'Begin Investigation');
const follow = m.saveHearing(officer, role, second, { ...hearing, reference: '', version: 0 }, 'Schedule Hearing');
const active = m.saveHearing(
  officer,
  role,
  second,
  { ...follow, actual: follow.date, proceedings: 'Mock hearing' },
  'Record Proceedings',
);
m.saveHearing(
  officer,
  role,
  second,
  {
    ...active,
    minutes: 'Mock minutes',
    attendance: 'All present',
    employeeAttendance: 'Present',
    committeeAttendance: 'Present',
  },
  'Mark Hearing Completed',
);
m.saveInvestigation(officer, role, second, investigation, true);
m.saveDecisions(officer, role, nextCase(), rows, null, true);
m.persistCommitteeReport(officer, role, second, { reviewedVersion: nextCase().updatedAt, confirmed: true }, true);
login(manager.email, 'hr-manager');
const task = m.managerApprovalQueue(manager).find((r) => r.c.id === second).task;
assert.throws(() => m.decideReport(manager, task.id, 'Decline', { confirmed: true }));
m.decideReport(manager, task.id, 'Decline', { confirmed: true, reason: 'Fictional evidence insufficient.' });
assert.ok(!m.scopedHistory(manager).some((r) => r.c.id === second && r.final));
login(officer.email, 'hr-officer');
const remember = sessionStorage.getItem('orbit360.disciplinary.mock.v1');
sessionStorage.setItem('orbit360.disciplinary.mock.v1', '{');
assert.match(page('manage'), /Unable to read the local case queue/);
sessionStorage.setItem('orbit360.disciplinary.mock.v1', remember);
login('unassigned@example.test', 'hr-officer');
assert.match(page('manage'), /No matching cases/);
console.log('second fresh submission/decline and rendered error, empty and loading states PASS');
