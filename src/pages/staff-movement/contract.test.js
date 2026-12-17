import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actionCta,
  actionLabel,
  auditActionLabel,
  availableTabs,
  decisionHeading,
  formatLagosDateTime,
  label,
  validateDraft,
} from './contract.js';
import { notificationDestination } from '../../notifications/destination.js';

test('supervisor and HR information architecture follows authoritative capabilities', () => {
  assert.deepEqual(
    availableTabs({ capabilities: { initiate: true } }).map((tab) => tab.key),
    ['outgoing', 'incoming', 'drafts', 'history'],
  );
  assert.deepEqual(
    availableTabs({ capabilities: { hrOfficer: true, configure: true } }).map((tab) => tab.key),
    ['assigned', 'inProgress', 'completed', 'closed', 'configuration'],
  );
  assert.deepEqual(availableTabs({ capabilities: { configure: true } }).map((tab) => tab.key), ['configuration']);
});

test('drafts remain incomplete while submission requires the approved fields', () => {
  const draft = { employeeId: 12, form: { reason: 'Operational alignment' } };
  const before = structuredClone(draft);
  assert.deepEqual(validateDraft(draft, false), {});
  const errors = validateDraft(draft, true);
  for (const key of ['destinationCompanyId', 'destinationDepartmentId', 'receivingSupervisorId', 'expectedResumptionDate']) {
    assert.ok(errors[key]);
  }
  assert.equal(errors.reason, undefined);
  assert.deepEqual(draft, before);
});

test('workflow copy uses authorization and resumption terminology', () => {
  assert.equal(actionLabel.AUTHORIZE, 'Authorize request');
  assert.equal(actionCta('AUTHORIZE', { status: 'PENDING_HR_OFFICER_AUTHORIZATION' }), 'Authorize request');
  assert.equal(actionCta('AUTHORIZE', { status: 'PENDING_HR_MANAGER_AUTHORIZATION' }), 'Approve request');
  assert.equal(actionLabel.CONFIRM_RESUMPTION, 'Confirm resumption');
  assert.equal(label('PENDING_HR_MANAGER_AUTHORIZATION'), 'Pending HR manager authorization');
});

test('decision and audit history copy hides concurrency metadata and identifies the persisted role', () => {
  assert.equal(decisionHeading({ stage: 'HR_OFFICER', decision: 'AUTHORIZE' }), 'Authorized by HR Officer');
  assert.equal(
    decisionHeading({ stage: 'RECEIVING_SUPERVISOR', decision: 'ACCEPT' }),
    'Accepted by Receiving Supervisor',
  );
  assert.equal(auditActionLabel({ action: 'TRANSITION', changes: { action: 'RESUBMIT' } }), 'Resubmitted movement request');
  assert.equal(formatLagosDateTime('2026-12-02T14:26:00.000Z'), '02/12/2026 · 3:26 PM');
});

test('registered Staff Movement notification links still open request details', () => {
  const event = { eventType: 'MOVEMENT_REVIEW_REQUIRED', entityType: 'staff_movement', entityId: '22' };
  assert.equal(notificationDestination(event), '/staff-movement/22');
  for (const entityId of ['../22', null, 0, 'NaN']) {
    assert.equal(notificationDestination({ ...event, entityId }), '/notifications');
  }
  assert.equal(notificationDestination({ ...event, eventType: 'SUBMITTED' }), '/staff-movement/22');
  assert.equal(
    notificationDestination({ ...event, eventType: 'COMPLETED', metadata: { employeeRecipient: true } }),
    '/dashboard',
  );
});
