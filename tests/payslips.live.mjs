// Payslips against installed Edge, the real backend and local MySQL. Adds past payroll periods and approved changes for the
// test employee, then removes exactly those rows.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const output = resolve('test-results/payslips');
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');

const env = Object.fromEntries(
  (await readFile(join(backendRoot, '.env'), 'utf8'))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).replace(/^['"]|['"]$/g, '')]),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Payslip live verification requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  decimalNumbers: true,
});
const rows = async (sql, values = []) => (await db.query(sql, values))[0];
const NET = 'ROUND(gross_salary - pension_deduction - paye_deduction - nhf_deduction - IFNULL(loan_deduction, 0), 2)';
const money = (value) => Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthName = (period) => new Date(period).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });

const BATCH = 'payslip-live-';
const created = { requests: [] };
const employeeByEmail = async (email) =>
  (
    await rows(
      `SELECT e.*, d.name department, j.title job_role FROM users u JOIN employees e ON e.id = u.employee_id
       JOIN departments d ON d.id = e.department_id JOIN job_roles j ON j.id = e.job_role_id WHERE u.email = ?`,
      [email],
    )
  )[0];
const employee = await employeeByEmail('test-employee@gmail.com');
const officer = await employeeByEmail('test-hr@gmail.com');
const otherEmployee = await employeeByEmail('jojo@gmail.com');
const [olderRole] = await rows('SELECT id, title FROM job_roles WHERE id <> ? ORDER BY id LIMIT 1', [employee.job_role_id]);
const [olderDepartment] = await rows('SELECT id, name FROM departments WHERE name <> ? ORDER BY id LIMIT 1', [
  employee.department,
]);
const [{ id: actor }] = await rows("SELECT id FROM users WHERE email = 'test-hr-manager@gmail.com'");

async function cleanup() {
  await rows('DELETE FROM payrolls WHERE batch_id LIKE ? AND employee_id = ?', [`${BATCH}%`, employee.id]);
  await rows('DELETE FROM payroll_batches WHERE batch_id LIKE ?', [`${BATCH}%`]);
  if (created.requests.length) {
    await rows('DELETE FROM employee_drafts WHERE request_id IN (?)', [created.requests]);
    await rows('DELETE FROM employee_change_requests WHERE id IN (?)', [created.requests]);
  }
}

async function addPayroll(period, status = 'APPROVED') {
  const batch = BATCH + period;
  const stamp = `${period}-25 10:00:00`;
  await rows(
    `INSERT INTO payroll_batches (company_id, batch_id, pay_period, total_gross, total_net, record_count, status, created_by, created_at)
     VALUES (?, ?, ?, 110000, 90000, 1, ?, ?, ?)`,
    [employee.company_id, batch, period, status, actor, stamp],
  );
  await rows(
    `INSERT INTO payrolls (company_id, batch_id, pay_period, employee_id, gross_salary, basic_salary, housing_allowance, transport_allowance,
       leave_allowance, other_allowance, pension_deduction, nhf_deduction, rent_relief, loan_deduction, paye_deduction, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 110000, 80000, 15000, 10000, 0, 5000, 8400, 2000.25, 0, 1500.5, 7000, ?, ?, ?)`,
    [employee.company_id, batch, period, employee.id, status, stamp, stamp],
  );
}

async function addApprovedChange(reviewed, details) {
  const request = await rows(
    `INSERT INTO employee_change_requests (action_type, employee_id, requested_by, reviewed_by, status, created_at, reviewed_date)
     VALUES ('UPDATE', ?, ?, ?, 'APPROVED', ?, ?)`,
    [employee.id, actor, actor, reviewed, reviewed],
  );
  created.requests.push(request.insertId);
  const columns = (await rows('SHOW COLUMNS FROM employee_drafts')).map((column) => column.Field);
  const draft = Object.fromEntries(
    columns.filter((column) => column !== 'id' && column in employee).map((column) => [column, employee[column]]),
  );
  await rows('INSERT INTO employee_drafts SET ?', [
    { ...draft, ...details, previous_status: employee.status, request_id: request.insertId },
  ]);
}

const passed = [];
const errors = [];
const step = async (name, action) => {
  await action();
  passed.push(name);
  console.log(`PASS ${name}`);
};

const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-extensions', '--no-first-run'] });
async function login(email) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'en-US' });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => response.status() >= 500 && errors.push(`${response.status()} ${response.url()}`));
  await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { waitUntil: 'commit' });
  return page;
}
const main = (page) => page.locator('main');
const settle = (page) =>
  page.waitForFunction(() => {
    const element = document.querySelector('main');
    return /Payslip history/.test(element?.innerText) && !element.querySelector('[aria-busy=true]');
  });
