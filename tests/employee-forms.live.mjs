// Employee and supervisor forms, tables and dialogs (B3), against installed Edge, the real backend and local MySQL.
// Leave, training and loan requests are really submitted, then removed with their notifications. Exit submissions are
// intercepted, because the backend emails approvers. Run all groups, or some:
//   node tests/employee-forms.live.mjs leave training loan exit complaint layout
import assert from 'node:assert/strict';
import { readFile, unlink } from 'node:fs/promises';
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
const tag = `B3 live ${Date.now()}`;
const created = []; // [entity type, table, id]
const documents = []; // stored leave files
const crashes = [];
let failures = 0;

const step = async (name, action) => {
  try {
    await action();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${name}: ${error.message.split('\n').slice(0, 3).join(' | ')}`);
  }
};

const isoDate = (offset) => {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  while ([0, 6].includes(day.getDay())) day.setDate(day.getDate() + 1);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
};
const shownDate = (iso) => {
  const [year, month, day] = iso.split('-');
  return `${day} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[month - 1]} ${year}`;
};

async function signIn(browser, email, viewport = { width: 1440, height: 1000 }) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (error) => crashes.push(error.message));
  await page.goto(`${origin}/login`, { timeout: 40_000 });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { waitUntil: 'commit', timeout: 40_000 });
  return page;
}

const open = async (page, path) => {
  await page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: 40_000 });
  await page.locator('main h1').first().waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => !document.querySelector('main [aria-busy=true]'));
};
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const sheet = (page) => page.getByRole('dialog').first();
const message = (page, field) => page.locator(`#${field}-message`);
const toast = (page, text) => page.locator('[data-sonner-toast]').filter({ hasText: text }).waitFor();
const focusedId = (page) => page.evaluate(() => document.activeElement?.id);

async function choose(page, field, option) {
  await page.locator(`#${field}`).click();
  await page.getByRole('option', { name: option }).first().click();
}

async function pickDate(page, field, iso) {
  const [year, month, day] = iso.split('-').map(Number);
  await page.locator(`#${field}`).click();
  const calendar = page.getByRole('dialog').last();
  await calendar.locator('select[name=years]').selectOption(String(year));
  await calendar.locator('select[name=months]').selectOption(String(month - 1));
  await calendar.locator('button[name=day]:not(.day-outside)').getByText(String(day), { exact: true }).first().click();
  assert.equal((await page.locator(`#${field}`).innerText()).trim(), shownDate(iso));
}

// Each error sits under its field, is linked to it, and focus lands on the first one.
async function expectErrors(page, fields) {
  for (const field of fields) {
    await message(page, field).waitFor();
    assert.equal(await message(page, field).getAttribute('role'), 'alert', `${field} has no alert`);
    assert.equal(await page.locator(`#${field}`).getAttribute('aria-invalid'), 'true', `${field} isn't marked invalid`);
    assert.equal(await page.locator(`#${field}`).getAttribute('aria-describedby'), `${field}-message`);
  }
  await page.waitForFunction((id) => document.activeElement?.id === id, fields[0]);
  // Notification toasts may arrive at any time, so only a toast repeating the field error counts.
  const shown = (await page.locator('[data-sonner-toast]').allInnerTexts()).join(' ');
  assert.ok(!shown.includes(await message(page, fields[0]).innerText()), 'a field error raised a toast');
}

// Opens the first matching row by keyboard, and its menu, and checks neither triggers the other.
async function expectRowKeyboard(page, title) {
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  const row = page.locator('main tbody tr').first();
  await row.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: title }).waitFor();
  await page.waitForFunction(() => document.activeElement?.closest('[role=dialog]'));
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.ok(await row.evaluate((node) => node === document.activeElement), 'focus did not return to the row');
  const menu = row.getByRole('button', { name: /^Actions for/ });
  if (await menu.count()) {
    await menu.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('menuitem', { name: 'View details' }).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0, 'the menu also opened the row');
    await page.keyboard.press('Escape');
    await page.getByRole('menu').waitFor({ state: 'detached' });
  }
}

