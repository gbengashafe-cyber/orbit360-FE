// Employee Management, Onboarding and supervisor Leave discovery against installed Edge, the real backend and local MySQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshotRoot = resolve('test-results/employee-onboarding');
const profile = await mkdtemp(join(tmpdir(), 'orbit-employee-onboarding-'));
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
  throw new Error('Employee/Onboarding live verification requires local orbit360_dev');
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
  acceptDownloads: true,
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const page = context.pages()[0] ?? (await context.newPage());
const fixture = {
  email: 'ux.employee.stabilization@example.invalid',
  staffId: 'UXE1221',
  firstName: 'UX',
  lastName: 'Stabilization',
};
const consoleErrors = [];
const serverErrors = [];
const screenshots = [];
let fixtureEmployeeId;
let fixtureUserId;
let fixtureLeaveId;
let managerScopeId;
let notificationFloor = 0;

page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('response', (response) => {
  if (response.status() >= 500) serverErrors.push(`${response.status()} ${response.url()}`);
});

async function one(sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows[0] ?? null;
}

async function login(email) {
  if (!page.url().startsWith(origin)) await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto(`${origin}/login?fixture=${encodeURIComponent(email)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  const loginResponsePromise = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith('/auth/login'),
  );
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  const loginResponse = await loginResponsePromise;
  assert.equal(loginResponse.status(), 200, await loginResponse.text());
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.waitForFunction(() => Boolean(localStorage.getItem('orbit360-current-user')), null, { timeout: 20_000 });
}

async function screenshot(name, fullPage = true) {
  const target = join(screenshotRoot, `${name}.png`);
  await page.screenshot({ path: target, fullPage });
  screenshots.push(target);
}

async function selectRadix(id, optionName) {
  await page.locator(`#${id}`).click();
  await page.getByRole('option', { name: optionName, exact: true }).click();
}

async function selectDate(id, { year, month, day }) {
  await page.locator(`#${id}`).click();
  const calendar = page.getByRole('grid').last();
  const popover = calendar.locator('xpath=ancestor::*[@data-radix-popper-content-wrapper][1]');
  const selects = popover.locator('select');
  await selects.nth(1).selectOption({ label: String(year) });
  await selects.nth(0).selectOption({ label: month });
  const dayButton = popover.locator('button:not([disabled])').filter({ hasText: new RegExp(`^${day}$`) }).first();
  await dayButton.click();
}

async function chooseEmployee(searchText) {
  try {
    await page.locator('#employee-search').waitFor({ timeout: 20_000 });
  } catch {
    throw new Error(`Employee selector did not render. Page text: ${(await page.locator('body').innerText()).slice(0, 1200)}`);
  }
  await page.locator('#employee-search').click();
  const search = page.getByPlaceholder('Search by name or email');
  await search.fill(searchText);
  await page.getByRole('option').filter({ hasText: searchText }).first().waitFor({ timeout: 20_000 });
  await page.getByRole('option').filter({ hasText: searchText }).first().click();
}

async function noHorizontalOverflow(label) {
  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(size.scrollWidth <= size.clientWidth + 1, `${label} overflowed: ${JSON.stringify(size)}`);
}

async function apiPatch(path, body) {
  return page.evaluate(
    async ({ path, body }) => {
      const response = await fetch(`http://localhost:3000/api${path}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('orbit360-access-token')}`,
        },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.text() };
    },
    { path, body },
  );
}

