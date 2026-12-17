import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const frontend = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/staff-movement-rev6');
const profile = await mkdtemp(join(tmpdir(), 'orbit-staff-movement-rev6-'));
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
  throw new Error('Revision 6 live acceptance requires local orbit360_dev');
}
const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  dateStrings: true,
});

const liveEmail = 'sm.r6.live.subject@example.invalid';
const manualEmail = 'sm.r6.manual.subject@example.invalid';
const manualOnly = process.env.R6_MANUAL_ONLY === '1';
const navigationOnly = process.env.R6_NAV_ONLY === '1';
const password = env.TEST_PASSWORD;
const lagosDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

async function one(sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows[0] ?? null;
}

async function requestFor(email) {
  return one(
    `SELECT r.id,d.reference,r.status,r.revision,r.effective_date expectedDate
       FROM sm_requests r
       JOIN sm_request_details d ON d.id=r.id
       JOIN employees e ON e.id=r.employee_id
      WHERE e.email=? AND r.status NOT IN ('COMPLETED','CANCELLED','WITHDRAWN')
      ORDER BY r.id DESC LIMIT 1`,
    [email],
  );
}

async function cleanupOwnedLiveFixture() {
  const person = await one(
    'SELECT u.id userId,e.id employeeId FROM users u JOIN employees e ON e.id=u.employee_id WHERE u.email=?',
    [liveEmail],
  );
  if (!person) return;
  const [requests] = await db.execute('SELECT id FROM sm_requests WHERE employee_id=?', [person.employeeId]);
  const ids = requests.map((request) => Number(request.id));
  await db.beginTransaction();
  try {
    for (const requestId of ids) {
      await db.execute('DELETE FROM notifications WHERE entity_type=? AND entity_id=?', ['staff_movement', String(requestId)]);
      await db.execute('DELETE FROM sm_resumptions WHERE request_id=?', [requestId]);
      await db.execute('DELETE FROM sm_approval_decisions WHERE request_id=?', [requestId]);
      await db.execute('DELETE FROM sm_assignment_snapshots WHERE request_id=?', [requestId]);
      await db.execute('DELETE FROM sm_audit_events WHERE resource=? AND record_id=?', ['sm_requests', requestId]);
      await db.execute('DELETE FROM sm_request_details WHERE id=?', [requestId]);
      await db.execute('DELETE FROM sm_requests WHERE id=?', [requestId]);
    }
    await db.execute('DELETE FROM employee_assignment_history WHERE employee_id=?', [person.employeeId]);
    await db.execute('DELETE FROM notifications WHERE recipient_user_id=?', [person.userId]);
    await db.execute('DELETE FROM notification_preferences WHERE user_id=?', [person.userId]);
    await db.execute('DELETE FROM refresh_tokens WHERE user_id=?', [person.userId]);
    await db.execute("DELETE FROM audit_logs WHERE entity='user' AND entity_id=?", [String(person.userId)]);
    await db.execute('DELETE FROM employees WHERE id=?', [person.employeeId]);
    await db.execute('DELETE FROM users WHERE id=?', [person.userId]);
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

async function ensureSubject(email, firstName, lastName, staffId) {
  const existing = await one('SELECT id FROM users WHERE email=?', [email]);
  if (existing) return;
  await db.beginTransaction();
  try {
    const [created] = await db.execute(
      `INSERT INTO users(email,password,first_name,last_name,profile_type,permission_set,employee_id,status,access_version,failed_login_attempts,created_at,updated_at)
       SELECT ?,password,?,?,profile_type,permission_set,NULL,'ACTIVE',0,0,NOW(),NOW()
         FROM users WHERE email='sm.fixture.subject.same@example.invalid'`,
      [email, firstName, lastName],
    );
    const [employee] = await db.execute(
      `INSERT INTO employees(company_id,department_id,job_role_id,created_by,staff_id,email,first_name,last_name,phone,dob,hire_date,annual_basic_salary,nhf_applicable,status,supervisor_id,bank_name,account_name,created_at,updated_at)
       SELECT company_id,department_id,job_role_id,?,?,?, ?,?,'00000000000','1990-01-01','2020-01-01',1200000,0,'ACTIVE',supervisor_id,'FIXTURE BANK','FIXTURE ACCOUNT',NOW(),NOW()
         FROM employees WHERE email='sm.fixture.subject.same@example.invalid'`,
      [created.insertId, staffId, email, firstName, lastName],
    );
    await db.execute('UPDATE users SET employee_id=? WHERE id=?', [employee.insertId, created.insertId]);
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

await cleanupOwnedLiveFixture();
if (!manualOnly && !navigationOnly) await ensureSubject(liveEmail, 'Live', 'Acceptance Subject', 'SMR6L01');
await ensureSubject(manualEmail, 'Manual', 'Resumption Subject', 'SMR6M01');
await mkdir(screenshots, { recursive: true });

const context = await chromium.launchPersistentContext(profile, {
  executablePath,
  channel: undefined,
  headless: true,
  viewport: { width: 1440, height: 1000 },
});
const page = context.pages()[0] ?? (await context.newPage());
const consoleErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});

async function login(email) {
  await page.goto(`${frontend}/login?fixture=${encodeURIComponent(email)}`);
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(`${frontend}/login?fixture=${encodeURIComponent(email)}`);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
}

async function screenshot(name, fullPage = true) {
  const path = join(screenshots, `${name}.png`);
  await page.screenshot({ path, fullPage });
  return path;
}

async function selectOption(id, name) {
  await page.locator(`#sm-${id}`).click();
  await page.getByRole('option', { name: new RegExp(name, 'i') }).first().click();
}

async function selectCurrentDate(id) {
  const today = lagosDate();
  await page.locator(`#sm-${id}`).click();
  const day = String(Number(today.slice(-2)));
  await page.locator('button[role="gridcell"]:not([disabled])').filter({ hasText: new RegExp(`^${day}$`) }).first().click();
}

async function createMovement(subjectName) {
  await login('sm.fixture.initiator@example.invalid');
  await page.goto(`${frontend}/staff-movement`);
  await page.getByRole('button', { name: 'New movement', exact: true }).click();
  await selectOption('employeeId', subjectName);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await selectOption('destinationCompanyId', 'SM FIXTURE A');
  await selectOption('destinationDepartmentId', 'Fixture Target');
  await selectOption('receivingSupervisorId', 'New Supervisor Same SBU');
  await selectCurrentDate('expectedResumptionDate');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#sm-reason').fill('Revision 6 final acceptance');
  await page.locator('#sm-additionalInformation').fill('Synthetic product-owner acceptance record');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Submit request', exact: true }).click();
  await page.getByText('Awaiting HR Officer authorization', { exact: false }).waitFor();
  return Number(new URL(page.url()).pathname.split('/').pop());
}

async function confirmSimple(email, id, label, comment, expectedText, screenshotName) {
  await login(email);
  await page.goto(`${frontend}/staff-movement/${id}`);
  await page.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  if (label === 'Accept movement') {
    assert.equal(await dialog.locator('#sm-comments').count(), 0, 'Receiving acceptance must not show a generic comment field');
  }
  if (comment && (await dialog.locator('#sm-comments').count())) await dialog.locator('#sm-comments').fill(comment);
  if (screenshotName) await screenshot(screenshotName, false);
  await dialog.getByRole('button', { name: label, exact: true }).click();
  await page.getByText(expectedText, { exact: false }).waitFor({ timeout: 20_000 });
}

async function navigationAcceptance() {
  const positive = [
    'sm.fixture.hr.officer@example.invalid',
    'sm.fixture.hr.manager@example.invalid',
    'test-hr@gmail.com',
    'test-hr-manager@gmail.com',
    'sm.fixture.hr.narrow@example.invalid',
    'sm.fixture.initiator@example.invalid',
  ];
  for (const email of positive) {
    await login(email);
    await page.getByRole('link', { name: 'Staff Movement', exact: true }).waitFor();
  }
  await login('sm.fixture.hr.officer@example.invalid');
  await page.getByText('HR resources', { exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Employees', exact: true }).count(), 0);
  await screenshot('01-hr-officer-desktop-navigation');

  await page.setViewportSize({ width: 390, height: 844 });
  await login('sm.fixture.hr.officer@example.invalid');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.getByRole('link', { name: 'Staff Movement', exact: true }).waitFor();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await screenshot('02-hr-officer-mobile-navigation', false);
  await page.setViewportSize({ width: 1440, height: 1000 });

  await login('sm.fixture.employee@example.invalid');
  assert.equal(await page.getByRole('link', { name: 'Staff Movement', exact: true }).count(), 0);
  await page.goto(`${frontend}/staff-movement`);
  await page.getByText('Access denied', { exact: false }).waitFor();
}

let liveRequestId;
let manualRequestId;
try {
  if (navigationOnly) await navigationAcceptance();
  if (!manualOnly && !navigationOnly) {
    await navigationAcceptance();

    liveRequestId = await createMovement('Live Acceptance Subject');
  await login('sm.fixture.hr.officer@example.invalid');
  await page.goto(`${frontend}/staff-movement/${liveRequestId}`);
  const beforeCancel = await one('SELECT status,revision FROM sm_requests WHERE id=?', [liveRequestId]);
  await page.getByRole('button', { name: 'Authorize request', exact: true }).click();
  const officerDialog = page.getByRole('dialog');
  await officerDialog.getByText('This request will proceed to the HR Manager', { exact: false }).waitFor();
  await officerDialog.locator('#sm-comments').fill('R6 officer authorization');
  await screenshot('03-officer-authorization-modal', false);
  await officerDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  const afterCancel = await one('SELECT status,revision FROM sm_requests WHERE id=?', [liveRequestId]);
  assert.deepEqual(afterCancel, beforeCancel, 'Cancelling the confirmation dialog mutated the request');
  await page.getByRole('button', { name: 'Authorize request', exact: true }).click();
  await page.getByRole('dialog').locator('#sm-comments').fill('R6 officer authorization');
  await page.getByRole('dialog').getByRole('button', { name: 'Authorize request', exact: true }).click();
  await page.getByText('Awaiting HR Manager authorization', { exact: false }).waitFor();

  await confirmSimple(
    'sm.fixture.hr.manager@example.invalid',
    liveRequestId,
    'Approve request',
    'R6 manager approval',
    'Awaiting receiving supervisor',
    '04-manager-approval-modal',
  );
  await confirmSimple(
    'sm.fixture.receiver.same@example.invalid',
    liveRequestId,
    'Accept movement',
    'R6 receiver acceptance',
    'Awaiting resumption',
  );

  await page.getByRole('button', { name: 'Confirm resumption', exact: true }).click();
  await page.getByText(`Expected resumption date:`, { exact: false }).waitFor();
  await page.getByText('Actual resumption cannot be confirmed in advance', { exact: false }).waitFor();
  assert.equal(await page.locator('#sm-comments').count(), 0, 'On-time resumption must not show a generic comment field');
  await screenshot('05-resumption-form', false);
  await page.getByRole('button', { name: 'Confirm resumption', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm resumption', exact: true }).click();
  await page.getByText('Completed', { exact: true }).waitFor({ timeout: 20_000 });
  await screenshot('06-completed-movement');

  const persisted = await one(
    `SELECT r.status,d.name department,CONCAT(s.first_name,' ',s.last_name) supervisor
       FROM sm_requests r JOIN employees e ON e.id=r.employee_id JOIN departments d ON d.id=e.department_id
       LEFT JOIN employees s ON s.id=e.supervisor_id WHERE r.id=?`,
    [liveRequestId],
  );
  assert.equal(persisted.status, 'COMPLETED');
  assert.equal(persisted.department, 'Fixture Target');
  assert.equal(persisted.supervisor, 'New Supervisor Same SBU');
  const completedNotice = await one(
    `SELECT n.id FROM notifications n JOIN users u ON u.id=n.recipient_user_id
      WHERE u.email=? AND n.entity_type='staff_movement' AND n.entity_id=? AND n.event_type='COMPLETED'`,
    [liveEmail, String(liveRequestId)],
  );
  assert.ok(completedNotice, 'Employee completion notification was not persisted');
  const [requiredCompletionRecipients] = await db.execute(
    `SELECT u.email
       FROM notifications n JOIN users u ON u.id=n.recipient_user_id
      WHERE n.entity_type='staff_movement' AND n.entity_id=? AND n.event_type='COMPLETED'
        AND u.email IN (?,?,?,?)`,
    [
      String(liveRequestId),
      liveEmail,
      'sm.fixture.initiator@example.invalid',
      'sm.fixture.hr.officer@example.invalid',
      'sm.fixture.hr.manager@example.invalid',
    ],
  );
  assert.deepEqual(
    [...new Set(requiredCompletionRecipients.map((row) => row.email))].sort(),
    [
      liveEmail,
      'sm.fixture.hr.manager@example.invalid',
      'sm.fixture.hr.officer@example.invalid',
      'sm.fixture.initiator@example.invalid',
    ].sort(),
    'Completion notifications must persist for the employee, previous supervisor, HR Officer and HR Manager',
  );

  await login('sm.fixture.hr.officer@example.invalid');
  await page.goto(`${frontend}/staff-movement/${liveRequestId}`);
  for (const name of ['HR Officer Both SBUs', 'HR Manager Both SBUs', 'New Supervisor Same SBU']) {
    await page.getByText(name, { exact: true }).first().waitFor();
  }
  assert.equal(await page.getByText(/Request revision/i).count(), 0);
  await page.getByText('Audit history', { exact: true }).click();
  await page.getByText('Submitted movement request', { exact: true }).waitFor();
  await screenshot('07-actor-timeline-and-audit');

  const existingFuture = await one(
    `SELECT r.id FROM sm_requests r JOIN employees e ON e.id=r.employee_id
      WHERE e.email='sm.fixture.subject.cross@example.invalid' AND r.status='AWAITING_RESUMPTION' ORDER BY r.id DESC LIMIT 1`,
  );
  assert.ok(existingFuture, 'Expected preserved future-date product-owner movement');
  await login('sm.fixture.receiver.same@example.invalid');
  await page.goto(`${frontend}/staff-movement/${existingFuture.id}`);
  await page.getByRole('button', { name: 'Confirm resumption', exact: true }).click();
  await page.getByText('Actual resumption cannot be confirmed in advance', { exact: false }).waitFor();
  await page.getByText('requires an existing HR early-resumption authorization', { exact: false }).waitFor();
  await page.locator('#sm-actualResumptionDate').click();
  const futureDay = page.locator('button[role="gridcell"][disabled]').filter({ hasText: /^10$/ }).first();
  await futureDay.waitFor();
    await screenshot('08-future-date-disabled', false);
  }

  if (!navigationOnly) {
    const existingManual = await requestFor(manualEmail);
  if (existingManual) {
    manualRequestId = Number(existingManual.id);
  } else {
    manualRequestId = await createMovement('Manual Resumption Subject');
    await confirmSimple(
      'sm.fixture.hr.officer@example.invalid',
      manualRequestId,
      'Authorize request',
      'Manual acceptance officer authorization',
      'Awaiting HR Manager authorization',
    );
    await confirmSimple(
      'sm.fixture.hr.manager@example.invalid',
      manualRequestId,
      'Approve request',
      'Manual acceptance manager approval',
      'Awaiting receiving supervisor',
    );
    await confirmSimple(
      'sm.fixture.receiver.same@example.invalid',
      manualRequestId,
      'Accept movement',
      'Ready for product-owner resumption confirmation',
      'Awaiting resumption',
    );
  }
  await login('sm.fixture.receiver.same@example.invalid');
  await page.goto(`${frontend}/staff-movement/${manualRequestId}`);
  await page.getByText('Awaiting resumption', { exact: false }).first().waitFor();
  await page.getByText('Assignment', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'Confirm resumption', exact: true }).waitFor();
  await screenshot('09-manual-acceptance-ready');

  const manual = await one(
    `SELECT d.reference,r.status,r.effective_date expectedDate,r.revision
       FROM sm_requests r JOIN sm_request_details d ON d.id=r.id WHERE r.id=?`,
    [manualRequestId],
  );
    console.log(JSON.stringify({ liveRequestId, manualRequestId, manual, screenshots, consoleErrors }, null, 2));
  } else {
    console.log(JSON.stringify({ navigation: 'PASS', screenshots, consoleErrors }, null, 2));
  }
} finally {
  await context.close();
  await cleanupOwnedLiveFixture();
  await db.end();
  await rm(profile, { recursive: true, force: true });
}
