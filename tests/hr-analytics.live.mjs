// HR Analytics acceptance against the real frontend, backend and local MySQL database.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendOrigin = 'http://localhost:3000';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/hr-analytics');
const profile = await mkdtemp(join(tmpdir(), 'orbit-hr-analytics-'));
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
  throw new Error('HR Analytics live acceptance requires local orbit360_dev');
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
const serverErrors = [];
const consoleErrors = [];
let alteredScope = null;
let removedPermission = null;
let alteredEmployee = null;
let alteredUser = null;

page.on('response', (response) => {
  if (response.status() >= 500) serverErrors.push(`${response.status()} ${response.url()}`);
});
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});

async function one(sql, values = []) {
  const [rows] = await db.execute(sql, values);
  return rows[0] ?? null;
}

async function rows(sql, values = []) {
  const [result] = await db.execute(sql, values);
  return result;
}

async function account(email) {
  const result = await one(
    `SELECT u.id userId,u.email,u.status userStatus,e.job_role_id jobRoleId,
            e.id employeeId,e.company_id companyId,e.department_id departmentId,e.status employeeStatus
       FROM users u LEFT JOIN employees e ON e.id=u.employee_id WHERE u.email=?`,
    [email],
  );
  assert.ok(result, `Missing acceptance account ${email}`);
  return result;
}

async function clearSession() {
  if (page.url().startsWith(origin)) {
    try {
      await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
      });
    } catch {
      // A protected route may already be redirecting; about:blank below still disposes that app instance.
    }
  }
  await page.goto('about:blank');
  await context.clearCookies();
  await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
}

async function login(email) {
  await clearSession();
  const result = await page.evaluate(
    async ({ backendOrigin, email, password }) => {
      const response = await fetch(`${backendOrigin}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json();
      if (response.ok) {
        localStorage.setItem('orbit360-access-token', body.data.accessToken);
        localStorage.setItem('orbit360-access-token-expires-at', String(body.data.expiresAt * 1000));
      }
      return { status: response.status, body };
    },
    { backendOrigin, email, password: env.TEST_PASSWORD },
  );
  assert.equal(result.status, 200, `Login failed for ${email}: ${JSON.stringify(result.body)}`);
  await page.goto(`${origin}/hr-dashboard`, { waitUntil: 'domcontentloaded' });
}

async function api(path, init = {}) {
  return page.evaluate(
    async ({ backendOrigin, path, init }) => {
      const token = localStorage.getItem('orbit360-access-token');
      const response = await fetch(`${backendOrigin}${path}`, {
        ...init,
        credentials: 'include',
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.headers ?? {}),
        },
      });
      const text = await response.text();
      let body = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = text;
      }
      return { status: response.status, body };
    },
    { backendOrigin, path, init },
  );
}

async function loginAttempt(email) {
  await clearSession();
  return page.evaluate(
    async ({ backendOrigin, email, password }) => {
      const response = await fetch(`${backendOrigin}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      return response.status;
    },
    { backendOrigin, email, password: env.TEST_PASSWORD },
  );
}

async function openAnalytics(expectedTitle = 'HR analytics') {
  await page.goto(`${origin}/hr-dashboard`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: expectedTitle, exact: true }).waitFor({ timeout: 20_000 });
}

function dashboardData(result) {
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return result.body.data;
}

async function expectedSnapshot(companyIds = null, departmentId = null) {
  const predicates = ["status IN ('ACTIVE','ON_LEAVE','SUSPENDED')"];
  const values = [];
  if (companyIds?.length) {
    predicates.push(`company_id IN (${companyIds.map(() => '?').join(',')})`);
    values.push(...companyIds);
  }
  if (departmentId) {
    predicates.push('department_id=?');
    values.push(departmentId);
  }
  return one(
    `SELECT COUNT(*) totalWorkforce,
            SUM(CASE WHEN status IN ('ACTIVE','ON_LEAVE') THEN 1 ELSE 0 END) activeEmployees,
            SUM(CASE WHEN status='SUSPENDED' THEN 1 ELSE 0 END) suspendedEmployees
       FROM employees WHERE ${predicates.join(' AND ')}`,
    values,
  );
}

function assertSnapshot(actual, expected) {
  assert.equal(actual.totalWorkforce, Number(expected.totalWorkforce));
  assert.equal(actual.activeEmployees, Number(expected.activeEmployees));
  assert.equal(actual.suspendedEmployees, Number(expected.suspendedEmployees));
}

