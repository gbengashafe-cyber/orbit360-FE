// Focused Leave Management security verification against the real frontend, backend and local MySQL database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/leave-security');
const profile = await mkdtemp(join(tmpdir(), 'orbit-leave-security-'));
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');

const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
    }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Leave security live verification requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  dateStrings: true,
});
const context = await chromium.launchPersistentContext(profile, {
  executablePath,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const page = context.pages()[0] ?? (await context.newPage());
const ownedLeaveIds = [];
const unexpectedServerResponses = [];
const consoleErrors = [];
const runTag = `Leave security ${Date.now()}`;

page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('response', (response) => {
  if (response.status() >= 500) unexpectedServerResponses.push(`${response.status()} ${response.url()}`);
});

async function one(sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows[0] ?? null;
}

async function person(email) {
  const row = await one(
    `SELECT u.id userId,u.email,u.profile_type profileType,u.permission_set permissionSet,u.status,e.id employeeId,e.supervisor_id supervisorId,jr.title jobRole
       FROM users u
       JOIN employees e ON e.id=u.employee_id
       LEFT JOIN job_roles jr ON jr.id=e.job_role_id
      WHERE u.email=?`,
    [email],
  );
  assert.ok(row, `Missing isolated fixture account ${email}`);
  assert.equal(row.status, 'ACTIVE', `${email} must be active`);
  return row;
}

async function createLeave(employeeId, status, suffix, startDate, endDate) {
  const [created] = await db.execute(
    `INSERT INTO leaves(employee_id,start_date,end_date,type,status,reason,leave_period,created_at,updated_at)
     VALUES(?,?,?,'personal',?,?, 'full_day',NOW(6),NOW(6))`,
    [employeeId, startDate, endDate, status, `${runTag} ${suffix}`],
  );
  const id = Number(created.insertId);
  ownedLeaveIds.push(id);
  return id;
}

async function login(email) {
  if (!page.url().startsWith(origin)) await page.goto(`${origin}/login?isolated=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  try {
    await page.goto(`${origin}/login?fixture=${encodeURIComponent(email)}`, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    if (!String(error?.message).includes('ERR_ABORTED')) throw error;
    await pause(250);
    await page.goto(`${origin}/login?fixture=${encodeURIComponent(email)}`, { waitUntil: 'domcontentloaded' });
  }
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
}

async function callDelete(id, authenticated = true) {
  return page.evaluate(
    async ({ id, authenticated }) => {
      const token = localStorage.getItem('orbit360-access-token');
      const response = await fetch(`http://localhost:3000/api/v1/leaves/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authenticated && token ? { Authorization: `Bearer ${token}` } : {},
      });
      return { status: response.status, body: await response.text() };
    },
    { id, authenticated },
  );
}

async function callDecision(id, action) {
  return page.evaluate(
    async ({ id, action }) => {
      const endpoint = action === 'approved' ? 'approval' : 'rejection';
      const response = await fetch(`http://localhost:3000/api/v1/leaves/${id}/${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('orbit360-access-token')}`,
        },
        body: JSON.stringify({ comment: `Leave security live test ${action}` }),
      });
      return { status: response.status, body: await response.text() };
    },
    { id, action },
  );
}

async function assertExists(id, expectedStatus) {
  const row = await one('SELECT id,status,reason FROM leaves WHERE id=?', [id]);
  assert.ok(row, `Leave ${id} must remain stored`);
  assert.equal(row.status, expectedStatus);
  assert.match(row.reason, /^Leave security /);
}

await mkdir(screenshots, { recursive: true });
const [[notificationBoundary]] = await db.query('SELECT COALESCE(MAX(id),0) maxId FROM notifications');
const notificationFloor = Number(notificationBoundary.maxId);

