// Focused live acceptance for loan reviewer notification/queue scope consistency.
// Requires the disposable Staff Movement fixture set, real Vite/Express/MySQL, and installed Edge.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshots = resolve('test-results/loan-reviewer-scope');
process.env.BROWSER_BIN ||= 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const profiles = await Promise.all([
  mkdtemp(join(tmpdir(), 'orbit-loan-applicant-')),
  mkdtemp(join(tmpdir(), 'orbit-loan-reviewer-')),
]);
const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => { const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')]; }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Loan reviewer scope acceptance requires local orbit360_dev');
}
if (!env.TEST_PASSWORD || !process.env.BROWSER_BIN) throw new Error('TEST_PASSWORD and BROWSER_BIN are required');

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME, port: Number(env.DB_PORT), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
});
const contexts = await Promise.all(profiles.map((profile) => chromium.launchPersistentContext(profile, {
  executablePath: process.env.BROWSER_BIN,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
})));
const applicantPage = contexts[0].pages()[0] ?? await contexts[0].newPage();
const reviewerPage = contexts[1].pages()[0] ?? await contexts[1].newPage();
const created = { loanId: null, scopeIds: [], roleIds: [], employeeRoles: [] };
const browserFailures = [];
for (const page of [applicantPage, reviewerPage]) {
  page.on('pageerror', (error) => browserFailures.push(`pageerror:${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 500) browserFailures.push(`${response.status()}:${response.url()}`);
  });
}

await mkdir(screenshots, { recursive: true });
const one = async (sql, values = []) => (await db.execute(sql, values))[0][0] ?? null;
async function person(email) {
  const row = await one(
    `SELECT u.id userId,e.id employeeId,e.company_id companyId,e.department_id departmentId,e.job_role_id jobRoleId,
            CONCAT(e.first_name,' ',e.last_name) employeeName
       FROM users u JOIN employees e ON e.id=u.employee_id WHERE u.email=?`,
    [email],
  );
  assert.ok(row, `Missing disposable fixture account ${email}`);
  return row;
}
async function login(page, email) {
  await page.context().clearCookies();
  await page.goto(`${origin}/login?isolated=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  try {
    await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    if (!String(error?.message).includes('ERR_ABORTED')) throw error;
    await pause(250);
    await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  }
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
}
async function api(page, path, method = 'GET', body) {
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
async function waitRow(sql, values, label) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await one(sql, values);
    if (row) return row;
    await pause(100);
  }
  throw new Error(`Timed out waiting for ${label}`);
}
async function addRole(personRow, title, permissions) {
  const [result] = await db.execute(
    'INSERT INTO job_roles(title,department_id,is_active,created_at,updated_at) VALUES(?,?,1,NOW(),NOW())',
    [title, personRow.departmentId],
  );
  const roleId = Number(result.insertId);
  created.roleIds.push(roleId);
  created.employeeRoles.push([personRow.employeeId, personRow.jobRoleId]);
  for (const permission of permissions) {
    await db.execute('INSERT INTO job_role_permissions(job_role_id,permission,created_at,updated_at) VALUES(?,?,NOW(),NOW())', [roleId, permission]);
  }
  await db.execute('UPDATE employees SET job_role_id=? WHERE id=?', [roleId, personRow.employeeId]);
}
async function addScope(userId, companyId) {
  const [result] = await db.execute(
    `INSERT INTO hr_organizational_scopes(user_id,company_id,starts_on,ends_on,active,granted_by,revoked_by,created_at,updated_at)
     VALUES(?,?,CURDATE(),NULL,1,?,NULL,NOW(),NOW())`,
    [userId, companyId, userId],
  );
  created.scopeIds.push(Number(result.insertId));
}
async function cleanup() {
  if (created.loanId) {
    await db.execute('DELETE FROM notifications WHERE entity_type="loan" AND entity_id=?', [String(created.loanId)]);
    await db.execute('DELETE FROM audit_logs WHERE entity="Loan" AND entity_id=?', [String(created.loanId)]);
    await db.execute('DELETE FROM loans WHERE id=?', [created.loanId]);
  }
  for (const scopeId of created.scopeIds) await db.execute('DELETE FROM hr_organizational_scopes WHERE id=?', [scopeId]);
  for (const [employeeId, roleId] of created.employeeRoles) await db.execute('UPDATE employees SET job_role_id=? WHERE id=?', [roleId, employeeId]);
  if (created.roleIds.length) {
    await db.query('DELETE FROM job_role_permissions WHERE job_role_id IN (?)', [created.roleIds]);
    await db.query('DELETE FROM job_roles WHERE id IN (?)', [created.roleIds]);
  }
}

try {
  const tag = `Loan scope live ${Date.now()}`;
  const applicant = await person('sm.fixture.employee@example.invalid');
  const eligible = await person('sm.fixture.hr.narrow@example.invalid');
  const unrelated = await person('sm.fixture.receiver.cross@example.invalid');
  const approver = await person('sm.fixture.hr.manager@example.invalid');
  assert.notEqual(applicant.companyId, unrelated.companyId);

  await addRole(eligible, `${tag} reviewer A`, ['LIST_LOANS', 'MANAGE_LOANS']);
  await addRole(unrelated, `${tag} reviewer B`, ['LIST_LOANS', 'MANAGE_LOANS']);
  await addRole(approver, `${tag} approver A`, ['LIST_LOANS', 'APPROVE_LOANS']);
  await addScope(eligible.userId, applicant.companyId);
  await addScope(unrelated.userId, unrelated.companyId);
  await addScope(approver.userId, applicant.companyId);

  await login(applicantPage, 'sm.fixture.employee@example.invalid');
  await applicantPage.goto(`${origin}/employee-cooperative`);
  await applicantPage.getByText('Cooperative / thrift and loans', { exact: false }).first().waitFor();
  await applicantPage.getByRole('button', { name: 'Initiate new request' }).click();
  const requestDialog = applicantPage.getByRole('dialog');
  await requestDialog.getByRole('combobox').first().click();
  await applicantPage.getByRole('option', { name: 'Personal', exact: false }).click();
  await requestDialog.getByLabel('Loan Amount').fill('10000');
  await requestDialog.getByLabel('Tenure (Months)').fill('2');
  await requestDialog.getByLabel('Date Needed').fill(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  await requestDialog.getByLabel('Note (Optional)').fill(tag);
  await requestDialog.getByRole('button', { name: 'Create Loan' }).click();
  const loan = await waitRow('SELECT id,status FROM loans WHERE employee_id=? AND employee_note=?', [applicant.employeeId, tag], 'loan submission');
  created.loanId = Number(loan.id);

  await waitRow('SELECT id FROM notifications WHERE event_type="LOAN_REVIEW" AND entity_id=? AND recipient_user_id=?', [String(created.loanId), eligible.userId], 'eligible notification');
  assert.equal(await one('SELECT id FROM notifications WHERE event_type="LOAN_REVIEW" AND entity_id=? AND recipient_user_id=?', [String(created.loanId), unrelated.userId]), null);

  await login(reviewerPage, 'sm.fixture.receiver.cross@example.invalid');
  const unrelatedQueue = await api(reviewerPage, '/api/v1/loans?page=1&rows=100');
  assert.equal(unrelatedQueue.status, 200, unrelatedQueue.text);
  assert.equal(JSON.parse(unrelatedQueue.text).data.some(({ id }) => Number(id) === created.loanId), false);
  assert.equal((await api(reviewerPage, `/api/v1/loans/${created.loanId}`)).status, 403);
  assert.equal((await api(reviewerPage, `/api/v1/loans/${created.loanId}/reviews`, 'PATCH', { reviewerDecision: 'APPROVE', reviewerNote: tag })).status, 403);

  await login(reviewerPage, 'sm.fixture.hr.narrow@example.invalid');
  const eligibleQueue = await api(reviewerPage, '/api/v1/loans?page=1&rows=100');
  assert.ok(JSON.parse(eligibleQueue.text).data.some(({ id }) => Number(id) === created.loanId));
  await reviewerPage.goto(`${origin}/cooperative`);
  await reviewerPage.getByText('Cooperative / thrift and loans', { exact: false }).first().waitFor();
  const reviewRow = reviewerPage.locator('tbody tr').filter({ hasText: applicant.employeeName }).first();
  await reviewRow.getByRole('button', { name: 'View' }).click();
  const reviewDialog = reviewerPage.getByRole('dialog');
  await reviewDialog.getByRole('combobox', { name: 'Recommendation' }).click();
  await reviewerPage.getByRole('option', { name: 'Approve', exact: false }).click();
  await reviewDialog.getByLabel('Notes').fill(tag);
  await reviewDialog.getByRole('button', { name: 'Submit' }).click();
  await waitRow('SELECT id FROM loans WHERE id=? AND status="PENDING_APPROVAL"', [created.loanId], 'HR-reviewed loan');
  await waitRow('SELECT id FROM notifications WHERE event_type="LOAN_AUTHORIZATION" AND entity_id=? AND recipient_user_id=?', [String(created.loanId), approver.userId], 'approver notification');

  await login(reviewerPage, 'sm.fixture.hr.manager@example.invalid');
  const approvalQueue = await api(reviewerPage, '/api/v1/pending-authorization/loans?page=1&rows=100');
  assert.equal(approvalQueue.status, 200, approvalQueue.text);
  assert.ok(JSON.parse(approvalQueue.text).data.some(({ id }) => Number(id) === created.loanId));
  await reviewerPage.goto(`${origin}/authorization-center`);
  await reviewerPage.getByText('Authorization center', { exact: false }).first().waitFor();
  const approvalRow = reviewerPage.locator('tbody tr').filter({ hasText: applicant.employeeName.split(' ')[0] }).first();
  await approvalRow.getByRole('button', { name: 'View' }).click();
  await reviewerPage.getByRole('dialog').getByRole('button', { name: 'Authorize' }).click();
  await waitRow('SELECT id FROM loans WHERE id=? AND status="PENDING_DISBURSEMENT"', [created.loanId], 'authorized loan');
  await waitRow('SELECT id FROM notifications WHERE event_type="LOAN_APPROVED" AND entity_id=? AND recipient_user_id=?', [String(created.loanId), applicant.userId], 'employee outcome notification');

  await reviewerPage.screenshot({ path: join(screenshots, 'eligible-approver-complete.png'), fullPage: true });
  assert.deepEqual(browserFailures, []);
  console.log(JSON.stringify({ result: 'PASS', loanId: created.loanId, eligibleReviewer: eligible.userId, unrelatedReviewer: unrelated.userId, approver: approver.userId, screenshots }, null, 2));
} catch (error) {
  console.error('LOAN REVIEWER SCOPE LIVE FAILURE:', error?.stack || error);
  process.exitCode = 1;
} finally {
  await cleanup().catch((error) => console.warn('Loan scope cleanup failed:', error.message));
  await Promise.all(contexts.map((context) => context.close().catch(() => {})));
  await db.end().catch(() => {});
  for (const profile of profiles) {
    const expectedRoot = resolve(tmpdir()) + sep;
    const resolvedProfile = resolve(profile);
    if (resolvedProfile.startsWith(expectedRoot) && resolvedProfile.includes('orbit-loan-')) await rm(resolvedProfile, { recursive: true, force: true });
  }
}