async function cleanup() {
  const employee = await one('SELECT id FROM employees WHERE email=? OR staff_id=?', [fixture.email, fixture.staffId]);
  const user = await one('SELECT id FROM users WHERE email=?', [fixture.email]);
  const employeeId = employee?.id;
  const userId = user?.id;
  const [onboardings] = employeeId
    ? await db.execute('SELECT id,document_url documentUrl FROM onboardings WHERE employee_id=?', [employeeId])
    : [[]];
  const [requests] = employeeId
    ? await db.execute('SELECT id FROM employee_change_requests WHERE employee_id=?', [employeeId])
    : [[]];
  const requestIds = requests.map(({ id }) => String(id));
  const onboardingIds = onboardings.map(({ id }) => String(id));
  const entityClauses = [];
  const entityValues = [notificationFloor];
  if (requestIds.length) {
    entityClauses.push(`(entity_type='employee_request' AND entity_id IN (${requestIds.map(() => '?').join(',')}))`);
    entityValues.push(...requestIds);
  }
  if (onboardingIds.length) {
    entityClauses.push(`(entity_type='onboarding' AND entity_id IN (${onboardingIds.map(() => '?').join(',')}))`);
    entityValues.push(...onboardingIds);
  }
  if (fixtureLeaveId) {
    entityClauses.push("(entity_type='leave' AND entity_id=?)");
    entityValues.push(String(fixtureLeaveId));
  }

  await db.beginTransaction();
  try {
    if (entityClauses.length) {
      await db.execute(`DELETE FROM notifications WHERE id>? AND (${entityClauses.join(' OR ')})`, entityValues);
    }
    if (fixtureLeaveId) await db.execute('DELETE FROM leaves WHERE id=? AND reason=?', [fixtureLeaveId, 'Employee/Onboarding live fixture']);
    if (userId) {
      await db.execute('DELETE FROM password_setup_tokens WHERE user_id=?', [userId]);
      await db.execute('DELETE FROM refresh_tokens WHERE user_id=?', [userId]);
      await db.execute('DELETE FROM notification_preferences WHERE user_id=?', [userId]);
      await db.execute('DELETE FROM notifications WHERE recipient_user_id=? OR actor_user_id=?', [userId, userId]);
    }
    if (employeeId) {
      await db.execute('DELETE FROM onboardings WHERE employee_id=?', [employeeId]);
      if (requestIds.length) {
        await db.execute(`DELETE FROM employee_drafts WHERE request_id IN (${requestIds.map(() => '?').join(',')})`, requestIds);
      }
      await db.execute('DELETE FROM employee_change_requests WHERE employee_id=?', [employeeId]);
      await db.execute('DELETE FROM employee_assignment_history WHERE employee_id=?', [employeeId]);
      await db.execute('DELETE FROM leave_balances WHERE employee_id=?', [employeeId]);
      await db.execute('DELETE FROM users WHERE employee_id=? OR email=?', [employeeId, fixture.email]);
      await db.execute('DELETE FROM employees WHERE id=? AND email=? AND staff_id=?', [employeeId, fixture.email, fixture.staffId]);
    } else if (userId) {
      await db.execute('DELETE FROM users WHERE id=? AND email=?', [userId, fixture.email]);
    }
    if (managerScopeId) await db.execute('DELETE FROM hr_organizational_scopes WHERE id=?', [managerScopeId]);
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }

  for (const { documentUrl } of onboardings) {
    if (!String(documentUrl || '').startsWith('onboarding/')) continue;
    const target = resolve(backendRoot, 'storage', documentUrl);
    const allowedRoot = resolve(backendRoot, 'storage', 'onboarding') + sep;
    if (!target.startsWith(allowedRoot)) throw new Error(`Unexpected onboarding file path: ${target}`);
    await rm(target, { force: true });
  }
}

await mkdir(screenshotRoot, { recursive: true });
notificationFloor = Number((await one('SELECT COALESCE(MAX(id),0) maxId FROM notifications')).maxId);
assert.equal(await one('SELECT id FROM employees WHERE email=? OR staff_id=?', [fixture.email, fixture.staffId]), null, 'Fixture employee already exists');
assert.equal(await one('SELECT id FROM users WHERE email=?', [fixture.email]), null, 'Fixture user already exists');

