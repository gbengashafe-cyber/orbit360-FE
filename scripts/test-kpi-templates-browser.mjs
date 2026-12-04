import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromiumSandbox: true,
});
try {
  const page = await browser.newPage();
  page.on('pageerror',error=>console.error(error.message));
  await page.goto(origin + '/login');
  const api = await page.evaluate(() => window.RUNTIME_CONFIG?.API_URL);
  assert.ok(['http://localhost:3000', 'http://127.0.0.1:3000'].includes(new URL(api).origin));
  await page.locator('#email').fill('test-hr@gmail.com');
  await page.locator('#password').fill(process.env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.waitForURL('**/dashboard');

  await page.waitForFunction(() => Boolean(localStorage.getItem('orbit360-current-user')));

  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  async function role(id, grant) {
    await page.evaluate(
      ({ id, grant }) => {
        const key = 'orbit360-current-user',
          u = JSON.parse(localStorage.getItem(key));
        localStorage.setItem(
          key,
          JSON.stringify({ ...u, id, permissions: ['VIEW_KPI_KPI_TEMPLATES', grant], lastFetched: new Date() }),
        );
      },
      { id, grant },
    );
    await page.goto(origin + '/kpi/kpi-templates');
  }

  const find = async () => {
    await page.getByLabel('Search templates').fill('OPS-BROWSER');
    await click('View template');
  };
  await role('author', 'MANAGE_KPI_TEMPLATES');
  await click('View template');
  await click('Duplicate');
  await page.getByLabel('Template code', { exact: true }).fill('OPS-BROWSER');
  await page.getByRole('button', { name: 'Move down' }).first().click();
  await click('Preview equal weights');
  await page.getByText('Total KPI weight · 100%').waitFor();
  await click('Apply equal weights');
  await click('Preview scorecard');
  await click('Continue editing');
  await page.getByLabel('Weight (%)', { exact: true }).first().fill('49');
  await click('Submit for approval');
  await page.getByText(/total weight of exactly 100/).waitFor();
  await page.getByLabel('Weight (%)', { exact: true }).first().fill('50');
  await click('Submit for approval');
  await role('reviewer', 'APPROVE_KPI_TEMPLATES');
  await find();
  await click('Approve');
  await role('author', 'MANAGE_KPI_TEMPLATES');
  await find();
  await click('Activate');
  await role('assigner', 'MANAGE_KPI_ASSIGNMENTS');
  await find();
  await click('Assign template');
  await page.getByLabel('Employee', { exact: true }).selectOption('employee-demo-4');
  await page.getByLabel('Performance cycle', { exact: true }).selectOption('cycle-2026-q1');
  assert.ok(await page.getByLabel('Include mandatory KPI').isDisabled());
  await click('Confirm assignment');
  await page.getByText('Scorecard assigned to Ife Cole.').waitFor();
  await page.reload();
  await find();
  await page.getByRole('heading', { name: 'Ife Cole · assigned scorecard' }).waitFor();
  await page.evaluate(() => {
    const key = 'orbit360-current-user',
      u = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(
      key,
      JSON.stringify({
        ...u,
        employeeData: { ...u.employeeData, id: 'employee-demo-4' },
        permissions: ['VIEW_EMPLOYEE_MY_PERFORMANCE'],
        lastFetched: new Date(),
      }),
    );
  });
  await page.goto(origin + '/employee/my-performance');
  await page.getByRole('heading', { name: 'Operations service scorecard (copy)' }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(
    'Passed browser template builder, rounding preview, submission, approval, assignment, refresh and mobile employee scorecard.',
  );
} finally {
  await browser.close();
}
