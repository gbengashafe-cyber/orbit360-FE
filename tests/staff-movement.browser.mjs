// Run after the production build with BROWSER_BIN pointing to Chromium, Chrome or Edge.
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep, extname } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';

const root = resolve('dist'),
  profile = await mkdtemp(join(tmpdir(), 'orbit-movement-ui-'));
const self = { id: 1, name: 'Employee fixture', departmentId: 1 };
const options = {
  employeeId: 1,
  companyId: 1,
  scopes: {},
  configure: false,
  employees: [self],
  departments: [{ id: 1, name: 'Operations' }],
  categories: [{ id: 1, name: 'Transfer' }],
  managers: [self],
  designations: [],
  positions: [],
  branches: [],
  locations: [],
  grades: [],
  costCentres: [],
  legalEntities: [],
  users: [],
};
const state = {
  admin: false,
  role: 'employee',
  writes: 0,
  revision: 1,
  action: 'APPROVE',
  stage: 'HEAD_OF_HR',
  failList: false,
  draftConflict: false,
};
const apiCalls = [];
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/config.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end(
        'window.RUNTIME_CONFIG={API_URL:location.origin+"/api"};localStorage.setItem("orbit360-access-token","ui-fixture");localStorage.setItem("orbit360-current-user",' +
          JSON.stringify(JSON.stringify({ id: 1, isHR: state.admin, employeeData: { id: 1 }, lastFetched: 1 })) +
          ');',
      );
      return;
    }
    if (path.startsWith('/api/')) {
      apiCalls.push(req.url);
      let data = [],
        code = 200,
        msg = 'Success';
      if (path.endsWith('/requests/99')) {
        await pause(500);
        code = 404;
        msg = 'Movement request unavailable';
      } else if (path.endsWith('/requests/options'))
        data = {
          ...options,
          configure: state.admin,
          scopes: state.admin ? { HR_OFFICER: [1] } : state.role === 'reviewer' ? { HEAD_OF_HR: [1] } : {},
        };
      else if (path.endsWith('/staff-movement/requests') && req.method === 'POST') {
        code = 409;
        msg = 'An active movement already exists for this employee';
      } else if (path.endsWith('/staff-movement/requests')) {
        if (state.failList) {
          code = 503;
          msg = 'Service unavailable';
        } else data = { rows: [], total: 0 };
      } else if (path.endsWith('/requests/7/actions')) {
        state.writes++;
        await pause(100);
        code = 409;
        msg = 'Stale movement revision';
        state.revision++;
      } else if (path.endsWith('/requests/7'))
        data = {
          id: 7,
          reference: 'ORB/SM/2090/0007',
          employeeId: 1,
          revision: state.revision,
          path: 'EMPLOYEE_VOLUNTARY',
          status: 'PENDING_FINAL_APPROVAL',
          stage: state.stage,
          permittedActions: state.role === 'reviewer' ? [state.action] : [],
          decisions: [],
          form: { departmentId: 1 },
          snapshots: [{ kind: 'CURRENT', assignment: { departmentName: 'Source department' } }],
        };
      else if (path.includes('unread')) data = { total: 0 };
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data, message: msg, success: code === 200 }));
      return;
    }
    const file = path.startsWith('/assets/') ? resolve(root, '.' + decodeURIComponent(path)) : join(root, 'index.html');
    if (!file.startsWith(root + sep)) throw Error('Invalid path');
    const bytes = await readFile(file);
    res.setHeader(
      'Content-Type',
      { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' }[extname(file)] ||
        'application/octet-stream',
    );
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(
  process.env.BROWSER_BIN,
  [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-first-run',
    '--remote-debugging-pipe',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true },
);
let seq = 0,
  buffer = '',
  session;
const pending = new Map();
chrome.stdio[4].on('data', (chunk) => {
  buffer += chunk.toString();
  let i;
  while ((i = buffer.indexOf('\0')) >= 0) {
    const m = JSON.parse(buffer.slice(0, i));
    buffer = buffer.slice(i + 1);
    if (m.id) {
      const f = pending.get(m.id);
      if (f) {
        pending.delete(m.id);
        f(m);
      }
    }
  }
});
function call(method, params = {}, sessionId = session) {
  const id = ++seq;
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error('Browser timeout ' + method)), 15000);
    pending.set(id, (m) => {
      clearTimeout(timer);
      m.error ? fail(Error(m.error.message)) : ok(m.result);
    });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
