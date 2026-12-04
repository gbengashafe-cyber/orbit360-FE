import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration, saveSetting, names, fieldsFor, approvalOverdue, tabs } from './configuration.js';
import { decisionError } from './decision-config.js';
test('permission, duplicate checks, dependent options, conditional fields and deactivation', () => {
  const store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  const admin = { email: 'admin@example.test', permissions: ['ADMINISTER_DISCIPLINARY'] };
  const add = {
    name: 'Coaching',
    code: 'COACH',
    order: 1,
    active: true,
    fields: ['Duration in Days'],
    implementation: true,
    final: true,
  };
  assert.throws(() => saveSetting({ ...admin, permissions: [] }, tabs[3], add));
  saveSetting(admin, tabs[3], add);
  assert.throws(() => saveSetting(admin, tabs[3], { ...add, name: 'coaching', code: 'OTHER' }));
  assert.throws(() => saveSetting(admin, tabs[3], { ...add, name: 'Other name' }));
  const option = configuration().find((r) => r.name === 'Coaching');
  saveSetting(admin, tabs[4], { name: 'Individual coaching', code: 'IC', parent: option.id, order: 1, active: true });
  assert.deepEqual(names(tabs[4], 'Coaching'), ['Individual coaching']);
  assert.deepEqual(fieldsFor('Coaching'), ['Duration in Days']);
  const row = { type: 'Coaching', scope: 'Overall Case', description: 'Individual coaching', fields: { 'Duration in Days': 2 } };
  assert.equal(decisionError(row, [row], { 'Overall Finding Outcome': 'Substantiated' }), '');
  saveSetting(admin, tabs[3], { ...option, active: false });
  assert.ok(!names(tabs[3]).includes('Coaching'));
  assert.equal(row.description, 'Individual coaching');
  const others = configuration().find((r) => r.tab === tabs[3] && r.name === 'Others');
  assert.throws(() => saveSetting(admin, tabs[3], { ...others, active: false }));
  const sla = configuration().find((r) => r.name === 'HR Manager Approval');
  saveSetting(admin, tabs[7], { ...sla, days: 1, basis: 'Working days' });
  assert.equal(approvalOverdue('2026-11-27', new Date('2026-11-30')), false);
  assert.equal(approvalOverdue('2026-11-27', new Date('2026-12-01')), true);
});
