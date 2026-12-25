// Employee directory paging with search, SBU filter, tabs and page size (M10), against installed Edge, the real backend and
// local MySQL. Read-only. Needs the Vite dev server: its "1 row per page" option gives several pages from few employees.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');
const password = (await readFile('../Orbit360-BE/.env', 'utf8')).match(/^TEST_PASSWORD=(.*)$/m)?.[1].trim().replace(/^['"]|['"]$/g, '');
if (!password) throw new Error('TEST_PASSWORD is required');

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(12_000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('response', (response) => response.status() >= 500 && errors.push(`${response.status()} ${response.url()}`));

let failed = 0;
const step = async (name, action) => {
  try {
    await action();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}: ${error.message.split('\n')[0]}`);
  }
};

const search = page.getByRole('textbox', { name: 'Search employees' });
const rowsSelect = page.getByRole('combobox', { name: 'Rows per page' });
const next = page.getByRole('link', { name: 'Go to next page' });
const previous = page.getByRole('link', { name: 'Go to previous page' });
const sbuFilter = page.locator('main').getByRole('combobox').first();
const indicator = page.getByText(/^Showing Page \d+ of \d+$/);
const position = async () => (await indicator.innerText()).match(/\d+/g).map(Number);

// The last directory response is what the page should be showing.
let latest;
page.on('response', async (response) => {
  const url = new URL(response.url());
  if (response.request().method() !== 'GET' || !isDirectory(url)) return;
  const body = await response.json().catch(() => null);
  if (body) latest = { params: url.searchParams, data: body.data, pages: body.pagination?.pages || 1 };
});

const pending = new Set();
const isDirectory = (url) => /\/employees(\/directory)?$/.test(url.pathname) && url.searchParams.has('rows');
page.on('request', (request) => request.method() === 'GET' && isDirectory(new URL(request.url())) && pending.add(request));
for (const event of ['requestfinished', 'requestfailed']) page.on(event, (request) => pending.delete(request));

// Longer than the 500ms search delay, so a late reset to page 1 is caught; then waits for slow responses.
const settle = async () => {
  await page.waitForTimeout(900);
  for (let i = 0; pending.size && i < 80; i += 1) await page.waitForTimeout(100);
  await page.waitForTimeout(200);
};
async function expectPage(number, pages) {
  await settle();
  assert.deepEqual(await position(), [number, pages ?? latest.pages]);
  assert.equal(Number(latest.params.get('page')), number, 'the API was asked for a different page');
  const shown = await page.locator('main tbody').innerText();
  for (const employee of latest.data) assert.ok(shown.includes(employee.email), `${employee.email} is not in the table`);
  assert.ok(latest.data.length, 'the page is empty');
}
async function choose(select, option) {
  await select.click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
async function open() {
  await page.goto(`${origin}/employees`);
  await indicator.waitFor();
  await choose(rowsSelect, '1');
  await settle();
}

try {
  await page.goto(`${origin}/login`);
  await page.locator('#email').fill('test-hr-manager@gmail.com');
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard', { waitUntil: 'commit', timeout: 40_000 });

  await open();
  const total = latest.pages;
  assert.ok(total >= 4, 'At least four active employees are needed');

  await step('next, page select and previous stay on the chosen page and show different employees', async () => {
    const seen = [latest.data[0].email];
    await next.click();
    await expectPage(2, total);
    seen.push(latest.data[0].email);
    await choose(page.getByRole('combobox', { name: 'Page', exact: true }), String(total));
    await expectPage(total, total);
    seen.push(latest.data[0].email);
    assert.equal(new Set(seen).size, 3);
    await previous.click();
    await expectPage(total - 1, total);
  });

  await open();
  await step('searching returns to page 1 and its results can be paged', async () => {
    await next.click();
    await settle();
    await search.fill('test');
    await expectPage(1);
    assert.equal(latest.params.get('search'), 'test');
    assert.ok(latest.pages > 1 && latest.pages < total, `unexpected result pages: ${latest.pages}`);
    await next.click();
    await expectPage(2);
    assert.equal(latest.params.get('search'), 'test');
  });

  await step('clearing search restores the full list, and paging straight away is not undone', async () => {
    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.getByText(`Showing Page 1 of ${total}`).waitFor();
    await next.click();
    await expectPage(2, total);
    assert.equal(latest.params.get('search') ?? '', '');
  });

  await step('retyping the same search straight after clearing it searches again', async () => {
    await search.fill('test');
    await settle();
    await page.getByRole('button', { name: 'Clear search' }).click();
    await search.fill('test');
    await expectPage(1);
    assert.equal(latest.params.get('search'), 'test');
  });

  await open();
  await step('the SBU filter returns to page 1 and its results can be paged', async () => {
    await choose(page.getByRole('combobox', { name: 'Page', exact: true }), String(total));
    await settle();
    await choose(sbuFilter, 'MFB');
    await expectPage(1);
    assert.ok(latest.params.get('companyId'));
    assert.ok(latest.pages > 1 && latest.pages < total, `unexpected filtered pages: ${latest.pages}`);
    await next.click();
    await expectPage(2);
    assert.ok(latest.params.get('companyId'));
  });

  await open();
  await step('changing page size returns to page 1 and keeps the search', async () => {
    await search.fill('test');
    await settle();
    await next.click();
    await settle();
    await choose(rowsSelect, '10');
    await expectPage(1);
    assert.equal(latest.params.get('rows'), '10');
    assert.equal(latest.params.get('search'), 'test');
  });

  await open();
  await step('changing tab returns to page 1', async () => {
    await next.click();
    await settle();
    await page.getByRole('tab', { name: 'On leave' }).click();
    await settle();
    assert.equal((await position())[0], 1);
    assert.equal(latest.params.get('page'), '1');
  });

  await open();
  await step('quick paging ends on the last page chosen without an error message', async () => {
    // Slow requests, so the second click cancels the first one.
    await page.route(isDirectory, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue().catch(() => {});
    });
    await next.click();
    await page.waitForTimeout(150);
    await next.click();
    await page.waitForTimeout(150);
    assert.ok(await page.getByText('Loading', { exact: true }).isVisible(), 'loading ended before the last request');
    await expectPage(3, total);
    assert.equal(await page.locator('[data-sonner-toast]').count(), 0);
  });

  await step('no page errors or server failures', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
