import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromiumSandbox: true,
});
try {
  const page = await browser.newPage();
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
          JSON.stringify({ ...u, id, permissions: ['VIEW_KPI_KPI_LIBRARY', grant], lastFetched: new Date() }),
        );
      },
      { id, grant },
    );
    await page.goto(origin + '/kpi/kpi-library');
  }
  const find = async (term) => {
    await page.getByLabel('Search KPIs').fill(term);
    await click('View');
  };
  await role('author', 'MANAGE_KPI_LIBRARY');
  await click('Next page');
  await click('Previous page');
  await click('KPI code');
  await page.getByLabel('All departments').selectOption('Finance');
  await click('View');
  await click('Duplicate');
  await click('Submit for approval');
  await page.getByText('This field is required.').first().waitFor();
  await page.getByLabel('KPI code', { exact: true }).fill('FIN-BROWSER');
  await page.getByLabel('Sample actual result').fill('5');
  await page.getByText('Expected score: 100.0%').waitFor();
  await click('Preview KPI');
  await click('Continue editing');
  await click('Save draft');
  await click('Submit for approval');
  await role('approver', 'APPROVE_KPI_LIBRARY');
  await find('FIN-BROWSER');
  await click('Return for correction');
  await page.getByText('Enter correction instructions.').waitFor();
  await page.getByLabel('Correction instructions').fill('Clarify the purpose.');
  await click('Return for correction');
  await role('author', 'MANAGE_KPI_LIBRARY');
  await find('FIN-BROWSER');
  await click('Edit draft');
  await page.getByLabel('KPI purpose').fill('Measure closing efficiency.');
  await click('Submit for approval');
  await role('approver', 'APPROVE_KPI_LIBRARY');
  await find('FIN-BROWSER');
  await click('Approve');
  await role('author', 'MANAGE_KPI_LIBRARY');
  await find('FIN-BROWSER');
  await click('Create new version');
  await page.getByLabel('Measurement direction').selectOption('Approved custom formula');
  await page.getByLabel('Measurement formula').selectOption('Actual ÷ target × 100');
  await click('Save draft');
  await page.reload();
  await page.getByLabel('Search KPIs').fill('FIN-BROWSER');
  assert.equal(await page.locator('tbody tr').count(), 2);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(
    'KPI library browser checks passed for table controls, validation, scoring, reviewer handoff, version persistence and mobile layout.',
  );
} finally {
  await browser.close();
}