function assertNoSensitiveCompensationFields(value) {
  const keys = [];
  const visit = (item) => {
    if (!item || typeof item !== 'object') return;
    for (const [key, child] of Object.entries(item)) {
      if (/salary|payroll|compensation/i.test(key)) keys.push(key);
      visit(child);
    }
  };
  visit(value);
  assert.deepEqual(keys, [], `Compensation fields leaked into analytics: ${keys.join(', ')}`);
}

async function assertNoHorizontalOverflow(label) {
  const metric = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(metric.scrollWidth <= metric.clientWidth + 1, `${label} overflowed: ${JSON.stringify(metric)}`);
}

async function saveScreenshot(name) {
  const path = join(screenshots, `${name}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

await mkdir(screenshots, { recursive: true });
const screenshotPaths = {};

try {
  const manager = await account('sm.fixture.hr.manager@example.invalid');
  const officer = await account('sm.fixture.hr.officer@example.invalid');
  const narrow = await account('sm.fixture.hr.narrow@example.invalid');
  const unscoped = await account('sm.fixture.hr.unscoped@example.invalid');
  const ordinary = await account('sm.fixture.employee@example.invalid');
  const fixtureCompanies = await rows(
    "SELECT id,name FROM companies WHERE name IN ('SM FIXTURE A','SM FIXTURE B') ORDER BY name",
  );
  assert.equal(fixtureCompanies.length, 2);
  const ownCompany = fixtureCompanies.find((company) => Number(company.id) === Number(narrow.companyId));
  const otherCompany = fixtureCompanies.find((company) => Number(company.id) !== Number(narrow.companyId));
  assert.ok(ownCompany && otherCompany);
  const ownDepartment = await one('SELECT id,name FROM departments WHERE company_id=? ORDER BY id LIMIT 1', [ownCompany.id]);
  const otherDepartment = await one('SELECT id,name FROM departments WHERE company_id=? ORDER BY id LIMIT 1', [otherCompany.id]);

  await clearSession();
  assert.equal((await api('/api/v1/hr-dashboard')).status, 401, 'HR analytics must require authentication');
  assert.equal((await api('/api/v1/departments')).status, 401, 'Department reads must require authentication');

  await login(ordinary.email);
  assert.equal((await api('/api/v1/hr-dashboard')).status, 403, 'An ordinary employee must not receive analytics');
  await openAnalytics('Access denied');

  await login(unscoped.email);
  assert.equal((await api('/api/v1/hr-dashboard')).status, 403, 'Permission without an active assignment must fail closed');
  await openAnalytics('Organizational access required');

  await login(narrow.email);
  let narrowResult = await api('/api/v1/hr-dashboard?from=2026-01-01&to=2026-12-06');
  let narrowData = dashboardData(narrowResult);
  assert.equal(narrowData.access.groupWide, false);
  assert.deepEqual(narrowData.access.companyIds.map(Number), [Number(ownCompany.id)]);
  assertSnapshot(narrowData.snapshot, await expectedSnapshot([Number(ownCompany.id)]));
  assert.equal(narrowData.effectiveFilters.companyId, Number(ownCompany.id));
  assert.equal(narrowData.period.newHires.state, 'available');
  assert.equal(narrowData.hiringTrend.state, 'available');
  assert.equal(narrowData.hiringTrend.scope, 'sbu');
  const expectedDepartmentOptions = await rows(
    `SELECT DISTINCT d.id,d.name
       FROM employees e JOIN departments d ON d.id=e.department_id
      WHERE e.company_id=? AND d.company_id=? AND e.status IN ('ACTIVE','ON_LEAVE','SUSPENDED')
      ORDER BY d.name`,
    [ownCompany.id, ownCompany.id],
  );
  assert.deepEqual(
    narrowData.filterOptions.departments.map((department) => Number(department.id)).sort((a, b) => a - b),
    expectedDepartmentOptions.map((department) => Number(department.id)).sort((a, b) => a - b),
  );
  assertNoSensitiveCompensationFields(narrowData);
  assert.equal(
    (await api(`/api/v1/hr-dashboard?companyId=${otherCompany.id}`)).status,
    403,
    'A manipulated SBU must be denied',
  );
  assert.equal(
    (await api(`/api/v1/hr-dashboard?companyId=${ownCompany.id}&departmentId=${otherDepartment.id}`)).status,
    403,
    'A department outside the selected SBU must be denied',
  );
  assert.equal((await api(`/api/v1/hr-dashboard?departmentId=${ownDepartment.id}`)).status, 200);
  const departmentData = dashboardData(
    await api(`/api/v1/hr-dashboard?companyId=${ownCompany.id}&departmentId=${ownDepartment.id}`),
  );
  assertSnapshot(departmentData.snapshot, await expectedSnapshot([Number(ownCompany.id)], Number(ownDepartment.id)));

  await openAnalytics();
  await page.getByText('Workforce summary', { exact: true }).waitFor({ timeout: 20_000 });
  assert.equal(await page.getByText('Hiring trend', { exact: true }).count(), 1);
  assert.equal(await page.getByText('No hiring activity', { exact: true }).count(), 1);
  assert.equal(await page.getByText('By SBU', { exact: true }).count(), 0);
  assert.equal(await page.getByLabel('Employee tenure values').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Clear date', exact: true }).count(), 0);
  await page.locator('#analytics-period').click();
  assert.equal(await page.getByRole('button', { name: 'Clear', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  const officerChartFocusTargets = await page
    .locator('[data-chart-visual] [tabindex]')
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.tabIndex >= 0)
        .map((element) => ({ tag: element.tagName, tabIndex: element.tabIndex, role: element.getAttribute('role') })),
    );
  assert.deepEqual(officerChartFocusTargets, [], 'Charts must not add keyboard focus targets');
  for (const hint of ['Includes suspended employees', 'Active and currently on leave', 'Employment suspension', 'Approved leave overlapping today']) {
    assert.equal(await page.getByText(hint, { exact: true }).count(), 0, `Summary hint remained visible: ${hint}`);
  }
  const summaryCards = page.locator('section[aria-labelledby="workforce-summary-title"] > div.grid > div');
  const cardBoxes = await summaryCards.evaluateAll((cards) =>
    cards.slice(0, 5).map((card) => {
      const box = card.getBoundingClientRect();
      return { top: Math.round(box.top), width: Math.round(box.width), height: Math.round(box.height) };
    }),
  );
  assert.equal(cardBoxes.length, 5);
  assert.ok(cardBoxes.slice(0, 4).every((box) => box.top === cardBoxes[0].top), JSON.stringify(cardBoxes));
  assert.ok(cardBoxes[4].top > cardBoxes[0].top, JSON.stringify(cardBoxes));
  assert.ok(cardBoxes.every((box) => box.width === cardBoxes[0].width && box.height === cardBoxes[0].height), JSON.stringify(cardBoxes));
  await page.getByRole('button', { name: 'Authorization', exact: true }).click();
  const authorizationLink = page.getByRole('link', { name: 'Authorization Center', exact: true });
  assert.equal(await authorizationLink.count(), 1);
  const employeePortalTrigger = await page.getByRole('button', { name: 'Employee portal', exact: true }).elementHandle();
  assert.ok(employeePortalTrigger);
  assert.equal(
    await authorizationLink.evaluate(
      (link, heading) => Boolean(link.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING),
      employeePortalTrigger,
    ),
    true,
    'Authorization Center must be positioned before, not inside, Employee Portal',
  );
  screenshotPaths.officer = await saveScreenshot('officer-desktop-1440');
  await page.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow('390px officer HR analytics');
  screenshotPaths.officerMobile = await saveScreenshot('officer-mobile-390');
  await page.setViewportSize({ width: 1440, height: 1000 });
  const operationsByLabel = new Map(narrowData.operations.map((item) => [item.label, item]));
  const operationsSection = page.locator('section[aria-labelledby="operations-title"]');
  const hiringTrendCard = page.getByText('Hiring trend', { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]');
  assert.equal(
    await operationsSection.evaluate(
      (operations, hiring) => Boolean(operations.compareDocumentPosition(hiring) & Node.DOCUMENT_POSITION_FOLLOWING),
      await hiringTrendCard.elementHandle(),
    ),
    true,
    'Operational backlogs must appear before analytical charts',
  );
  for (const [label, item] of operationsByLabel) {
    const card = operationsSection.getByText(label, { exact: true }).locator('xpath=ancestor::a[1]');
    assert.equal(await card.getAttribute('href'), item.href);
    assert.ok((await card.innerText()).includes(String(item.count)));
  }

  assert.equal(await page.locator('#analytics-sbu').isDisabled(), true);
  assert.match(await page.locator('#analytics-sbu').innerText(), new RegExp(ownCompany.name, 'i'));
  await page.locator('#analytics-department').click();
  await page.getByRole('option', { name: ownDepartment.name, exact: true }).click();
  await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
  await assertNoHorizontalOverflow('narrow desktop dashboard');

  await login(officer.email);
  assert.equal(
    (await api('/api/v1/hr-dashboard')).status,
    403,
    'An officer whose current SBU is not covered by the analytics assignment must fail closed',
  );

  await login(manager.email);
  const managerResult = await api('/api/v1/hr-dashboard?from=2026-01-01&to=2026-12-06');
  const managerData = dashboardData(managerResult);
  assert.equal(managerData.access.groupWide, true);
  assertSnapshot(managerData.snapshot, await expectedSnapshot());
  assert.equal(managerData.period.newHires.state, 'available');
  const expectedNewHires = await one(
    "SELECT COUNT(*) value FROM employees WHERE hire_date BETWEEN '2026-01-01' AND '2026-12-06' AND status NOT IN ('PENDING_APPROVAL','CANCELLED')",
  );
  assert.equal(managerData.period.newHires.value, Number(expectedNewHires.value));
  assert.equal(managerData.hiringTrend.state, 'available');
  assert.equal(managerData.hiringTrend.data.length, 12);
  assert.equal(
    managerData.hiringTrend.data.reduce((sum, point) => sum + point.value, 0),
    Number(expectedNewHires.value),
  );
  assertNoSensitiveCompensationFields(managerData);
  await openAnalytics();
  await page.getByText('Workforce summary', { exact: true }).waitFor({ timeout: 20_000 });
  assert.equal(await page.locator('#analytics-sbu').isDisabled(), false);
  assert.equal(await page.locator('#analytics-department').isDisabled(), true);
  assert.equal(
    await page.getByText('Select a specific SBU to filter departments because each department belongs to one SBU.', { exact: true }).count(),
    1,
  );
  assert.equal(await page.getByText('By SBU', { exact: true }).count(), 1);
  assert.equal(await page.getByLabel('Monthly new hire values').count(), 1);
  assert.equal(await page.getByLabel('Gender distribution values').count(), 1);
  assert.equal(await page.getByText(/Data completeness: Gender is not recorded for/).count(), 1);
  const managerChartFocusTargets = await page
    .locator('[data-chart-visual] [tabindex]')
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.tabIndex >= 0)
        .map((element) => ({ tag: element.tagName, tabIndex: element.tabIndex, role: element.getAttribute('role') })),
    );
  assert.deepEqual(managerChartFocusTargets, [], 'Charts must not add keyboard focus targets');
  const managerSbuResponse = page.waitForResponse((response) =>
    response.url().includes('/api/v1/hr-dashboard?') && response.url().includes(`companyId=${otherCompany.id}`),
  );
  await page.locator('#analytics-sbu').click();
  await page.getByRole('option', { name: otherCompany.name, exact: true }).click();
  assert.equal((await managerSbuResponse).status(), 200);
  await page.getByRole('button', { name: 'Reset filters', exact: true }).click();

  alteredEmployee = { id: narrow.employeeId, status: narrow.employeeStatus };
  await db.execute("UPDATE employees SET status='SUSPENDED' WHERE id=?", [narrow.employeeId]);
  await login(narrow.email);
  narrowResult = await api('/api/v1/hr-dashboard');
  assert.equal(
    narrowResult.status,
    200,
    `Employment suspension must not suspend the user account: ${JSON.stringify(narrowResult.body)}`,
  );
  narrowData = dashboardData(narrowResult);
  assertSnapshot(narrowData.snapshot, await expectedSnapshot([Number(ownCompany.id)]));
  await db.execute('UPDATE employees SET status=? WHERE id=?', [alteredEmployee.status, alteredEmployee.id]);
  alteredEmployee = null;

  alteredUser = { id: narrow.userId, status: narrow.userStatus };
  await db.execute("UPDATE users SET status='INACTIVE' WHERE id=?", [narrow.userId]);
  assert.notEqual(await loginAttempt(narrow.email), 200, 'An inactive user account must not establish a new session');
  await db.execute('UPDATE users SET status=? WHERE id=?', [alteredUser.status, alteredUser.id]);
  alteredUser = null;

  await login(narrow.email);
  alteredScope = await one(
    'SELECT id,active,revoked_by revokedBy FROM hr_organizational_scopes WHERE user_id=? AND company_id=? AND active=1',
    [narrow.userId, ownCompany.id],
  );
  assert.ok(alteredScope);
  await db.execute('UPDATE hr_organizational_scopes SET active=0 WHERE id=?', [alteredScope.id]);
  assert.equal((await api('/api/v1/hr-dashboard')).status, 403, 'Revoked assignment must take effect immediately');
  await db.execute('UPDATE hr_organizational_scopes SET active=?,revoked_by=? WHERE id=?', [alteredScope.active, alteredScope.revokedBy, alteredScope.id]);
  alteredScope = null;
  assert.equal((await api('/api/v1/hr-dashboard')).status, 200);

  removedPermission = await one(
    "SELECT id,job_role_id jobRoleId,permission,created_at createdAt,updated_at updatedAt FROM job_role_permissions WHERE job_role_id=? AND permission='VIEW_HR_ANALYTICS'",
    [narrow.jobRoleId],
  );
  assert.ok(removedPermission);
  await db.execute('DELETE FROM job_role_permissions WHERE id=?', [removedPermission.id]);
  assert.equal((await api('/api/v1/hr-dashboard')).status, 403, 'Revoked permission must take effect immediately');
  await db.execute(
    'INSERT INTO job_role_permissions(id,job_role_id,permission,created_at,updated_at) VALUES(?,?,?,?,?)',
    [removedPermission.id, removedPermission.jobRoleId, removedPermission.permission, removedPermission.createdAt, removedPermission.updatedAt],
  );
  removedPermission = null;
  assert.equal((await api('/api/v1/hr-dashboard')).status, 200);

  await login(manager.email);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width >= 768 ? 1000 : 844 });
    await openAnalytics();
    await page.getByText('Workforce summary', { exact: true }).waitFor({ timeout: 20_000 });
    await assertNoHorizontalOverflow(`${width}px HR analytics`);
    if (width === 1440) screenshotPaths.desktop = await saveScreenshot('desktop-1440');
    if (width === 390) screenshotPaths.mobile = await saveScreenshot('mobile-390');
  }

  await login(ordinary.email);
  await openAnalytics('Access denied');
  await login(narrow.email);
  await openAnalytics();
  await page.getByText('Workforce summary', { exact: true }).waitFor({ timeout: 20_000 });
  assert.equal(await page.getByText('Access denied', { exact: true }).count(), 0, 'Account switch retained prior authorization state');

  assert.deepEqual(serverErrors, [], `Unexpected server errors:\n${serverErrors.join('\n')}`);
  const relevantConsoleErrors = consoleErrors.filter(
    (message) => !/401 \(Unauthorized\)|403 \(Forbidden\)|400 \(Bad Request\)|No active HR organizational assignment|current SBU is not covered by an active analytics assignment|API call: \/v1\/hr-dashboard.*status code 403/i.test(message),
  );
  assert.deepEqual(relevantConsoleErrors, [], `Unexpected console errors:\n${relevantConsoleErrors.join('\n')}`);

  console.log(
    JSON.stringify(
      {
        passed: true,
        scenarios: [
          'unauthenticated, unauthorized and unscoped fail-closed access',
          'locked current-SBU officer, mismatched officer denial and group-wide manager role matrix',
          'manipulated SBU and department filter denial',
          'employee-backed department options and scoped/group hiring metrics reconciled to MySQL',
          'four-card wrapping, equal sizing, no card hints, tenure bars and role-specific SBU distribution',
          'Authorization Center outside the HR employee portal',
          'employment suspension remains distinct from user-account suspension',
          'assignment and permission revocation take immediate effect',
          'operational card counts and links render from live queues',
          'required reporting period, dependent department guidance, filter selection and reset',
          'operational hierarchy, zero-hiring empty state, data completeness and labelled chart summaries',
          'charts add no unintended keyboard focus targets',
          'account switching isolation',
          '1440/1024/768/390/320 responsive layouts',
          'no compensation fields in analytics responses',
        ],
        screenshots: screenshotPaths,
      },
      null,
      2,
    ),
  );
} finally {
  if (removedPermission) {
    await db.execute(
      'INSERT IGNORE INTO job_role_permissions(id,job_role_id,permission,created_at,updated_at) VALUES(?,?,?,?,?)',
      [removedPermission.id, removedPermission.jobRoleId, removedPermission.permission, removedPermission.createdAt, removedPermission.updatedAt],
    );
  }
  if (alteredScope) {
    await db.execute('UPDATE hr_organizational_scopes SET active=?,revoked_by=? WHERE id=?', [alteredScope.active, alteredScope.revokedBy, alteredScope.id]);
  }
  if (alteredEmployee) await db.execute('UPDATE employees SET status=? WHERE id=?', [alteredEmployee.status, alteredEmployee.id]);
  if (alteredUser) await db.execute('UPDATE users SET status=? WHERE id=?', [alteredUser.status, alteredUser.id]);
  await context.close();
  await db.end();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
