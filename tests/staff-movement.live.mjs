// Revision 5 live acceptance. Uses a dedicated temporary Edge profile and the real local API/MySQL database.
// Prerequisites: backend on 3000, frontend on 5173, and `npm run seed:staff-movement:fixtures`.
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const origin = 'http://localhost:5173';
const apiOrigin = 'http://localhost:3000';
const screenshots = resolve('test-results/staff-movement-rev5');
const profile = await mkdtemp(join(tmpdir(), 'orbit-live-browser-rev5-'));
const backendRoot = resolve('../Orbit360-BE');
const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => { const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')]; }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Revision 5 live acceptance requires local orbit360_dev');
}
if (!env.TEST_PASSWORD) throw new Error('TEST_PASSWORD is required');
const requireFromBackend = createRequire(join(backendRoot, 'package.json'));
const mysql = requireFromBackend('mysql2/promise');
const db = await mysql.createConnection({
  host: env.DB_HOST_NAME,
  port: Number(env.DB_PORT),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  multipleStatements: false,
  dateStrings: true,
});

const email = (key) => `sm.fixture.${key}@example.invalid`;
const currentDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const tomorrow = new Date(currentDate + 'T12:00:00Z');
tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
const tomorrowDate = tomorrow.toISOString().slice(0, 10);
const yesterday = new Date(currentDate + 'T12:00:00Z');
yesterday.setUTCDate(yesterday.getUTCDate() - 1);
const yesterdayDate = yesterday.toISOString().slice(0, 10);
const currentPeriod = currentDate.slice(0, 7);
const results = [];
const expectedHttp = new Set([400, 403, 404, 409]);
const unexpectedResponses = [];
const consoleErrors = [];
const actionRequests = [];
const networkEvents = [];
console.log('LIVE REV5: database connected and fixtures expected');

async function one(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows[0] ?? null;
}
async function all(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows;
}
async function waitForNotification(key, eventType, requestId) {
  const person = await fixturePerson(key);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await one(
      'SELECT id,title,message,category,event_type eventType,entity_type entityType,entity_id entityId,read_at readAt,metadata,dedupe_key dedupeKey FROM notifications WHERE recipient_user_id=? AND event_type=? AND entity_type=? AND entity_id=? ORDER BY id DESC LIMIT 1',
      [person.userId, eventType, 'staff_movement', String(requestId)],
    );
    if (row) return row;
    await pause(100);
  }
  throw new Error(`Missing ${eventType} notification for ${key} and movement ${requestId}`);
}
async function assertNoMovementNotification(key, requestId) {
  const person = await fixturePerson(key);
  const row = await one(
    'SELECT COUNT(*) count FROM notifications WHERE recipient_user_id=? AND entity_type=? AND entity_id=?',
    [person.userId, 'staff_movement', String(requestId)],
  );
  assert.equal(Number(row.count), 0, `${key} received an unauthorized movement notification`);
}
async function waitForWorkflowNotification(eventType, entityType, entityId, recipientUserId) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await one(
      'SELECT id FROM notifications WHERE event_type=? AND entity_type=? AND entity_id=? AND recipient_user_id=? ORDER BY id DESC LIMIT 1',
      [eventType, entityType, String(entityId), recipientUserId],
    );
    if (row) return row;
    await pause(100);
  }
  throw new Error(`Missing ${eventType} notification for ${entityType} ${entityId}`);
}
async function fixturePerson(key) {
  const person = await one(
    'SELECT u.id userId, e.id employeeId, e.company_id companyId, e.department_id departmentId, e.supervisor_id supervisorId FROM users u JOIN employees e ON e.id=u.employee_id WHERE u.email=?',
    [email(key)],
  );
  assert.ok(person, 'Missing fixture ' + key);
  return person;
}
async function requestState(id) {
  return one(
    `SELECT r.id,r.status,r.revision,r.employee_id employeeId,r.effective_date expectedDate,d.company_id sourceCompanyId,d.proposed_company_id destinationCompanyId,d.current_department_id sourceDepartmentId,d.proposed_department_id destinationDepartmentId,d.current_supervisor_id sourceSupervisorId,d.receiving_supervisor_id receiverId,d.routing FROM sm_requests r JOIN sm_request_details d ON d.id=r.id WHERE r.id=?`,
    [id],
  );
}
async function decisionCycles(id) {
  return all('SELECT stage_code stage,decision,approval_cycle cycle,request_revision revision FROM sm_approval_decisions WHERE request_id=? ORDER BY id', [id]);
}
async function insertPendingAmendment(key) {
  const person = await fixturePerson(key);
  const [result] = await db.execute(
    "INSERT INTO employee_change_requests(action_type,employee_id,requested_by,status,requester_comment,created_at,reviewed_date) VALUES('UPDATE',?,?, 'PENDING_APPROVAL','Revision 4 isolated test',NOW(),NOW())",
    [person.employeeId, person.userId],
  );
  return result.insertId;
}
async function removePendingAmendment(id) {
  await db.execute('DELETE FROM employee_change_requests WHERE id=?', [id]);
}
async function backdateRequest(id) {
  const [rows] = await db.execute('SELECT form FROM sm_request_details WHERE id=?', [id]);
  const form = typeof rows[0].form === 'string' ? JSON.parse(rows[0].form) : rows[0].form;
  form.expectedResumptionDate = yesterdayDate;
  await db.execute('UPDATE sm_requests SET effective_date=? WHERE id=?', [yesterdayDate, id]);
  await db.execute('UPDATE sm_request_details SET form=? WHERE id=?', [JSON.stringify(form), id]);
}
async function addPayrollConflict(companyName) {
  const company = await one('SELECT id FROM companies WHERE name=?', [companyName]);
  const actor = await fixturePerson('hr.manager');
  const batchId = `SM-LIVE-CONFLICT-${Date.now()}`;
  await db.execute(
    "INSERT INTO payroll_batches(company_id,batch_id,pay_period,total_gross,total_net,record_count,status,created_by,created_at) VALUES(?,?,?,0,0,0,'PENDING_APPROVAL',?,NOW())",
    [company.id, batchId, currentPeriod, actor.userId],
  );
  return batchId;
}
async function removePayrollConflict(batchId) {
  await db.execute('DELETE FROM payroll_batches WHERE batch_id=?', [batchId]);
}
async function verifyCompleted(id, subjectKey, expectedCompany, expectedDepartment, receiverKey) {
  const subject = await fixturePerson(subjectKey);
  const receiver = await fixturePerson(receiverKey);
  const company = await one('SELECT id FROM companies WHERE name=?', [expectedCompany]);
  const department = await one('SELECT id FROM departments WHERE name=? AND company_id=?', [expectedDepartment, company.id]);
  const request = await requestState(id);
  assert.equal(request.status, 'COMPLETED');
  assert.equal(subject.companyId, company.id);
  assert.equal(subject.departmentId, department.id);
  assert.equal(subject.supervisorId, receiver.employeeId);
  const history = await one('SELECT COUNT(*) count FROM employee_assignment_history WHERE source=? AND source_id=?', ['STAFF_MOVEMENT', id]);
  const resumption = await one('SELECT actual_date actualDate,confirmed_at confirmedAt FROM sm_resumptions WHERE request_id=?', [id]);
  assert.equal(Number(history.count), 1);
  const actualDate = String(resumption.actualDate).slice(0, 10);
  assert.equal(actualDate, currentDate);
  assert.ok(resumption.confirmedAt);
}

