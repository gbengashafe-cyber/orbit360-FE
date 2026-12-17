// Run after `npm run build` with BROWSER_BIN pointing to Chromium, Chrome or Edge.
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const root = resolve('dist');
const profile = await mkdtemp(join(tmpdir(), 'orbit-movement-rev4-ui-'));
const calls = [];
const state = { persona: 'supervisor', writes: 0, revision: 4 };
const capabilities = () => state.persona === 'hr'
  ? { initiate: false, hrOfficer: true, hrManager: true, configure: true }
  : { initiate: true, hrOfficer: false, hrManager: false, configure: false };
const options = () => ({
  employeeId: 10,
  capabilities: capabilities(),
  hrScope: { officer: null, manager: null },
  companies: [{ id: 1, name: 'SBU A' }, { id: 2, name: 'SBU B' }],
  team: [{ id: 11, name: 'Ada Subject', staffId: 'SM-011', status: 'ACTIVE', companyId: 1, companyName: 'SBU A', departmentId: 1, departmentName: 'Operations', supervisorId: 10, supervisorName: 'Ife Initiator', hasActiveMovement: false }],
});
const summary = {
  id: 77,
  reference: 'ORB/SM/2026/0077',
  revision: state.revision,
  status: 'PENDING_RECEIVING_SUPERVISOR_ACCEPTANCE',
  employee: { id: 11, name: 'Ada Subject', staffId: 'SM-011' },
  current: { companyId: 1, companyName: 'SBU A', departmentId: 1, departmentName: 'Operations', supervisorId: 10, supervisorName: 'Ife Initiator' },
  proposed: { companyId: 2, companyName: 'SBU B', departmentId: 2, departmentName: 'Finance', receivingSupervisorId: 12, receivingSupervisorName: 'Bola Receiver' },
  crossSbu: true,
  expectedResumptionDate: '2026-12-10',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const path = url.pathname;
    if (path === '/config.js') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(
        'window.RUNTIME_CONFIG={API_URL:location.origin+"/api"};' +
        'localStorage.setItem("orbit360-access-token","revision-4-browser");' +
        'localStorage.setItem("orbit360-current-user",' +
        JSON.stringify(JSON.stringify({ id: 1, isHR: true, isSupervisor: true, permissions: ['REVIEW_STAFF_MOVEMENT', 'APPROVE_STAFF_MOVEMENT'], employeeData: { id: 10 }, lastFetched: Date.now() })) + ');',
      );
      return;
    }
    if (path.startsWith('/api/')) {
      calls.push(request.method + ' ' + request.url);
      let data = [];
      let status = 200;
      let message = 'Success';
      if (path.endsWith('/staff-movement/requests/options')) {
        if (state.persona === 'employee') { status = 403; message = 'Staff Movement access required'; }
        else data = options();
      } else if (path.endsWith('/requests/options/departments')) {
        data = [{ id: 2, name: 'Finance', companyId: 2 }];
      } else if (path.endsWith('/requests/options/receiving-supervisors')) {
        data = [{ id: 12, name: 'Bola Receiver', staffId: 'SM-012' }];
      } else if (path.endsWith('/staff-movement/requests') && request.method === 'POST') {
        state.writes += 1;
        data = { id: 77, revision: 1, status: 'DRAFT' };
      } else if (path.endsWith('/staff-movement/requests')) {
        data = { rows: state.persona === 'hr' ? [{ ...summary, status: 'PENDING_HR_OFFICER_AUTHORIZATION', permittedActions: ['AUTHORIZE', 'RETURN'] }] : [], total: state.persona === 'hr' ? 1 : 0, page: 1 };
      } else if (path.endsWith('/requests/77/actions')) {
        state.writes += 1;
        await pause(120);
        data = { id: 77, revision: ++state.revision, status: 'AWAITING_RESUMPTION' };
      } else if (path.endsWith('/requests/77')) {
        data = {
          ...summary,
          revision: state.revision,
          permittedActions: state.persona === 'hr' ? ['AUTHORIZE', 'RETURN'] : ['ACCEPT', 'DECLINE'],
          form: { destinationCompanyId: 2, destinationDepartmentId: 2, receivingSupervisorId: 12, expectedResumptionDate: '2026-12-10', reason: 'Operating model alignment' },
          decisions: [{ stage: 'HR_OFFICER', decision: 'AUTHORIZE', cycle: 1, requestRevision: 2, createdAt: '2026-11-30T09:00:00Z' }],
          snapshots: [],
          payrollReadiness: { confirmed: true, payrollPeriod: '2027-01' },
          resumption: null,
        };
      } else if (path.endsWith('/configuration/hrScopes')) data = [];
      else if (path.includes('/notifications/unread')) data = { total: 0 };
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ success: status < 400, message, data }));
      return;
    }
    const file = path.startsWith('/assets/') ? resolve(root, '.' + decodeURIComponent(path)) : join(root, 'index.html');
    if (!file.startsWith(root + sep)) throw new Error('Invalid path');
    const bytes = await readFile(file);
    response.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream');
    response.end(bytes);
  } catch {
    response.writeHead(404);
    response.end();
  }
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.BROWSER_BIN,
  headless: true,
  viewport: { width: 1280, height: 850 },
  args: ['--disable-extensions', '--disable-background-networking', '--no-first-run'],
});
const page = context.pages()[0] ?? await context.newPage();
const cdp = await context.newCDPSession(page);
function call(method, params = {}) { return cdp.send(method, params); }
async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}
async function wait(expression) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await evaluate(expression)) return;
    await pause(100);
  }
  throw new Error('Missing browser condition. Page: ' + String(await evaluate('document.body.innerText')).slice(-800));
}
const contains = (text) => 'document.body?.innerText?.includes(' + JSON.stringify(text) + ')';
async function go(path, expected) { await call('Page.navigate', { url: origin + path }); await wait(contains(expected)); }
async function clickButton(text) {
  const expression = 'Array.from(document.querySelectorAll("button")).find(button=>button.textContent.trim()===' + JSON.stringify(text) + ')';
  await wait('!!(' + expression + ')');
  await evaluate('(' + expression + ').click()');
}