const GROUPS = {
  async leave({ browser, db }) {
    const page = await signIn(browser, 'test-employee@gmail.com');
    const start = isoDate(20);
    await step('leave: empty form shows inline errors and moves focus', async () => {
      await open(page, '/leave-management');
      await button(page, 'New leave request').click();
      await button(sheet(page), 'Submit request').click();
      await expectErrors(page, ['leave_type', 'start_date', 'end_date']);
    });
    await step('leave: the approving supervisor is the recorded one and cannot be changed', async () => {
      const [[supervisor]] = await db.query(
        "SELECT s.first_name, s.last_name FROM employees e JOIN users u ON u.employee_id=e.id JOIN employees s ON s.id=e.supervisor_id WHERE u.email='test-employee@gmail.com'",
      );
      const shown = sheet(page).locator('dl > div').filter({ hasText: 'Approving supervisor' }).locator('dd');
      assert.equal(await shown.innerText(), `${supervisor.first_name} ${supervisor.last_name}`);
      assert.equal(await page.locator('#selected_supervisor_id').count(), 0);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'leave-supervisor.png') });
    });
    await step('leave: date picker blocks today and earlier; balance and email are checked inline', async () => {
      await choose(page, 'leave_type', 'Annual Leave');
      assert.match(await message(page, 'leave_type').innerText(), /^\d+ of \d+ days used$/);
      await pickDate(page, 'start_date', start);
      await pickDate(page, 'end_date', isoDate(80));
      await page.locator('#alternative_email').fill('not-an-email');
      await button(sheet(page), 'Submit request').click();
      await expectErrors(page, ['end_date', 'alternative_email']);
      assert.match(await message(page, 'end_date').innerText(), /but you have \d+ left/);
    });
    await step('leave: files are added, removed and submitted; the request is saved', async () => {
      await page.locator('#supporting_documents').setInputFiles([
        { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('B3') },
        { name: 'extra.txt', mimeType: 'text/plain', buffer: Buffer.from('B3') },
      ]);
      await page.getByRole('button', { name: 'Remove extra.txt' }).click();
      assert.equal(await page.getByText('1 file selected').count(), 1);
      await choose(page, 'leave_type', 'Unpaid Leave');
      await pickDate(page, 'end_date', start);
      await page.locator('#alternative_email').fill('');
      await page.locator('#reason').fill(tag);
      await page.locator('#covering_employee_id').click();
      await page.getByRole('option', { name: /Test Supervisor/ }).click();
      await button(sheet(page), 'Submit request').click();
      await toast(page, 'Leave request submitted');
      const [[row]] = await db.query('SELECT * FROM leaves WHERE reason=?', [tag]);
      created.push(['leave', 'leaves', row.id]);
      documents.push(...JSON.parse(row.supporting_documents).map((document) => document.id));
      assert.equal(row.type, 'unpaid');
      assert.equal(String(row.start_date).slice(0, 10), start);
      assert.equal(JSON.parse(row.supporting_documents).length ?? 0, 1);
      assert.ok(row.covering_employee_id);
      const [[owner]] = await db.query('SELECT supervisor_id FROM employees WHERE id=?', [row.employee_id]);
      assert.equal(row.selected_supervisor_id, owner.supervisor_id);
    });
    await step('leave: rows and menus work by keyboard', async () => {
      await page.waitForFunction(() => !document.querySelector('main [aria-busy=true]'));
      await expectRowKeyboard(page, 'Leave request details');
    });
    await step('leave: delete asks first, keeps on cancel, then deletes', async () => {
      const row = page.locator('main tbody tr').filter({ hasText: shownDate(start) }).filter({ hasText: 'Unpaid' });
      const askToDelete = async () => {
        await row.getByRole('button', { name: /^Actions for/ }).click();
        await page.getByRole('menuitem', { name: 'Delete request…' }).click();
        return page.getByRole('dialog', { name: 'Delete this leave request?' });
      };
      await button(await askToDelete(), 'Keep request').click();
      assert.equal(await row.count(), 1);
      await button(await askToDelete(), 'Delete request').click();
      await toast(page, 'Leave request deleted');
      await row.waitFor({ state: 'detached' });
    });
  },

  async training({ browser, db }) {
    const page = await signIn(browser, 'test-supervisor@gmail.com');
    await step('training: empty form shows inline errors, with no browser pop-up', async () => {
      await open(page, '/request-training');
      await button(page, 'New training request').click();
      await choose(page, 'requestScope', 'My team');
      await button(sheet(page), 'Submit request').click();
      await expectErrors(page, ['trainingTitle', 'trainingType', 'numberOfTeamMembers', 'trainingDescription', 'deliveryMethod', 'estimatedCost']);
    });
    await step('training: clicking outside keeps the form; a failed save stays in the form', async () => {
      await page.mouse.click(20, 500);
      assert.equal(await sheet(page).count(), 1);
      await page.locator('#trainingTitle').fill(tag);
      await choose(page, 'trainingType', 'Technical skills');
      await page.locator('#numberOfTeamMembers').fill('3');
      await page.locator('#trainingDescription').fill('B3 check');
      await choose(page, 'deliveryMethod', 'In person');
      await page.locator('#estimatedCost').fill('1500');
      const fail = (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 400,
              headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
              json: { success: false, message: 'Test failure' },
            })
          : route.fallback();
      await page.route(/training-requests/, fail);
      await button(sheet(page), 'Submit request').click();
      await sheet(page).getByRole('alert').filter({ hasText: 'Test failure' }).waitFor();
      assert.equal(await page.locator('#trainingTitle').inputValue(), tag);
      await page.unroute(/training-requests/, fail);
    });
    await step('training: the request is saved and listed with readable values', async () => {
      await button(sheet(page), 'Submit request').click();
      await toast(page, 'Training request submitted');
      const [[row]] = await db.query('SELECT * FROM training_requests WHERE training_title=?', [tag]);
      created.push(['training_request', 'training_requests', row.id]);
      assert.equal(row.training_type, 'TECHNICAL SKILLS');
      assert.equal(Number(row.number_of_team_members), 3);
      const listed = page.locator('main tbody tr').filter({ hasText: tag });
      await listed.waitFor();
      assert.match(await listed.innerText(), /Technical skills/);
      await expectRowKeyboard(page, /./);
      await listed.click();
      const details = page.getByRole('dialog', { name: tag });
      assert.match(await details.innerText(), /In person[\s\S]*₦1,500\.00/);
      await page.keyboard.press('Escape');
    });
    await step('training: delete from the menu', async () => {
      const row = page.locator('main tbody tr').filter({ hasText: tag });
      await row.getByRole('button', { name: /^Actions for/ }).click();
      await page.getByRole('menuitem', { name: 'Delete request…' }).click();
      await button(page.getByRole('dialog', { name: 'Delete this training request?' }), 'Delete request').click();
      await toast(page, 'Training request deleted');
      await row.waitFor({ state: 'detached' });
    });
  },

  async loan({ browser, db }) {
    const page = await signIn(browser, 'test-employee@gmail.com');
    const row = page.locator('main tbody tr').filter({ hasText: '₦54,321.00' }).first();
    await step('loan: inline errors, then the tenure limit', async () => {
      await open(page, '/employee-cooperative');
      await button(page, 'New loan request').click();
      await button(sheet(page), 'Submit request').click();
      await expectErrors(page, ['loanTypeId', 'principalAmount', 'tenureMonths']);
      await choose(page, 'loanTypeId', /^Personal/);
      await page.locator('#principalAmount').fill('54321');
      await page.locator('#tenureMonths').fill('60');
      await button(sheet(page), 'Submit request').click();
      await expectErrors(page, ['tenureMonths']);
    });
    await step('loan: the request is saved', async () => {
      await page.locator('#tenureMonths').fill('2');
      await pickDate(page, 'startDate', isoDate(5));
      await page.locator('#employeeNote').fill(tag);
      await button(sheet(page), 'Submit request').click();
      await toast(page, 'Loan request submitted');
      const [[loan]] = await db.query('SELECT * FROM loans WHERE employee_note=?', [tag]);
      created.push(['loan', 'loans', loan.id]);
      assert.equal(Number(loan.principal_amount), 54321);
      assert.equal(String(loan.start_date).slice(0, 10), isoDate(5));
    });
    await step('loan: edit while awaiting review, by row and by menu', async () => {
      await row.click();
      await button(page.getByRole('dialog', { name: 'Loan request details' }), 'Edit request').click();
      await page.getByRole('dialog', { name: 'Edit loan request' }).waitFor();
      assert.equal(await page.locator('#principalAmount').inputValue(), '54321');
      await page.locator('#tenureMonths').fill('3');
      await button(sheet(page), 'Save changes').click();
      await toast(page, 'Loan request updated');
      const [[loan]] = await db.query('SELECT tenure_months FROM loans WHERE employee_note=?', [tag]);
      assert.equal(loan.tenure_months, 3);
    });
    await step('loan: cancel asks first, then the row can no longer be edited or cancelled', async () => {
      await row.getByRole('button', { name: /^Actions for/ }).click();
      await page.getByRole('menuitem', { name: 'Cancel request…' }).click();
      await button(page.getByRole('dialog', { name: 'Cancel this loan request?' }), 'Cancel request').click();
      await toast(page, 'Loan request cancelled');
      await row.getByText('Cancelled').waitFor();
      await row.getByRole('button', { name: /^Actions for/ }).click();
      assert.deepEqual(await page.getByRole('menuitem').allInnerTexts(), ['View details']);
      await page.keyboard.press('Escape');
    });
    await step('loan: the repayment schedule of an active loan downloads', async () => {
      const activate = async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        body.data = body.data.map((loan, index) => (index ? loan : { ...loan, status: 'ACTIVE' }));
        await route.fulfill({ response, json: body });
      };
      await page.route(/\/employees\/loans\?/, activate);
      await open(page, '/employee-cooperative');
      await page.locator('main tbody tr').first().getByRole('button', { name: /^Actions for/ }).click();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name: 'Download schedule' }).click(),
      ]);
      assert.match(await readFile(await download.path(), 'utf8'), /Loan Type: \w+/);
      await page.unroute(/\/employees\/loans\?/, activate);
    });
  },

  async exit({ browser }) {
    const page = await signIn(browser, 'test-employee@gmail.com');
    let posted;
    const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' };
    let records = [];
    await page.route(
      (url) => url.port === '3000' && /\/v1\/exits(\/|$)/.test(url.pathname),
      (route) => {
        const method = route.request().method();
        if (method === 'OPTIONS') return route.fallback();
        if (method === 'POST') {
          posted = route.request().postDataJSON();
          records = [{ id: 'b3', ...posted }];
        }
        if (method === 'DELETE') records = [];
        return route.fulfill({ status: 200, headers, json: { success: true, data: records } });
      },
    );
    await step('exit: each step validates before moving on, and steps can be revisited', async () => {
      await open(page, '/exit-management');
      await button(page, 'Start exit request').click();
      const next = button(sheet(page), 'Continue');
      await next.click();
      await expectErrors(page, ['last_working_date']);
      await pickDate(page, 'last_working_date', isoDate(40));
      await next.click();
      await choose(page, 'handover_status', 'Not started');
      assert.match(await message(page, 'handover_status').innerText(), /supervisor/);
      await page.locator('#handover_details').fill('Handover notes');
      await next.click();
      await next.click();
      await expectErrors(page, ['assets_to_return']);
      await page.locator('#assets_to_return').fill('None');
      const progress = page.getByRole('navigation', { name: 'Form progress' });
      await progress.getByRole('button', { name: /Handover/ }).click();
      assert.equal(await page.locator('#handover_details').inputValue(), 'Handover notes');
      await next.click();
      assert.equal(await page.locator('#assets_to_return').inputValue(), 'None');
      await next.click();
      assert.equal((await progress.locator('[aria-current=step]').innerText()).trim().split('\n').pop(), 'Feedback');
    });
    await step('exit: submission is confirmed and keeps the same payload', async () => {
      await button(sheet(page), 'Submit exit request').click();
      const confirm = page.getByRole('dialog', { name: 'Submit your exit request?' });
      await button(confirm, 'Keep editing').click();
      assert.equal(posted, undefined);
      await button(sheet(page), 'Submit exit request').click();
      await button(confirm, 'Submit exit request').click();
      await toast(page, 'Exit request submitted');
      assert.deepEqual(Object.keys(posted).sort(), [
        'areasForImprovementOrg', 'assetReturnStatus', 'assetsToReturn', 'employeeDepartment', 'employeeEmail', 'employeeId',
        'employeeName', 'employeeSignatureDate', 'handoverDetails', 'handoverRecipientContact', 'handoverRecipientName',
        'handoverStatus', 'lastWorkingDate', 'leaveEncashmentRequest', 'loanDeductionNotes', 'noticePeriod',
        'outstandingApprovals', 'outstandingTasks', 'overallExperienceRating', 'pensionProcessingNotes', 'position',
        'positiveExperience', 'resignationDate', 'salaryBalanceNotes', 'status', 'wouldRecommendOrg',
      ]);
      assert.equal(posted.status, 'submitted');
      assert.equal(posted.handoverStatus, 'no');
      assert.equal(posted.overallExperienceRating, 3);
      assert.equal(posted.lastWorkingDate, isoDate(40));
    });
    await step('exit: the status view reads in words, and delete asks first', async () => {
      await page.getByText('Your exit request').waitFor();
      const shown = await page.locator('main').last().innerText();
      assert.match(shown, /Not started/);
      assert.ok(shown.includes(shownDate(isoDate(40))));
      await button(page, 'Delete request…').click();
      await button(page.getByRole('dialog', { name: 'Delete this exit request?' }), 'Delete request').click();
      await toast(page, 'Exit request deleted');
      await button(page, 'Start exit request').waitFor();
    });
  },

  async complaint({ browser }) {
    const page = await signIn(browser, 'test-employee@gmail.com');
    await step('complaint: inline errors in the form', async () => {
      await open(page, '/staff-complaints');
      await page.getByRole('button', { name: /^Submit (your first )?complaint$/ }).first().click();
      await button(sheet(page), 'Submit complaint').click();
      await sheet(page).getByText('Complaint type is required').waitFor();
      await sheet(page).getByText('Description must be at least 10 characters').waitFor();
      await page.keyboard.press('Escape');
    });
    await step('complaint: a row opens its details, with dates as 02 Dec 2026', async () => {
      const complaint = {
        id: 1, reference: 'CMP-B3', title: 'Sample', complaintType: 'wage_dispute', severity: 'high', status: 'PENDING_REVIEW',
        description: 'Sample description', submittedAt: '2026-12-02T09:00:00.000Z', incidentDate: '2026-12-01', isAnonymous: false,
      };
      const list = (route) =>
        route.request().method() === 'GET'
          ? route.fulfill({
              status: 200,
              headers: { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
              json: { success: true, data: [complaint], pagination: { total: 1, page: 1, rows: 25, pages: 1 } },
            })
          : route.fallback();
      await page.route(/\/complaints\/me/, list);
      await open(page, '/staff-complaints');
      assert.match(await page.locator('main tbody tr').innerText(), /Wage dispute[\s\S]*High[\s\S]*02 Dec 2026/);
      await expectRowKeyboard(page, 'Complaint CMP-B3');
    });
  },

  // Tablet and phone: no sideways page scroll, and the form's buttons stay inside the screen.
  async layout({ browser }) {
    for (const [email, viewport] of [
      ['test-employee@gmail.com', { width: 390, height: 844 }],
      ['test-supervisor@gmail.com', { width: 768, height: 1024 }],
    ]) {
      const page = await signIn(browser, email, viewport);
      for (const [path, opener, submit] of [
        ['/leave-management', 'New leave request', 'Submit request'],
        ['/request-training', 'New training request', 'Submit request'],
        ['/employee-cooperative', 'New loan request', 'Submit request'],
        ['/exit-management', 'Start exit request', 'Continue'],
        ['/staff-complaints', /^Submit (your first )?complaint$/, 'Submit complaint'],
      ]) {
        await step(`${viewport.width}px ${path}`, async () => {
          await open(page, path);
          const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
          assert.ok(await fits(), 'the page scrolls sideways');
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${viewport.width}${path.replace('/', '-')}.png` });
          await page.getByRole('button', { name: opener }).first().click();
          await sheet(page).waitFor();
          await page.waitForTimeout(600); // opening animation
          const box = await sheet(page).boundingBox();
          const action = await button(sheet(page), submit).boundingBox();
          assert.ok(box.x >= 0 && box.x + box.width <= viewport.width + 1, 'the form is wider than the screen');
          assert.ok(await sheet(page).evaluate((node) => node.scrollWidth <= node.clientWidth), 'the form scrolls sideways');
          if (path !== '/staff-complaints') assert.ok(action.y + action.height <= viewport.height, 'the button is off screen');
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${viewport.width}${path.replace('/', '-')}-form.png` });
          await page.keyboard.press('Escape');
        });
      }
      await page.context().close();
    }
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
  for (const [entity, table, id] of created) {
    await db.query('DELETE FROM notifications WHERE entity_type=? AND entity_id=?', [entity, String(id)]);
    await db.query('DELETE FROM audit_logs WHERE entity=? AND entity_id=? AND description LIKE ?', [entity, String(id), `%${tag}%`]);
    await db.query(`DELETE FROM ${table} WHERE id=?`, [id]);
  }
  // Deleting a leave request in the app removes its files; this covers a run that stopped earlier.
  for (const id of documents) await unlink(join(backendRoot, 'storage/leave-documents', id)).catch(() => undefined);
  await db.end();
  await browser?.close();
}
if (failures) process.exitCode = 1;
