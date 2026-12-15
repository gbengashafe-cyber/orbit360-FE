import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('authorization center presents payroll overrides only to eligible approvers', async () => {
  globalThis.window = { RUNTIME_CONFIG: {} };
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { canAuthorizeRequest } = await server.ssrLoadModule('/src/pages/authorization-center/authorization-permissions.js');
    const { getTransactionProps } = await server.ssrLoadModule('/src/pages/authorization-center/authorization-center.util.js');
    const { RequestDetailsView } = await server.ssrLoadModule('/src/pages/authorization-center/request-details-view/index.jsx');
    const { submitAuthorization } = await server.ssrLoadModule('/src/pages/authorization-center/authorization-actions.js');
    const { payrollService } = await server.ssrLoadModule('/src/api/payroll.service.js');
    const item = { id: 7, requestedBy: 1, status: 'PENDING_APPROVAL', createdAt: '2026-12-01T00:00:00Z', initiator: { firstName: 'Ada', lastName: 'Maker' }, batch: { batchId: 'BATCH-1', payPeriod: '2026-12', recordCount: 3, company: { name: 'Example Company' } } };
    const approver = { id: 2, permissions: ['APPROVE_PAYROLL_OVERRIDE'] };
    assert.equal(canAuthorizeRequest('payroll overrides', item, approver), true);
    assert.equal(canAuthorizeRequest('payroll overrides', item, { ...approver, id: 1 }), false);
    assert.equal(canAuthorizeRequest('payroll overrides', item, { id: 3, permissions: ['MANAGE_PAYROLLS'] }), false);
    assert.equal(getTransactionProps(item, 'payroll overrides').description, 'Batch: 2026-12');
    const view = renderToStaticMarkup(React.createElement(RequestDetailsView, { item, moduleName: 'payroll overrides' }));
    assert.match(view, /Example Company/);
    assert.match(view, /BATCH-1/);
    assert.match(view, /2026-12/);
    const decisions = [];
    payrollService.approveOverride = async (id, note) => { decisions.push({ id, note, action: 'approve' }); };
    payrollService.rejectOverride = async (id, note) => { decisions.push({ id, note, action: 'reject' }); };
    await submitAuthorization('payroll overrides', item, 'approve', 'Approved');
    await submitAuthorization('payroll overrides', item, 'reject', 'Fix dates');
    assert.deepEqual(decisions, [{ id: 7, note: 'Approved', action: 'approve' }, { id: 7, note: 'Fix dates', action: 'reject' }]);
  } finally {
    await server.close();
    delete globalThis.window;
  }
});
