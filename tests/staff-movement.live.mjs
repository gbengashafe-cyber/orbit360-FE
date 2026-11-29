import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, sep } from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
const [credentials] = await once(process, 'message');
const origin = 'http://localhost:5173';
const profile = await mkdtemp(join(tmpdir(), 'orbit-live-browser-'));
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
    if (m.method === 'Network.loadingFailed') console.error('Browser resource error', m.params.errorText);
    if (m.method === 'Runtime.exceptionThrown')
      console.error('Browser exception:', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400)
      console.log('HTTP', m.params.response.status, new URL(m.params.response.url).pathname);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('Page console error');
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
  for (let i = 0; i < 450; i++) {
    if (await evaluate(fn)) return;
    await pause(100);
  }
  throw Error('Missing ' + fn + ' on ' + String(await evaluate('document.body.innerText')).slice(-650));
}
const contains = (t) => 'document.body?.innerText?.includes(' + JSON.stringify(t) + ')';

const css = (selector) => 'document.querySelector(' + JSON.stringify(selector) + ')';
const named = (text, selector = 'button,a,[role=menuitem],[role=option]') =>
  'Array.from(document.querySelectorAll(' +
  JSON.stringify(selector) +
  ')).find(el=>el.getClientRects().length && el.textContent.trim()===' +
  JSON.stringify(text) +
  ')';
