import { chromium } from 'playwright-core';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = await mkdtemp(join(tmpdir(), 'orbit360-browser-'));
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.BROWSER_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    chromiumSandbox: true,
    timeout: 15000,
  });
  console.log('Browser launched');
  const page = await context.newPage();
  const response = await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded' });
  if (!response?.ok()) throw new Error('Frontend unavailable');
  console.log('Frontend HTTP', response.status(), await page.title());
  if (process.env.ORBIT_TEST_ROLE) {
    const emails = {
      employee: 'test-employee@gmail.com',
      supervisor: 'test-supervisor@gmail.com',
      officer: 'test-hr@gmail.com',
      manager: 'test-hr-manager@gmail.com',
    };
    const email = emails[process.env.ORBIT_TEST_ROLE];
    if (!email || !process.env.TEST_PASSWORD) throw new Error('Approved test account and TEST_PASSWORD required');
    await page.goto('http://localhost:5173/login');
    const api = await page.evaluate(() => window.RUNTIME_CONFIG?.API_URL);
    if (!['http://localhost:3000', 'http://127.0.0.1:3000'].includes(new URL(api).origin))
      throw new Error('Expected local development API');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(process.env.TEST_PASSWORD);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    console.log('Authenticated', process.env.ORBIT_TEST_ROLE);
    if (process.env.ORBIT_TEST_ROLE === 'supervisor') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://localhost:5173/disciplinary-action/case-management');
    await page.waitForLoadState('domcontentloaded');
    const queue = page.getByText('Search cases', { exact: true });
    if (['officer', 'manager'].includes(process.env.ORBIT_TEST_ROLE)) {
      await queue.waitFor({ timeout: 8000 });
      await page.reload();
      await queue.waitFor({ timeout: 8000 });
      console.log('Case queue rendered after refresh');
    } else {
      await Promise.race([
        page.waitForURL('**/dashboard', { timeout: 8000 }),
        page.getByText(/requires permission to access this section/i).waitFor({ timeout: 8000 }),
      ]);
      if (await queue.isVisible()) throw new Error('Restricted queue visible');
      console.log('Restricted queue denied');
      const message = page.getByText(/requires permission to access this section/i);
      if (await message.isVisible()) {
        await mkdir('test-results', { recursive: true });
        await message.screenshot({ path: 'test-results/denied-' + process.env.ORBIT_TEST_ROLE + '.png' });
      }
    }
  }
} finally {
  try {
    await context?.close();
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}
