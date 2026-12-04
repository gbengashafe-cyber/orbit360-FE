import assert from 'node:assert/strict';
import { performanceMockService as service } from '../src/performance/mock-service.js';
import { templateSeed, templateGrants as g, equalWeights, totalWeight, rowFromKpi } from '../src/performance/kpi-templates.js';
const author = { id: 'author', permissions: [g.view, g.manage] },
  reviewer = { id: 'reviewer', permissions: [g.view, g.approve] },
  assigner = { id: 'assigner', permissions: [g.view, g.assign] };
const change = (u, a, t) => service.changeTemplate(u, a, t);
const data = { ...structuredClone(templateSeed), id: null, status: 'DRAFT', code: 'OPS-TEST', name: 'Service standards' };
let draft = change(author, 'save', data);
assert.throws(() => change(author, 'submit', { ...draft, rows: draft.rows.slice(0, 1) }), /100%/);
const split = equalWeights([...draft.rows, draft.rows[0]]);
assert.deepEqual(
  split.map((r) => r.weight),
  [33.34, 33.33, 33.33],
);
assert.equal(totalWeight(split), 100);
assert.throws(() => change(author, 'save', { ...draft, rows: [{ ...draft.rows[0], kpiVersion: 99 }] }), /published/);
assert.throws(
  () => change(author, 'save', { ...draft, rows: [rowFromKpi(service.snapshot().kpis.find((k) => k.status === 'DRAFT'))] }),
  /published/,
);
const repeated = {
  ...draft,
  duplicateReason: 'Separate branch service measures',
  rows: split.map((r, i) => ({ ...r, key: String(i) })),
};
assert.throws(() => change(author, 'submit', repeated), /Duplicate/);
change({ ...author, permissions: [...author.permissions, g.duplicate] }, 'submit', { ...repeated, id: null, code: 'OPS-TWO' });
assert.throws(() => change(author, 'save', { ...draft, rows: [{ ...draft.rows[0], stretch: -1 }] }), /Stretch/);
draft = change(author, 'submit', { ...draft, rows: equalWeights([...draft.rows].reverse()) });
assert.throws(() => change(author, 'save', draft));
assert.throws(() => change({ ...reviewer, id: author.id }, 'approve', draft));
draft = change(reviewer, 'approve', draft);
assert.throws(() => change(author, 'submit', draft));
draft = change(author, 'activate', draft);
const payload = { ...draft, employeeId: 'employee-demo-4', cycleId: 'cycle-2026-q1', selected: draft.rows };
assert.throws(() => service.assignTemplate(assigner, { ...payload, employeeId: 'employee-demo-2' }), /eligible/);
const waive = { ...payload, selected: draft.rows.filter((r) => !r.mandatory).map((r) => ({ ...r, weight: 100 })) };
assert.throws(() => service.assignTemplate(assigner, waive), /mandatory/);
const elevated = { ...assigner, permissions: [...assigner.permissions, g.exception] };
assert.throws(() => service.assignTemplate(elevated, waive), /reason/);
const card = service.assignTemplate(elevated, { ...waive, reason: 'Duties transferred for this cycle' });
assert.equal(card.waived.length, 1);
assert.equal(card.templateVersion, 1);
assert.throws(() => service.assignTemplate(assigner, payload), /already/);
const before = await service.getEmployeeScorecard(payload.employeeId, payload.cycleId);
assert.equal(before.assignments[0].status, 'APPROVED');
let next = change(author, 'version', draft);
next = change(author, 'submit', { ...next, name: 'Revised service standards' });
next = change(reviewer, 'approve', next);
next = change(author, 'activate', next);
assert.equal(next.version, 2);
assert.equal(service.snapshot().kpiTemplates.find((t) => t.id === draft.id && t.version === 1).status, 'ARCHIVED');
change(author, 'archive', next);
assert.deepEqual(await service.getEmployeeScorecard(payload.employeeId, payload.cycleId), before);
console.log(
  'Passed template weighting, eligibility, duplicate exceptions, independent approval, mandatory waivers and immutable assigned scorecards.',
);
