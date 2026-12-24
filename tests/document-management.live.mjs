// Document Management against installed Edge, the real backend and local MySQL. Each role uses its own browser context.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const api = 'http://localhost:3000';
const backendRoot = resolve('../Orbit360-BE');
const screenshotRoot = resolve('test-results/document-management');
const executablePath = process.env.BROWSER_BIN;
if (!executablePath) throw new Error('BROWSER_BIN must point to the installed Microsoft Edge executable');

const env = Object.fromEntries(
  (await readFile(join(backendRoot, '.env'), 'utf8'))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).replace(/^['"]|['"]$/g, '')]),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Document Management live verification requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');

const mysql = createRequire(join(backendRoot, 'package.json'))('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME, port: Number(env.DB_PORT), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
});
const rows = async (sql, values = []) => (await db.query(sql, values))[0];
const one = async (sql, values) => (await rows(sql, values))[0] ?? null;

const PREFIX = 'UXDOC fixture';
const NAMES = {
  folder: `${PREFIX} folder`, nested: `${PREFIX} nested`, handbook: `${PREFIX} handbook`, contract: `${PREFIX} contract`,
  onboarding: `${PREFIX} offer.txt`, approved: `${PREFIX} approved.txt`, legacy: `${PREFIX} legacy`, outOfScope: `${PREFIX} other company.txt`,
};
const ACCOUNTS = {
  officer: 'test-hr@gmail.com', manager: 'test-hr-manager@gmail.com', supervisor: 'test-supervisor@gmail.com', employee: 'test-employee@gmail.com',
};
const files = new Set(); // Storage keys created by this run.
const consoleErrors = [];
const serverErrors = [];
const passed = [];
const users = {};
let notificationFloor = 0;
const legacyFiles = [];
let previousFolderIds = [];

const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-extensions', '--no-first-run'] });
const sessions = {};
const step = async (name, action) => {
  await action();
  passed.push(name);
  console.log(`PASS ${name}`);
};

async function login(role) {
  await sessions[role]?.context().close();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  page.on('console', (message) => message.type() === 'error' && consoleErrors.push(`${role}: ${message.text()}`));
  page.on('pageerror', (error) => consoleErrors.push(`${role}: pageerror ${error.message}`));
  page.on('response', (response) => response.status() >= 500 && serverErrors.push(`${response.status()} ${response.url()}`));
  await page.goto(`${origin}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(ACCOUNTS[role]);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.waitForFunction(() => Boolean(localStorage.getItem('orbit360-current-user')));
  sessions[role] = page;
  return page;
}

const call = (role, method, path, body) =>
  sessions[role].evaluate(
    async ({ url, method, body }) => {
      const response = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('orbit360-access-token')}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await response.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* file content */ }
      return { status: response.status, text, json };
    },
    { url: `${api}/api/v1/hr-documents${path}`, method, body },
  );
// Direct file links are not part of the CORS-enabled API, so request them outside the page with the same session.
const callUrl = async (role, url) => {
  const token = await sessions[role].evaluate(() => localStorage.getItem('orbit360-access-token'));
  const response = await sessions[role].context().request.get(url, { headers: { Authorization: `Bearer ${token}` } });
  return { status: response.status(), text: await response.text() };
};
const document = (name) => one('SELECT * FROM hr_documents WHERE name=?', [name]);
const stored = (key) => resolve(backendRoot, 'storage', key);
const fileExists = (key) => access(stored(key)).then(() => true, () => false);
const row = (page, name) => page.getByRole('row').filter({ hasText: name });
const menu = async (page, name, item) => {
  await page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
};
const openFolder = (page, name) => page.getByRole('button', { name, exact: true }).click();
const openPage = async (page, path, heading) => {
  await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: heading }).waitFor();
};
const download = async (page, name) => {
  const [item] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Download ${name}`, exact: true }).first().click(),
  ]);
  return { name: item.suggestedFilename(), content: await readFile(await item.path(), 'utf8') };
};
const notice = async (eventType, userId, requestId) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const found = await one(
      "SELECT id FROM notifications WHERE id>? AND event_type=? AND recipient_user_id=? AND entity_type='deletion_request' AND entity_id=?",
      [notificationFloor, eventType, userId, String(requestId)],
    );
    if (found) return true;
    await new Promise((done) => setTimeout(done, 250));
  }
  return false;
};
const mobile = async (page, label) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(size[0] <= size[1] + 1, `${label} overflowed at 390px: ${size}`);
  await page.screenshot({ path: join(screenshotRoot, `${label}-390.png`), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
};
const shot = (page, label) => page.screenshot({ path: join(screenshotRoot, `${label}.png`), fullPage: true });

async function upload(page, { name, file, content, access: accessLabel }) {
  await page.getByRole('button', { name: 'Upload document' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#document-file').setInputFiles({ name: file, mimeType: 'text/plain', buffer: Buffer.from(content) });
  await dialog.locator('#document-name').fill(name);
  if (accessLabel) {
    await dialog.locator('#document-access').click();
    await page.getByRole('option', { name: accessLabel, exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Upload document' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await row(page, name).waitFor();
  const saved = await document(name);
  files.add(saved.file_url);
  return saved;
}
async function requestDeletion(page, name, reason) {
  await menu(page, name, 'Request deletion…');
  const dialog = page.getByRole('dialog');
  if (reason) await dialog.locator('#decision-reason').fill(reason);
  await dialog.getByRole('button', { name: 'Request deletion' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await row(page, name).getByText('Deletion pending').waitFor();
  return one('SELECT * FROM hr_document_deletion_requests WHERE item_name=? ORDER BY id DESC LIMIT 1', [name]);
}

async function cleanup() {
  const documents = await rows('SELECT id,file_url FROM hr_documents WHERE name LIKE ?', [`${PREFIX}%`]);
  const onboardings = await rows('SELECT id,document_url FROM onboardings WHERE document_name LIKE ?', [`${PREFIX}%`]);
  const requests = await rows('SELECT id FROM hr_document_deletion_requests WHERE item_name LIKE ?', [`${PREFIX}%`]);
  if (requests.length) {
    await rows("DELETE FROM notifications WHERE id>? AND entity_type='deletion_request' AND entity_id IN (?)", [notificationFloor, requests.map(({ id }) => String(id))]);
    await rows('DELETE FROM hr_document_deletion_requests WHERE id IN (?)', [requests.map(({ id }) => id)]);
  }
  await rows('DELETE FROM hr_documents WHERE name LIKE ?', [`${PREFIX}%`]);
  await rows('DELETE FROM hr_folders WHERE name LIKE ?', [`${PREFIX}%`]);
  await rows('DELETE FROM onboardings WHERE document_name LIKE ?', [`${PREFIX}%`]);
  for (const key of [...files, ...documents.map((item) => item.file_url).filter((url) => !url.startsWith('/documents/')), ...onboardings.map((item) => item.document_url)]) {
    const target = stored(key);
    const allowed = ['hr-documents', 'onboarding'].some((folder) => target.startsWith(resolve(backendRoot, 'storage', folder) + sep));
    if (!allowed) throw new Error(`Unexpected fixture file path: ${target}`);
    await rm(target, { force: true });
  }
  for (const file of legacyFiles) await rm(file, { force: true });
  const left = await one(
    `SELECT (SELECT COUNT(*) FROM hr_documents WHERE name LIKE ?) + (SELECT COUNT(*) FROM hr_folders WHERE name LIKE ?) +
            (SELECT COUNT(*) FROM hr_document_deletion_requests WHERE item_name LIKE ?) + (SELECT COUNT(*) FROM onboardings WHERE document_name LIKE ?) total`,
    Array(4).fill(`${PREFIX}%`),
  );
  assert.equal(Number(left.total), 0, 'Fixture rows remain');
  const folderIds = (await rows('SELECT id FROM hr_folders ORDER BY id')).map(({ id }) => id);
  assert.deepEqual(folderIds, previousFolderIds, 'Existing folders changed');
}

await mkdir(screenshotRoot, { recursive: true });
previousFolderIds = (await rows('SELECT id FROM hr_folders ORDER BY id')).map(({ id }) => id);
notificationFloor = Number((await one('SELECT COALESCE(MAX(id),0) id FROM notifications')).id);
assert.equal(await one('SELECT id FROM hr_documents WHERE name LIKE ?', [`${PREFIX}%`]), null, 'Fixture documents already exist');

try {
  for (const role of Object.keys(ACCOUNTS)) {
    users[role] = await one('SELECT u.id,u.employee_id employeeId,e.company_id companyId FROM users u JOIN employees e ON e.id=u.employee_id WHERE u.email=?', [ACCOUNTS[role]]);
  }
  const [officer, manager, , employee] = await Promise.all(Object.keys(ACCOUNTS).map(login));

  await step('HR Officer creates nested folders; a duplicate name is refused in the form', async () => {
    await openPage(officer, '/document-management', 'Document management');
    assert.equal(await officer.getByRole('tab').count(), 0, 'Officer must not see the reviewer tab');
    await openFolder(officer, 'Company Policies');
    for (const name of [NAMES.folder, NAMES.nested]) {
      await officer.getByRole('button', { name: 'Create folder' }).click();
      await officer.locator('#folder-name').fill(name);
      await officer.locator('#folder-name').press('Enter');
      await officer.getByRole('dialog').waitFor({ state: 'hidden' });
      await row(officer, name).waitFor();
      if (name === NAMES.folder) {
        await officer.getByRole('button', { name: 'Create folder' }).click();
        await officer.locator('#folder-name').fill(name);
        await officer.getByRole('dialog').getByRole('button', { name: 'Create folder' }).click();
        await officer.getByRole('dialog').getByText(/already exists/).waitFor();
        await officer.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
        await openFolder(officer, name);
      }
    }
    await openFolder(officer, NAMES.nested);
  });

  let handbook;
  let contract;
  await step('Upload validates inline and stores files privately under opaque names', async () => {
    await officer.getByRole('button', { name: 'Upload document' }).click();
    await officer.getByRole('dialog').getByRole('button', { name: 'Upload document' }).click();
    await officer.getByText('Choose a file to upload.').waitFor();
    await officer.getByText('Enter a document name.').waitFor();
    await mobile(officer, 'upload-dialog');
    const dialog = officer.getByRole('dialog');
    await dialog.locator('#document-file').setInputFiles({ name: 'run.exe', mimeType: 'application/pdf', buffer: Buffer.from('MZ') });
    await dialog.getByRole('button', { name: 'Upload document' }).click();
    await dialog.getByText('Choose a PDF, Word, Excel, PowerPoint, text, CSV, PNG or JPEG file.').waitFor();
    await dialog.locator('#document-file').setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('MZ') });
    await dialog.locator('#document-name').fill(NAMES.contract);
    await dialog.getByRole('button', { name: 'Upload document' }).click();
    await dialog.getByText(/content does not match its \.pdf type/).waitFor();
    assert.equal(await document(NAMES.contract), null, 'A refused file must not create a record');
    await officer.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    handbook = await upload(officer, { name: NAMES.handbook, file: 'handbook.txt', content: 'handbook content', access: 'All employees' });
    contract = await upload(officer, { name: NAMES.contract, file: '../../contract.txt', content: 'contract content' });
    for (const item of [handbook, contract]) {
      assert.match(item.file_url, /^hr-documents\/[0-9a-f-]{36}\.txt$/);
      assert.ok(await fileExists(item.file_url));
      assert.equal(String(item.created_by), String(users.officer.id));
    }
    assert.equal(handbook.access_level, 'public');
    assert.equal(contract.access_level, 'private');
  });

  await step('Documents survive reload and download with their original content', async () => {
    await officer.reload({ waitUntil: 'domcontentloaded' });
    await officer.getByLabel('Search documents and folders').fill(PREFIX);
    await row(officer, NAMES.contract).waitFor();
    await shot(officer, 'hr-documents-desktop');
    assert.deepEqual(await download(officer, NAMES.contract), { name: `${NAMES.contract}.txt`, content: 'contract content' });
    await mobile(officer, 'hr-documents');
  });

  await step('Employee hub shows and downloads public documents only', async () => {
    await openPage(employee, '/company-documents', 'Document hub');
    for (const name of ['Company Policies', NAMES.folder, NAMES.nested]) await openFolder(employee, name);
    assert.deepEqual(await download(employee, NAMES.handbook), { name: `${NAMES.handbook}.txt`, content: 'handbook content' });
    assert.equal(await employee.getByText(NAMES.contract).count(), 0);
    await shot(employee, 'employee-hub-desktop');
    await mobile(employee, 'employee-hub');
  });

  await step('Anonymous, employee, supervisor and officer access is denied server-side', async () => {
    for (const path of ['/documents', '/folders', `/documents/${handbook.id}/content`, `/documents/${contract.id}/content`]) {
      assert.equal((await fetch(`${api}/api/v1/hr-documents${path}`)).status, 401, path);
    }
    for (const path of [`/documents/${contract.file_url.split('/').pop()}`, `/storage/${contract.file_url}`]) {
      assert.ok([401, 404].includes((await fetch(`${api}${path}`)).status), path);
    }
    for (const role of ['employee', 'supervisor']) {
      const attempts = [
        ['GET', `/documents/${contract.id}`], ['GET', `/documents/${contract.id}/content`],
        ['PUT', `/documents/${contract.id}`, { access_level: 'public' }], ['DELETE', `/documents/${contract.id}`],
        ['POST', '/documents', { name: PREFIX }], ['POST', '/folders', { name: PREFIX }], ['GET', '/deletion-requests/pending'],
      ];
      for (const [method, path, body] of attempts) assert.equal((await call(role, method, path, body)).status, 403, `${role} ${method} ${path}`);
      const list = (await call(role, 'GET', '/documents')).json.data;
      assert.ok(list.every((item) => item.access_level === 'public'));
      assert.ok(list.some((item) => item.id === handbook.id));
      assert.equal((await call(role, 'GET', `/documents/${handbook.id}/content`)).text, 'handbook content');
    }
    assert.equal((await call('officer', 'GET', '/deletion-requests/pending')).status, 403);
    await employee.goto(`${origin}/document-management`, { waitUntil: 'domcontentloaded' });
    await employee.getByText(/does not have permission to manage documents/).waitFor();
  });

  await step('Legacy public files keep working for signed-in users and are closed to everyone else', async () => {
    const base = crypto.randomUUID();
    const fileName = `${base}-e.txt`;
    const similarName = `${base}-é.txt`; // MySQL compares this name as equal.
    legacyFiles.push(...[fileName, similarName].map((name) => resolve(backendRoot, 'public', 'documents', name)));
    await mkdir(resolve(backendRoot, 'public', 'documents'), { recursive: true });
    await writeFile(legacyFiles[0], 'legacy content', { flag: 'wx' });
    await writeFile(legacyFiles[1], 'unrecorded content', { flag: 'wx' });
    const id = crypto.randomUUID();
    const setAccess = (level) => rows('UPDATE hr_documents SET access_level=? WHERE id=?', [level, id]);
    await rows("INSERT INTO hr_documents(id,name,document_type,file_url,access_level,created_by,created_at,updated_at) VALUES(?,?,'policy',?,'public',?,NOW(),NOW())", [id, NAMES.legacy, `/documents/${fileName}`, String(users.officer.id)]);
    const direct = (role) => callUrl(role, `${api}/documents/${fileName}`);
    assert.equal((await fetch(`${api}/documents/${fileName}`)).status, 401);
    assert.equal((await fetch(`${api}/documents/.htaccess`)).status, 401);
    assert.equal((await direct('employee')).text, 'legacy content');
    for (const role of ['employee', 'officer']) {
      assert.equal((await callUrl(role, `${api}/documents/${encodeURIComponent(similarName)}`)).status, 404, `${role}: similar name`);
    }
    assert.equal((await call('employee', 'GET', `/documents/${id}/content`)).text, 'legacy content');
    await setAccess('private');
    assert.equal((await direct('employee')).status, 404);
    assert.equal((await call('employee', 'GET', `/documents/${id}/content`)).status, 403);
    assert.equal((await direct('officer')).text, 'legacy content');
    assert.equal((await callUrl('officer', `${api}/documents/.htaccess`)).status, 404);
    await rows('DELETE FROM hr_documents WHERE id=?', [id]);
    assert.equal((await direct('officer')).status, 404, 'A file without a record is not served');
  });

  await step('Storage keys and ownership cannot be changed through updates', async () => {
    assert.equal((await call('officer', 'PUT', `/documents/${contract.id}`, { file_url: handbook.file_url })).status, 400);
    assert.equal((await call('officer', 'PUT', `/documents/${contract.id}`, { document_type: 'contract', file_url: 'x', created_by: '1' })).status, 200);
    const after = await document(NAMES.contract);
    assert.deepEqual([after.file_url, String(after.created_by), after.document_type], [contract.file_url, String(users.officer.id), 'contract']);
  });

  await step('Sharing and limiting a document changes employee access immediately', async () => {
    await menu(officer, NAMES.contract, 'Share with all employees…');
    await officer.getByRole('dialog').getByRole('button', { name: 'Share document' }).click();
    await row(officer, NAMES.contract).getByText('All employees', { exact: true }).waitFor();
    assert.equal((await call('employee', 'GET', `/documents/${contract.id}/content`)).status, 200);
    await menu(officer, NAMES.contract, 'Limit to HR only');
    await row(officer, NAMES.contract).getByText('HR only', { exact: true }).waitFor();
    assert.equal((await call('employee', 'GET', `/documents/${contract.id}/content`)).status, 403);
  });

  await step('Submitted and approved onboarding files appear only within the HR user’s organizational scope and open', async () => {
    const outsider = await one('SELECT id FROM employees WHERE company_id<>? LIMIT 1', [users.officer.companyId]);
    const insider = await one('SELECT id FROM employees WHERE company_id=? LIMIT 1', [users.officer.companyId]);
    assert.ok(outsider && insider, 'Employees in two companies are required');
    await mkdir(resolve(backendRoot, 'storage', 'onboarding'), { recursive: true });
    for (const [employeeId, name, status] of [[insider.id, NAMES.onboarding, 'submitted'], [insider.id, NAMES.approved, 'approved'], [outsider.id, NAMES.outOfScope, 'approved']]) {
      const key = `onboarding/${crypto.randomUUID()}.txt`;
      await writeFile(stored(key), 'onboarding content', { flag: 'wx' });
      files.add(key);
      await rows("INSERT INTO onboardings(employee_id,document_type,document_name,document_url,status,submitted_at,created_at,updated_at) VALUES(?,'CV',?,?,?,NOW(),NOW(),NOW())", [employeeId, name, key, status]);
    }
    await officer.reload({ waitUntil: 'domcontentloaded' });
    await openFolder(officer, 'Onboarding Documents');
    assert.equal((await download(officer, NAMES.onboarding)).content, 'onboarding content');
    assert.equal((await download(officer, NAMES.approved)).content, 'onboarding content');
    await row(officer, NAMES.approved).getByText('Approved', { exact: true }).waitFor();
    await shot(officer, 'onboarding-documents-desktop');
    await mobile(officer, 'onboarding-documents');
    assert.equal(await officer.getByText(NAMES.outOfScope).count(), 0);
    const names = (await call('manager', 'GET', '/documents')).json.data.map((item) => item.name);
    assert.ok(names.includes(NAMES.outOfScope), 'Group-wide manager sees both companies');
    assert.ok(!(await call('employee', 'GET', '/documents')).json.data.some((item) => item.source === 'onboarding'));
  });

  let request;
  await step('Deletion request is persisted, shown as pending and notifies the reviewer only', async () => {
    await officer.getByLabel('Search documents and folders').fill(PREFIX);
    request = await requestDeletion(officer, NAMES.handbook, 'Superseded edition');
    assert.deepEqual([request.status, request.requested_by, request.requester_comment], ['PENDING_APPROVAL', users.officer.id, 'Superseded edition']);
    assert.ok(await notice('DOCUMENTS_AUTHORIZATION', users.manager.id, request.id));
    assert.equal(await one("SELECT id FROM notifications WHERE id>? AND event_type='DOCUMENTS_AUTHORIZATION' AND recipient_user_id IN (?)", [notificationFloor, [users.officer.id, users.employee.id, users.supervisor.id]]), null);
    assert.equal((await call('officer', 'DELETE', `/documents/${handbook.id}`)).status, 409);
    assert.equal((await call('officer', 'POST', `/deletion-requests/${request.id}/approve`, {})).status, 403);
    assert.equal((await call('employee', 'GET', `/documents/${handbook.id}/content`)).status, 200, 'Pending documents stay available');
  });

  await step('HR Manager rejects with a required reason; the document is kept', async () => {
    await openPage(manager, '/notifications', 'Notifications');
    await manager.getByRole('main').getByText('Deletion request approval required').first().click();
    await manager.waitForURL('**/document-management?tab=deletions');
    await row(manager, NAMES.handbook).getByText('Reason: Superseded edition').waitFor();
    await shot(manager, 'deletion-requests-desktop');
    await mobile(manager, 'deletion-requests');
    await menu(manager, NAMES.handbook, 'Reject…');
    const dialog = manager.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Reject request' }).click();
    await dialog.getByText('Enter a reason.').waitFor();
    await dialog.locator('#decision-reason').fill('Still in force');
    await dialog.getByRole('button', { name: 'Reject request' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await manager.getByText('No deletion requests').waitFor();
    const decided = await one('SELECT * FROM hr_document_deletion_requests WHERE id=?', [request.id]);
    assert.deepEqual([decided.status, decided.reviewed_by, decided.reviewer_comment], ['REJECTED', users.manager.id, 'Still in force']);
    assert.ok(await document(NAMES.handbook));
    assert.ok(await notice('DOCUMENTS_REJECTED', users.officer.id, request.id));
    assert.equal((await call('manager', 'POST', `/deletion-requests/${request.id}/approve`, {})).status, 409);
  });

  await step('HR Manager approves; the record and its file are removed', async () => {
    await officer.reload({ waitUntil: 'domcontentloaded' });
    await officer.getByLabel('Search documents and folders').fill(PREFIX);
    request = await requestDeletion(officer, NAMES.handbook);
    await manager.reload({ waitUntil: 'domcontentloaded' });
    await menu(manager, NAMES.handbook, 'Approve deletion…');
    await manager.getByRole('dialog').getByRole('button', { name: 'Approve deletion' }).click();
    await manager.getByText('No deletion requests').waitFor();
    assert.equal(await document(NAMES.handbook), null);
    assert.equal(await fileExists(handbook.file_url), false);
    assert.equal((await one('SELECT status FROM hr_document_deletion_requests WHERE id=?', [request.id])).status, 'APPROVED');
    assert.ok(await notice('DOCUMENTS_APPROVED', users.officer.id, request.id));
    assert.equal((await call('employee', 'GET', `/documents/${handbook.id}/content`)).status, 404);
  });

  await step('A reviewer cannot decide their own deletion request', async () => {
    await manager.getByRole('tab', { name: 'Documents', exact: true }).click();
    await manager.getByLabel('Search documents and folders').fill(PREFIX);
    request = await requestDeletion(manager, NAMES.contract);
    await manager.getByRole('tab', { name: 'Deletion requests (1)' }).click();
    await manager.getByText(/another reviewer must decide/).waitFor();
    assert.equal(await manager.getByRole('button', { name: `Actions for ${NAMES.contract}` }).count(), 0);
    assert.equal((await call('manager', 'POST', `/deletion-requests/${request.id}/approve`, {})).status, 403);
    assert.equal((await call('manager', 'POST', `/deletion-requests/${request.id}/reject`, { reviewerComment: 'x' })).status, 403);
    assert.ok(await document(NAMES.contract));
  });

  await step('Default folders are protected; an approved folder deletion removes nested content', async () => {
    const policies = await one("SELECT id FROM hr_folders WHERE name='Company Policies' AND parent_folder_id IS NULL");
    assert.equal((await call('officer', 'DELETE', `/folders/${policies.id}`)).status, 409);
    await officer.reload({ waitUntil: 'domcontentloaded' });
    await openFolder(officer, 'Company Policies');
    await requestDeletion(officer, NAMES.folder);
    await manager.reload({ waitUntil: 'domcontentloaded' });
    await menu(manager, NAMES.folder, 'Approve deletion…');
    const [decision] = await Promise.all([
      manager.waitForResponse((response) => response.url().endsWith('/approve') && response.request().method() === 'POST'),
      manager.getByRole('dialog').getByRole('button', { name: 'Approve deletion' }).click(),
    ]);
    assert.equal(decision.status(), 200, await decision.text());
    await manager.getByRole('dialog').waitFor({ state: 'hidden' });
    await row(manager, NAMES.folder).waitFor({ state: 'hidden' });
    assert.equal(await one('SELECT id FROM hr_folders WHERE name LIKE ?', [`${PREFIX}%`]), null);
    assert.equal(await document(NAMES.contract), null);
    assert.equal(await fileExists(contract.file_url), false);
  });

  await step('Documents remain available in a later authenticated session', async () => {
    await officer.reload({ waitUntil: 'domcontentloaded' });
    await officer.getByRole('button', { name: 'Upload document' }).waitFor();
    const saved = await upload(officer, { name: NAMES.handbook, file: 'later.txt', content: 'later session', access: 'All employees' });
    assert.equal(saved.folder_id, null);
    const [nextOfficer, nextEmployee] = await Promise.all([login('officer'), login('employee')]);
    await Promise.all([openPage(nextOfficer, '/document-management', 'Document management'), openPage(nextEmployee, '/company-documents', 'Document hub')]);
    assert.equal((await download(nextOfficer, NAMES.handbook)).content, 'later session');
    assert.equal((await download(nextEmployee, NAMES.handbook)).content, 'later session');
  });

  assert.deepEqual(serverErrors, [], 'Unexpected server errors');
  // 400/401/403/404/409 responses above are deliberate denial checks.
  const unexpected = consoleErrors.filter((message) => !/status of (400|401|403|404|409)|AxiosError|API call/i.test(message));
  assert.deepEqual(unexpected, [], 'Unexpected console errors');
  console.log(JSON.stringify({ result: 'PASS', scenarios: passed.length }));
} catch (error) {
  console.error('DOCUMENT MANAGEMENT LIVE FAILURE:', error?.stack || error);
  await Promise.all(Object.entries(sessions).map(([role, page]) => shot(page, `failure-${role}`).catch(() => {})));
  process.exitCode = 1;
} finally {
  await cleanup().catch((error) => {
    console.error('CLEANUP FAILURE:', error);
    process.exitCode = 1;
  });
  await db.end();
  await browser.close();
}
