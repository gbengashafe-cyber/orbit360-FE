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
  await page.evaluate(() => {
    const key = 'orbit360-current-user',
      u = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(
      key,
      JSON.stringify({
        ...u,
        id: 'demo-head',
        permissions: [
          'VIEW_KPI_CORPORATE_OBJECTIVES',
          'VIEW_KPI_DEPARTMENTAL_OBJECTIVES',
          'MANAGE_DEPARTMENTAL_OBJECTIVES',
          'VIEW_KPI_KPI_ASSIGNMENT',
          'MANAGE_KPI_ASSIGNMENTS',
        ],
        employeeData: { ...u.employeeData, department: { id: 'department-operations' } },
        lastFetched: new Date(),
      }),
    );
  });
  await page.goto(origin + '/kpi/corporate-objectives');
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const route = (name) => page.getByRole('link', { name: 'KPI Management, ' + name, exact: true }).click();
  await click('Hierarchy view');
  await page.locator('summary').filter({ hasText: 'Resolve customer requests faster' }).click();
  await page.locator('summary').filter({ hasText: 'Improve service desk resolution' }).click();
  await page.getByText(/Customer issue resolution rate/).waitFor();
  await route('Departmental Objectives');
  await click('Create objective');
  await click('Submit for review');
  assert.ok((await page.getByRole('alert').count()) > 0);
  await page.getByLabel('Objective title', { exact: true }).fill('Browser service objective');
  await page.getByLabel('Performance cycle', { exact: true }).selectOption('cycle-2026-q1');
  await page.getByLabel('Parent corporate objective').selectOption('strategy-service');
  await page
    .getByLabel('Supporting documents')
    .setInputFiles({ name: 'fictional.txt', mimeType: 'text/plain', buffer: Buffer.from('fictional plan') });
  await click('Save draft');
  await page.reload();
  await page.getByLabel('Search objectives').fill('Browser service objective');
  await click('View');
  await page.getByRole('link', { name: 'fictional.txt' }).waitFor();
  await route('KPI Assignment');
  await page.getByLabel('Performance cycle', { exact: true }).selectOption('cycle-2026-q1');
  await page.getByLabel('Employee', { exact: true }).selectOption('employee-demo-4');
  await page.getByLabel('Approved objective').selectOption('dept-service');
  await page.getByLabel('KPI definition').selectOption('kpi-control-quality');
  await click('Create KPI draft');
  await page.getByText('Employee KPI draft created.').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(
    'Corporate hierarchy, departmental form validation, supporting document persistence and aligned KPI creation passed.',
  );
} finally {
  await browser.close();
}
