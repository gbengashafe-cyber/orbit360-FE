// Revision 4 live acceptance. Uses a dedicated temporary Chrome profile and the real local API/MySQL database.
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
const screenshots = resolve('test-results/staff-movement-rev4');
const profile = await mkdtemp(join(tmpdir(), 'orbit-live-browser-rev4-'));
const backendRoot = resolve('../Orbit360-BE');
const envText = await readFile(join(backendRoot, '.env'), 'utf8');
const env = Object.fromEntries(
  envText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => { const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')]; }),
);
if (env.DB_NAME !== 'orbit360_dev' || !['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST_NAME)) {
  throw new Error('Revision 4 live acceptance requires local orbit360_dev');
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
console.log('LIVE REV4: database connected and fixtures expected');

async function one(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows[0] ?? null;
}
async function all(sql, replacements = []) {
  const [rows] = await db.execute(sql, replacements);
  return rows;
}
async function fixturePerson(key) {
  const person = await one(
    'SELECT u.id userId, e.id employeeId, e.company_id companyId, e.department_id departmentId, e.supervisor_id supervisorId FROM users u JOIN employees e ON e.email=u.email WHERE u.email=?',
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
  await button('New movement');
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
  await button(actionText);
  if (dateId) await chooseDate(dateId, date);
  if (payrollPeriod) {
    const readiness = page.locator('#sm-payroll-ready');
    if (!await readiness.isChecked()) await readiness.check();
    await page.locator('#sm-payrollPeriod').fill(payrollPeriod);
  }
  if (comments !== undefined && await evaluate('!!document.querySelector("#sm-comments")')) await fill('#sm-comments', comments);
  await button('Review decision');
  await wait('!!document.querySelector("[role=dialog]")', 'confirmation dialog');
  const confirmExpression = visibleNamed(actionText, '[role=dialog] button');
  const before = actionRequests.length;
  if (doubleConfirm) await evaluate('(' + confirmExpression + ').click();(' + confirmExpression + ').click()');
  else await click(confirmExpression);
  await wait(expect ? contains(expect) : '!document.querySelector("[role=dialog]")', expect || 'dialog close');
  await auditBrowser();
  return actionRequests.length - before;
}
async function authorizeOfficer(id) { return action('hr.officer', id, 'Authorize request'); }
async function authorizeManager(id, cross = false) {
  return action('hr.manager', id, 'Authorize request', cross ? { payrollPeriod: currentPeriod } : {});
}

try {
  console.log('LIVE REV4: attached isolated Chromium browser through Playwright Core');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  // A — same-SBU end to end, including an incomplete persisted draft.
  console.log('LIVE REV4: scenario A');
  const sameId = await createMovement({
    subject: 'Same SBU Subject', company: 'SM FIXTURE A', department: 'Fixture Target',
    receiver: 'New Supervisor Same SBU', reason: 'Same-SBU live acceptance', saveIncomplete: true,
  });
  await login('hr.manager');
  await goto('/staff-movement/' + sameId, 'Awaiting HR Officer authorization');
  assert.equal(await evaluate('!!(' + visibleNamed('Authorize request', 'button') + ')'), false, 'HR Manager bypassed HR Officer');
  await authorizeOfficer(sameId);
  await login('hr.officer');
  await goto('/staff-movement/' + sameId, 'Awaiting HR Manager authorization');
  assert.equal(await evaluate('!!(' + visibleNamed('Authorize request', 'button') + ')'), false, 'HR Officer performed HR Manager authorization');
  await authorizeManager(sameId);
  const duplicateCount = await action('receiver.same', sameId, 'Accept movement', { doubleConfirm: true, expect: 'Awaiting resumption' });
  assert.equal(duplicateCount, 1, 'Duplicate acceptance request was sent');
  await action('receiver.same', sameId, 'Confirm resumption', { expect: 'Completed' });
  await verifyCompleted(sameId, 'subject.same', 'SM FIXTURE A', 'Fixture Target', 'receiver.same');
  results.push({ scenario: 'A', status: 'pass', requestId: sameId });
  await capture('scenario-a-completed-desktop');

  // B — cross-SBU end to end with payroll readiness and persisted ownership.
  console.log('LIVE REV4: scenario B');
  const crossId = await createMovement({
    subject: 'Cross SBU Subject', company: 'SM FIXTURE B', department: 'Fixture Remote',
    receiver: 'Receiving Supervisor Other SBU', reason: 'Cross-SBU live acceptance',
  });
  await login('hr.narrow');
  await call('Page.navigate', { url: origin + '/staff-movement/' + crossId });
  await wait(contains('Movement request not found'), 'narrow HR scope denial');
  await authorizeOfficer(crossId);
  await authorizeManager(crossId, true);
  await action('receiver.cross', crossId, 'Accept movement', { expect: 'Awaiting resumption' });
  await action('receiver.cross', crossId, 'Confirm resumption', { expect: 'Completed' });
  await verifyCompleted(crossId, 'subject.cross', 'SM FIXTURE B', 'Fixture Remote', 'receiver.cross');
  const payrollRows = await one('SELECT COUNT(*) count FROM payrolls WHERE employee_id=(SELECT id FROM employees WHERE email=?)', [email('subject.cross')]);
  assert.equal(Number(payrollRows.count), 0, 'Cross-SBU test rewrote payroll history');
  results.push({ scenario: 'B', status: 'pass', requestId: crossId });
  await capture('scenario-b-cross-sbu-completed');

  // C — decline, correction, resubmission and a new approval cycle.
  console.log('LIVE REV4: scenario C');
  const leadId = await createMovement({
    subject: 'Subject With Reports', company: 'SM FIXTURE A', department: 'Fixture Target',
    receiver: 'New Supervisor Same SBU', expected: tomorrowDate, reason: 'Initial reason before decline',
  });
  await authorizeOfficer(leadId);
  await authorizeManager(leadId);
  await action('receiver.same', leadId, 'Decline movement', { comments: 'Destination timing changed', expect: 'Returned for correction' });
  await login('initiator');
  await goto('/staff-movement/' + leadId, 'Correct and resubmit');
  await button('Correct and resubmit');
  if (!await evaluate('!!document.querySelector("#sm-reason")')) await click(visibleNamed('Reason', 'nav button'));
  await fill('#sm-reason', 'Corrected after receiving supervisor feedback');
  await button('Continue');
  await button('Resubmit request');
  await wait(contains('Awaiting HR Officer authorization'), 'resubmission restarted');
  await authorizeOfficer(leadId);
  const cycles = await decisionCycles(leadId);
  assert.ok(cycles.some((decision) => Number(decision.cycle) === 1));
  assert.ok(cycles.some((decision) => Number(decision.cycle) === 2));
  results.push({ scenario: 'C', status: 'pass', requestId: leadId });

  // D — early resumption restriction/authorization, D18 block, then HR Manager cancellation.
  console.log('LIVE REV4: scenario D');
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
  await db.execute('UPDATE employees SET supervisor_id=? WHERE id=?', [lead.employeeId, leadReport.employeeId]);
  await action('receiver.same', leadId, 'Confirm resumption', { expect: 'Reassign their direct reports' });
  await action('hr.manager', leadId, 'Cancel movement', { comments: 'Employee cannot resume while reports remain assigned', expect: 'Cancelled' });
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
  await button('Review decision');
  await wait(contains('Enter the reason for the late resumption'), 'late reason validation');
  await fill('#sm-comments', 'Employee resumed after the approved date');
  await button('Review decision');
  await click(visibleNamed('Confirm resumption', '[role=dialog] button'));
  await wait(contains('Reassign their direct reports'), 'D18 after late reason');
  await action('hr.manager', lateId, 'Cancel movement', { comments: 'Late test completed; reports remain assigned', expect: 'Cancelled' });
  results.push({ scenario: 'D', status: 'pass', requestIds: [leadId, lateId] });

  // E — pending amendment, active slot, stale revision, payroll conflict, unauthorized and duplicate submission handling.
  console.log('LIVE REV4: scenario E');
  await login('initiator');
  await openMovement();
  await button('New movement');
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
  await button('Review decision');
  await click(visibleNamed('Withdraw request', '[role=dialog] button'));
  await wait(contains('changed while you were working'), 'stale request handling');
  await call('Page.reload');
  await wait(contains('Withdraw request'), 'fresh draft after stale conflict');
  await action('initiator', conflictDraftId, 'Withdraw request', { expect: 'Withdrawn' });

  // Full reverse request for a payroll-conflict check (D8), initiated by the new live supervisor.
  await login('receiver.cross');
  await openMovement();
  await button('New movement');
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
  results.push({ scenario: 'E', status: 'pass', requestIds: [conflictDraftId, payrollConflictId] });

  // F — direct-route and organizational-scope security.
  console.log('LIVE REV4: scenario F');
  await login('employee');
  await goto('/staff-movement', 'Access denied');
  assert.equal(await evaluate('!!document.querySelector("a[href=\\"/staff-movement\\"]")'), false);
  await login('receiver.same');
  await call('Page.navigate', { url: origin + '/staff-movement/' + crossId });
  await wait(contains('Movement request not found'), 'unrelated supervisor denial');
  await login('migration-checker@orbit360.com');
  await goto('/staff-movement', 'Access denied');
  results.push({ scenario: 'F', status: 'pass' });

  // G — responsive shell, Authorization Center, Notification Center and representative existing routes.
  console.log('LIVE REV4: scenario G');
  await login('hr.officer');
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await goto('/staff-movement', 'Awaiting my authorization');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await capture('scenario-g-mobile-staff-movement');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await wait(contains('Dashboard'), 'mobile navigation drawer');
  await wait('(()=>{const r=document.querySelector("[data-mobile=true]")?.getBoundingClientRect();return r&&r.width>250&&r.x>=-1})()', 'mobile drawer animation');
  await capture('scenario-g-mobile-navigation');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await goto('/authorization-center', 'Authorization center');
  await capture('scenario-g-authorization-center');
  await goto('/notifications', 'Notifications');
  await goto('/dashboard', 'Dashboard');
  await login('test-hr@gmail.com');
  await goto('/leave-approvals', 'Leave');
  await goto('/training-request-reviews', 'Training');
  results.push({ scenario: 'G', status: 'pass' });

  const fixtureUsers = await all("SELECT id FROM users WHERE email LIKE 'sm.fixture.%@example.invalid'");
  const placeholders = fixtureUsers.map(() => '?').join(',');
  const notificationCount = fixtureUsers.length
    ? await one(`SELECT COUNT(*) count FROM notifications WHERE category='STAFF_MOVEMENT' AND recipient_user_id IN (${placeholders})`, fixtureUsers.map((user) => user.id))
    : { count: 0 };
  assert.equal(Number(notificationCount.count), 0, 'Revision 4 unexpectedly dispatched Staff Movement notifications');
  results.push({ notificationDelivery: 'not implemented in Revision 4; zero STAFF_MOVEMENT rows observed', count: Number(notificationCount.count) });

  assert.deepEqual(unexpectedResponses, [], 'Unexpected failed API responses: ' + JSON.stringify(unexpectedResponses));
  const unexpectedConsoleErrors = consoleErrors.filter((message) =>
    !message.includes('Failed to load resource: the server responded with a status of')
    && !/status code (400|403|404|409)/.test(message));
  assert.deepEqual(unexpectedConsoleErrors, [], 'Unexpected browser console errors: ' + JSON.stringify(unexpectedConsoleErrors));
  console.log(JSON.stringify({ result: 'PASS', scenarios: results, screenshots, expectedHttpFailuresObserved: true, handledNegativeConsoleMessages: consoleErrors.length }, null, 2));
} catch (error) {
  console.error('LIVE REV4 FAILURE:', error?.stack || error);
  console.error('LIVE REV4 NETWORK:', JSON.stringify(networkEvents.slice(-20), null, 2));
  console.error('LIVE REV4 CONSOLE:', JSON.stringify(consoleErrors.slice(-20), null, 2));
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
  await context.close().catch(() => {});
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-live-browser-rev4-')) throw new Error('Unexpected browser profile path');
  await pause(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 })
    .catch((error) => console.warn('Temporary browser profile cleanup deferred:', error.code));
}
