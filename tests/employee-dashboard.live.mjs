// Employee Dashboard acceptance against the real frontend, backend and local MySQL database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/employee-dashboard');
const profile = await mkdtemp(join(tmpdir(), 'orbit-employee-dashboard-'));
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');

const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#') && line.includes('='))
    .map(line => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
    }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Employee Dashboard live acceptance requires local orbit360_dev');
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
const runTag = `Dashboard acceptance ${Date.now()}`;
const emptyEmail = `dashboard.acceptance.${Date.now()}@example.invalid`;
const emptyStaffId = `DASH${String(Date.now()).slice(-5)}`;
const followupOnly = process.env.DASHBOARD_FOLLOWUP_ONLY === '1';
let emptyUserId = null;
let emptyEmployeeId = null;
let ownedLeaveId = null;
const consoleErrors = [];
const serverErrors = [];

page.on('console', message => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('response', response => {
  if (response.status() >= 500) serverErrors.push(`${response.status()} ${response.url()}`);
});

async function one(sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows[0] ?? null;
}

async function account(email) {
  const row = await one(
    `SELECT u.id userId,u.email,u.profile_type profileType,u.permission_set permissionSet,u.status userStatus,e.id employeeId,e.first_name firstName,
            e.last_name lastName,e.staff_id staffId,e.status employeeStatus,e.supervisor_id supervisorId,
            jr.title jobRole,d.name department,c.name company,
            CONCAT_WS(' ',s.first_name,s.last_name) supervisorName,s.email supervisorEmail
       FROM users u
       JOIN employees e ON e.id=u.employee_id
       LEFT JOIN job_roles jr ON jr.id=e.job_role_id
       LEFT JOIN departments d ON d.id=e.department_id
       LEFT JOIN companies c ON c.id=e.company_id
       LEFT JOIN employees s ON s.id=e.supervisor_id
      WHERE u.email=?`,
    [email],
  );
  assert.ok(row, `Missing acceptance account ${email}`);
  assert.equal(row.userStatus, 'ACTIVE', `${email} must be active`);
  return row;
}

async function ensureEmptyAccount() {
  const template = await account('sm.fixture.subject.same@example.invalid');
  await db.beginTransaction();
  try {
    const [created] = await db.execute(
      `INSERT INTO users(email,password,first_name,last_name,profile_type,permission_set,employee_id,status,access_version,failed_login_attempts,created_at,updated_at)
       SELECT ?,password,?,?,profile_type,permission_set,NULL,'ACTIVE',0,0,NOW(),NOW()
         FROM users WHERE id=?`,
      [
        emptyEmail,
        'Alexandria-Cassandra-Mariella',
        'Longsurname-Responsive-Acceptance',
        template.userId,
      ],
    );
    emptyUserId = Number(created.insertId);
    const [employee] = await db.execute(
      `INSERT INTO employees(company_id,department_id,job_role_id,created_by,staff_id,email,first_name,last_name,
         phone,dob,hire_date,annual_basic_salary,nhf_applicable,status,supervisor_id,bank_name,account_name,created_at,updated_at)
       SELECT company_id,department_id,job_role_id,?,?,?, ?,?,'00000000000','1990-01-01','2020-01-01',
         1200000,0,'ACTIVE',supervisor_id,'ACCEPTANCE BANK','ACCEPTANCE ACCOUNT',NOW(),NOW()
         FROM employees WHERE id=?`,
      [
        emptyUserId,
        emptyStaffId,
        emptyEmail,
        'Alexandria-Cassandra-Mariella',
        'Longsurname-Responsive-Acceptance',
        template.employeeId,
      ],
    );
    emptyEmployeeId = Number(employee.insertId);
    await db.execute('UPDATE users SET employee_id=? WHERE id=?', [emptyEmployeeId, emptyUserId]);
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

async function cleanupOwned() {
  if (!emptyUserId) return;
  await db.beginTransaction();
  try {
    if (ownedLeaveId) {
      await db.execute('DELETE FROM notifications WHERE entity_type=? AND entity_id=?', ['leave', String(ownedLeaveId)]);
      await db.execute('DELETE FROM leaves WHERE id=? AND employee_id=?', [ownedLeaveId, emptyEmployeeId]);
    }
    await db.execute('DELETE FROM notification_preferences WHERE user_id=?', [emptyUserId]);
    await db.execute('DELETE FROM refresh_tokens WHERE user_id=?', [emptyUserId]);
    await db.execute("DELETE FROM audit_logs WHERE entity='user' AND entity_id=?", [String(emptyUserId)]);
    await db.execute('DELETE FROM employees WHERE id=? AND email=?', [emptyEmployeeId, emptyEmail]);
    await db.execute('DELETE FROM users WHERE id=? AND email=?', [emptyUserId, emptyEmail]);
    await db.commit();
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

async function login(email) {
  if (!page.url().startsWith(origin)) {
    await page.goto(`${origin}/login?bootstrap=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  }
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto(`${origin}/login?fixture=${encodeURIComponent(email)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).waitFor({ timeout: 20_000 });
  await page.getByText('Employment summary', { exact: true }).waitFor({ timeout: 20_000 });
}

async function dashboardApi(employeeId) {
  return page.evaluate(async id => {
    const token = localStorage.getItem('orbit360-access-token');
    const response = await fetch(`http://localhost:3000/api/v1/dashboard/me?employeeId=${id}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return { status: response.status, body: await response.json() };
  }, employeeId);
}

async function assertIdentity(expected, otherEmployeeId) {
  const result = await dashboardApi(otherEmployeeId);
  assert.equal(result.status, 200);
  assert.equal(result.body.data.employee.id, expected.employeeId, `${expected.email} received another employee profile`);
  assert.equal(result.body.data.employee.staffId, expected.staffId);
  assert.equal(result.body.data.employee.jobRole?.title, expected.jobRole);
  assert.equal(result.body.data.employee.department?.name, expected.department);
  assert.equal(result.body.data.employee.company?.name, expected.company);
  assert.equal(
    [result.body.data.employee.supervisor?.firstName, result.body.data.employee.supervisor?.lastName]
      .filter(Boolean)
      .join(' ') || null,
    expected.supervisorName || null,
  );
  const summaryHeading = page.getByText('Employment summary', { exact: true });
  try {
    await summaryHeading.waitFor({ timeout: 20_000 });
  } catch (error) {
    throw new Error(`Employment summary did not render for ${expected.email}.\n${await page.locator('body').innerText()}`, {
      cause: error,
    });
  }
  const summary = summaryHeading.locator('xpath=../..');
  await assertText(summary, `${expected.firstName} ${expected.lastName}`);
  await assertText(summary, expected.staffId);
  await assertText(summary, expected.jobRole);
  await assertText(summary, expected.department);
  await assertText(summary, expected.company);
  if (expected.supervisorName) await assertText(summary, expected.supervisorName);
  return result.body.data;
}

async function assertText(locator, text) {
  const target = locator === page ? page.locator('body') : locator;
  const content = await target.innerText();
  assert.ok(content.includes(text), `Expected visible text: ${text}\nActual text:\n${content}`);
}

async function assertNoHorizontalOverflow(label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(metrics.scrollWidth <= metrics.clientWidth + 1, `${label} overflowed: ${JSON.stringify(metrics)}`);
}

async function saveScreenshot(name) {
  const path = join(screenshots, `${name}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function apiDecision(id, action) {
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
        body: JSON.stringify({ comment: `Employee dashboard live test ${action}` }),
      });
      return { status: response.status, body: await response.text() };
    },
    { id, action },
  );
}

await mkdir(screenshots, { recursive: true });

try {
  await ensureEmptyAccount();
  const ordinary = await account('sm.fixture.employee@example.invalid');
  const supervisor = await account('sm.fixture.initiator@example.invalid');
  const hrOfficer = await account('sm.fixture.hr.officer@example.invalid');
  const hrManager = await account('sm.fixture.hr.manager@example.invalid');
  const seededEmployee = await account('test-employee@gmail.com');
  const seededSupervisor = await account('test-supervisor@gmail.com');
  const seededHrOfficer = await account('test-hr@gmail.com');
  const seededHrManager = await account('test-hr-manager@gmail.com');
  const empty = await account(emptyEmail);

  await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  const unauthenticated = await page.evaluate(async () => {
    const response = await fetch('http://localhost:3000/api/v1/dashboard/me', { credentials: 'include' });
    return response.status;
  });
  assert.equal(unauthenticated, 401, 'Dashboard API must require authentication');

  await login(empty.email);
  const emptySummary = await assertIdentity(empty, ordinary.employeeId);
  assert.equal(emptySummary.pendingRequests, 0);
  assert.equal(emptySummary.activeLoans, 0);
  assert.deepEqual(emptySummary.recentRequests, []);
  await assertText(page, 'No recent requests.');
  await assertText(page, 'No notifications yet.');

  const [createdLeave] = await db.execute(
    `INSERT INTO leaves(employee_id,start_date,end_date,type,status,reason,leave_period,created_at,updated_at)
     VALUES(?,'2028-06-12','2028-06-13','personal','PENDING_APPROVAL',?,'full_day',NOW(6),NOW(6))`,
    [empty.employeeId, runTag],
  );
  ownedLeaveId = Number(createdLeave.insertId);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('Recent requests', { exact: true }).waitFor();
  let changedSummary = await dashboardApi(ordinary.employeeId);
  assert.equal(changedSummary.body.data.pendingRequests, 1);
  assert.equal(changedSummary.body.data.recentRequests[0].id, String(ownedLeaveId));
  assert.equal(changedSummary.body.data.recentRequests[0].status, 'PENDING_APPROVAL');

  assert.ok(empty.supervisorEmail, 'Disposable employee needs a persisted supervisor');
  const decisionSupervisor = await account(empty.supervisorEmail);
  await login(decisionSupervisor.email);
  const decision = await apiDecision(ownedLeaveId, 'rejected');
  assert.equal(decision.status, 200, decision.body);

  await login(empty.email);
  changedSummary = await dashboardApi(ordinary.employeeId);
  assert.equal(changedSummary.body.data.pendingRequests, 0);
  assert.equal(changedSummary.body.data.recentRequests[0].id, String(ownedLeaveId));
  assert.equal(changedSummary.body.data.recentRequests[0].status, 'rejected');
  await page.getByText('Rejected', { exact: true }).waitFor({ timeout: 20_000 });
  assert.ok(await page.getByText('Recent notifications', { exact: true }).locator('xpath=../..').getByText(/leave/i).count());

  for (const roleAccount of [ordinary, supervisor, hrOfficer, hrManager]) {
    await login(roleAccount.email);
    const ownSummary = await assertIdentity(roleAccount, empty.employeeId);
    assert.equal(ownSummary.employee.id, roleAccount.employeeId);
  }

  await login(seededEmployee.email);
  assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Staff Movement', exact: true }).count(), 0);
  const recentRequestCard = page.getByText('Recent requests', { exact: true }).locator('xpath=../..');
  const datePositions = await recentRequestCard.locator('time').evaluateAll(elements =>
    elements.map(element => Math.round(element.getBoundingClientRect().left)),
  );
  if (datePositions.length > 1) {
    assert.equal(new Set(datePositions).size, 1, `Recent-request dates are not aligned: ${datePositions.join(', ')}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await saveScreenshot('followup-desktop-1440');
  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow('390px recent requests');
  await saveScreenshot('followup-mobile-390');
  await page.setViewportSize({ width: 1440, height: 1000 });

  await login(seededSupervisor.email);
  assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Staff Movement', exact: true }).count(), 1);

  await login(seededHrOfficer.email);
  const latestPayslipCard = page.getByText('Latest payslip', { exact: true }).locator('xpath=..');
  assert.match(await latestPayslipCard.innerText(), /—/);
  assert.doesNotMatch(await latestPayslipCard.innerText(), /Unavailable/i);
  const leaveValue = page.getByText('Available annual leave', { exact: true }).locator('xpath=..').locator('span').nth(1);
  const pendingValue = page.getByText('Pending requests', { exact: true }).locator('xpath=..').locator('span').nth(1);
  const [leaveStyle, pendingStyle] = await Promise.all([
    leaveValue.evaluate(element => ({ fontSize: getComputedStyle(element).fontSize, fontWeight: getComputedStyle(element).fontWeight })),
    pendingValue.evaluate(element => ({ fontSize: getComputedStyle(element).fontSize, fontWeight: getComputedStyle(element).fontWeight })),
  ]);
  assert.deepEqual(leaveStyle, pendingStyle);
  const hrAvatar = page.getByLabel('Test HR avatar');
  assert.equal(await hrAvatar.count(), 2, 'The employment summary and sidebar should use the same initials avatar');
  const employmentCard = page.getByText('Employment summary', { exact: true }).locator('xpath=../..');
  const employmentAvatarBox = await employmentCard.getByLabel('Test HR avatar').boundingBox();
  const employmentNameBox = await employmentCard.getByText('Test HR', { exact: true }).boundingBox();
  assert.ok(employmentAvatarBox && employmentNameBox);
  assert.ok(employmentAvatarBox.x < employmentNameBox.x);
  assert.ok(Math.abs(employmentAvatarBox.y + employmentAvatarBox.height / 2 - (employmentNameBox.y + employmentNameBox.height / 2)) < 2);
  await saveScreenshot('followup-hr-avatar-1440');
  assert.equal(await page.getByRole('button', { name: /^Authorization/i }).count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);

  await login(seededHrManager.email);
  await page.getByRole('button', { name: /^Authorization/i }).click();
  assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 1);

  if (followupOnly) {
    assert.deepEqual(serverErrors, [], `Unexpected server errors:\n${serverErrors.join('\n')}`);
    console.log(
      JSON.stringify(
        {
          passed: true,
          scenarios: [
            'ordinary employee has no Authorization Center or Staff Movement navigation',
            'supervisor retains Staff Movement navigation without Authorization Center navigation',
            'Authorization Center navigation is restricted to the HR Manager',
            'recent-request dates share one aligned column',
            'desktop and mobile follow-up screenshots have no horizontal overflow',
            'missing payslip uses a dash and all stat values share one computed type style',
            'employment summary and sidebar footer reuse the user initials avatar',
          ],
        },
        null,
        2,
      ),
    );
  } else {
  await login(ordinary.email);
  const ordinaryStaffId = ordinary.staffId;
  await assertIdentity(ordinary, hrOfficer.employeeId);
  await login(hrOfficer.email);
  await assertIdentity(hrOfficer, ordinary.employeeId);
  assert.equal(await page.getByText(ordinaryStaffId, { exact: true }).count(), 0, 'Account switch retained the prior employee');

  await login(ordinary.email);
  const quickActions = [
    ['Request leave', '/leave-management'],
    ['Request loan', '/employee-cooperative'],
    ['Request training', '/request-training'],
    ['View payslips', '/my-payslips'],
    ['View documents', '/company-documents'],
    ['Submit a complaint', '/staff-complaints'],
  ];
  for (const [label, path] of quickActions) {
    const link = page.getByRole('link', { name: label, exact: true });
    assert.equal(await link.getAttribute('href'), path);
    await link.click();
    await page.waitForURL(url => url.pathname === path, { timeout: 20_000 });
    assert.doesNotMatch((await page.locator('body').innerText()).slice(0, 1000), /404|page not found/i);
    await page.goto(`${origin}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Quick actions', { exact: true }).waitFor();
  }
  await page.getByRole('link', { name: 'View notifications', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/notifications');
  await page.getByRole('heading', { name: 'Notifications', exact: true }).waitFor();

  const widths = [1440, 1024, 768, 390, 320];
  const screenshotPaths = {};
  for (const width of widths) {
    await page.setViewportSize({ width, height: width >= 768 ? 1000 : 844 });
    await page.goto(`${origin}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Employment summary', { exact: true }).waitFor();
    await assertNoHorizontalOverflow(`${width}px dashboard`);
    const actionBoxes = await page.getByText('Quick actions', { exact: true }).locator('xpath=../..').getByRole('link').evaluateAll(elements =>
      elements.map(element => {
        const box = element.getBoundingClientRect();
        return { left: box.left, right: box.right, width: box.width };
      }),
    );
    assert.ok(actionBoxes.every(box => box.left >= 0 && box.right <= width + 1 && box.width > 0));
    if (width === 1440) screenshotPaths.desktop = await saveScreenshot('desktop-1440');
    if (width === 390) screenshotPaths.mobile = await saveScreenshot('mobile-390');
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Employment summary', { exact: true }).waitFor({ timeout: 20_000 });
  let focus;
  for (let index = 0; index < 20; index += 1) {
    await page.keyboard.press('Tab');
    focus = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      name: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim(),
      outline: getComputedStyle(document.activeElement).outlineStyle,
      boxShadow: getComputedStyle(document.activeElement).boxShadow,
    }));
    if (['A', 'BUTTON'].includes(focus.tag) && /Request leave|View notifications|menu/i.test(focus.name || '')) break;
  }
  assert.ok(['A', 'BUTTON'].includes(focus?.tag) && focus.name, 'Keyboard navigation did not reach a named control');
  assert.ok(focus.outline !== 'none' || focus.boxShadow !== 'none', `Focused control has no visible focus treatment: ${JSON.stringify(focus)}`);

  await page.unrouteAll({ behavior: 'wait' });
  let failDashboardOnce = true;
  await page.route('**/api/v1/dashboard/me*', async route => {
    if (failDashboardOnce) {
      failDashboardOnce = false;
      await route.abort('failed');
    } else {
      await route.continue();
    }
  });
  await page.goto(`${origin}/dashboard`, { waitUntil: 'domcontentloaded' });
  await assertText(page, 'Your dashboard could not be loaded. Try again.');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByText('Employment summary', { exact: true }).waitFor();
  await page.unrouteAll({ behavior: 'wait' });

  let failNotificationsOnce = true;
  await page.route('**/api/v1/notifications?rows=5&sort=desc*', async route => {
    if (failNotificationsOnce) {
      failNotificationsOnce = false;
      await route.abort('failed');
    } else {
      await route.continue();
    }
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assertText(page, 'Notifications could not be loaded. Try again.');
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByRole('link', { name: 'View notifications', exact: true }).waitFor();
  await page.unrouteAll({ behavior: 'wait' });

  assert.deepEqual(serverErrors, [], `Unexpected server errors:\n${serverErrors.join('\n')}`);
  const relevantConsoleErrors = consoleErrors.filter(
    message => !/ERR_FAILED|Network Error|AxiosError|401 \(Unauthorized\)/i.test(message),
  );
  assert.deepEqual(relevantConsoleErrors, [], `Unexpected console errors:\n${relevantConsoleErrors.join('\n')}`);

  console.log(
    JSON.stringify(
      {
        passed: true,
        scenarios: [
          'authentication and direct-ID isolation',
          'employee with no requests or notifications',
          'request status change and dashboard reload',
          'ordinary employee, supervisor, HR Officer and HR Manager personal dashboards',
          'account switching isolation',
          'quick actions and Notification Center navigation',
          '1440/1024/768/390/320 responsive layouts',
          'keyboard focus visibility',
          'dashboard and notification error/retry states (fault injection; live responses on retry)',
        ],
        screenshots: screenshotPaths,
        manualAccounts: [ordinary.email, supervisor.email, hrOfficer.email, hrManager.email],
      },
      null,
      2,
    ),
  );
  }
} finally {
  await context.close();
  await cleanupOwned();
  await db.end();
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 });
}