async function click(expr) {
  await wait('!!(' + expr + ')');
  await evaluate('(' + expr + ').scrollIntoView({block:"nearest",behavior:"instant"})');
  await pause(240);
  const p = await evaluate(
    '(()=>{const el=(' + expr + ');const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()',
  );
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await call('Input.dispatchMouseEvent', { type, ...p, button: 'left', clickCount: 1 });
}
const button = (t) => click(named(t));
async function fill(selector, value) {
  await click(css(selector));
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', modifiers: 2, windowsVirtualKeyCode: 65 });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', modifiers: 2, windowsVirtualKeyCode: 65 });
  await call('Input.insertText', { text: value });
}
async function login(email) {
  await call('Network.clearBrowserCookies');
  await call('Storage.clearDataForOrigin', { origin, storageTypes: 'local_storage,session_storage' });
  await call('Page.navigate', { url: origin + '/login' });
  await fill('#email', email);
  await fill('#password', credentials.password);
  await button('Log In');
  await wait('location.pathname==="/dashboard"');
  await wait('!!' + css('a[href="/staff-movement"]'));
}
async function home() {
  await click(css('a[href="/staff-movement"]'));
  await wait(contains('New request'));
}
async function choose(key, option, search = false) {
  await click(css('#sm-' + key));
  if (search) {
    await wait('!!document.querySelector("[cmdk-input]")');
    await call('Input.insertText', { text: option });
  }
  if (search) {
    await wait('!!(' + named(option, '[role=option]') + ')');
    await evaluate('(' + named(option, '[role=option]') + ').click()');
  } else await click(named(option, '[role=option]'));
  await wait(css('#sm-' + key) + '.textContent.includes(' + JSON.stringify(option) + ')');
}
async function rowAction(name) {
  await click(css('tbody button[aria-haspopup=menu]'));
  await click(named(name, '[role=menuitem]'));
}
async function openDraft() {
  await wait(contains('Drafts (1)'));
  await rowAction('Continue Editing');
  await wait(contains('Edit movement'));
}
async function draft() {
  await wait('!!(' + named('New request') + ')');
  await evaluate('(' + named('New request') + ').click()');
  await wait(contains('Employee information'));
  await button('Save as Draft');
  await wait(contains('Drafts (1)'));
}
async function fixture(command) {
  const response = once(process, 'message');
  process.send(command);
  return (await response)[0];
}
async function decide(verb) {
  await button(verb);
  await wait(contains('Review decision'));
  for (const id of await evaluate('Array.from(document.querySelectorAll("textarea[id^=sm-]")).map(e=>e.id)'))
    await fill('#' + id, 'Verified in isolated acceptance test');
  for (const key of ['earliestRelease', 'resumption', 'handoverDeadline'])
    if (await evaluate('!!' + css('#sm-' + key))) {
      await click(css('#sm-' + key));
      await click('Array.from(document.querySelectorAll("button[role=gridcell]:not(:disabled)")).at(-1)');
    }
  await button('Review decision');
  await click(named(verb, '[role=dialog] button'));
  await wait(contains('Movement request updated'));
}
async function submit() {
  await button('Submit Request');
  await wait(contains('Review decision'));
  await button('Review decision');
  await click(named('Submit', '[role=dialog] button'));
}
try {
  const { targetInfos } = await call('Target.getTargets');
  session = (
    await call('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true })
  ).sessionId;
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await login(credentials.subject);
  await home();
  await draft();
  await wait(contains('Draft saved'));
  await call('Page.reload');
  await openDraft();
  await button('Continue');
  await wait(contains('Proposed assignment'));
  assert.equal(await evaluate('document.querySelector("[aria-current=step]").textContent.includes("Movement details")'), true);
  assert.ok(
    await evaluate('document.querySelector("[aria-current=step]").closest("nav").querySelectorAll("button:disabled").length>=2'),
  );
  await wait(contains('No positions available for this department'));
  await choose('categoryId', credentials.category, true);
  await choose('departmentId', 'Target', true);
  await choose('positionId', 'Test live position', true);
  assert.ok(
    await evaluate('document.querySelector("#sm-designationId").innerText.includes(' + JSON.stringify(credentials.role) + ')'),
  );
  for (const [k, v] of [
    ['branchId', 'branch'],
    ['locationId', 'location'],
    ['gradeId', 'grade'],
    ['costCentreId', 'costCentre'],
    ['legalEntityId', 'legalEntity'],
  ])
    await choose(k, 'Test live ' + v, true);
  await click(css('#sm-managerId'));
  await click('document.querySelector("[role=option]")');
  await choose('duration', 'Permanent');
  await click(css('#sm-effectiveDate'));
  await click('Array.from(document.querySelectorAll("button[role=gridcell]:not(:disabled)")).at(-1)');
  await button('Save as Draft');
  await wait(contains('Drafts (1)'));
  await call('Page.reload');
  await openDraft();
  await wait(contains('Test live position'));
  assert.ok(await evaluate('document.querySelector("#sm-branchId").innerText.includes("Test live branch")'));
  await click(named('Employee', 'nav button'));
  await button('Continue');
  await wait(contains('Test live position'));
  await button('Continue');
  await wait(contains('Justification and verification'));
  await fill('#sm-reason', 'Live acceptance');
  await fill('#sm-justification', 'Temporary test request');
  for (const k of ['replacementRequired', 'gradeChange', 'legalEntityChange', 'compensationImplication', 'policyException'])
    await choose(k, 'No');
  await button('Continue');
  await wait(contains('Review movement'));
  await writeFile(
    join(tmpdir(), 'orbit360-live-movement-desktop.png'),
    Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
  );
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 850, deviceScaleFactor: 1, mobile: false });
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await writeFile(
    join(tmpdir(), 'orbit360-live-movement-review.png'),
    Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
  );
  await submit();
  await wait(contains('Staff Movement is not yet configured for submission'));
  const id = await evaluate('location.pathname.split("/").pop()');
  console.log('PASS draft create, refresh, reopen, edit, picker search, mobile review, missing workflow; draft', id);
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await button('Back to requests');
  await button('New request');
  await button('Save as Draft');
  await wait(contains('An active movement already exists'));
  await login(credentials.outside);
  await call('Page.navigate', { url: origin + '/staff-movement/' + id });
  await wait(contains("Couldn't load this list"));
  assert.ok(!(await evaluate(contains('Discard Draft'))));
  await login(credentials.subject);
  assert.equal(await fixture('publish'), 'published');
  assert.equal(await fixture('conflict'), 'conflict');
  await call('Page.navigate', { url: origin + '/staff-movement/' + id });
  await button('Submit');
  await button('Review decision');
  await click(named('Submit', '[role=dialog] button'));
  await wait(contains('Conflicting published'));
  assert.equal(await fixture('resolve'), 'resolved');
  await call('Page.navigate', { url: origin + '/staff-movement/' + id });
  await button('Submit');
  await button('Review decision');
  await click(named('Submit', '[role=dialog] button'));
  await wait(contains('Request submitted'));
  await wait(contains('ORB/SM/'));
  await call('Page.reload');
  await wait(contains('ORB/SM/'));
  await wait(contains('Drafts (0)'));
  console.log('PASS published submission persisted');
  await login(credentials.outside);
  await call('Page.navigate', { url: origin + '/staff-movement/' + id });
  await wait('!!document.querySelector("[role=alert]")');
  assert.ok(!(await evaluate(contains('Approval timeline'))));
  await login(credentials.hr);
  await home();
  await wait(contains('All requests'));
  await click(named('My approvals', '[role=tab]'));
  await wait(contains('ORB/SM/'));
  await click(css('tbody td a'));
  await wait(contains('Forward'));
  await evaluate(css('button[aria-label^="Notifications,"]')+'.click()');
  await button('View all');
  await wait('!!' + css('a[href="/staff-movement/' + id + '"]'));
  await click(css('a[href="/staff-movement/' + id + '"]'));
  await wait(contains('Forward'));
  console.log('PASS assigned queue, notification and authorized request');
  await decide('Forward');
  for (const [actor, verb] of [
    ['current', 'Endorse'],
    ['receiver', 'Accept'],
    ['hr', 'Recommend'],
    ['head', 'Approve'],
  ]) {
    await login(credentials[actor]);
    await call('Page.navigate', { url: origin + '/staff-movement/' + id });
    await decide(verb);
  }
  await wait(contains('Approved. Implementation is pending.'));
  console.log('PASS approval through independent scoped actors');
  await login(credentials.hr);
  const independent = await fixture('independent');
  assert.equal(typeof independent, 'number');
  await call('Page.navigate', { url: origin + '/staff-movement/' + independent });
  await wait(contains('Approval timeline'));
  assert.ok(!(await evaluate('!!(' + named('Forward') + ')')));
  await login(credentials.alternate);
  await call('Page.navigate', { url: origin + '/staff-movement/' + independent });
  await wait('!!(' + named('Forward') + ')');
  console.log('PASS independent HR review and maker exclusion');
  await login(credentials.hr);
  await home();
  await draft();
  await rowAction('Discard Draft');
  await click(named('Discard Draft', '[role=dialog] button'));
  await wait(contains('Drafts (0)'));
  await draft();
  console.log('PASS audited discard and slot reuse');
} finally {
  chrome.kill();
  await Promise.race([once(chrome, 'exit'), pause(1500)]);
  if (!resolve(profile).startsWith(resolve(tmpdir()) + sep + 'orbit-live-browser-')) throw Error('Unexpected profile');
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  process.disconnect();
}