const periodsShown = (page) => main(page).locator('li p:first-child').allInnerTexts();
async function openPayslip(page, period) {
  await main(page)
    .locator('li', { hasText: monthName(period) })
    .getByRole('button', { name: 'View Payslip' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  return dialog;
}
const textOf = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').replace(/:(?=\S)/g, ': ');
const closeDialog = async (page) => {
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
};
const assertDetails = (text, staffId, department, jobRole) => {
  for (const expected of [`Staff ID: ${staffId}`, `Department: ${department}`, `Job Role: ${jobRole}`])
    assert.ok(text.includes(expected), text);
};

try {
  const [{ leftovers }] = await rows('SELECT COUNT(*) leftovers FROM payrolls WHERE batch_id LIKE ?', [`${BATCH}%`]);
  assert.equal(leftovers, 0, 'Fixtures from an earlier run are still present');
  const periods = Array.from({ length: 12 }, (_, index) => `2025-${String(index + 1).padStart(2, '0')}`);
  for (const period of periods) await addPayroll(period);
  await addPayroll('2024-12', 'PENDING_APPROVAL');
  await addApprovedChange('2025-03-10 09:00:00', {
    staff_id: 'OLD-0001',
    department_id: olderDepartment.id,
    job_role_id: olderRole.id,
  });
  await addApprovedChange('2025-08-10 09:00:00', {});
  const approved = await rows(
    `SELECT *, ${NET} net FROM payrolls WHERE employee_id = ? AND status = 'APPROVED' ORDER BY pay_period DESC`,
    [employee.id],
  );
  assert.ok(approved.length > 10);
  await mkdir(output, { recursive: true });

  const page = await login('test-employee@gmail.com');
  let endpoint = '';
  page.on(
    'request',
    (request) => /\/employees\/\d+\/payrolls/.test(request.url()) && request.method() === 'GET' && (endpoint = request.url()),
  );

  await step('employee sees approved payslips from the API, with net pay matching MySQL', async () => {
    await page.goto(`${origin}/my-payslips`);
    await settle(page);
    const text = await textOf(main(page));
    assert.deepEqual(
      await periodsShown(page),
      approved.slice(0, 10).map((row) => monthName(row.pay_period)),
    );
    for (const row of approved.slice(0, 10)) assert.ok(text.includes(`Net Pay: ₦${money(row.net)}`), text);
    assert.ok(text.includes(`Showing 1–10 of ${approved.length}`), text);
  });

  await step('paging reaches older payslips and pending payroll stays hidden', async () => {
    await main(page).getByRole('button', { name: 'Next page' }).click();
    await settle(page);
    assert.deepEqual(
      await periodsShown(page),
      approved.slice(10).map((row) => monthName(row.pay_period)),
    );
    assert.ok(!(await textOf(main(page))).includes('December 2024'));
    assert.ok(await main(page).getByRole('button', { name: 'Next page' }).isDisabled());
  });

  await step('payslips show the staff details in force when payroll was generated', async () => {
    assertDetails(await textOf(await openPayslip(page, '2025-02')), 'Not recorded', 'Not recorded', 'Not recorded');
    await closeDialog(page);
    await main(page).getByRole('button', { name: 'Previous page' }).click();
    await settle(page);
    assertDetails(await textOf(await openPayslip(page, '2025-05')), 'OLD-0001', olderDepartment.name, olderRole.title);
    await closeDialog(page);
    assertDetails(await textOf(await openPayslip(page, '2025-10')), employee.staff_id, employee.department, employee.job_role);
    await closeDialog(page);
  });

  await step('every payslip amount matches MySQL and the listed deductions add up', async () => {
    const row = approved.find((item) => item.pay_period === '2025-05');
    const text = await textOf(await openPayslip(page, '2025-05'));
    const line = (label) => {
      const match = text.match(new RegExp(`${label}:\\s*([\\d,.]+)`));
      assert.ok(match, `${label} is missing: ${text}`);
      return Number(match[1].replaceAll(',', ''));
    };
    const labels = {
      'Basic Salary': 'basic_salary',
      'Housing Allowance': 'housing_allowance',
      'Transport Allowance': 'transport_allowance',
      'Leave Allowance': 'leave_allowance',
      'Other Allowances': 'other_allowance',
      'Gross Salary': 'gross_salary',
      'Rent Relief': 'rent_relief',
      'Pension \\(8%\\)': 'pension_deduction',
      'NHF \\(2.5%\\)': 'nhf_deduction',
      'Loan Repayment': 'loan_deduction',
      'PAYE Tax': 'paye_deduction',
    };
    for (const [label, column] of Object.entries(labels)) assert.equal(line(label), row[column], label);
    const listed = ['Pension \\(8%\\)', 'NHF \\(2.5%\\)', 'Loan Repayment', 'PAYE Tax'].reduce(
      (sum, label) => sum + line(label),
      0,
    );
    assert.equal(line('Total Deductions'), Math.round(listed * 100) / 100);
    assert.ok(text.includes(`NET PAY ₦ ${money(row.net)}`), text);
  });

  await step('printing outputs the whole payslip and nothing else', async () => {
    await page.evaluate(() => {
      window.print = () => {
        window.printCalls = (window.printCalls ?? 0) + 1;
      };
    });
    await page.getByRole('dialog').getByRole('button', { name: 'Print / Save as PDF' }).click();
    assert.equal(await page.evaluate(() => window.printCalls), 1);
    for (const [name, viewport] of [
      ['desktop', { width: 1440, height: 1000 }],
      ['mobile', { width: 390, height: 844 }],
    ]) {
      await page.setViewportSize(viewport);
      const pdf = await page.pdf({ path: join(output, `payslip-${name}.pdf`), format: 'A4' });
      assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, 1, `${name} page count`);
      await page.emulateMedia({ media: 'print' });
      const printed = await page.evaluate(() => {
        const dialog = document.querySelector('.print-dialog');
        return {
          others: [...document.body.children].filter((element) => element !== dialog && element.getClientRects().length).length,
          clipped: dialog.scrollHeight > dialog.clientHeight + 1,
          buttons: [...dialog.querySelectorAll('button')].filter((element) => element.getClientRects().length).length,
          text: dialog.innerText,
        };
      });
      await page.emulateMedia({ media: null });
      assert.deepEqual([printed.others, printed.clipped, printed.buttons], [0, false, 0], name);
      assert.ok(/NET PAY/.test(printed.text) && /OLD-0001/.test(printed.text));
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await closeDialog(page);
  });

  await step('employees cannot read another employee’s payslips', async () => {
    const status = (url) =>
      page.evaluate(async (target) => {
        const token = Object.values(localStorage)
          .map((value) => {
            try {
              return JSON.parse(value);
            } catch {
              return value;
            }
          })
          .find((value) => typeof value === 'string' && value.split('.').length === 3);
        return (await fetch(target, { headers: { Authorization: `Bearer ${token}` }, credentials: 'include' })).status;
      }, url);
    assert.equal(await status(endpoint), 200);
    assert.equal(await status(endpoint.replace(`/employees/${employee.id}/`, `/employees/${otherEmployee.id}/`)), 403);
  });

  await step('a failed page shows an error, then Try again loads that page', async () => {
    const outage = (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: '{"message":"Simulated outage"}',
        headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
      });
    await page.route('**/employees/*/payrolls*', outage);
    await main(page).getByRole('button', { name: 'Next page' }).click();
    await main(page).getByRole('alert').waitFor();
    assert.ok(!/No payslips found|Net Pay/.test(await textOf(main(page))));
    await page.unroute('**/employees/*/payrolls*', outage);
    errors.length = 0;
    await main(page).getByRole('button', { name: 'Try again' }).click();
    await main(page).getByText(`Showing 11–${approved.length} of ${approved.length}`).waitFor();
  });
  await page.context().close();

  const hr = await login('test-hr@gmail.com');
  await step('HR sees the same details and paging, and an employee without payroll is empty', async () => {
    await hr.goto(`${origin}/payslips`);
    await settle(hr);
    const choose = async (person) => {
      await main(hr).getByRole('combobox').click();
      await hr
        .getByRole('option', { name: `${person.first_name} ${person.last_name} - ${person.staff_id}`, exact: true })
        .click();
      await hr.waitForTimeout(150);
      await settle(hr);
    };
    await choose(employee);
    assertDetails(await textOf(await openPayslip(hr, '2025-05')), 'OLD-0001', olderDepartment.name, olderRole.title);
    await closeDialog(hr);
    await main(hr).getByRole('button', { name: 'Next page' }).click();
    await settle(hr);
    assert.deepEqual(
      await periodsShown(hr),
      approved.slice(10).map((row) => monthName(row.pay_period)),
    );
    await choose(officer);
    assert.ok(/No payslips found/.test(await textOf(main(hr))));
  });
  assert.deepEqual(errors, []);
  console.log(`${passed.length} scenario groups passed`);
} finally {
  await browser.close();
  await cleanup();
  const [{ left }] = await rows('SELECT COUNT(*) `left` FROM payrolls WHERE batch_id LIKE ?', [`${BATCH}%`]);
  console.log(`Fixtures left: ${left}`);
  await db.end();
}
