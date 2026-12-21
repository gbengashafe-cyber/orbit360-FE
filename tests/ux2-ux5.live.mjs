// UX2-UX5 role/navigation and personal Leave Management verification against real Edge, backend and local MySQL.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const backendRoot = resolve('../Orbit360-BE');
const screenshotRoot = resolve('test-results/ux2-ux5');
const phase = process.env.UX_ACCEPTANCE_PHASE === 'before' ? 'before' : 'after';
const profile = await mkdtemp(join(tmpdir(), 'orbit-ux2-ux5-'));
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');

const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
    }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('UX2-UX5 live verification requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');

const context = await chromium.launchPersistentContext(profile, {
  executablePath,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const page = context.pages()[0] ?? (await context.newPage());
const consoleErrors = [];
const serverErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('response', (response) => {
  if (response.status() >= 500) serverErrors.push(`${response.status()} ${response.url()}`);
});

async function login(email) {
  if (!page.url().startsWith(origin)) await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.goto(`${origin}/login?ux=${encodeURIComponent(email)}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).waitFor({ timeout: 20_000 });
}

async function screenshot(name) {
  const path = join(screenshotRoot, `${phase}-${name}.png`);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function gotoLeave() {
  await page.goto(`${origin}/leave-management`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Leave management', exact: true }).waitFor({ timeout: 20_000 });
  const loadingPanel = page.locator('[aria-busy="true"]');
  if (await loadingPanel.count()) await loadingPanel.waitFor({ state: 'detached', timeout: 20_000 });
}

async function ensureGroupOpen(name) {
  const trigger = page.getByRole('button', { name, exact: true });
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
}

async function noHorizontalOverflow(label) {
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(dimensions.scrollWidth <= dimensions.clientWidth + 1, `${label} overflowed: ${JSON.stringify(dimensions)}`);
}

await mkdir(screenshotRoot, { recursive: true });
const screenshots = [];

try {
  if (phase === 'before') {
    await login('test-hr@gmail.com');
    await page.getByRole('button', { name: /^Authorization/i }).click();
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 1);
    screenshots.push(await screenshot('hr-officer-navigation'));
    await gotoLeave();
    assert.ok(await page.getByRole('tab', { name: /My Leave/i }).count());
    screenshots.push(await screenshot('hr-officer-leave'));

    await login('test-hr-manager@gmail.com');
    await page.getByRole('button', { name: /^Authorization/i }).click();
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 1);
    screenshots.push(await screenshot('hr-manager-navigation'));
    await gotoLeave();
    screenshots.push(await screenshot('hr-manager-leave'));

    await login('test-supervisor@gmail.com');
    screenshots.push(await screenshot('supervisor-navigation'));
  } else {
    await login('test-employee@gmail.com');
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);
    await gotoLeave();
    assert.equal(await page.getByRole('tab').count(), 0);
    await page.getByRole('button', { name: 'New leave request', exact: true }).waitFor();
    await page.getByText('Leave balance summary', { exact: true }).waitFor();
    await page.getByRole('heading', { name: /Personal leave history/i }).waitFor();

    await login('test-supervisor@gmail.com');
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);
    await gotoLeave();
    assert.equal(await page.getByRole('tab').count(), 0);
    await page.goto(`${origin}/authorization-center`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Authorization center', exact: true }).waitFor({ timeout: 20_000 });

    await login('test-hr@gmail.com');
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 0);
    await ensureGroupOpen('HR resources');
    assert.equal(await page.getByRole('link', { name: 'Leave Approvals', exact: true }).count(), 1);
    screenshots.push(await screenshot('hr-officer-navigation'));
    await gotoLeave();
    assert.equal(await page.getByRole('tab').count(), 0);
    screenshots.push(await screenshot('hr-officer-leave-desktop'));

    await login('test-hr-manager@gmail.com');
    await page.getByRole('button', { name: /^Authorization/i }).click();
    assert.equal(await page.getByRole('link', { name: 'Authorization Center', exact: true }).count(), 1);
    await ensureGroupOpen('HR resources');
    assert.equal(await page.getByRole('link', { name: 'Leave Approvals', exact: true }).count(), 1);
    screenshots.push(await screenshot('hr-manager-navigation'));
    await gotoLeave();
    assert.equal(await page.getByRole('tab').count(), 0);
    screenshots.push(await screenshot('hr-manager-leave-desktop'));
    await page.setViewportSize({ width: 390, height: 844 });
    await noHorizontalOverflow('HR Manager personal leave at 390px');
    screenshots.push(await screenshot('hr-manager-leave-mobile-390'));
  }

  assert.deepEqual(serverErrors, [], `Unexpected server errors:\n${serverErrors.join('\n')}`);
  const relevantConsoleErrors = consoleErrors.filter((message) => !/401 \(Unauthorized\)|AxiosError/i.test(message));
  assert.deepEqual(relevantConsoleErrors, [], `Unexpected console errors:\n${relevantConsoleErrors.join('\n')}`);
  console.log(JSON.stringify({ result: 'PASS', phase, screenshots }, null, 2));
} finally {
  await context.close().catch(() => {});
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-ux2-ux5-')) {
    throw new Error('Unexpected browser profile path');
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }).catch(() => {});
}