await mkdir(screenshots, { recursive: true });
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.BROWSER_BIN,
  headless: true,
  viewport: { width: 1440, height: 1000 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const page = context.pages()[0] ?? await context.newPage();
const cdp = await context.newCDPSession(page);
page.on('response', (response) => {
  const url = response.url();
  const status = response.status();
  if (url.includes('/staff-movement/')) networkEvents.push({ status, url });
  if (url.startsWith(apiOrigin) && status >= 400 && !expectedHttp.has(status)) unexpectedResponses.push({ status, url });
});
page.on('request', (request) => {
  const url = request.url();
  if (request.method() === 'POST' && url.includes('/staff-movement/requests/') && url.endsWith('/actions')) {
    actionRequests.push({ url, method: request.method(), postData: request.postData() });
  }
});
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
function call(method, params = {}) {
  return cdp.send(method, params);
}
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function installBrowserAudit() {
  await evaluate(`(()=>{
    if(window.__orbitBrowserAuditInstalled)return;
    window.__orbitBrowserAuditInstalled=true;
    window.__orbitBrowserErrors=[];
    addEventListener('error',event=>window.__orbitBrowserErrors.push(String(event.error?.stack||event.message||'window error')));
    addEventListener('unhandledrejection',event=>window.__orbitBrowserErrors.push(String(event.reason?.stack||event.reason||'unhandled rejection')));
    const originalConsoleError=console.error.bind(console);
    console.error=(...args)=>{window.__orbitBrowserErrors.push(args.map(value=>String(value)).join(' '));originalConsoleError(...args)};
  })()`);
}
async function auditBrowser() {
  const audit = await evaluate(`(()=>{
    const errors=Array.isArray(window.__orbitBrowserErrors)?window.__orbitBrowserErrors.splice(0):[];
    const resources=performance.getEntriesByType('resource').map(({name,responseStatus})=>({name,responseStatus}));
    performance.clearResourceTimings();
    return {errors,resources};
  })()`);
  consoleErrors.push(...audit.errors);
}
async function wait(expression, label = expression) {
  for (let attempt = 0; attempt < 450; attempt += 1) {
    if (await evaluate(expression)) return;
    await pause(100);
  }
  throw new Error('Timed out waiting for ' + label + '. Page: ' + String(await evaluate('document.body.innerText')).slice(-1200));
}
const css = (selector) => 'document.querySelector(' + JSON.stringify(selector) + ')';
const visibleNamed = (text, selector = 'button,a,[role=menuitem],[role=option]') =>
  'Array.from(document.querySelectorAll(' + JSON.stringify(selector) + ')).find(el=>el.getClientRects().length&&el.textContent.trim()===' + JSON.stringify(text) + ')';
const contains = (text) => 'document.body?.innerText?.includes(' + JSON.stringify(text) + ')';
async function click(expression) {
  await wait('!!(' + expression + ')', 'click target');
  await evaluate('(' + expression + ').scrollIntoView({block:"center",behavior:"instant"})');
  const point = await evaluate('(()=>{const r=(' + expression + ').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
}
const button = (text) => click(visibleNamed(text, 'button'));
async function fill(selector, value) {
  await click(css(selector));
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', modifiers: 2, windowsVirtualKeyCode: 65 });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', modifiers: 2, windowsVirtualKeyCode: 65 });
  await call('Input.insertText', { text: String(value) });
  await evaluate('(' + css(selector) + ').dispatchEvent(new Event("change",{bubbles:true}))');
}
async function selectOption(id, option) {
  await wait('!!' + css('#sm-' + id) + '&&!'+ css('#sm-' + id) + '.disabled', id + ' enabled');
  await click(css('#sm-' + id));
  const optionExpression = 'Array.from(document.querySelectorAll("[role=option]")).find(el=>el.getClientRects().length&&el.textContent.includes(' + JSON.stringify(option) + '))';
  for (let attempt = 0; attempt < 225 && !await evaluate('!!(' + optionExpression + ')'); attempt += 1) {
    if (!await evaluate('!!document.querySelector("[role=listbox]")')) await click(css('#sm-' + id));
    await pause(200);
  }
  await wait('!!(' + optionExpression + ')', option + ' option');
  await click(optionExpression);
  await wait(css('#sm-' + id) + '.textContent.includes(' + JSON.stringify(option) + ')', option + ' selected');
}
async function chooseDate(id, iso) {
  await click(css('#sm-' + id));
  const day = String(Number(iso.slice(-2)));
  const expression = 'Array.from(document.querySelectorAll("button[role=gridcell]:not(:disabled)")).find(el=>el.textContent.trim()===' + JSON.stringify(day) + '&&!el.className.includes("day-outside"))';
  await click(expression);
  await wait(css('#sm-' + id) + '.textContent.trim()!=="Select date"', id + ' date selected');
}
async function capture(name) {
  const data = (await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data;
  const path = join(screenshots, name + '.png');
  await writeFile(path, Buffer.from(data, 'base64'));
  await auditBrowser();
  return path;
}
async function goto(path, expected) {
  await call('Page.navigate', { url: origin + path });
  await wait(contains(expected), expected);
  await installBrowserAudit();
  await auditBrowser();
}
async function login(keyOrEmail) {
  const address = keyOrEmail.includes('@') ? keyOrEmail : email(keyOrEmail);
  await call('Page.navigate', { url: origin + '/login?bootstrap=' + Date.now() });
  await wait('location.origin===' + JSON.stringify(origin) + '&&!!document.body', 'application origin before sign in');
  await evaluate('localStorage.clear();sessionStorage.clear()');
  await goto('/login?fixture=' + encodeURIComponent(address), 'Sign in');
  await page.locator('#email').fill(address);
  await page.locator('#password').fill(env.TEST_PASSWORD);
  await page.getByRole('button', { name: 'Log In', exact: true }).click();
  try {
    await page.waitForURL('**/dashboard', { timeout: 20000 });
  } catch {
    throw new Error('Sign-in failed for isolated fixture ' + keyOrEmail + '. Page: ' + String(await evaluate('document.body.innerText')).slice(-800));
  }
}
async function browserApiStatus(path, method = 'GET', body) {
  return evaluate(`fetch(${JSON.stringify(apiOrigin)}+${JSON.stringify(path)},{method:${JSON.stringify(method)},credentials:'include',headers:{'Content-Type':'application/json','Authorization':'Bearer '+localStorage.getItem('orbit360-access-token')}${body === undefined ? '' : `,body:${JSON.stringify(JSON.stringify(body))}`}}).then(r=>r.status)`);
}
async function choose(selector, optionText) {
  await page.locator(selector).click();
  await page.getByRole('option', { name: new RegExp(optionText, 'i') }).click();
}
// Picks a day in the shared date picker.
async function pickDate(page, trigger, iso) {
  const [year, month, day] = iso.split('-').map(Number);
  await trigger.click();
  const calendar = page.getByRole('dialog').last();
  await calendar.locator('select[name=years]').selectOption(String(year));
  await calendar.locator('select[name=months]').selectOption(String(month - 1));
  await calendar.locator('button[name=day]:not(.day-outside)').getByText(String(day), { exact: true }).first().click();
}
async function createPendingSupervisorApprovals() {
  const subject = await fixturePerson('subject.same');
  await login('subject.same');
  await goto('/leave-management', 'Leave');
  await page.getByRole('button', { name: 'New leave request' }).click();
  await page.getByRole('dialog').waitFor();
  await choose('#leave_type', 'Unpaid Leave');
  await pickDate(page, page.locator('#start_date'), tomorrowDate);
  await pickDate(page, page.locator('#end_date'), tomorrowDate);
  await page.locator('#reason').fill('Revision 5 pending approval reassignment');
  await page.getByRole('dialog').getByRole('button', { name: 'Submit request' }).click();
  let leave;
  for (let attempt = 0; attempt < 50 && !leave; attempt += 1) {
    leave = await one("SELECT id FROM leaves WHERE employee_id=? AND status='PENDING_APPROVAL' ORDER BY id DESC LIMIT 1", [subject.employeeId]);
    if (!leave) await pause(100);
  }
  assert.ok(leave?.id, 'Pending leave request was not created through the UI');

  await goto('/request-training', 'Training requests');
  await page.getByRole('button', { name: 'New training request' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.locator('#trainingType').click(); await page.getByRole('option', { name: 'Technical skills' }).click();
  await dialog.locator('#trainingTitle').fill('Revision 5 reassignment training');
  await dialog.locator('#trainingDescription').fill('Real workflow request for notification acceptance');
  await dialog.locator('#businessJustification').fill('Verify current-supervisor authorization');
  await dialog.locator('#skillsToGain').fill('Workflow verification');
  await dialog.locator('#deliveryMethod').click(); await page.getByRole('option', { name: 'Online' }).click();
  await dialog.locator('#preferredTimeframe').click(); await page.getByRole('option', { name: 'Within 1 month' }).click();
  await dialog.locator('#estimatedDuration').fill('8 hours');
  await dialog.locator('#estimatedCost').fill('1000');
  await dialog.locator('#trainingProvider').fill('Synthetic provider');
  await dialog.getByRole('button', { name: 'Submit request' }).click();
  let training;
  for (let attempt = 0; attempt < 50 && !training; attempt += 1) {
    training = await one("SELECT id FROM training_requests WHERE employee_id=? AND status='PENDING_SUPERVISOR_APPROVAL' ORDER BY created_at DESC LIMIT 1", [subject.employeeId]);
    if (!training) await pause(100);
  }
  assert.ok(training?.id, 'Pending training request was not created through the UI');
  const initiator = await fixturePerson('initiator');
  await waitForWorkflowNotification('LEAVE_APPLIED', 'leave', leave.id, subject.userId);
  await waitForWorkflowNotification('LEAVE_REVIEW', 'leave', leave.id, initiator.userId);
  await waitForWorkflowNotification('TRAINING_APPLIED', 'training_request', training.id, subject.userId);
  await waitForWorkflowNotification('TRAINING_SUPERVISOR_REVIEW', 'training_request', training.id, initiator.userId);
  const premature = await one(
    'SELECT COUNT(*) count FROM notifications WHERE (event_type="LEAVE_APPROVED" AND entity_type="leave" AND entity_id=?) OR (event_type="TRAINING_HR_REVIEW" AND entity_type="training_request" AND entity_id=?)',
    [String(leave.id), String(training.id)],
  );
  assert.equal(Number(premature.count), 0, 'A later-stage reviewer was notified prematurely');
  return { leaveId: Number(leave.id), trainingId: String(training.id) };
}
async function openMovement() {
  await goto('/staff-movement', 'Staff movement');
}
async function openFirstRow() {
  await wait('!!document.querySelector("tbody a")', 'movement row');
  await click('document.querySelector("tbody a")');
  await wait(contains('Assignment'), 'movement details');
}
async function createMovement({ subject, company, department, receiver, expected = currentDate, reason, saveIncomplete = false }) {
  await login('initiator');
  await openMovement();
  const newMovement = page.getByRole('button', { name: 'New movement', exact: true });
  await newMovement.waitFor({ state: 'visible' });
  await newMovement.click();
  await pause(750);
  if (!(await evaluate(contains('Only your active direct reports are eligible'))) && (await newMovement.isVisible())) {
    await newMovement.click();
  }
  await wait(contains('Only your active direct reports are eligible'), 'new movement wizard');
  await selectOption('employeeId', subject);
  if (saveIncomplete) {
    await button('Save draft');
    await wait(contains('No matching movements') + '||!!document.querySelector("tbody a")', 'draft list');
    await call('Page.reload');
    await wait('!!document.querySelector("tbody a")', 'saved draft after refresh');
    await openFirstRow();
    await button('Edit request');
  }
  await button('Continue');
  await wait(contains('Department and receiving-supervisor choices'), 'destination step');
  await selectOption('destinationCompanyId', company);
  await selectOption('destinationDepartmentId', department);
  await selectOption('receivingSupervisorId', receiver);
  await chooseDate('expectedResumptionDate', expected);
  await button('Continue');
  await wait(contains('Record the approved business reason'), 'reason step');
  await fill('#sm-reason', reason);
  await fill('#sm-additionalInformation', 'Revision 4 isolated live acceptance');
  await button('Continue');
  await wait(contains('Review movement'), 'review step');
  await button('Submit request');
  await wait(contains('Awaiting HR Officer authorization'), 'submitted movement');
  await auditBrowser();
  return Number(await evaluate('location.pathname.split("/").pop()'));
}
async function action(key, id, actionText, { comments, dateId, date, payrollPeriod, doubleConfirm = false, expect } = {}) {
  await login(key);
  await goto('/staff-movement/' + id, actionText);
  await page.getByRole('button', { name: actionText, exact: true }).first().click();
  if (dateId) await chooseDate(dateId, date);
  if (payrollPeriod) {
    const readiness = page.locator('#sm-payroll-ready');
    if (!await readiness.isChecked()) await readiness.check();
    await page.locator('#sm-payrollPeriod').fill(payrollPeriod);
  }
  if (comments !== undefined && await evaluate('!!document.querySelector("#sm-comments")')) await fill('#sm-comments', comments);
  const visibleDialog = 'Array.from(document.querySelectorAll("[role=dialog]")).some((element)=>element.getClientRects().length>0)';
  if (!(await evaluate(visibleDialog))) {
    await page.getByRole('button', { name: actionText, exact: true }).last().click();
  }
  await wait(visibleDialog, 'confirmation dialog');
  const confirmButton = page
    .locator('[role=dialog]:visible')
    .getByRole('button')
    .filter({ hasNotText: /^(Cancel|Close)$/ })
    .last();
  const before = actionRequests.length;
  if (doubleConfirm) await confirmButton.evaluate((element) => { element.click(); element.click(); });
  else await confirmButton.click();
  await wait(expect ? contains(expect) : '!document.querySelector("[role=dialog]")', expect || 'dialog close');
  await auditBrowser();
  return actionRequests.length - before;
}
async function authorizeOfficer(id) { return action('hr.officer', id, 'Authorize request'); }
async function authorizeManager(id, cross = false) {
  return action('hr.manager', id, 'Approve request', cross ? { payrollPeriod: currentPeriod } : {});
}

try {
  console.log('LIVE REV5: attached isolated Microsoft Edge through Playwright Core');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  const pendingApprovals = await createPendingSupervisorApprovals();

  // A — same-SBU end to end, including an incomplete persisted draft.
  console.log('LIVE REV5: same-SBU notification workflow');
  const sameId = await createMovement({
    subject: 'Same SBU Subject', company: 'SM FIXTURE A', department: 'Fixture Target',
    receiver: 'New Supervisor Same SBU', reason: 'Same-SBU live acceptance', saveIncomplete: true,
  });
  await waitForNotification('hr.officer', 'SUBMITTED', sameId);
  await assertNoMovementNotification('subject.same', sameId);
  await login('hr.manager');
  await goto('/staff-movement/' + sameId, 'Awaiting HR Officer authorization');
  assert.equal(await evaluate('!!(' + visibleNamed('Authorize request', 'button') + ')'), false, 'HR Manager bypassed HR Officer');
  await authorizeOfficer(sameId);
  await waitForNotification('hr.manager', 'HR_OFFICER_AUTHORIZED', sameId);
  await login('hr.officer');
  await goto('/staff-movement/' + sameId, 'Awaiting HR Manager authorization');
  assert.equal(await evaluate('!!(' + visibleNamed('Authorize request', 'button') + ')'), false, 'HR Officer performed HR Manager authorization');
  await authorizeManager(sameId);
  await waitForNotification('receiver.same', 'HR_MANAGER_AUTHORIZED', sameId);
  const duplicateCount = await action('receiver.same', sameId, 'Accept movement', { doubleConfirm: true, expect: 'Awaiting resumption' });
  assert.equal(duplicateCount, 1, 'Duplicate acceptance request was sent');
  await waitForNotification('initiator', 'ACCEPTED', sameId);
  await action('receiver.same', sameId, 'Confirm resumption', { expect: 'Completed' });
  await verifyCompleted(sameId, 'subject.same', 'SM FIXTURE A', 'Fixture Target', 'receiver.same');
  await waitForNotification('subject.same', 'COMPLETED', sameId);
  await waitForNotification('receiver.same', 'SUPERVISOR_APPROVALS_REASSIGNED', sameId);
  await login('initiator');
  assert.equal(
    await browserApiStatus(`/api/v1/leaves/${pendingApprovals.leaveId}/status`, 'PATCH', { action: 'approved' }),
    404,
    'Previous supervisor enumerated or approved reassigned leave through an old link',
  );
  assert.equal(
    await browserApiStatus(`/api/v1/training-requests/${pendingApprovals.trainingId}/supervisor-approval`, 'PUT', { approved: true }),
    404,
    'Previous supervisor enumerated or approved reassigned training through an old link',
  );
  await login('receiver.same');
  assert.equal(await browserApiStatus(`/api/v1/leaves/${pendingApprovals.leaveId}`), 200);
  assert.equal(await browserApiStatus(`/api/v1/training-requests/${pendingApprovals.trainingId}`), 200);
  results.push({ scenario: 'C', status: 'pass', requestId: sameId });
  results.push({ scenario: 'F', status: 'pass', leaveId: pendingApprovals.leaveId, trainingId: pendingApprovals.trainingId });
  await capture('scenario-c-completed-desktop');

  // B — cross-SBU end to end with payroll readiness and persisted ownership.
  console.log('LIVE REV5: cross-SBU notification workflow');
  const crossId = await createMovement({
    subject: 'Cross SBU Subject', company: 'SM FIXTURE B', department: 'Fixture Remote',
    receiver: 'Receiving Supervisor Other SBU', reason: 'Cross-SBU live acceptance',
  });
  await waitForNotification('hr.officer', 'SUBMITTED', crossId);
  await assertNoMovementNotification('hr.narrow', crossId);
  await login('hr.narrow');
  await call('Page.navigate', { url: origin + '/staff-movement/' + crossId });
  await wait(contains('Movement request not found'), 'narrow HR scope denial');
  await authorizeOfficer(crossId);
  await authorizeManager(crossId, true);
  await action('receiver.cross', crossId, 'Accept movement', { expect: 'Awaiting resumption' });
  await action('receiver.cross', crossId, 'Confirm resumption', { expect: 'Completed' });
  await verifyCompleted(crossId, 'subject.cross', 'SM FIXTURE B', 'Fixture Remote', 'receiver.cross');
  await waitForNotification('subject.cross', 'COMPLETED', crossId);
  await waitForNotification('hr.officer', 'PAYROLL_ELIGIBILITY_REASSIGNED', crossId);
  await waitForNotification('hr.manager', 'PAYROLL_ELIGIBILITY_REASSIGNED', crossId);
  const payrollRows = await one('SELECT COUNT(*) count FROM payrolls WHERE employee_id=(SELECT id FROM employees WHERE email=?)', [email('subject.cross')]);
  assert.equal(Number(payrollRows.count), 0, 'Cross-SBU test rewrote payroll history');
  results.push({ scenario: 'D', status: 'pass', requestId: crossId });
  await capture('scenario-d-cross-sbu-completed');

  // C — decline, correction, resubmission and a new approval cycle.
  console.log('LIVE REV5: decline, return and resubmission');
  const leadId = await createMovement({
    subject: 'Subject With Reports', company: 'SM FIXTURE A', department: 'Fixture Target',
    receiver: 'New Supervisor Same SBU', expected: tomorrowDate, reason: 'Initial reason before decline',
  });
  await authorizeOfficer(leadId);
  await authorizeManager(leadId);
  await action('receiver.same', leadId, 'Decline movement', { comments: 'Destination timing changed', expect: 'Returned for correction' });
  await waitForNotification('initiator', 'DECLINED', leadId);
  await assertNoMovementNotification('subject.lead', leadId);
  await login('initiator');
  await goto('/staff-movement/' + leadId, 'Correct and resubmit');
  await button('Correct and resubmit');
  if (!await evaluate('!!document.querySelector("#sm-reason")')) await click(visibleNamed('Reason', 'nav button'));
  await page.locator('#sm-reason').fill('Corrected after receiving supervisor feedback');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const resubmit = page.getByRole('button', { name: 'Resubmit request', exact: true });
  await resubmit.waitFor();
  await resubmit.click();
  await wait(contains('Awaiting HR Officer authorization'), 'resubmission restarted');
  const resubmittedNotice = await waitForNotification('hr.officer', 'RESUBMITTED', leadId);
  assert.match(resubmittedNotice.dedupeKey, new RegExp(`^RESUBMITTED:${leadId}:`));
  await authorizeOfficer(leadId);
  const cycles = await decisionCycles(leadId);
  assert.ok(cycles.some((decision) => Number(decision.cycle) === 1));
  assert.ok(cycles.some((decision) => Number(decision.cycle) === 2));
  results.push({ scenario: 'E', status: 'pass', requestId: leadId });

  // D — early resumption restriction/authorization, D18 block, then HR Manager cancellation.
  console.log('LIVE REV5: resumption validation and cancellation');
  await authorizeManager(leadId);
  await action('receiver.same', leadId, 'Accept movement', { expect: 'Awaiting resumption' });
  const lead = await fixturePerson('subject.lead');
  const initiator = await fixturePerson('initiator');
  const leadReport = await fixturePerson('lead.report');
  await db.execute('UPDATE employees SET supervisor_id=? WHERE id=?', [initiator.employeeId, leadReport.employeeId]);
  await action('receiver.same', leadId, 'Confirm resumption', { expect: 'needs HR authorization of that revised date' });
  await action('hr.officer', leadId, 'Authorize early resumption', {
    dateId: 'revisedResumptionDate', date: currentDate, comments: 'Supported for isolated acceptance', expect: 'Awaiting resumption',
  });
  await waitForNotification('receiver.same', 'RESUMPTION_DATE_AUTHORIZED', leadId);
  await db.execute('UPDATE employees SET supervisor_id=? WHERE id=?', [lead.employeeId, leadReport.employeeId]);
  await action('receiver.same', leadId, 'Confirm resumption', { expect: 'Reassign their direct reports' });
  const failedCompletionNotice = await one(
    "SELECT COUNT(*) count FROM notifications WHERE event_type='COMPLETED' AND entity_type='staff_movement' AND entity_id=?",
    [String(leadId)],
  );
  assert.equal(Number(failedCompletionNotice.count), 0, 'Failed completion emitted a completion notification');
  await action('hr.manager', leadId, 'Cancel movement', { comments: 'Employee cannot resume while reports remain assigned', expect: 'Cancelled' });
  await waitForNotification('initiator', 'CANCELLED', leadId);
  const cancelledLead = await requestState(leadId);
  assert.equal(cancelledLead.status, 'CANCELLED');
  assert.equal(lead.supervisorId, initiator.employeeId, 'Cancellation changed employee assignment');

  // Late resumption requires a reason; completion remains blocked by D18, then cancel.
  const lateId = await createMovement({
    subject: 'Subject With Reports', company: 'SM FIXTURE A', department: 'Fixture Target',
    receiver: 'New Supervisor Same SBU', reason: 'Late resumption validation',
  });
  await authorizeOfficer(lateId);
  await authorizeManager(lateId);
  await action('receiver.same', lateId, 'Accept movement', { expect: 'Awaiting resumption' });
  await backdateRequest(lateId);
  await login('receiver.same');
  await goto('/staff-movement/' + lateId, 'Confirm resumption');
  await button('Confirm resumption');
  await button('Confirm resumption');
  await wait(contains('Enter the reason for the late resumption'), 'late reason validation');
  await fill('#sm-comments', 'Employee resumed after the approved date');
  await button('Confirm resumption');
  await click(visibleNamed('Confirm resumption', '[role=dialog] button'));
  await wait(contains('Reassign their direct reports'), 'D18 after late reason');
  await action('hr.manager', lateId, 'Cancel movement', { comments: 'Late test completed; reports remain assigned', expect: 'Cancelled' });
  results.push({ check: 'resumption-and-cancellation-negative-cases', status: 'pass', requestIds: [leadId, lateId] });

  // E — pending amendment, active slot, stale revision, payroll conflict, unauthorized and duplicate submission handling.
  console.log('LIVE REV5: negative completion and deduplication');
  await login('initiator');
  await openMovement();
  await page.getByRole('button', { name: 'New movement', exact: true }).click();
  await selectOption('employeeId', 'Subject With Reports');
  await button('Continue');
  await selectOption('destinationCompanyId', 'SM FIXTURE A');
  await selectOption('destinationDepartmentId', 'Fixture Target');
  await selectOption('receivingSupervisorId', 'New Supervisor Same SBU');
  await chooseDate('expectedResumptionDate', currentDate);
  await button('Continue');
  await fill('#sm-reason', 'Pending amendment conflict');
  await button('Continue');
  const amendmentId = await insertPendingAmendment('subject.lead');
  await button('Submit request');
  await wait(contains('pending employee-record amendment'), 'pending amendment conflict');
  assert.ok(await evaluate('document.querySelector("#sm-reason")===null||document.body.innerText.includes("Pending amendment conflict")'), 'form content was lost');
  await removePendingAmendment(amendmentId);
  const conflictDraft = await one(
    "SELECT r.id FROM sm_requests r JOIN employees e ON e.id=r.employee_id WHERE e.email=? AND r.status='DRAFT' ORDER BY r.id DESC LIMIT 1",
    [email('subject.lead')],
  );
  assert.ok(conflictDraft?.id, 'Persisted conflict draft was not found');
  const conflictDraftId = Number(conflictDraft.id);
  await call('Page.navigate', { url: origin + '/staff-movement/new' });
  await wait(contains('Only your active direct reports are eligible'), 'new request with active slot');
  assert.equal(await evaluate('document.body.innerText.includes("Subject With Reports")'), false, 'active movement subject remained selectable');
  await call('Page.navigate', { url: origin + '/staff-movement/' + conflictDraftId });
  await wait(contains('Withdraw request'), 'conflict draft detail');
  await db.execute('UPDATE sm_requests SET revision=revision+1 WHERE id=?', [conflictDraftId]);
  await button('Withdraw request');
  await click(visibleNamed('Withdraw request', '[role=dialog] button'));
  await wait(contains('changed while you were working'), 'stale request handling');
  await call('Page.reload');
  await wait(contains('Withdraw request'), 'fresh draft after stale conflict');
  await action('initiator', conflictDraftId, 'Withdraw request', { expect: 'Withdrawn' });

  // Full reverse request for a payroll-conflict check (D8), initiated by the new live supervisor.
  await login('receiver.cross');
  await openMovement();
  await page.getByRole('button', { name: 'New movement', exact: true }).click();
  await selectOption('employeeId', 'Cross SBU Subject');
  await button('Continue');
  await selectOption('destinationCompanyId', 'SM FIXTURE A');
  await selectOption('destinationDepartmentId', 'Fixture Target');
  await selectOption('receivingSupervisorId', 'New Supervisor Same SBU');
  await chooseDate('expectedResumptionDate', currentDate);
  await button('Continue');
  await fill('#sm-reason', 'Payroll conflict acceptance');
  await button('Continue');
  await button('Submit request');
  await wait(contains('Awaiting HR Officer authorization'), 'reverse request submitted');
  const payrollConflictId = Number(await evaluate('location.pathname.split("/").pop()'));
  await authorizeOfficer(payrollConflictId);
  await authorizeManager(payrollConflictId, true);
  const batchId = await addPayrollConflict('SM FIXTURE A');
  await action('receiver.same', payrollConflictId, 'Accept movement', { expect: 'Awaiting resumption' });
  await action('receiver.same', payrollConflictId, 'Confirm resumption', { expect: 'destination SBU has already generated payroll' });
  assert.equal((await requestState(payrollConflictId)).status, 'AWAITING_RESUMPTION');
  await removePayrollConflict(batchId);
  await action('hr.manager', payrollConflictId, 'Cancel movement', { comments: 'Payroll conflict verified', expect: 'Cancelled' });
  results.push({ check: 'conflicts-and-deduplication', status: 'pass', requestIds: [conflictDraftId, payrollConflictId] });

  // F — direct-route and organizational-scope security.
  console.log('LIVE REV5: notification and movement security');
  await login('employee');
  await goto('/staff-movement', 'Access denied');
  assert.equal(await evaluate('!!document.querySelector("a[href=\\"/staff-movement\\"]")'), false);
  await login('receiver.same');
  await call('Page.navigate', { url: origin + '/staff-movement/' + crossId });
  await wait(contains('Movement request not found'), 'unrelated supervisor denial');
  await login('migration-checker@orbit360.com');
  await goto('/staff-movement', 'Access denied');
  const officerNotice = await waitForNotification('hr.officer', 'PAYROLL_ELIGIBILITY_REASSIGNED', crossId);
  await login('hr.narrow');
  const foreignReadStatus = await evaluate(`fetch(${JSON.stringify(apiOrigin + '/api/v1/notifications/' + officerNotice.id + '/read')},{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json','Authorization':'Bearer '+localStorage.getItem('orbit360-access-token')}}).then(r=>r.status)`);
  assert.equal(foreignReadStatus, 404, 'Out-of-scope account changed another user notification');
  await goto('/notifications', 'Notifications');
  await page.getByPlaceholder('Search notifications').fill('Payroll eligibility');
  await pause(700);
  assert.equal(await evaluate('document.body.innerText.includes("Payroll eligibility reassigned")'), false, 'Account switch exposed previous-user notification state');
  results.push({ scenario: 'G', status: 'pass' });

  // G — responsive shell, Authorization Center, Notification Center and representative existing routes.
  console.log('LIVE REV5: Notification Center, polling and responsive UI');
  await login('hr.officer');
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await goto('/staff-movement', 'Awaiting my authorization');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await capture('scenario-g-mobile-staff-movement');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await wait('(()=>{const el=document.querySelector("[data-mobile=true]");return el&&el.getClientRects().length>0})()', 'mobile navigation drawer');
  await wait('(()=>{const r=document.querySelector("[data-mobile=true]")?.getBoundingClientRect();return r&&r.width>250&&r.x>=-1})()', 'mobile drawer animation');
  assert.ok(await page.getByRole('heading', { name: 'Navigation' }).count(), 'Mobile navigation title was not rendered');
  await capture('scenario-g-mobile-navigation');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await goto('/authorization-center', 'Authorization center');
  await capture('scenario-g-authorization-center');
  await goto('/notifications', 'Notifications');
  assert.ok(await evaluate('!!' + css('input[placeholder="Search notifications"]')));
  await page.getByPlaceholder('Search notifications').fill('Payroll eligibility');
  await pause(700);
  await wait(contains('Payroll eligibility reassigned'), 'notification search result');
  const readToggle = page.getByRole('button', { name: /Mark (read|unread)/ }).first();
  if ((await readToggle.textContent()).trim() === 'Mark read') await readToggle.click();
  await wait(contains('Mark unread'), 'read-state update');
  await call('Page.reload');
  await wait(contains('Mark unread'), 'read-state persistence after refresh');
  await page.getByRole('button', { name: 'Mark unread' }).first().click();
  await wait(contains('Mark read'), 'mark unread action');
  await goto('/notifications/preferences', 'Notification Preferences');
  assert.ok(await evaluate('document.body.innerText.includes("Staff Movement")'));
  await goto('/notifications', 'Notifications');
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await capture('scenario-h-notification-center-mobile');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await goto('/dashboard', 'Employment summary');
  await login('test-hr@gmail.com');
  await goto('/leave-approvals', 'Leave');
  await goto('/training-request-reviews', 'Training');
  results.push({ check: 'responsive-notification-center', status: 'pass' });

  const fixtureUsers = await all("SELECT id FROM users WHERE email LIKE 'sm.fixture.%@example.invalid'");
  const placeholders = fixtureUsers.map(() => '?').join(',');
  const notificationCount = fixtureUsers.length
    ? await one(`SELECT COUNT(*) count FROM notifications WHERE category='STAFF_MOVEMENT' AND recipient_user_id IN (${placeholders})`, fixtureUsers.map((user) => user.id))
    : { count: 0 };
  assert.ok(Number(notificationCount.count) > 0, 'Revision 5 did not persist Staff Movement notifications');
  const duplicates = await all(
    `SELECT recipient_user_id,dedupe_key,COUNT(*) count FROM notifications WHERE category='STAFF_MOVEMENT' AND recipient_user_id IN (${placeholders}) GROUP BY recipient_user_id,dedupe_key HAVING COUNT(*)>1`,
    fixtureUsers.map((user) => user.id),
  );
  assert.deepEqual(duplicates, [], 'Duplicate Staff Movement notification rows were persisted');
  results.push({ notificationDelivery: 'implemented and persisted after commit', count: Number(notificationCount.count) });

  assert.deepEqual(unexpectedResponses, [], 'Unexpected failed API responses: ' + JSON.stringify(unexpectedResponses));
  const unexpectedConsoleErrors = consoleErrors.filter((message) =>
    !message.includes('Failed to load resource: the server responded with a status of')
    && !/status code (400|403|404|409)/.test(message));
  assert.deepEqual(unexpectedConsoleErrors, [], 'Unexpected browser console errors: ' + JSON.stringify(unexpectedConsoleErrors));
  console.log(JSON.stringify({ result: 'PASS', revision: 5, scenarios: results, screenshots, expectedHttpFailuresObserved: true, handledNegativeConsoleMessages: consoleErrors.length }, null, 2));
} catch (error) {
  console.error('LIVE REV5 FAILURE:', error?.stack || error);
  console.error('LIVE REV5 NETWORK:', JSON.stringify(networkEvents.slice(-20), null, 2));
  console.error('LIVE REV5 CONSOLE:', JSON.stringify(consoleErrors.slice(-20), null, 2));
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
  await context.close().catch(() => {});
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-live-browser-rev5-')) throw new Error('Unexpected browser profile path');
  await pause(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 })
    .catch((error) => console.warn('Temporary browser profile cleanup deferred:', error.code));
}
