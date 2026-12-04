import test from 'node:test';
import assert from 'node:assert/strict';
import { reportingCases, filterCases, summarize, exportContent } from './reporting-data.js';
const account = (title, email) => ({ email, permissions: title.startsWith('HR ') ? ['VIEW_DISCIPLINARY'] : [], employeeData: { jobRole: { title } } });
test('report scope, inclusive filtering and safe exports', () => {
  globalThis.sessionStorage = { getItem: () => null };
  assert.throws(() => reportingCases(account('Internal Audit', 'a@example.test')));
  const rows = reportingCases(account('HR Manager', 'manager@example.test'));
  assert.ok(rows.length);
  assert.ok(rows.every((r) => ['Lagos Head Office', 'Abuja Branch'].includes(r.branch)));
  const r = rows[0],
    filtered = filterCases(rows, { department: r.department, from: r.submitted, to: r.submitted });
  assert.ok(filtered.some((v) => v.reference === r.reference));
  assert.ok(filtered.every((v) => v.department === r.department && v.submitted === r.submitted));
  const safe = { ...r, employee: '=1+1', witness: 'secret witness', evidence: 'secret evidence' };
  for (const excel of [true, false]) {
    const content = exportContent([safe], excel);
    assert.doesNotMatch(content, /secret witness|secret evidence/);
    assert.match(content, /Case Reference/);
  }
  assert.match(exportContent([safe], false), /"'=1\+1"/);
});
test('resolution and repeat metrics count only qualifying records', () => {
  globalThis.sessionStorage = { getItem: () => null };
  const [r] = reportingCases(account('HR Officer', 'test-hr@gmail.com'));
  const base = {
    ...r,
    status: 'CLOSED',
    duration: 5,
    established: true,
    employeeId: 'A',
    implementation: ['Implemented', 'In Progress'],
  };
  const report = summarize([base, { ...base, duration: 1 }, { ...base, duration: null, established: false }]);
  const metrics = Object.fromEntries(report.metrics.map(([k, v]) => [k, v]));
  assert.equal(metrics['Repeat Disciplinary Cases'], 1);
  assert.equal(metrics['Average Case Resolution Time'], '3.0 days');
  assert.equal(metrics['Sanction Implementation Rate'], '50%');
  assert.equal(summarize([]).metrics.find(([k]) => k === 'Average Case Resolution Time')[1], '—');
});
