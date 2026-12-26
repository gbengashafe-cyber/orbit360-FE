// Page states (B2): loading, success, empty, failed, offline and access denied must stay distinct, and a failed load must
// never read as "no records" or a zero total. Sign-in and success states use the real backend and MySQL; the other states
// are intercepted responses. Read-only. Run all groups, or some: node tests/page-states.live.mjs manager officer employee
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');
const password = (await readFile('../Orbit360-BE/.env', 'utf8')).match(/^TEST_PASSWORD=(.*)$/m)?.[1].trim().replace(/^['"]|['"]$/g, '');
if (!password) throw new Error('TEST_PASSWORD is required');

const SERVER_DETAIL = 'ER_ACCESS_DENIED sql detail';
const at = (path) => (url) => url.port === '3000' && url.pathname.endsWith(path);
const periods = (url) => url.port === '3000' && /\/payrolls\/companies\/\d+\/periods\//.test(url.pathname);
const ownExits = (url) => url.port === '3000' && /\/exits\/employee\/\d+$/.test(url.pathname);

// `list` is the request behind the main list; `empty` is the text of its genuine empty state. `separateTotals` marks totals
// from their own request, where zero can be real while the list fails (managerChecks covers those).
const GROUPS = {
  directory: {
    email: 'test-hr-manager@gmail.com',
    pages: [
      { path: '/employees', list: at('/employees/directory'), empty: 'No employees found' },
      { path: '/payroll', list: periods, empty: 'No payroll records for this period' },
      { path: '/complaint-management', list: at('/complaints'), empty: 'No complaints found' },
    ],
  },
  manager: {
    email: 'test-hr-manager@gmail.com',
    pages: [
      { path: '/cooperative', list: at('/v1/loans'), empty: 'No loans yet', separateTotals: true },
      { path: '/training-request-reviews', list: at('/training-requests'), empty: 'No training requests' },
      { path: '/authorization-center', list: at('/pending-authorization/counts'), empty: 'Nothing to authorize', emptyData: { total: 0, breakdown: {} } },
    ],
    extra: managerChecks,
  },
  officer: {
    email: 'test-hr@gmail.com',
    pages: [{ path: '/exit-approvals', list: at('/v1/exits'), empty: 'No pending approvals' }],
    extra: officerChecks,
  },
  employee: {
    email: 'test-employee@gmail.com',
    pages: [
      { path: '/employee-cooperative', list: at('/employees/loans'), empty: 'No loan requests yet' },
      { path: '/request-training', list: at('/employees/training-requests'), empty: 'No training requests yet' },
      { path: '/staff-complaints', list: at('/complaints/me'), empty: 'No complaints submitted' },
      { path: '/exit-management', list: ownExits, empty: 'No active exit request' },
    ],
    extra: employeeChecks,
  },
};

const headers = { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' };
const reply = (status, body) => (route) => route.fulfill({ status, headers, json: body });
const empty = (data = []) => reply(200, { success: true, data, pagination: { total: 0, page: 1, rows: 25, pages: 0 } });
const failed = reply(500, { success: false, message: SERVER_DETAIL, data: {} });
const denied = reply(403, { success: false, message: 'Forbidden', data: {} });

let failures = 0;
const step = async (name, action) => {
  try {
    await action();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL ${name}: ${error.message.split('\n')[0]}`);
  }
};

// Intercepts matching reads for the length of one check.
async function intercept(page, match, handler, action) {
  const only = (route) => (route.request().method() === 'GET' ? handler(route) : route.fallback());
  await page.route(match, only);
  try {
    await action(() => page.unroute(match, only));
  } finally {
    await page.unroute(match, only);
  }
}

const main = (page) => page.locator('main').last();
const alert = (page) => page.locator('main [role=alert]').first();
const text = async (page) => (await main(page).innerText()).replace(/\s+/g, ' ');
const loaded = (page) => page.waitForFunction(() => !document.querySelector('main [aria-busy=true]'));
const open = (page, path) => page.goto(origin + path, { waitUntil: 'domcontentloaded', timeout: 30_000 });

async function checkPage(page, { path, list, empty: emptyText, emptyData, separateTotals }) {
  await step(`${path} slow, then success`, async () => {
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await intercept(page, list, async (route) => { await gate; await route.continue().catch(() => {}); }, async () => {
      await open(page, path);
      await page.locator('main h1').first().waitFor();
      await page.locator('main [aria-busy=true]').first().waitFor();
      const shown = await text(page);
      assert.ok(!shown.includes(emptyText), 'the empty state shows while loading');
      assert.ok(!/₦0(\.00)?\b/.test(shown), 'a zero total shows while loading');
      release();
      await loaded(page);
      assert.equal(await page.locator('main [role=alert]').count(), 0);
    });
  });

  await step(`${path} empty`, () =>
    intercept(page, list, empty(emptyData), async () => {
      await open(page, path);
      await page.getByText(emptyText, { exact: true }).waitFor();
      assert.equal(await page.locator('main [role=alert]').count(), 0);
    }));

  await step(`${path} failed, then retried`, () =>
    intercept(page, list, failed, async (restore) => {
      await open(page, path);
      await alert(page).waitFor();
      await loaded(page);
      const shown = await text(page);
      assert.ok(!shown.includes(emptyText), 'a failure reads as empty');
      if (!separateTotals) assert.ok(!/₦0(\.00)?\b/.test(shown), 'a failure shows a zero total');
      assert.ok(!shown.includes(SERVER_DETAIL), 'the server detail is shown');
      assert.equal(await page.locator('[data-sonner-toast]').count(), 0, 'a load error also raised a toast');
      await restore();
      await alert(page).getByRole('button', { name: 'Try again' }).click();
      await alert(page).waitFor({ state: 'detached' });
      await loaded(page);
    }));

  await step(`${path} offline`, () =>
    intercept(page, list, (route) => route.abort('failed'), async () => {
      await open(page, path);
      await alert(page).getByText('Check your connection and try again.').waitFor();
    }));

  await step(`${path} access denied`, () =>
    intercept(page, list, denied, async () => {
      await open(page, path);
      await alert(page).getByText('Access denied', { exact: true }).waitFor();
      assert.equal(await alert(page).getByRole('button', { name: 'Try again' }).count(), 0);
      assert.ok(!(await text(page)).includes(emptyText));
    }));
}

async function managerChecks(page) {
  await step('/cooperative failed refresh clears the earlier rows; totals and list fail separately', async () => {
    await open(page, '/cooperative');
    await loaded(page);
    await intercept(page, at('/v1/loans'), failed, async () => {
      await page.getByRole('button', { name: 'Refresh loans' }).click();
      await alert(page).waitFor();
      assert.equal(await page.locator('main tbody tr').count(), 0);
    });
    await intercept(page, at('/loans/dashboard'), failed, async () => {
      await open(page, '/cooperative');
      await page.getByText("Couldn't load loan totals").waitFor();
      await loaded(page);
      assert.equal(await page.locator('main [role=alert]').count(), 1);
      assert.ok(!/₦0\b/.test(await text(page)));
    });
  });

  await step('/authorization-center a failed queue is not an empty queue', () =>
    intercept(page, at('/pending-authorization/counts'), reply(200, { data: { total: 1, breakdown: { loans: 1 } } }), () =>
      intercept(page, at('/pending-authorization/loans'), failed, async () => {
        await open(page, '/authorization-center');
        await alert(page).waitFor();
        assert.ok(!(await text(page)).includes('Nothing to authorize'));
      })));

  await step('/payroll failed SBU list and employee count are shown, not zero', async () => {
    await intercept(page, at('/companies'), failed, async () => {
      await open(page, '/payroll');
      await alert(page).waitFor();
      assert.ok(!/₦0/.test(await text(page)));
      assert.equal(await page.getByRole('button', { name: 'Generate payroll' }).isEnabled().catch(() => false), false);
    });
    await intercept(page, at('/employees/directory'), failed, async () => {
      await open(page, '/payroll');
      await page.getByRole('button', { name: /Couldn.t load/ }).waitFor();
    });
  });

  await step('a failed profile is not reported as access denied', () =>
    intercept(page, at('/auth/me'), failed, async () => {
      await page.evaluate(() => Object.keys(localStorage).filter((key) => /user/i.test(key)).forEach((key) => localStorage.removeItem(key)));
      for (const path of ['/complaint-management', '/hr-dashboard']) {
        await open(page, path);
        await page.getByText("Couldn't load your profile").waitFor();
        assert.equal(await page.getByText('Access denied', { exact: true }).count(), 0);
      }
    }));
}

async function officerChecks(page) {
  await step('/hr-dashboard loads, and a refused scope says organizational access is required', async () => {
    await open(page, '/hr-dashboard');
    await page.getByRole('heading', { name: 'HR analytics', exact: true }).waitFor();
    await intercept(page, at('/v1/hr-dashboard'), denied, async () => {
      await open(page, '/hr-dashboard');
      await page.getByRole('heading', { name: 'Organizational access required', exact: true }).waitFor();
    });
  });

  // No test account holds AUDIT_LIST_LEAVES, so the permission is added to the real profile and every reply is intercepted.
  await intercept(page, at('/auth/me'), async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.permissions = [...(body.data.permissions ?? []), 'AUDIT_LIST_LEAVES'];
    await route.fulfill({ response, json: body });
  }, async () => {
    const forgetProfile = () => page.evaluate(() => Object.keys(localStorage).filter((key) => /user/i.test(key)).forEach((key) => localStorage.removeItem(key)));
    for (const [state, handler, expected] of [
      ['empty', empty(), 'No leave requests found'],
      ['failed', failed, "Couldn't load this list"],
      ['denied', denied, 'Access denied'],
    ])
      await step(`/audit/leaves ${state}`, () =>
        intercept(page, at('/leaves/audit'), handler, async () => {
          await forgetProfile();
          await open(page, '/audit/leaves');
          await main(page).getByText(expected, { exact: true }).waitFor();
        }));
    await forgetProfile();
  });

  await step('/exit-approvals failed profile is an error, not access denied', () =>
    intercept(page, at('/auth/me'), failed, async () => {
      await open(page, '/exit-approvals');
      await alert(page).getByRole('button', { name: 'Try again' }).waitFor();
      assert.equal(await page.getByText('Access denied', { exact: true }).count(), 0);
    }));

  await step('/exit-approvals finds a pending request on a later page', () =>
    intercept(page, at('/v1/exits'), (route) => {
      const number = Number(new URL(route.request().url()).searchParams.get('page'));
      const exit = { id: number, employeeName: `Person ${number}`, status: number === 2 ? 'submitted' : 'approved', createdAt: '2026-12-01' };
      return reply(200, { data: [exit], pagination: { total: 2, page: number, pages: 2 } })(route);
    }, async () => {
      await open(page, '/exit-approvals');
      await page.getByText('Person 2').waitFor();
      assert.equal(await page.getByText('Person 1').count(), 0);
    }));
}

async function employeeChecks(page) {
  for (const path of ['/hr-dashboard', '/audit/leaves', '/complaint-management', '/exit-approvals'])
    await step(`${path} denied to an ordinary employee with the shared layout`, async () => {
      await open(page, path);
      await page.getByRole('heading', { name: 'Access denied', exact: true }).waitFor();
      await page.getByRole('link', { name: 'Go to dashboard' }).waitFor();
    });

  await step('/staff-movement a refused role uses the shared layout', () =>
    intercept(page, at('/staff-movement/requests/options'), reply(403, { message: 'Staff Movement access required' }), async () => {
      await open(page, '/staff-movement');
      await page.getByRole('heading', { name: 'Access denied', exact: true }).waitFor();
    }));

  await step('/exit-management a failed employee lookup never falls back to another ID', () =>
    intercept(page, at('/employees/me'), failed, async () => {
      const lookups = [];
      const record = (request) => ownExits(new URL(request.url())) && lookups.push(request.url());
      page.on('request', record);
      await open(page, '/exit-management');
      await alert(page).waitFor();
      page.off('request', record);
      assert.deepEqual(lookups, []);
      assert.equal(await page.getByRole('button', { name: 'Start exit request' }).count(), 0);
    }));

  await step('/exit-management an account without an employee record says so', () =>
    intercept(page, at('/employees/me'), reply(404, { message: 'No employee record found for user' }), async () => {
      await open(page, '/exit-management');
      await page.getByText('No employee record', { exact: true }).waitFor();
    }));

  await step('/exit-management a new request can\'t start while the records are unknown', () =>
    intercept(page, ownExits, failed, async () => {
      await open(page, '/exit-management');
      await alert(page).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Start exit request' }).count(), 0);
    }));

  await step('/employee-cooperative failed loan types are explained', () =>
    intercept(page, at('/loans/types'), failed, async () => {
      await open(page, '/employee-cooperative');
      await page.getByText(/Loan types couldn.t load/).waitFor();
      assert.ok(await page.getByRole('button', { name: 'New loan request' }).isDisabled());
    }));
}

const browser = await chromium.launch({ executablePath, headless: true });
try {
  const selected = process.argv.slice(2);
  for (const [name, group] of Object.entries(GROUPS)) {
    if (selected.length && !selected.includes(name)) continue;
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8_000);
    const crashes = [];
    page.on('pageerror', (error) => crashes.push(error.message));
    await page.goto(`${origin}/login`, { timeout: 40_000 });
    await page.locator('#email').fill(group.email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Log In', exact: true }).click();
    await page.waitForURL('**/dashboard', { waitUntil: 'commit', timeout: 40_000 });
    for (const target of group.pages) await checkPage(page, target);
    await group.extra?.(page);
    await step(`${name}: no page crashed`, async () => assert.deepEqual(crashes, []));
    await context.close();
  }
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;