try {
  const owner = await person('sm.fixture.employee@example.invalid');
  const victim = await person('sm.fixture.subject.same@example.invalid');
  const supervisor = await person('sm.fixture.initiator@example.invalid');
  const hrOfficer = await person('sm.fixture.hr.officer@example.invalid');
  const victimPendingId = await createLeave(
    victim.employeeId,
    'PENDING_APPROVAL',
    'protected employee request',
    '2027-02-22',
    '2027-02-23',
  );
  const ownerApprovedId = await createLeave(
    owner.employeeId,
    'approved',
    'approved owner request',
    '2027-02-18',
    '2027-02-19',
  );
  const ownerPendingId = await createLeave(
    owner.employeeId,
    'PENDING_APPROVAL',
    'eligible owner request',
    '2027-02-15',
    '2027-02-16',
  );
  const supervisorFlowId = await createLeave(
    victim.employeeId,
    'PENDING_APPROVAL',
    'legitimate supervisor workflow',
    '2027-02-25',
    '2027-02-26',
  );

  await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  const unauthenticated = await callDelete(victimPendingId, false);
  assert.equal(unauthenticated.status, 401, unauthenticated.body);
  await assertExists(victimPendingId, 'PENDING_APPROVAL');

  await login(owner.email);
  const crossEmployee = await callDelete(victimPendingId);
  assert.equal(crossEmployee.status, 403, crossEmployee.body);
  await assertExists(victimPendingId, 'PENDING_APPROVAL');

  const ineligible = await callDelete(ownerApprovedId);
  assert.equal(ineligible.status, 400, ineligible.body);
  await assertExists(ownerApprovedId, 'approved');

  await login(supervisor.email);
  const supervisorAttempt = await callDelete(victimPendingId);
  assert.equal(supervisorAttempt.status, 403, supervisorAttempt.body);
  await assertExists(victimPendingId, 'PENDING_APPROVAL');
  const supervisorDecision = await callDecision(supervisorFlowId, 'rejected');
  assert.equal(supervisorDecision.status, 200, supervisorDecision.body);
  await assertExists(supervisorFlowId, 'rejected');

  await login(hrOfficer.email);
  const hrAttempt = await callDelete(victimPendingId);
  assert.equal(hrAttempt.status, 403, hrAttempt.body);
  await assertExists(victimPendingId, 'PENDING_APPROVAL');

  await login(owner.email);
  await page.goto(`${origin}/leave-management`);
  await page.getByRole('heading', { name: 'Leave management' }).waitFor({ timeout: 20_000 });
  assert.equal(
    await page.getByRole('row').filter({ hasText: '22 Feb 2027' }).count(),
    0,
    'The employee leave list exposed another employee request',
  );
  const eligibleRow = page.getByRole('row').filter({ hasText: '15 Feb 2027' }).filter({ hasText: 'Pending' });
  await eligibleRow.getByRole('button', { name: /^Actions for/ }).waitFor({ timeout: 20_000 });
  await page.screenshot({ path: join(screenshots, 'desktop-owner-eligible-cancellation.png'), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(screenshots, 'mobile-owner-eligible-cancellation.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await eligibleRow.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Delete request…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this leave request?' });
  await dialog.waitFor();
  const deleteResponsePromise = page.waitForResponse(
    (response) => response.url().includes('/api/v1/leaves/') && response.request().method() === 'DELETE',
  );
  await dialog.getByRole('button', { name: 'Delete request', exact: true }).click();
  const deleteResponse = await deleteResponsePromise;
  assert.ok(deleteResponse.url().endsWith(`/api/v1/leaves/${ownerPendingId}`), deleteResponse.url());
  assert.equal(deleteResponse.status(), 200, await deleteResponse.text());
  await page.getByText('Leave request deleted', { exact: false }).waitFor({ timeout: 10_000 });
  assert.equal(await one('SELECT id FROM leaves WHERE id=?', [ownerPendingId]), null);

  await page.reload();
  await page.getByRole('heading', { name: 'Leave management' }).waitFor({ timeout: 20_000 });
  assert.equal(await one('SELECT id FROM leaves WHERE id=?', [ownerPendingId]), null);
  await assertExists(victimPendingId, 'PENDING_APPROVAL');
  await assertExists(ownerApprovedId, 'approved');
  assert.deepEqual(unexpectedServerResponses, []);

  console.log(
    JSON.stringify(
      {
        result: 'PASS',
        accounts: [owner, victim, supervisor, hrOfficer],
        checks: {
          unauthenticated: unauthenticated.status,
          crossEmployee: crossEmployee.status,
          supervisor: supervisorAttempt.status,
          legitimateSupervisorDecision: supervisorDecision.status,
          hrOfficer: hrAttempt.status,
          approvedOwner: ineligible.status,
          eligibleOwner: deleteResponse.status(),
          persistence: 'unauthorized records preserved; authorized deletion survived reload',
        },
        screenshots,
        consoleErrors,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error('LIVE LEAVE SECURITY FAILURE:', error?.stack || error);
  process.exitCode = 1;
} finally {
  const placeholders = ownedLeaveIds.map(() => '?').join(',');
  if (placeholders) {
    const [notifications] = await db.execute(
      `SELECT id FROM notifications WHERE id>? AND entity_type='leave' AND entity_id IN (${placeholders})`,
      [notificationFloor, ...ownedLeaveIds.map(String)],
    );
    for (const notification of notifications) {
      await db.execute('DELETE FROM notifications WHERE id=?', [notification.id]);
    }
    for (const leaveId of ownedLeaveIds) {
      await db.execute('DELETE FROM leaves WHERE id=? AND reason LIKE ?', [leaveId, `${runTag}%`]);
    }
    const cleanupCheck = await one('SELECT COUNT(*) count FROM leaves WHERE reason LIKE ?', [`${runTag}%`]);
    assert.equal(Number(cleanupCheck.count), 0, 'Owned Leave security fixtures were not fully removed');
    console.log('CLEANUP PASS: exact owned Leave rows and notifications removed');
  }
  await db.end().catch(() => {});
  await context.close().catch(() => {});
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-leave-security-')) {
    throw new Error('Unexpected browser profile path');
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }).catch(() => {});
}
