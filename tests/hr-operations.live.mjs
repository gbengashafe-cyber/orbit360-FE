// HR loans, payroll, Authorization Center, exit review and the shared tabs (B4), against installed Edge, the real backend
// and local MySQL. Loans, a payroll report and its file are really written, then removed. Payroll generation, authorization
// decisions and exit updates are intercepted, so no payroll, email or workflow record changes. Groups are independent and may
// run at the same time:
//   node tests/hr-operations.live.mjs loans payroll authorization exits layout
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');
const env = Object.fromEntries(
  (await readFile(join(backendRoot, '.env'), 'utf8'))
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)=(.*)$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value.trim().replace(/^['"]|['"]$/g, '')]),
);
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('This test writes records, so it only runs against the local orbit360_dev database');
}

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const OFFICER = 'test-hr@gmail.com';
const MANAGER = 'test-hr-manager@gmail.com';
const tag = `B4 live ${process.pid} ${Date.now()}`;
const crashes = [];
let failures = 0;

const step = async (name, action) => {
  try {
    await action();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${name}: ${error.message.split('\n').slice(0, 4).join(' | ')}`);
  }
};

async function signIn(browser, email, options = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, ...options })).newPage();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (error) => crashes.push(error.message));
  await page.goto(`${origin}/login`, { timeout: 40_000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { waitUntil: 'commit', timeout: 40_000 });
  return page;
}

const settled = (page) => page.waitForFunction(() => !document.querySelector('main [aria-busy=true]'));
const open = async (page, path) => {
  await page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: 40_000 });
  await page.locator('main h1').first().waitFor({ timeout: 30_000 });
  await settled(page);
};
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const dialog = (page) => page.getByRole('dialog').first();
const closed = (page) => page.getByRole('dialog').waitFor({ state: 'detached' });
const toast = (page, text) => page.locator('[data-sonner-toast]').filter({ hasText: text }).waitFor();
const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' };
const reply = (route, status, body) => route.fulfill({ status, headers, json: body });
const api = (path) => (url) => url.port === '3000' && url.pathname.endsWith(path);

async function expectError(page, field, text) {
  const message = page.locator(`#${field}-message`);
  await message.filter({ hasText: text }).waitFor();
  assert.equal(await message.getAttribute('role'), 'alert', `${field} has no alert`);
  assert.equal(await page.locator(`#${field}`).getAttribute('aria-invalid'), 'true', `${field} isn't marked invalid`);
  assert.equal(await page.locator(`#${field}`).getAttribute('aria-describedby'), `${field}-message`);
}
const expectFocus = (page, id) => page.waitForFunction((expected) => document.activeElement?.id === expected, id);
const choose = async (page, field, option) => {
  await page.locator(`#${field}`).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};
const downloadText = async (page, action) => {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  return { name: download.suggestedFilename(), text: await readFile(await download.path(), 'utf8') };
};

const authorizationLoan = {
  id: 987654,
  status: 'PENDING_APPROVAL',
  employee: { firstName: 'Ada', lastName: 'Fixture', staffId: 'FX-1', email: 'ada@example.invalid' },
  loanType: { name: 'Personal' },
  principalAmount: 120000,
  interestRate: 12,
  tenureMonths: 3,
  startDate: '2026-01-15',
  createdAt: '2026-01-02T09:00:00.000Z',
  reviewer: { firstName: 'Femi' },
  reviewerDecision: 'APPROVE',
};
const NINE_MODULES = {
  loans: 1, payrolls: 0, employees: 2, leaves: 0, 'job postings': 0, 'training requests': 3, exits: 0, complaints: 0, staffMovement: 1,
};
const exitRecord = {
  id: 987654, employeeId: 4, employeeName: 'Ada Fixture', employeeEmail: 'ada@example.invalid', employeeDepartment: 'Operations',
  position: 'Cashier', resignationDate: '2026-01-02', lastWorkingDate: '2026-02-02', noticePeriod: 31, status: 'submitted',
  hrApprovalStatus: 'pending', createdAt: '2026-01-02T09:00:00.000Z', handoverStatus: 'in_progress', overallExperienceRating: 4,
};
const page1 = (data) => ({ success: true, data, pagination: { total: data.length, page: 1, rows: 25, pages: 1 } });

async function mockAuthorizations(page) {
  await page.route(api('/pending-authorization/counts'), (route) => reply(route, 200, { data: { total: 7, breakdown: NINE_MODULES } }));
  await page.route(api('/pending-authorization/loans'), (route) => reply(route, 200, page1([authorizationLoan])));
}

const GROUPS = {
  async loans({ browser, db }) {
    // The HR Manager's own record: inside both reviewers' organizational scope, and not the officer who reviews it.
    const [[owner]] = await db.query('SELECT employee_id id FROM users WHERE email = ?', [MANAGER]);
    const [[type]] = await db.query("SELECT id, name FROM loan_types WHERE name = 'Personal'");
    const addLoan = (status) =>
      db.query(
        `INSERT INTO loans (employee_id, loan_type_id, principal_amount, interest_rate, tenure_months, start_date, employee_note, status, next_step, created_at, updated_at)
         VALUES (?, ?, 120000, 12, 3, '2026-01-15', ?, ?, 'PENDING_APPROVAL', '2027-01-01 08:00:00', NOW())`,
        [owner.id, type.id, tag, status],
      );
    const ids = [];
    // All created at the same moment, so paging depends on a stable order.
    for (let index = 0; index < 13; index += 1) {
      const [{ insertId }] = await addLoan(index === 12 ? 'PENDING_REVIEW' : 'ACTIVE');
      ids.push(insertId);
    }
    try {
      const page = await signIn(browser, OFFICER);
      const rows = page.locator('main tbody tr');

      await step('loans: every loan is reachable by paging, without repeats', async () => {
        const seen = [];
        page.on('response', async (response) => {
          if (/\/v1\/loans\?/.test(response.url()) && response.request().method() === 'GET') {
            seen.push(response.json().then(({ data, pagination }) => ({ ids: data.map(({ id }) => id), ...pagination })));
          }
        });
        await open(page, '/cooperative');
        await page.getByLabel('Rows per page').click();
        await page.getByRole('option', { name: '10', exact: true }).click();
        await page.waitForFunction(() => document.querySelectorAll('main tbody tr').length === 10);
        await page.getByLabel(/next page/i).click();
        await page.waitForFunction(() => {
          const count = document.querySelectorAll('main tbody tr').length;
          return count > 0 && count < 10;
        });
        const pages = (await Promise.all(seen)).filter((result) => result.rows === 10);
        const first = pages.find((result) => result.page === 1);
        const second = pages.find((result) => result.page === 2);
        assert.deepEqual([...first.ids, ...second.ids].slice(0, 13), [...ids].reverse());
        assert.equal(new Set([...first.ids, ...second.ids]).size, Math.min(first.total, 20));
      });

      await step('loans: the repayment schedule downloads with unchanged figures', async () => {
        await open(page, '/cooperative');
        await rows.nth(1).getByRole('button', { name: /^Actions for/ }).click();
        const { name, text } = await downloadText(page, () => page.getByRole('menuitem', { name: 'Download schedule' }).click());
        assert.match(name, /^Loan_Repayment_Schedule_.+\.csv$/);
        assert.match(text, /Loan Type: Personal/);
        // 120,000 at 12% over 3 months, as before this change (F10 records why the interest split disagrees with payroll).
        assert.deepEqual(text.split('\n').slice(-3), [
          '1,2026-01-15,41200.00,40000.00,1200.00,80000.00',
          '2,2026-02-15,41200.00,40400.00,800.00,39600.00',
          '3,2026-03-15,41200.00,40804.00,396.00,0.00',
        ]);
      });

      await step('loans: a request awaiting review has no schedule, and opens by keyboard', async () => {
        const menu = rows.first().getByRole('button', { name: /^Actions for/ });
        await menu.click();
        await page.getByRole('menuitem', { name: 'Review request' }).waitFor();
        assert.equal(await page.getByRole('menuitem', { name: 'Download schedule' }).count(), 0);
        await page.keyboard.press('Escape');
        await page.getByRole('menu').waitFor({ state: 'detached' });
        await rows.first().focus();
        await page.keyboard.press('Enter');
        await page.getByRole('dialog', { name: 'Review loan request' }).waitFor();
        await page.keyboard.press('Escape');
        await closed(page);
        await page.waitForFunction(() => document.activeElement === document.querySelector('main tbody tr'));
      });

      await step('loans: the review shows errors under its fields', async () => {
        await rows.first().click();
        const text = await dialog(page).innerText();
        assert.match(text, /15 Jan 2026 – 15 Apr 2026/);
        assert.ok(text.includes(tag), "the employee's note is missing");
        await button(dialog(page), 'Submit recommendation').click();
        await expectError(page, 'reviewerDecision', 'Select a recommendation');
        await expectFocus(page, 'reviewerDecision');
        await choose(page, 'reviewerDecision', 'Reject');
        await button(dialog(page), 'Submit recommendation').click();
        await expectError(page, 'reviewerNote', 'Add a note');
        await expectFocus(page, 'reviewerNote');
      });

      await step('loans: the review sheet and the list fit at tablet and mobile sizes', async () => {
        for (const [width, height] of [[768, 1024], [390, 844]]) {
          await page.setViewportSize({ width, height });
          const box = await button(dialog(page), 'Submit recommendation').boundingBox();
          assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, `off screen at ${width}px`);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `too wide at ${width}px`);
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-loan-review.png` });
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      });

      await step('loans: a failed review keeps the note, then a retry is saved', async () => {
        const refuse = (route) => reply(route, 500, { message: 'Try again later' });
        await page.route(/\/loans\/\d+\/reviews/, refuse);
        await page.locator('#reviewerNote').fill(tag);
        await button(dialog(page), 'Submit recommendation').click();
        await dialog(page).getByRole('alert').filter({ hasText: 'Try again later' }).waitFor();
        assert.equal(await page.locator('#reviewerNote').inputValue(), tag);
        await page.unroute(/\/loans\/\d+\/reviews/, refuse);
        await button(dialog(page), 'Submit recommendation').click();
        await toast(page, 'Loan recommendation submitted');
        await closed(page);
        const [[saved]] = await db.query('SELECT status, reviewer_decision decision, reviewer_note note FROM loans WHERE id = ?', [ids.at(-1)]);
        assert.deepEqual({ ...saved }, { status: 'PENDING_APPROVAL', decision: 'REJECT', note: tag });
      });
      await page.context().close();

      await step('loans: someone who cannot review sees details, not the review form', async () => {
        const [{ insertId }] = await addLoan('PENDING_REVIEW');
        ids.push(insertId);
        const manager = await signIn(browser, MANAGER);
        await open(manager, '/cooperative');
        await manager.locator('main tbody tr').first().click();
        await manager.getByRole('dialog', { name: 'Loan details' }).waitFor();
        assert.equal(await button(dialog(manager), 'Submit recommendation').count(), 0);
        await manager.context().close();
      });
    } finally {
      await db.query('DELETE FROM notifications WHERE entity_type = "loan" AND entity_id IN (?)', [ids.map(String)]);
      await db.query('DELETE FROM audit_logs WHERE entity = "Loan" AND entity_id IN (?)', [ids.map(String)]);
      await db.query('DELETE FROM loans WHERE id IN (?) AND employee_note = ?', [ids, tag]);
      const [[{ left }]] = await db.query('SELECT COUNT(*) `left` FROM loans WHERE employee_note = ?', [tag]);
      await step('loans: test records removed', async () => assert.equal(left, 0));
    }
  },

  async payroll({ browser, db }) {
    const [[uploader]] = await db.query('SELECT id FROM users WHERE email = ?', [OFFICER]);
    const [[before]] = await db.query('SELECT COUNT(*) total FROM payroll_reports');
    const csv = Buffer.from('Employee,Net\nAda,1000\n');
    const file = (name, buffer = csv) => ({ name, mimeType: 'text/csv', buffer });
    try {
      const page = await signIn(browser, OFFICER);
      const reports = page.locator('main table').last().locator('tbody tr');
      const openUpload = async () => {
        await button(page, 'Upload past report').click();
        await page.getByRole('dialog', { name: 'Upload past report' }).waitFor();
      };

      await step('payroll: one generate action, no coloured icons in the figures', async () => {
        await open(page, '/payroll');
        await button(page, 'Generate payroll').waitFor();
        assert.equal(await page.getByRole('button', { name: /generate/i }).count(), 1);
        assert.equal(await page.locator('main svg.lucide-users, main svg.lucide-receipt').count(), 0);
      });

      await step('payroll: the upload form checks every field and focuses the first error', async () => {
        await openUpload();
        await button(dialog(page), 'Upload report').click();
        await expectError(page, 'reportName', 'Enter a report name');
        await expectError(page, 'reportPeriod', 'Select the pay period');
        await expectError(page, 'reportFile', 'Choose the report file');
        await expectFocus(page, 'reportName');
        for (const [chosen, error] of [
          [file('report.pdf'), 'Choose an Excel or CSV file'],
          [file('report.csv', Buffer.alloc(0)), 'This file is empty'],
          [file('report.csv', Buffer.alloc(5 * 1024 * 1024 + 1)), 'larger than 5 MB'],
        ]) {
          await page.locator('#reportFile').setInputFiles(chosen);
          await expectError(page, 'reportFile', error);
        }
        await page.locator('#reportFile').setInputFiles(file(`${tag}.csv`)); // the corrected file clears the error
        await page.waitForFunction(() => !document.querySelector('#reportFile[aria-invalid]'));
      });

      await step('payroll: a refused upload keeps the form, then a retry stores the file', async () => {
        const refuse = (route) =>
          route.request().method() === 'POST' ? reply(route, 413, { message: 'File is too large.' }) : route.fallback();
        const uploads = api('/payrolls/uploads');
        await page.route(uploads, refuse);
        await page.locator('#reportName').fill(tag);
        await choose(page, 'reportPeriod', 'Dec 2025');
        await button(dialog(page), 'Upload report').click();
        await dialog(page).getByRole('alert').filter({ hasText: 'File is too large.' }).waitFor();
        assert.equal(await page.locator('#reportName').inputValue(), tag);
        await page.unroute(uploads, refuse);
        await button(dialog(page), 'Upload report').click();
        await toast(page, 'Payroll report uploaded');
        await closed(page);
        const [[saved]] = await db.query('SELECT pay_period, uploaded_by, file_name FROM payroll_reports WHERE name = ?', [tag]);
        assert.equal(saved.pay_period, '2025-12');
        assert.equal(saved.uploaded_by, uploader.id);
        await stat(join(backendRoot, 'payroll-reports', saved.file_name));
        await reports.first().filter({ hasText: 'Dec 2025' }).waitFor();
      });

      await step('payroll: the stored report downloads unchanged', async () => {
        await button(page, `Actions for ${tag}`).click();
        const { text } = await downloadText(page, () => page.getByRole('menuitem', { name: 'Download' }).click());
        assert.equal(text, csv.toString());
      });

      await step('payroll: deleting asks first, then removes the record and its file', async () => {
        const [[saved]] = await db.query('SELECT file_name FROM payroll_reports WHERE name = ?', [tag]);
        await button(page, `Actions for ${tag}`).click();
        await page.getByRole('menuitem', { name: 'Delete report…' }).click();
        await button(dialog(page), 'Keep report').click();
        await closed(page);
        await button(page, `Actions for ${tag}`).click();
        await page.getByRole('menuitem', { name: 'Delete report…' }).click();
        await button(dialog(page), 'Delete report').click();
        await toast(page, 'Payroll report deleted');
        const [left] = await db.query('SELECT id FROM payroll_reports WHERE name = ?', [tag]);
        assert.equal(left.length, 0);
        await assert.rejects(stat(join(backendRoot, 'payroll-reports', saved.file_name)));
      });

      await step('payroll: older uploaded reports are reachable', async () => {
        for (let index = 0; index < 11; index += 1) {
          await db.query(
            `INSERT INTO payroll_reports (name, file_name, pay_period, uploaded_by, created_at, updated_at) VALUES (?, ?, '2025-01', ?, '2027-01-01', NOW())`,
            [`${tag} #${index}`, `${tag}-${index}.csv`, uploader.id],
          );
        }
        await open(page, '/payroll');
        await page.getByText(`Showing 1–10 of ${before.total + 11}`).waitFor();
        const names = await reports.locator('td:first-child').allInnerTexts();
        await button(page, 'Next page').last().click();
        await page.getByText(/Showing 11–/).waitFor();
        await reports.first().filter({ hasText: `${tag} #0` }).waitFor();
        assert.ok(!names.includes(`${tag} #0`));
      });

      await step('payroll: the CSV includes every page of staff, with details from when payroll was generated', async () => {
        const record = (id) => ({
          id, payPeriod: '', status: 'APPROVED', grossSalary: 10, netSalary: 9, totalDeductions: 1,
          employee: { firstName: 'Staff', lastName: `No ${id}` },
          employeeAtPayroll: { staffId: `S${id}`, department: 'Credit, Risk', jobRole: 'Analyst' },
        });
        const periodUrl = /\/payrolls\/companies\/\d+\/periods\/([\d-]+)/;
        const serve = (route) => {
          const url = new URL(route.request().url());
          const number = Number(url.searchParams.get('page'));
          const size = Math.min(Number(url.searchParams.get('rows')), 250); // the API's own limit
          const payPeriod = url.pathname.match(periodUrl)[1];
          const all = Array.from({ length: 260 }, (_, index) => ({ ...record(index + 1), payPeriod }));
          return reply(route, 200, {
            data: all.slice((number - 1) * size, number * size),
            pagination: { total: 260, page: number, rows: size, pages: Math.ceil(260 / size) },
            meta: { totalGrossPay: 2600, totalNetPay: 2340 },
          });
        };
        await page.route(periodUrl, serve);
        await open(page, '/payroll');
        const { text } = await downloadText(page, () => button(page, 'Download report (CSV)').click());
        const lines = text.split('\n');
        assert.equal(lines.length, 261);
        assert.ok(lines.at(-1).startsWith('"Staff No 260","S260","Analyst","Credit, Risk",'));
        await page.unroute(periodUrl, serve);
      });

      await step('payroll: replacing approved payroll asks first and shows a refusal in the dialog', async () => {
        const posts = [];
        const batch = (route) => reply(route, 200, { data: { status: 'APPROVED' } });
        const post = (route) => {
          if (route.request().method() !== 'POST') return route.fallback();
          posts.push(route.request().url());
          return reply(route, 400, { message: 'Refused by the test' });
        };
        await page.route(/\/batches\/periods\//, batch);
        const payrolls = api('/v1/payrolls');
        await page.route(payrolls, post);
        await button(page, 'Generate payroll').click();
        await button(dialog(page), 'Regenerate payroll').waitFor();
        assert.equal(posts.length, 0, 'payroll was sent before the confirmation');
        await button(dialog(page), 'Regenerate payroll').click();
        await dialog(page).getByRole('alert').filter({ hasText: 'the approved payroll is unchanged' }).waitFor();
        assert.equal(posts.length, 1);
        await button(dialog(page), 'Keep approved payroll').click();
        await closed(page);
        await page.unroute(/\/batches\/periods\//, batch);
        await page.unroute(payrolls, post);
      });

      await step('payroll: periods are complete on the 31st of a month', async () => {
        await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
        await open(page, '/payroll');
        await page.locator('#payrollPeriod').click();
        assert.deepEqual(
          await page.getByRole('option').allInnerTexts(),
          'Dec Nov Oct Sep Aug Jul Jun May Apr Mar Feb Jan'.split(' ').map((month) => `${month} 2026`),
        );
      });
      await page.context().close();

      await step('payroll: someone who cannot manage payroll sees no manage actions', async () => {
        const manager = await signIn(browser, MANAGER);
        await open(manager, '/payroll');
        await button(manager, 'Download report (CSV)').waitFor();
        for (const name of ['Generate payroll', 'Upload past report']) assert.equal(await button(manager, name).count(), 0, name);
        await manager.context().close();
      });
    } finally {
      await db.query('DELETE FROM payroll_reports WHERE name LIKE ?', [`${tag}%`]);
      const [[after]] = await db.query('SELECT COUNT(*) total FROM payroll_reports');
      await step('payroll: test records removed', async () => assert.equal(after.total, before.total));
    }
  },

  async authorization({ browser }) {
    const page = await signIn(browser, MANAGER);
    await mockAuthorizations(page);
    const decisions = [];
    await page.route(/\/loans\/987654\/(approval|rejection)/, (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      decisions.push(route.request().url());
      return reply(route, 409, { message: 'Already decided' });
    });

    await step('authorization: rows open the request, and refresh is in the page header', async () => {
      await open(page, '/authorization-center');
      await page.getByRole('tab', { name: 'Training requests 3' }).waitFor();
      await button(page, 'Refresh requests').waitFor();
      const row = page.locator('main tbody tr').first();
      assert.match(await row.innerText(), /₦120,000\.00[\s\S]*02 Jan 2026/);
      await row.focus();
      await page.keyboard.press('Enter');
      await dialog(page).getByText('₦123,600.00').waitFor();
    });

    await step('authorization: rejecting needs a note, shown under the field', async () => {
      await button(dialog(page), 'Reject').click();
      await expectError(page, 'approverNote', 'Add a note');
      await expectFocus(page, 'approverNote');
      assert.equal(decisions.length, 0);
    });

    await step('authorization: a refused decision is explained in the dialog and keeps the note', async () => {
      await page.locator('#approverNote').fill('Not enough detail');
      await button(dialog(page), 'Reject').click();
      await dialog(page).getByRole('alert').filter({ hasText: 'Already decided' }).waitFor();
      assert.equal(await page.locator('#approverNote').inputValue(), 'Not enough detail');
      assert.match(decisions[0], /rejection$/);
    });
    await page.context().close();
  },

  async exits({ browser }) {
    const page = await signIn(browser, OFFICER);
    const writes = [];
    await page.route(
      (url) => url.port === '3000' && /\/v1\/exits(\/|$)/.test(url.pathname),
      (route) => {
        const request = route.request();
        if (request.method() === 'GET') return reply(route, 200, page1([exitRecord]));
        if (request.method() === 'OPTIONS') return route.fallback();
        writes.push([request.method(), new URL(request.url()).pathname.split('/v1')[1], request.postDataJSON()]);
        return reply(route, 200, { success: true, data: {} });
      },
    );

    await step('exits: the queue is a table and a row opens the request', async () => {
      await open(page, '/exit-approvals');
      const row = page.locator('main tbody tr').first();
      assert.match(await row.innerText(), /Ada Fixture[\s\S]*02 Feb 2026/);
      await row.click();
      await dialog(page).getByText('31 days').waitFor();
    });

    await step('exits: problems open the tab they are on and send nothing', async () => {
      await button(dialog(page), 'Submit').click();
      await dialog(page).getByRole('alert').filter({ hasText: 'All four departments must be cleared' }).waitFor();
      await expectFocus(page, 'clearance-itAdmin');
      await button(dialog(page), 'Reject').click();
      await expectError(page, 'rejectionReason', 'Enter the reason');
      await expectFocus(page, 'rejectionReason');
      assert.deepEqual(writes, []);
    });

    await step('exits: submitting sends the same clearance and approval requests as before', async () => {
      await dialog(page).getByRole('tab', { name: 'Clearance' }).click();
      for (const name of ['itAdmin', 'supervisor', 'finance', 'hr']) await page.locator(`#clearance-${name}`).click();
      await button(dialog(page), 'Submit').click();
      await toast(page, 'Exit review submitted');
      await closed(page);
      const cleared = { itAdminClearance: true, supervisorClearance: true, financeClearance: true, hrClearance: true };
      assert.equal(writes.length, 2);
      assert.deepEqual([writes[0][0], writes[0][2]], ['PUT', cleared]);
      assert.deepEqual([writes[1][0], writes[1][2]], ['POST', { comment: null }]);
    });
    await page.context().close();
  },

  // One sign-in per role; the sizes run on it in turn.
  async layout({ browser }) {
    const pages = [
      [OFFICER, ['/cooperative', '/payroll', '/employees', '/leave-approvals', '/complaint-management', '/exit-approvals', '/staff-movement']],
      [MANAGER, ['/authorization-center']],
    ];
    await Promise.all(
      pages.map(async ([email, paths]) => {
        const page = await signIn(browser, email);
        if (email === MANAGER) await mockAuthorizations(page);
        const measure = () =>
          page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            tabs: [...document.querySelectorAll('main [role=tablist]')].map((list) => ({
              rows: new Set([...list.children].map((tab) => Math.round(tab.getBoundingClientRect().top))).size,
              outside: Math.round(list.getBoundingClientRect().right - window.innerWidth),
            })),
          }));
        for (const [width, height] of [[1440, 1000], [768, 1024], [390, 844], [320, 700]]) {
          await page.setViewportSize({ width, height });
          for (const path of paths) {
            await step(`layout: ${path} at ${width}px`, async () => {
              await open(page, path);
              const { overflow, tabs } = await measure();
              assert.ok(overflow <= 0, `the page is ${overflow}px too wide`);
              for (const { rows, outside } of tabs) {
                assert.equal(rows, 1, 'the tabs wrap');
                assert.ok(outside <= 0, `the tabs are ${outside}px off screen`);
              }
              if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}${path.replace('/', '-')}.png`, fullPage: true });
            });
          }
        }
        if (email === OFFICER) {
          await step('layout: large payroll totals and the page title fit at 768px', async () => {
            await page.setViewportSize({ width: 768, height: 1024 });
            const totals = (route) => reply(route, 200, { ...page1([]), meta: { totalGrossPay: 173499999.99, totalNetPay: 150078495.82 } });
            await page.route(/\/payrolls\/companies\/\d+\/periods\//, totals);
            await open(page, '/payroll');
            const value = page.getByText('₦173,499,999.99', { exact: true });
            assert.ok(await value.evaluate((node) => node.scrollWidth <= node.clientWidth), 'the total spills out of its card');
            assert.ok((await page.locator('main h1').boundingBox()).height <= 40, 'the title is squeezed onto several lines');
            await page.unroute(/\/payrolls\/companies\/\d+\/periods\//, totals);
          });
        }
        await step(`navigation: Recruitment Approvals is ${email === MANAGER ? 'shown to HR Managers' : 'hidden from HR Officers'}`, async () => {
          await page.setViewportSize({ width: 1440, height: 1000 });
          await open(page, '/recruitment');
          await page.getByRole('link', { name: 'Recruitment', exact: true }).waitFor();
          assert.equal(await page.getByRole('link', { name: 'Recruitment Approvals' }).count(), email === MANAGER ? 1 : 0);
          await open(page, '/recruitment-approvals');
          await page.getByRole('heading', { name: email === MANAGER ? 'Recruitment approvals' : 'Access denied' }).waitFor();
        });
        if (email === OFFICER) {
          await step('layout: Staff Movement filters and row text line up', async () => {
            await open(page, '/staff-movement');
            const row = page.locator('main tbody tr').first();
            await row.waitFor();
            const search = await page.getByLabel('Search movements').boundingBox();
            const status = await page.getByRole('combobox', { name: 'Status' }).boundingBox();
            assert.ok(Math.abs(search.y - status.y) <= 1 && Math.abs(search.height - status.height) <= 1, 'the filters are not level');
            const tops = await row.locator('td').evaluateAll((cells) =>
              cells.slice(0, 5).map((cell) => {
                const range = document.createRange();
                range.selectNodeContents(cell);
                return range.getClientRects()[0].top;
              }),
            );
            assert.ok(Math.max(...tops) - Math.min(...tops) <= 2, `first lines start at ${tops}`);
            await page.getByRole('combobox', { name: 'Status' }).click();
            await page.getByRole('option', { name: /HR Officer authorization/i }).click();
            await row.waitFor();
          });
        }
        if (email === MANAGER) {
          await step('layout: the last of nine tabs is reached by keyboard and scrolls into view at 320px', async () => {
            await page.setViewportSize({ width: 320, height: 700 });
            await open(page, '/authorization-center');
            await page.getByRole('tab').first().focus();
            await page.keyboard.press('End');
            const last = page.getByRole('tab', { name: /Staff movement/ });
            await page.waitForFunction(() => document.activeElement?.textContent.startsWith('Staff movement'));
            const box = await last.boundingBox();
            assert.ok(box.x >= 0 && box.x + box.width <= 320, `the tab spans ${box.x}–${box.x + box.width}`);
          });
        } else {
          await step('layout: the upload form and review sheet fit at 390px', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await open(page, '/payroll');
            await button(page, 'Upload past report').click();
            await dialog(page).evaluate((node) => Promise.all(node.getAnimations().map((animation) => animation.finished)));
            const box = await button(dialog(page), 'Upload report').boundingBox();
            assert.ok(box.x + box.width <= 390 && box.y + box.height <= 844, `the submit button is off screen: ${JSON.stringify(box)}`);
            if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/390-upload-form.png` });
          });
        }
        await page.context().close();
      }),
    );
  },
};

const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  dateStrings: true,
});
let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true });
  const selected = process.argv.slice(2);
  for (const [name, run] of Object.entries(GROUPS)) {
    if (!selected.length || selected.includes(name)) await run({ browser, db }).catch((error) => {
      failures += 1;
      console.log(`FAIL ${name}: ${error.message.split('\n')[0]}`);
    });
  }
  await step('no page crashed', async () => assert.deepEqual(crashes, []));
} finally {
  await db.end();
  await browser?.close();
}
if (failures) process.exitCode = 1;
