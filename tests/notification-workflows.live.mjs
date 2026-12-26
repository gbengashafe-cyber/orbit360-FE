// Revision 5 live acceptance for scenarios A, B and H.
// Uses two isolated temporary Edge profiles and the real frontend, backend and local MySQL database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/notification-rev5');
const actorProfile = await mkdtemp(join(tmpdir(), 'orbit-notification-actor-rev5-'));
const reviewerProfile = await mkdtemp(join(tmpdir(), 'orbit-notification-reviewer-rev5-'));
const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => { const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')]; }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Revision 5 live acceptance requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');
if (!process.env.BROWSER_BIN) throw new Error('BROWSER_BIN is required');

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  dateStrings: true,
});
const [[notificationBoundary]] = await db.query('SELECT COALESCE(MAX(id),0) maxId FROM notifications');
const notificationFloor = Number(notificationBoundary.maxId);
const actorContext = await chromium.launchPersistentContext(actorProfile, {
  executablePath: process.env.BROWSER_BIN,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const reviewerContext = await chromium.launchPersistentContext(reviewerProfile, {
  executablePath: process.env.BROWSER_BIN,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const actor = actorContext.pages()[0] ?? await actorContext.newPage();
const reviewer = reviewerContext.pages()[0] ?? await reviewerContext.newPage();
const created = { seedNotificationId: null, scopeIds: [], loanId: null, trainingId: null, exitId: null, complaintId: null };
const results = [];
const tag = `Revision 5 live ${Date.now()}`;
const today = new Date();
const tomorrow = new Date(today.getTime() + 86_400_000).toISOString().slice(0, 10);

await mkdir(screenshots, { recursive: true });

async function one(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows[0] ?? null;
}
async function all(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows;
}
async function person(email) {
  const row = await one(
    'SELECT u.id userId,e.id employeeId,e.company_id companyId,CONCAT(e.first_name," ",e.last_name) employeeName FROM users u JOIN employees e ON e.id=u.employee_id WHERE u.email=?',
    [email],
  );
  assert.ok(row, `Missing synthetic account ${email}`);
  return row;
}
async function ensureTemporaryHrScope(userId, companyId) {
  const existing = await one(
    `SELECT id FROM hr_organizational_scopes
      WHERE user_id=? AND active=1 AND (company_id IS NULL OR company_id=?)
        AND starts_on<=CURDATE() AND (ends_on IS NULL OR ends_on>=CURDATE())
      LIMIT 1`,
    [userId, companyId],
  );
  if (existing) return;
  const [scope] = await db.execute(
    `INSERT INTO hr_organizational_scopes(user_id,company_id,starts_on,ends_on,active,granted_by,revoked_by,created_at,updated_at)
     VALUES(?,?,CURDATE(),NULL,1,?,NULL,NOW(),NOW())`,
    [userId, companyId, userId],
  );
  created.scopeIds.push(Number(scope.insertId));
}
async function userEmail(userId) {
  const row = await one('SELECT email FROM users WHERE id=? AND status="ACTIVE" AND deleted_at IS NULL', [userId]);
  assert.ok(row?.email, `Missing active recipient account ${userId}`);
  return row.email;
}
async function login(page, email) {
  if (!page.url().startsWith(origin)) await page.goto(`${origin}/login?isolated=${Date.now()}`);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.context().clearCookies();
  try {
    await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    if (!String(error?.message).includes('ERR_ABORTED')) throw error;
    await pause(250);
    await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  }
  await page.locator('#email').waitFor({ timeout: 20_000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
}
async function goto(page, path, expected) {
  await page.goto(origin + path);
  await page.getByText(expected, { exact: false }).first().waitFor({ timeout: 20_000 });
}
async function browserApi(page, path, method = 'GET', body) {
  return page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(`http://localhost:3000${path}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('orbit360-access-token')}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, text: await response.text() };
  }, { path, method, body });
}
async function waitRow(sql, replacements, label) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await one(sql, replacements);
    if (row) return row;
    await pause(100);
  }
  throw new Error(`Timed out waiting for ${label}`);
}
async function waitEvent(eventType, entityId, recipientUserId) {
  const whereRecipient = recipientUserId ? ' AND recipient_user_id=?' : '';
  const params = [eventType, notificationFloor, `%:${entityId}%`, String(entityId), ...(recipientUserId ? [recipientUserId] : [])];
  return waitRow(
    `SELECT id,recipient_user_id recipientUserId,title,category,event_type eventType,dedupe_key dedupeKey
       FROM notifications
      WHERE event_type=? AND id>? AND (dedupe_key LIKE ? OR entity_id=?)${whereRecipient}
      ORDER BY id DESC LIMIT 1`,
    params,
    `${eventType} notification for ${entityId}`,
  );
}
async function assertNoEvent(eventType, entityId) {
  const row = await one(
    'SELECT COUNT(*) count FROM notifications WHERE event_type=? AND id>? AND (dedupe_key LIKE ? OR entity_id=?)',
    [eventType, notificationFloor, `%:${entityId}%`, String(entityId)],
  );
  assert.equal(Number(row.count), 0, `${eventType} was delivered prematurely for ${entityId}`);
}
async function selectOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole('option', { name: option, exact: false }).first().click();
}
// Picks a day in the shared date picker.
async function pickDate(page, trigger, iso) {
  const [year, month, day] = iso.split('-').map(Number);
  await trigger.click();
  const calendar = page.getByRole('dialog').last();
  await calendar.locator('select[name=years]').selectOption(String(year));
  await calendar.locator('select[name=months]').selectOption(String(month - 1));
  await calendar.locator('button[name=day]:not(.day-outside)').getByText(String(day), { exact: true }).first().click();
}
async function cleanup() {
  if (created.seedNotificationId) await db.execute('DELETE FROM notifications WHERE id=?', [created.seedNotificationId]);
  const entities = [
    ['loan', created.loanId, ['LOAN_REVIEW', 'LOAN_AUTHORIZATION']],
    ['training_request', created.trainingId, ['TRAINING_SUPERVISOR_REVIEW', 'TRAINING_HR_REVIEW', 'TRAINING_FINAL_APPROVAL']],
    ['exit', created.exitId, ['EXIT_REVIEW', 'EXIT_AUTHORIZATION']],
    ['complaint', created.complaintId, ['COMPLAINT_REVIEW', 'COMPLAINT_AUTHORIZATION']],
  ].filter(([, id]) => id != null);
  for (const [type, id] of entities) {
    await db.execute(
      'DELETE FROM notifications WHERE entity_type=? AND entity_id=?',
      [type, String(id)],
    );
  }
  if (created.loanId) await db.execute('DELETE FROM loans WHERE id=?', [created.loanId]);
  if (created.trainingId) await db.execute('DELETE FROM training_requests WHERE id=?', [created.trainingId]);
  if (created.exitId) await db.execute('DELETE FROM exits WHERE id=?', [created.exitId]);
  if (created.complaintId) await db.execute('DELETE FROM complaints WHERE id=?', [created.complaintId]);
  for (const scopeId of created.scopeIds) await db.execute('DELETE FROM hr_organizational_scopes WHERE id=?', [scopeId]);
}

try {
  const employee = await person('test-employee@gmail.com');
  const hrOfficer = await person('test-hr@gmail.com');
  const staleTrainings = await all(
    'SELECT id FROM training_requests WHERE employee_id=? AND training_title LIKE "Revision 5 live %"',
    [employee.employeeId],
  );
  for (const stale of staleTrainings) {
    await db.execute(
      'DELETE FROM notifications WHERE entity_type="training_request" AND entity_id=?',
      [String(stale.id)],
    );
    await db.execute('DELETE FROM training_requests WHERE id=?', [stale.id]);
  }

  console.log('LIVE REV5 A: Notification Center fundamentals');
  const movementOfficer = await person('sm.fixture.hr.officer@example.invalid');
  const [seedNotification] = await db.execute(
    `INSERT INTO notifications(
       recipient_user_id,category,event_type,audience,title,message,entity_type,entity_id,
       actor_user_id,metadata,dedupe_key,read_at,created_at,updated_at
     ) VALUES(?,"STAFF_MOVEMENT","STAFF_MOVEMENT_LIVE_CHECK","DIRECT",?,?,'staff_movement',?,NULL,NULL,?,NULL,NOW(),NOW())`,
    [
      movementOfficer.userId,
      'Staff movement integration check',
      'Staff movement persisted-notification verification.',
      tag,
      `notification-live:${tag}:${movementOfficer.userId}`,
    ],
  );
  created.seedNotificationId = Number(seedNotification.insertId);
  await login(reviewer, 'sm.fixture.hr.officer@example.invalid');
  const bell = reviewer.getByRole('button', { name: /Notifications, \d+ unread/ });
  await bell.waitFor();
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (!String(await bell.getAttribute('aria-label')).includes(' 0 unread')) break;
    await pause(100);
  }
  const initialUnread = Number((await bell.getAttribute('aria-label')).match(/(\d+) unread/)?.[1] ?? 0);
  assert.ok(initialUnread > 0, 'Notification bell did not show persisted unread movement notifications');
  await bell.click();
  await reviewer.getByRole('heading', { name: 'Notifications', exact: true }).waitFor();
  await reviewer.getByRole('link', { name: 'View all' }).click();
  await reviewer.waitForURL('**/notifications');
  await reviewer.getByPlaceholder('Search notifications').fill('Staff movement');
  await pause(700);
  await reviewer.getByText('Staff movement', { exact: false }).first().waitFor();
  await selectOption(reviewer, reviewer.getByRole('combobox', { name: 'Show' }), 'Unread');
  await selectOption(reviewer, reviewer.getByRole('combobox', { name: 'Category' }), 'Staff Movement');
  await selectOption(reviewer, reviewer.getByRole('combobox', { name: 'Show' }), 'All');
  await reviewer.getByRole('button', { name: 'Mark read' }).first().click();
  await reviewer.getByRole('button', { name: 'Mark unread' }).first().waitFor();
  await reviewer.reload();
  await reviewer.getByRole('button', { name: 'Mark unread' }).first().click();
  await reviewer.getByRole('button', { name: 'Mark read' }).first().waitFor();
  await reviewer.getByRole('button', { name: 'Mark all read' }).click();
  await reviewer.getByText('0 unread notifications', { exact: false }).waitFor();
  await goto(reviewer, '/notifications/preferences', 'Notification Preferences');
  await reviewer.getByRole('rowheader', { name: 'Staff Movement', exact: true }).waitFor();
  await reviewer.setViewportSize({ width: 390, height: 844 });
  await goto(reviewer, '/notifications', 'Notifications');
  assert.ok(await reviewer.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await reviewer.screenshot({ path: join(screenshots, 'scenario-a-notification-center-mobile.png'), fullPage: true });
  await reviewer.setViewportSize({ width: 1440, height: 1000 });
  results.push({ scenario: 'A', status: 'pass' });

  console.log('LIVE REV5 B: Loan submission, sequential review and rejection outcome');
  await login(actor, 'test-employee@gmail.com');
  await goto(actor, '/employee-cooperative', 'Cooperative / thrift and loans');
  await actor.getByRole('button', { name: 'New loan request' }).click();
  const loanDialog = actor.getByRole('dialog');
  await loanDialog.waitFor();
  await selectOption(actor, loanDialog.getByRole('combobox').first(), 'Personal');
  await loanDialog.getByLabel(/^Loan amount/).fill('54321');
  await loanDialog.getByLabel(/^Tenure/).fill('2');
  await pickDate(actor, loanDialog.locator('#startDate'), tomorrow);
  await loanDialog.getByLabel('Note').fill(tag);
  await loanDialog.getByRole('button', { name: 'Submit request' }).click();
  const loan = await waitRow(
    'SELECT id,status FROM loans WHERE employee_id=? AND employee_note=? ORDER BY id DESC LIMIT 1',
    [employee.employeeId, tag],
    'loan created through the UI',
  );
  created.loanId = Number(loan.id);
  await waitEvent('LOAN_APPLIED', created.loanId, employee.userId);
  const loanReview = await waitEvent('LOAN_REVIEW', created.loanId);
  assert.notEqual(Number(loanReview.recipientUserId), employee.userId);
  await assertNoEvent('LOAN_AUTHORIZATION', created.loanId);
  await ensureTemporaryHrScope(loanReview.recipientUserId, employee.companyId);
  await login(reviewer, await userEmail(loanReview.recipientUserId));
  const reviewerLoans = await browserApi(reviewer, '/api/v1/loans?page=1&rows=10');
  assert.equal(reviewerLoans.status, 200, reviewerLoans.text);
  assert.ok(
    JSON.parse(reviewerLoans.text).data.some(({ id }) => Number(id) === created.loanId),
    `Loan review recipient ${loanReview.recipientUserId} cannot see assigned loan ${created.loanId}: ${reviewerLoans.text}`,
  );
  const reviewerLoanDashboard = await browserApi(reviewer, '/api/v1/loans/dashboard');
  assert.equal(reviewerLoanDashboard.status, 200, reviewerLoanDashboard.text);
  await goto(reviewer, '/cooperative', 'Cooperative / thrift and loans');
  const loanRow = reviewer.locator('tbody tr').first();
  assert.match(await loanRow.innerText(), new RegExp(employee.employeeName, 'i'));
  await loanRow.getByRole('button', { name: 'View' }).click();
  const loanReviewDialog = reviewer.getByRole('dialog');
  await selectOption(reviewer, loanReviewDialog.getByRole('combobox', { name: 'Recommendation' }), 'Reject');
  await loanReviewDialog.getByLabel('Notes').fill('Revision 5 live rejection outcome');
  await loanReviewDialog.getByRole('button', { name: 'Submit' }).click();
  await waitRow('SELECT id FROM loans WHERE id=? AND status="PENDING_APPROVAL"', [created.loanId], 'loan pending final authorization');
  const loanAuthorization = await waitEvent('LOAN_AUTHORIZATION', created.loanId);
  await ensureTemporaryHrScope(loanAuthorization.recipientUserId, employee.companyId);
  await login(reviewer, await userEmail(loanAuthorization.recipientUserId));
  const loanDecision = await browserApi(reviewer, `/api/v1/loans/${created.loanId}/approval`, 'POST', {
    comment: 'Revision 5 live final authorization',
  });
  assert.equal(loanDecision.status, 200, loanDecision.text);
  await waitRow('SELECT id FROM loans WHERE id=? AND status="REJECTED"', [created.loanId], 'rejected loan');
  await waitEvent('LOAN_REJECTED', created.loanId, employee.userId);

  console.log('LIVE REV5 B: Exit submission and rejection outcome');
  await login(actor, 'test-employee@gmail.com');
  await goto(actor, '/exit-management', 'Exit management');
  await actor.getByRole('button', { name: 'Start exit request' }).click();
  const exitDialog = actor.getByRole('dialog', { name: 'Exit request', exact: true });
  const nextStep = exitDialog.getByRole('button', { name: 'Continue' });
  await pickDate(actor, exitDialog.locator('#last_working_date'), tomorrow);
  await nextStep.click();
  await nextStep.click();
  await exitDialog.locator('#assets_to_return').fill(`No assets assigned - ${tag}`);
  await nextStep.click();
  await exitDialog.getByRole('button', { name: 'Submit exit request' }).click();
  const exitConfirmDialog = actor.getByRole('dialog', { name: 'Submit your exit request?' });
  await exitConfirmDialog.getByRole('button', { name: 'Submit exit request' }).click();
  const exit = await waitRow(
    'SELECT id,status FROM exits WHERE employee_id=? AND assets_to_return LIKE ? ORDER BY created_at DESC LIMIT 1',
    [employee.employeeId, `%${tag}%`],
    'exit created through the UI',
  );
  created.exitId = String(exit.id);
  await waitEvent('EXIT_APPLIED', created.exitId, employee.userId);
  await waitEvent('EXIT_REVIEW', created.exitId);
  await assertNoEvent('EXIT_AUTHORIZATION', created.exitId);
  await login(reviewer, 'test-hr@gmail.com');
  await goto(reviewer, '/ExitApprovals', 'Exit request approvals');
  const exitCard = reviewer.getByText(`Employee #${employee.employeeId}`, { exact: true }).locator('..').locator('..');
  await exitCard.getByRole('button', { name: 'View Details' }).click();
  const exitReviewDialog = reviewer.getByRole('dialog');
  await exitReviewDialog.getByRole('tab', { name: 'Feedback' }).click();
  await exitReviewDialog.getByPlaceholder('Provide reason for rejection...').fill('Revision 5 live rejection outcome');
  await exitReviewDialog.getByRole('button', { name: 'Reject' }).click();
  await waitRow('SELECT id FROM exits WHERE id=? AND status="rejected"', [created.exitId], 'rejected exit');
  await waitEvent('EXIT_REJECTED', created.exitId, employee.userId);

  console.log('LIVE REV5 H: Complaint polling, account isolation and no repeated toast');
  await login(reviewer, 'test-hr@gmail.com');
  await reviewer.evaluate(() => {
    window.__rev5ToastAdds = [];
    window.__rev5ToastObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) for (const node of mutation.addedNodes) {
        if (node.nodeType === 1 && (node.matches?.('[data-sonner-toast]') || node.querySelector?.('[data-sonner-toast]'))) {
          window.__rev5ToastAdds.push(node.textContent || 'toast');
        }
      }
    });
    window.__rev5ToastObserver.observe(document.body, { childList: true, subtree: true });
  });
  await login(actor, 'test-employee@gmail.com');
  await goto(actor, '/staff-complaints', 'Staff complaints');
  const openComplaint = actor.getByRole('button', { name: /Submit (your first )?Complaint/i });
  await openComplaint.click();
  const complaintDialog = actor.getByRole('dialog');
  await selectOption(actor, complaintDialog.getByRole('combobox').nth(0), 'Safety');
  await complaintDialog.getByLabel('Subject').fill(tag);
  await complaintDialog.getByLabel('Description').fill('Synthetic live complaint used to verify confidential reviewer notification delivery.');
  await complaintDialog.getByRole('button', { name: 'Submit complaint' }).click();
  const complaint = await waitRow(
    'SELECT id,status FROM complaints WHERE employee_id=? AND title=? ORDER BY id DESC LIMIT 1',
    [employee.employeeId, tag],
    'complaint created through the UI',
  );
  created.complaintId = Number(complaint.id);
  await waitEvent('COMPLAINT_SUBMITTED', created.complaintId, employee.userId);
  const complaintReview = await waitEvent('COMPLAINT_REVIEW', created.complaintId, hrOfficer.userId);
  assert.equal(complaintReview.category, 'COMPLAINT');
  await assertNoEvent('COMPLAINT_AUTHORIZATION', created.complaintId);
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if ((await reviewer.evaluate(() => window.__rev5ToastAdds.length)) > 0) break;
    await pause(500);
  }
  const afterFirstPoll = await reviewer.evaluate(() => window.__rev5ToastAdds.length);
  assert.equal(afterFirstPoll, 1, 'Reviewer did not receive exactly one complaint polling toast');
  await pause(31_000);
  assert.equal(await reviewer.evaluate(() => window.__rev5ToastAdds.length), afterFirstPoll, 'Polling repeated an acknowledged toast');
  await reviewer.screenshot({ path: join(screenshots, 'scenario-h-reviewer-polling.png'), fullPage: false });

  await goto(reviewer, '/complaint-management', 'Staff complaints');
  const complaintRow = reviewer.locator('tbody tr').filter({ hasText: tag }).first();
  await complaintRow.click();
  const complaintReviewDialog = reviewer.getByRole('dialog');
  await selectOption(reviewer, complaintReviewDialog.getByRole('combobox'), 'Reject');
  await complaintReviewDialog.getByLabel(/^Reason for rejection/).fill('Revision 5 confidential rejection outcome');
  await complaintReviewDialog.getByRole('button', { name: 'Submit decision' }).click();
  await waitRow('SELECT id FROM complaints WHERE id=? AND status="REJECTED_BY_REVIEWER"', [created.complaintId], 'rejected complaint');
  await waitEvent('COMPLAINT_REJECTED', created.complaintId, employee.userId);

  console.log('LIVE REV5 H: Training direct-action toast suppression');
  await login(actor, 'test-employee@gmail.com');
  await actor.evaluate(() => {
    window.__rev5ToastAdds = [];
    window.__rev5ToastObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) for (const node of mutation.addedNodes) {
        if (node.nodeType === 1 && (node.matches?.('[data-sonner-toast]') || node.querySelector?.('[data-sonner-toast]'))) {
          window.__rev5ToastAdds.push(node.textContent || 'toast');
        }
      }
    });
    window.__rev5ToastObserver.observe(document.body, { childList: true, subtree: true });
  });
  await goto(actor, '/request-training', 'Training requests');
  await actor.evaluate(() => {
    window.__rev5ToastAdds = [];
    window.__rev5ToastObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) for (const node of mutation.addedNodes) {
        if (node.nodeType === 1 && (node.matches?.('[data-sonner-toast]') || node.querySelector?.('[data-sonner-toast]'))) {
          window.__rev5ToastAdds.push(node.textContent || 'toast');
        }
      }
    });
    window.__rev5ToastObserver.observe(document.body, { childList: true, subtree: true });
  });
  await actor.getByRole('button', { name: 'New training request' }).click();
  const trainingDialog = actor.getByRole('dialog');
  await selectOption(actor, trainingDialog.locator('#trainingType'), 'Technical skills');
  await trainingDialog.locator('#trainingTitle').fill(tag);
  await trainingDialog.locator('#trainingDescription').fill('Live direct-action toast suppression verification');
  await trainingDialog.locator('#businessJustification').fill('Revision 5 notification acceptance');
  await trainingDialog.locator('#skillsToGain').fill('Notification verification');
  await selectOption(actor, trainingDialog.locator('#deliveryMethod'), 'Online');
  await selectOption(actor, trainingDialog.locator('#preferredTimeframe'), 'Within 1 month');
  await trainingDialog.locator('#estimatedDuration').fill('4 hours');
  await trainingDialog.locator('#estimatedCost').fill('500');
  await trainingDialog.locator('#trainingProvider').fill('Synthetic provider');
  await trainingDialog.getByRole('button', { name: 'Submit request' }).click();
  const training = await waitRow(
    'SELECT id FROM training_requests WHERE employee_id=? AND training_title=? ORDER BY created_at DESC LIMIT 1',
    [employee.employeeId, tag],
    'training created through the UI',
  );
  created.trainingId = String(training.id);
  await waitEvent('TRAINING_APPLIED', created.trainingId, employee.userId);
  await waitEvent('TRAINING_SUPERVISOR_REVIEW', created.trainingId);
  await pause(31_000);
  const actorToasts = await actor.evaluate(() => window.__rev5ToastAdds);
  const trainingToasts = actorToasts.filter((text) => /training/i.test(text));
  assert.equal(trainingToasts.length, 1, `Direct action and realtime polling produced redundant training toasts: ${JSON.stringify(actorToasts)}`);

  const oldUserNoticeVisible = await actor.evaluate(() => document.body.innerText.includes('Complaint review required'));
  assert.equal(oldUserNoticeVisible, false, 'Account isolation exposed reviewer notification content to the employee');
  results.push({ scenario: 'B', status: 'pass', modules: ['leave', 'loan', 'training', 'exit', 'complaint'] });
  results.push({ scenario: 'H', status: 'pass' });
  console.log(JSON.stringify({ result: 'PASS', revision: 5, scenarios: results, screenshots }, null, 2));
} catch (error) {
  console.error('LIVE NOTIFICATION REV5 FAILURE:', error?.stack || error);
  process.exitCode = 1;
} finally {
  await cleanup().catch((error) => console.warn('Synthetic workflow cleanup failed:', error.message));
  await db.end().catch(() => {});
  await actorContext.close().catch(() => {});
  await reviewerContext.close().catch(() => {});
  for (const profile of [actorProfile, reviewerProfile]) {
    if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-notification-')) throw new Error('Unexpected browser profile path');
    await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }).catch(() => {});
  }
}
