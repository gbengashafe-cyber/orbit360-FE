import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { grants } from '../src/performance/cycles.js';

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

  const route = origin + '/kpi/performance-cycles';
  async function simulate(id, permission) {
    await page.evaluate(({id, permissions}) => {
      const key = 'orbit360-current-user';
      const user = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({...user, id, isHR:true, permissions, lastFetched:new Date()}));
    }, {id, permissions:[grants.view, permission]});
    await page.goto(route);
  }
  const click = name => page.getByRole('button',{name,exact:true}).click();
  async function open(name) {
    await page.getByRole('row').filter({hasText:name}).getByRole('button',{name:'View cycle'}).click();
  }
  await simulate('fictional-officer',grants.manage);
  await click('Create cycle');
  await click('Submit for approval');
  assert.ok(await page.getByRole('alert').count() > 0);
  await page.getByLabel('Cycle name').fill('Browser draft');
  await click('Save draft');
  await page.reload();
  await open('Browser draft');
  await click('Back to cycles');
  await open('2026 Quarter 1');
  await click('Duplicate');
  await page.getByLabel('Cycle name').fill('Browser review');
  await page.getByLabel('Cycle code').fill('BROWSER-CYCLE');
  await page.getByLabel('Cycle purpose').selectOption('Development review');
  await click('Preview cycle');
  await click('Continue editing');
  await click('Submit for approval');
  await simulate('fictional-manager',grants.approve);
  await open('Browser review');
  await page.getByLabel('Review comments').fill('Confirm scope.');
  await click('Return for correction');
  await simulate('fictional-officer',grants.manage);
  await open('Browser review');
  await click('Edit cycle');
  await page.getByLabel('Description',{exact:true}).fill('Quarterly development review.');
  await click('Submit for approval');
  await simulate('fictional-manager',grants.approve);
  await open('Browser review');
  await click('Approve');
  await simulate('fictional-officer',grants.manage);
  await open('Browser review');
  await click('Activate');
  await click('Close cycle');
  await click('Archive');
  await click('Back to cycles');
  await page.getByLabel('Search cycles').fill('BROWSER-CYCLE');
  await page.getByLabel('Filter by status').selectOption('ARCHIVED');
  assert.equal(await page.locator('tbody tr').count(),1);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Cycle browser workflow, refresh, filters and mobile list passed with isolated simulated grants.');
} finally {
  await browser.close();
}