try {
  for (const width of [1280, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: false });
    state.persona = 'supervisor';
    await go('/staff-movement', 'Outgoing requests');
    assert.ok(await evaluate(contains('Incoming requests')));
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
    await clickButton('New movement');
    await wait(contains('Only your active direct reports are eligible'));
    assert.ok(!(await evaluate(contains('Initiation pathway'))));
  }
  state.persona = 'hr';
  await go('/staff-movement', 'Awaiting my authorization');
  assert.ok(await evaluate(contains('Completed')));
  assert.ok(await evaluate(contains('Closed')));
  await go('/staff-movement/77', 'Operating model alignment');
  assert.ok(await evaluate(contains('First destination payroll month')));
  assert.ok(await evaluate(contains('Cycle 1')));
  state.persona = 'supervisor';
  await go('/staff-movement/77', 'Accept movement');
  await clickButton('Accept movement');
  await clickButton('Review decision');
  await wait(contains('Acceptance moves the request'));
  const writesBefore = state.writes;
  const confirm = 'document.querySelector("[role=dialog] button:last-child")';
  await wait('!!' + confirm);
  await evaluate(confirm + '.click();' + confirm + '.click()');
  await wait(contains('Awaiting resumption'));
  assert.equal(state.writes, writesBefore + 1);
  state.persona = 'employee';
  await go('/staff-movement', 'Access denied');
  console.log('PASS Revision 4 supervisor, HR, receiver, ordinary-employee and responsive mocked browser checks.');
} finally {
  await context.close();
  server.closeAllConnections();
  server.close();
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-movement-rev4-ui-')) throw new Error('Unexpected profile directory');
  await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
}
