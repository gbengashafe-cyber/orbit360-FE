import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { performancePages, corporateGroups } from '../src/performance/navigation.js';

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
  await page.locator('#email').fill('test-employee@gmail.com');
  await page.locator('#password').fill(process.env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.waitForURL('**/dashboard');
  await page.goto(origin + '/kpi/dashboard');
  await page.waitForURL('**/dashboard');
  await page.waitForFunction(() => location.pathname === '/dashboard');
  assert.equal(await page.getByRole('button', { name: 'KPI Management' }).count(), 0);
  console.log('Live employee login and restricted navigation verified');

  // Simulate future grants in this isolated browser profile.
  await page.evaluate((permissions) => {
    const key = 'orbit360-current-user';
    const user = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...user, permissions, lastFetched: new Date() }));
  }, performancePages.map((item) => item.permission));
  assert.equal(new Set(performancePages.map((item) => item.url)).size, 32);
  await page.goto(origin + '/kpi/dashboard');
  for (const group of corporateGroups) {
    const trigger = page.getByRole('button', { name: group.title, exact: true });
    if (await trigger.getAttribute('aria-expanded') === 'true') await trigger.press('Enter');
    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), group.items[0].url);
    for (const item of group.items) {
      if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.press('Enter');
      await page.getByRole('link', { name: group.title + ', ' + item.title, exact: true }).click();
      await page.getByRole('heading', { name: item.title, exact: true }).waitFor();
      assert.equal(new URL(page.url()).pathname, item.url);
    }
  }
  for (const width of [1280, 820, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const item of performancePages.filter((entry) => entry.group === 'Employee portal')) {
      if (width < 768) await page.getByRole('button', { name: 'Open navigation menu' }).click();
      await page.getByRole('link', { name: item.group + ', ' + item.title, exact: true }).click();
      await page.getByRole('heading', { name: item.title, exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  console.log('32 destinations, keyboard disclosure and three viewport sizes passed with simulated grants');
} finally {
  await browser.close();
}