try {
  const hrOfficer = await one(
    `SELECT u.id userId,e.id employeeId,e.company_id companyId,c.name companyName,d.name departmentName
       FROM users u JOIN employees e ON e.id=u.employee_id
       JOIN companies c ON c.id=e.company_id JOIN departments d ON d.id=e.department_id
      WHERE u.email='test-hr@gmail.com'`,
  );
  const hrManager = await one(
    `SELECT u.id userId,e.id employeeId FROM users u JOIN employees e ON e.id=u.employee_id
      WHERE u.email='test-hr-manager@gmail.com'`,
  );
  const supervisor = await one(
    `SELECT u.id userId,e.id employeeId,d.name departmentName FROM users u JOIN employees e ON e.id=u.employee_id
      JOIN departments d ON d.id=e.department_id
      WHERE u.email='test-supervisor@gmail.com'`,
  );
  const employee = await one(
    `SELECT u.id userId,e.id employeeId FROM users u JOIN employees e ON e.id=u.employee_id
      WHERE u.email='test-employee@gmail.com'`,
  );
  assert.ok(hrOfficer && hrManager && supervisor && employee, 'Required retained test accounts are missing');
  const existingManagerScope = await one(
    `SELECT id FROM hr_organizational_scopes
      WHERE user_id=? AND company_id=? AND active=1 AND starts_on<=CURRENT_DATE()
        AND (ends_on IS NULL OR ends_on>=CURRENT_DATE())`,
    [hrManager.userId, hrOfficer.companyId],
  );
  if (!existingManagerScope) {
    const admin = await one("SELECT id FROM users WHERE profile_type='ADMIN' AND status='ACTIVE' ORDER BY id LIMIT 1");
    assert.ok(admin, 'An active local administrator is required as fixture grantor');
    const [createdScope] = await db.execute(
      `INSERT INTO hr_organizational_scopes(user_id,company_id,starts_on,active,granted_by,created_at,updated_at)
       VALUES(?,?,'2020-01-01',1,?,NOW(),NOW())`,
      [hrManager.userId, hrOfficer.companyId, admin.id],
    );
    managerScopeId = Number(createdScope.insertId);
  }
  const employeeRole = await one("SELECT title FROM job_roles WHERE title='Employee Matters Officer' LIMIT 1");
  assert.ok(employeeRole, 'Employee Matters Officer job role is required for the fixture');

  await login('test-hr@gmail.com');
  await page.goto(`${origin}/employees`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Employee directory' }).waitFor();
  await page.getByRole('button', { name: 'Add employee' }).click();
  await page.getByRole('dialog').waitFor();
  await page.locator('#staffId').fill(fixture.staffId);
  await page.locator('#firstName').fill(fixture.firstName);
  await page.locator('#lastName').fill(fixture.lastName);
  await page.locator('#email').fill(fixture.email);
  await page.locator('#phone').fill('08000001221');
  await selectDate('dob', { year: 1990, month: 'January', day: 15 });
  await selectRadix('gender', 'Female');
  await selectRadix('companyId', hrOfficer.companyName);
  await selectRadix('departmentId', hrOfficer.departmentName);
  await selectRadix('jobRoleId', employeeRole.title);
  await selectDate('hireDate', { year: 2026, month: 'December', day: 1 });
  await page.locator('#supervisor').click();
  await page.getByPlaceholder('Search by name, email...').fill('test-hr-manager@gmail.com');
  await page.getByRole('option').filter({ hasText: 'Test HR Manager' }).click();
  await page.locator('#annualBasicSalary').fill('1200000');
  assert.equal(await page.locator('#createUserAccount').getAttribute('data-state'), 'checked');
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow('Employee form at 390px');
  await screenshot('employee-form-mobile-390', false);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Submit new employee' }).click();
  await page.getByText(/submitted for authorization/i).waitFor({ timeout: 20_000 });

  const pendingEmployee = await one('SELECT id,status,supervisor_id supervisorId,should_create_user shouldCreateUser FROM employees WHERE email=?', [fixture.email]);
  assert.equal(pendingEmployee.status, 'PENDING_APPROVAL');
  assert.equal(Number(pendingEmployee.supervisorId), Number(hrManager.employeeId));
  assert.equal(Number(pendingEmployee.shouldCreateUser), 1);
  fixtureEmployeeId = Number(pendingEmployee.id);
  assert.equal(await one('SELECT id FROM users WHERE email=?', [fixture.email]), null, 'Account must not exist before approval');

  await login('test-hr-manager@gmail.com');
  await page.goto(`${origin}/employees`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Employee directory' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Add employee' }).count(), 0, 'Checker-only manager must not see maker action');
  await page.goto(`${origin}/authorization-center`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Authorization center' }).waitFor();
  await page.getByRole('tab', { name: /employees \(1\)/i }).click();
  const employeeRow = page.getByRole('row').filter({ hasText: 'UX Stabilization' });
  await employeeRow.getByRole('button', { name: 'View' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Authorize' }).click();
  await page.getByText(/approved|updated successfully/i).waitFor({ timeout: 20_000 });

  const approvedEmployee = await one('SELECT id,status,approved_by approvedBy FROM employees WHERE id=?', [fixtureEmployeeId]);
  const linkedUser = await one('SELECT id,employee_id employeeId,status FROM users WHERE email=?', [fixture.email]);
  assert.equal(approvedEmployee.status, 'ACTIVE');
  assert.equal(Number(approvedEmployee.approvedBy), Number(hrManager.userId));
  assert.equal(Number(linkedUser.employeeId), fixtureEmployeeId);
  assert.equal(linkedUser.status, 'ACTIVE');
  fixtureUserId = Number(linkedUser.id);
  assert.ok(await one('SELECT id FROM password_setup_tokens WHERE user_id=? AND used_at IS NULL', [fixtureUserId]));

  await login('test-hr@gmail.com');
  await page.goto(`${origin}/onboarding`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Employee onboarding' }).waitFor();
  await chooseEmployee('UX Stabilization');
  await selectRadix('documentType', 'Offer Letter');
  await page.locator('#fileUpload').setInputFiles({ name: 'ux-offer-letter.txt', mimeType: 'text/plain', buffer: Buffer.from('Orbit360 onboarding fixture') });
  await page.getByRole('button', { name: 'Upload document' }).click();
  await page.getByText(/submitted for review/i).waitFor({ timeout: 20_000 });
  const onboarding = await one('SELECT id,status,document_url documentUrl FROM onboardings WHERE employee_id=? AND document_type=? ORDER BY id DESC LIMIT 1', [fixtureEmployeeId, 'Offer Letter']);
  assert.equal(onboarding.status, 'submitted');
  assert.match(onboarding.documentUrl, /^onboarding\/[0-9a-f-]+\.txt$/);
  await readFile(resolve(backendRoot, 'storage', onboarding.documentUrl), 'utf8');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await chooseEmployee('UX Stabilization');
  await page.getByText('Submitted', { exact: true }).waitFor();

  await login('test-hr-manager@gmail.com');
  await page.goto(`${origin}/onboarding`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Employee onboarding' }).waitFor();
  await chooseEmployee('UX Stabilization');
  await page.getByRole('button', { name: 'Actions for Offer Letter' }).click();
  await page.getByRole('menuitem', { name: 'Approve', exact: true }).click();
  const reviewResponsePromise = page.waitForResponse(
    (response) => response.request().method() === 'PATCH' && response.url().includes(`/v1/onboardings/${onboarding.id}`),
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Approve document' }).click();
  const reviewResponse = await reviewResponsePromise;
  assert.equal(reviewResponse.status(), 200, await reviewResponse.text());
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 20_000 });
  await page.getByText('Approved', { exact: true }).waitFor({ timeout: 20_000 });
  const approvedOnboarding = await one('SELECT status,reviewed_by reviewedBy,decision_version decisionVersion FROM onboardings WHERE id=?', [onboarding.id]);
  assert.equal(approvedOnboarding.status, 'approved');
  assert.equal(Number(approvedOnboarding.reviewedBy), Number(hrManager.userId));
  assert.equal(Number(approvedOnboarding.decisionVersion), 1);
  const staleTransition = await apiPatch(`/v1/onboardings/${onboarding.id}`, { status: 'submitted' });
  assert.equal(staleTransition.status, 409, staleTransition.body);
  await screenshot('onboarding-approved-desktop');

  const [createdLeave] = await db.execute(
    `INSERT INTO leaves(employee_id,start_date,end_date,type,status,reason,leave_period,created_at,updated_at)
     VALUES(?,'2027-01-11','2027-01-12','personal','PENDING_APPROVAL','Employee/Onboarding live fixture','full_day',NOW(6),NOW(6))`,
    [employee.employeeId],
  );
  fixtureLeaveId = Number(createdLeave.insertId);
  await login('test-supervisor@gmail.com');
  assert.equal(await page.getByRole('link', { name: 'Leave Approvals', exact: true }).count(), 1);
  await page.getByRole('link', { name: 'Leave Approvals', exact: true }).click();
  await page.getByRole('heading', { name: 'Leave approvals' }).waitFor();
  const leaveRow = page.getByRole('row').filter({ hasText: 'Test Employee' });
  await leaveRow.getByRole('button', { name: /Actions for Test Employee/ }).click();
  await page.getByRole('menuitem', { name: 'Approve', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve request' }).click();
  await page.getByText(/Leave request approved/i).waitFor({ timeout: 20_000 });
  assert.equal((await one('SELECT status FROM leaves WHERE id=?', [fixtureLeaveId])).status, 'approved');
  await page.setViewportSize({ width: 390, height: 844 });
  await noHorizontalOverflow('Supervisor leave approvals at 390px');
  await screenshot('supervisor-leave-approvals-mobile-390');

  await login('test-employee@gmail.com');
  assert.equal(await page.getByRole('link', { name: 'Leave Approvals', exact: true }).count(), 0);
  await page.goto(`${origin}/onboarding`, { waitUntil: 'domcontentloaded' });
  await page.getByText(/does not have permission/i).waitFor();

  assert.deepEqual(serverErrors, [], `Unexpected server errors:\n${serverErrors.join('\n')}`);
  const relevantConsoleErrors = consoleErrors.filter(
    (message) => !/401 \(Unauthorized\)|AxiosError|Failed to load resource: the server responded with a status of 409 \(Conflict\)/i.test(message),
  );
  assert.deepEqual(relevantConsoleErrors, [], `Unexpected console errors:\n${relevantConsoleErrors.join('\n')}`);
  console.log(JSON.stringify({ result: 'PASS', fixtureEmployeeId, fixtureUserId, screenshots }, null, 2));
} catch (error) {
  console.error('EMPLOYEE/ONBOARDING LIVE FAILURE:', error?.stack || error);
  process.exitCode = 1;
} finally {
  await cleanup();
  const remaining = await one(
    `SELECT
       (SELECT COUNT(*) FROM employees WHERE email=? OR staff_id=?) employeeCount,
       (SELECT COUNT(*) FROM users WHERE email=?) userCount`,
    [fixture.email, fixture.staffId, fixture.email],
  );
  assert.deepEqual({ employeeCount: Number(remaining.employeeCount), userCount: Number(remaining.userCount) }, { employeeCount: 0, userCount: 0 });
  await db.end().catch(() => {});
  await context.close().catch(() => {});
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-employee-onboarding-')) throw new Error('Unexpected browser profile path');
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }).catch(() => {});
}