async function evaluate(expression) {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description);
  return r.result.value;
}
async function wait(fn) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(fn)) return;
    await pause(100);
  }
  throw Error('Missing ' + fn + ' on ' + String(await evaluate('document.body.innerText')).slice(-650));
}
const contains = (t) => 'document.body?.innerText?.includes(' + JSON.stringify(t) + ')';
async function go(path, expected) {
  await call('Page.navigate', { url: origin + path });
  await wait(contains(expected));
}
async function button(t) {
  const expr = 'Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()===' + JSON.stringify(t) + ')';
  await wait('!!(' + expr + ')');
  await evaluate(expr + '.click()');
}
try {
  const { targetInfos } = await call('Target.getTargets');
  const target = targetInfos.find((t) => t.type === 'page');
  session = (await call('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
  for (const width of [1280, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: false });
    await go('/staff-movement', 'No matching requests');
    assert.ok(!(await evaluate(contains('All requests'))));
    assert.ok(!(await evaluate(contains('My approvals'))));
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
    await button('New request');
    await wait(contains('Employee information'));
    assert.ok(await evaluate('document.querySelector("#sm-employeeId").disabled'));
    await button('Continue');
    await wait(contains('Proposed assignment'));
    await button('Continue');
    await wait('!!document.querySelector("[aria-current=step]")');
    assert.ok(await evaluate('document.querySelector("[aria-current=step]").textContent.includes("Movement details")'));
    await wait(contains('Proposed assignment'));
  }
  assert.ok(!apiCalls.some((p) => p.includes('view=accessible')));
  for (const [id, text] of [
    ['categoryId', 'Transfer'],
    ['departmentId', 'Operations'],
  ]) {
    await evaluate('document.querySelector("#sm-' + id + '").click()');
    const option =
      'Array.from(document.querySelectorAll("[role=option]")).find(e=>e.textContent.trim()===' + JSON.stringify(text) + ')';
    await wait('!!(' + option + ')');
    await evaluate('(' + option + ').click()');
  }
  await button('Save as Draft');
  await wait(contains('An active movement already exists'));
  assert.equal(await evaluate('document.querySelector("#sm-departmentId").textContent'), 'Operations');
  state.admin = true;
  await go('/staff-movement', 'Configuration');
  await evaluate(
    'document.querySelector("[role=tab][value=configuration]")?.focus();Array.from(document.querySelectorAll("[role=tab]")).find(b=>b.textContent.trim()==="Configuration").dispatchEvent(new MouseEvent("mousedown",{bubbles:true,button:0}))',
  );
  await wait(contains('Configuration area'));
  await button('Add record');
  await wait(contains('Review changes'));
  await go('/staff-movement/new', 'Employee information');
  assert.ok(await evaluate('!document.querySelector("#sm-path").disabled'));
  state.admin = false;
  await call('Page.navigate', { url: origin + '/staff-movement/99' });
  await wait('!!document.querySelector("[aria-busy=true]")');
  await wait(contains('Movement request unavailable'));
  assert.ok(!(await evaluate(contains('Approval timeline'))));
  state.failList = true;
  await go('/staff-movement', 'Service unavailable');
  state.failList = false;
  await button('Try again');
  await wait(contains('No matching requests'));
  state.role = 'reviewer';
  for (const [stage, action] of [
    ['HR_PRELIMINARY', 'FORWARD'],
    ['CURRENT_HOD', 'ENDORSE'],
    ['RECEIVING_HOD', 'ACCEPT'],
    ['HR_RECOMMENDATION', 'RECOMMEND'],
    ['HEAD_OF_HR', 'APPROVE'],
    ['EXECUTIVE', 'APPROVE'],
    ['FINANCIAL', 'APPROVE'],
  ]) {
    state.stage = stage;
    state.action = action;
    await go('/staff-movement/7', 'Source department');
    const verb = action[0] + action.slice(1).toLowerCase();
    await button(verb);
    await wait(contains('Review decision'));
  }
  await button('Review decision');
  await wait(contains('Approve this request?'));
  await evaluate('const b=document.querySelector("[role=dialog] button:last-child"); b.click(); b.click()');
  await wait(contains('This request has changed'));
  assert.equal(state.writes, 1);
  console.log(
    'PASS desktop and mobile portal, voluntary draft, scoped queues, retry, seven reviewer stages, duplicate click and stale revision.',
  );
} finally {
  chrome.kill();
  await Promise.race([once(chrome, 'exit'), pause(2500)]);
  server.closeAllConnections();
  server.close();
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-movement-ui-')) throw Error('Unexpected profile directory');
  await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
}
