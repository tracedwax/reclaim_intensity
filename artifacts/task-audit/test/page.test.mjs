// Drives the task audit page in headless Chrome against a fake of the artifact
// host (db, user, assets). No request leaves this machine: every URL outside
// the local server is aborted.
//
// Run: cd artifacts/task-audit/test && npm run deps && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createRequire } from 'node:module';

// The browser driver is over this repo's 1 MB file limit, so it lives outside
// the repo. "npm run deps" installs it there.
const DEPS = process.env.TASK_AUDIT_DEPS || path.join(os.homedir(), '.cache', 'task-audit-test');
const { chromium } = createRequire(path.join(DEPS, 'index.js'))('playwright-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z4AdMOEQHyISDAwAS9cBD0sp1bEAAAAASUVORK5CYII=',
  'base64');

let server, origin, browser;

before(async () => {
  server = http.createServer(async (req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    if (name.startsWith('_blob/')) { res.writeHead(200, { 'content-type': 'image/png' }); res.end(PNG); return; }
    const file = path.join(ROOT, name);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': name.endsWith('.html') ? 'text/html' : 'image/jpeg' });
      res.end(body);
    } catch (e) { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});

after(async () => { await browser?.close(); server?.close(); });

// The fake host keeps its documents in localStorage under "__fakedb", so a
// reload reads back what the page saved, as the real store does.
function fakeHost(opts) {
  const load = () => JSON.parse(localStorage.getItem('__fakedb') || '{}');
  const subs = [];
  const emit = () => {
    const all = load();
    for (const s of subs) {
      const docs = Object.keys(all).filter(k => k.startsWith(s.path + '/') && !k.slice(s.path.length + 1).includes('/'))
        .map(k => ({ id: k.slice(s.path.length + 1), exists: true, data: () => Object.freeze(JSON.parse(JSON.stringify(all[k]))) }));
      setTimeout(() => s.cb({ docs, metadata: { fromCache: false } }), 0);
    }
  };
  const write = (fn) => new Promise(r => setTimeout(() => { const all = load(); fn(all); localStorage.setItem('__fakedb', JSON.stringify(all)); emit(); r(); }, 5));
  const db = Object.freeze({
    doc: (p) => ({ set: (d) => write(all => { all[p] = JSON.parse(JSON.stringify(d)); }), delete: () => write(all => { delete all[p]; }) }),
    collection: (p) => ({ onSnapshot: (cb) => { subs.push({ path: p, cb }); emit(); return () => {}; } })
  });
  const user = Object.freeze({ id: async () => 'viewer1' });
  let n = 0;
  const assets = Object.freeze({
    upload: async (blob) => {
      if (!(blob instanceof Blob)) throw new Error('upload wants a Blob');
      const id = 'up' + Date.now().toString(36) + (n++);
      return { id, url: '/_blob/' + id, sizeBytes: blob.size, contentType: blob.type };
    }
  });
  const table = { db, user, assets: opts.editor ? assets : null };
  // The real host resolves use() late and never in the script's first run.
  window.claude = Object.freeze({ use: (name) => new Promise(r => setTimeout(() => r(table[name] ?? null), name === 'assets' ? 150 : 20)) });
}

async function open(opts = { host: true, editor: true }) {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  await context.route('**/*', (route) => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  if (opts.seed) await page.addInitScript((seed) => { if (!localStorage.getItem('__fakedb')) localStorage.setItem('__fakedb', JSON.stringify(seed)); }, opts.seed);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  if (opts.host) await page.addInitScript(fakeHost, opts);
  await page.goto(origin + '/index.html');
  await page.waitForFunction(() => /^Saved/.test(document.getElementById('status').textContent));
  return { page, context, errors };
}

const docsWhere = (page, isAudit) => page.evaluate((isAudit) => Object.entries(JSON.parse(localStorage.getItem('__fakedb') || '{}'))
  .filter(([k]) => k.includes('/lists/audits/') === isAudit).map(([, v]) => v), isAudit);
const saved = (page) => docsWhere(page, false);
const savedAudits = (page) => docsWhere(page, true);
const tasks = (page) => page.locator('#rows textarea[id$="-task"]').evaluateAll(els => els.map(e => e.value).filter(Boolean));
async function newAudit(page, name) {
  await page.locator('#new-audit').click();
  await page.locator('#audit-title').fill(name);
  await page.locator('#namer-create').click();
}
const status = (page) => page.locator('#status').textContent();
const firstRow = (page) => page.locator('#rows tr').first();
const settle = (page) => page.waitForFunction(() => /^Saved/.test(document.getElementById('status').textContent));
// Hands the emotion cell or box an image file the way a drop or a paste does.
const give = (page, kind) => page.evaluate((kind) => {
  const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z4AdMOEQHyISDAwAS9cBD0sp1bEAAAAASUVORK5CYII='), c => c.charCodeAt(0));
  const dt = new DataTransfer();
  dt.items.add(new File([bytes], 'mood.png', { type: 'image/png' }));
  const box = document.querySelector('#rows tr textarea[id$="-emotion"]');
  if (kind === 'drop') box.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  else box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
}, kind);
const moodShown = (page) => page.waitForFunction(() => {
  const img = document.querySelector('#rows tr .mood.has img');
  return img && img.complete && img.naturalWidth > 0;
});

test('a built-in image and an emotion word are saved and survive a reload', async () => {
  const { page, context, errors } = await open();
  await firstRow(page).locator('textarea[id$="-task"]').fill('File the taxes');
  await firstRow(page).locator('.mood').click();
  await page.locator('#word-dread').click();
  await page.locator('#preset-zen').click();
  await moodShown(page);
  await settle(page);
  assert.equal(await firstRow(page).locator('textarea[id$="-emotion"]').inputValue(), 'Dread');
  let docs = await saved(page);
  assert.equal(docs.length, 1);
  assert.equal(docs[0].mood, 'preset:zen');
  assert.equal(docs[0].emotion, 'Dread');

  await page.reload();
  await moodShown(page);
  assert.equal(await firstRow(page).locator('textarea[id$="-task"]').inputValue(), 'File the taxes');
  assert.match(await firstRow(page).locator('.mood img').getAttribute('src'), /moods\/zen\.jpg$/);
  assert.equal(await page.locator('#rows tr').count(), 3);
  assert.deepEqual(errors, []);
  await context.close();
});

test('an uploaded image is stored as an asset and survives a reload', async () => {
  const { page, context, errors } = await open();
  await firstRow(page).locator('.mood').click();
  const chooser = page.waitForEvent('filechooser');
  await page.locator('#mood-upload').click();
  await (await chooser).setFiles({ name: 'mood.png', mimeType: 'image/png', buffer: PNG });
  await moodShown(page);
  await settle(page);
  const docs = await saved(page);
  assert.match(docs[0].mood, /^asset:up/);
  assert.equal(await page.locator('#picker').evaluate(d => d.open), false);
  await page.reload();
  await moodShown(page);
  assert.match(await firstRow(page).locator('.mood img').getAttribute('src'), /^\/_blob\/up/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('an image dropped right after the page loads is uploaded', async () => {
  const { page, context } = await open();
  await give(page, 'drop');   // the assets capability has not answered yet
  await moodShown(page);
  await settle(page);
  assert.match((await saved(page))[0].mood, /^asset:up/);
  await context.close();
});

test('a pasted image is uploaded', async () => {
  const { page, context } = await open();
  await page.waitForTimeout(250);
  await give(page, 'paste');
  await moodShown(page);
  await settle(page);
  assert.match((await saved(page))[0].mood, /^asset:up/);
  await context.close();
});

test('a viewer who cannot upload is told to pick a built-in image', async () => {
  const { page, context } = await open({ host: true, editor: false });
  await give(page, 'drop');
  await page.waitForFunction(() => /built-in/.test(document.getElementById('status').textContent));
  assert.deepEqual(await saved(page), []);
  await context.close();
});

test('Copy plan puts a table with the mood image on the clipboard', async () => {
  const { page, context } = await open();
  await firstRow(page).locator('textarea[id$="-task"]').fill('File the taxes');
  await firstRow(page).locator('button[id$="-draining"]').click();
  await firstRow(page).locator('button[id$="-snack"]').click();
  await firstRow(page).locator('.mood').click();
  await page.locator('#word-shame').click();
  await page.locator('#preset-burnout').click();
  await moodShown(page);
  await page.locator('#copy').click();
  await page.waitForFunction(() => /copied/.test(document.getElementById('status').textContent));
  const clip = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    return { html: await (await item.getType('text/html')).text(), text: await (await item.getType('text/plain')).text() };
  });
  assert.match(clip.html, /<table/);
  assert.match(clip.html, /File the taxes/);
  assert.match(clip.html, /Draining/);
  assert.match(clip.html, /Snack or drink/);
  assert.match(clip.html, /<img[^>]+src="data:image\/jpeg/);
  assert.match(clip.text, /^Task\tEnergy required/);
  assert.match(clip.text, /File the taxes\tDraining\tShame\tSnack or drink/);
  await context.close();
});

test('Copy plan still copies a table when the host refuses clipboard.write', async () => {
  const { page, context } = await open();
  await page.evaluate(() => { navigator.clipboard.write = () => Promise.reject(new Error('refused')); });
  await firstRow(page).locator('textarea[id$="-task"]').fill('Call the bank');
  await page.locator('#copy').click();
  await page.waitForFunction(() => /copied/.test(document.getElementById('status').textContent));
  const html = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    return (await item.getType('text/html')).text();
  });
  assert.match(html, /<table/);
  assert.match(html, /Call the bank/);
  await context.close();
});

test('with no host the page saves rows and a dropped image in the browser', async () => {
  const { page, context, errors } = await open({ host: false });
  await firstRow(page).locator('textarea[id$="-task"]').fill('Sort the mail');
  await give(page, 'drop');
  await moodShown(page);
  await page.waitForFunction(() => (localStorage.getItem('task-audit-rows') || '').includes('data:image'));
  await page.reload();
  await moodShown(page);
  assert.equal(await firstRow(page).locator('textarea[id$="-task"]').inputValue(), 'Sort the mail');
  assert.match(await status(page), /this browser only/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('the how-to text sits below the grid and its buttons', async () => {
  const { page, context } = await open();
  const how = await page.locator('.how').boundingBox();
  const foot = await page.locator('.foot').boundingBox();
  assert.ok(how.y >= foot.y + foot.height - 1, 'how-to is under the Add task row');
  await context.close();
});

test('New task audit asks for a name before it makes one', async () => {
  const { page, context, errors } = await open();
  await firstRow(page).locator('textarea[id$="-task"]').fill('File the taxes');
  await settle(page);
  await page.locator('#new-audit').click();
  assert.equal(await page.locator('#namer').evaluate(d => d.open), true);
  await page.locator('#namer-create').click();
  assert.equal(await page.locator('#namer').evaluate(d => d.open), true, 'no name, no audit');
  assert.deepEqual(await savedAudits(page), []);
  assert.deepEqual(await tasks(page), ['File the taxes']);

  await page.locator('#audit-title').fill('Week of Dec 21');
  await page.locator('#namer-create').click();
  await page.waitForFunction(() => document.getElementById('audit-name').textContent === 'Week of Dec 21');
  assert.equal(await page.locator('#namer').evaluate(d => d.open), false);
  assert.deepEqual(await tasks(page), []);
  assert.equal(await page.locator('#rows tr').count(), 3);
  await page.waitForFunction(() => (localStorage.getItem('__fakedb') || '').includes('Week of Dec 21'));
  const audits = await savedAudits(page);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].name, 'Week of Dec 21');

  await firstRow(page).locator('textarea[id$="-task"]').fill('Call the bank');
  await settle(page);
  const rows = await saved(page);
  assert.equal(rows.find(r => r.task === 'Call the bank').audit, audits[0].id);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Cancel in the name dialog makes no audit', async () => {
  const { page, context } = await open();
  await page.locator('#new-audit').click();
  await page.locator('#audit-title').fill('Never mind');
  await page.locator('#namer-cancel').click();
  assert.equal(await page.locator('#namer').evaluate(d => d.open), false);
  assert.deepEqual(await savedAudits(page), []);
  await context.close();
});

test('Prior task audits lists each audit and opens the one clicked', async () => {
  const { page, context, errors } = await open();
  await firstRow(page).locator('textarea[id$="-task"]').fill('File the taxes');
  await settle(page);
  await newAudit(page, 'Week two');
  await firstRow(page).locator('textarea[id$="-task"]').fill('Call the bank');
  await settle(page);

  await page.locator('#prior-audits').click();
  const names = await page.locator('#audit-list button .audit-title').allTextContents();
  assert.deepEqual(names, ['Week two', 'First task audit']);
  assert.match(await page.locator('#audit-list button').nth(1).textContent(), /1 task\b/);
  await page.locator('#audit-list button').nth(1).click();
  assert.equal(await page.locator('#prior').evaluate(d => d.open), false);
  assert.equal(await page.locator('#audit-name').textContent(), 'First task audit');
  assert.deepEqual(await tasks(page), ['File the taxes']);

  await page.reload();
  await page.waitForFunction(() => document.querySelector('#rows textarea[id$="-task"]').value === 'File the taxes');
  assert.equal(await page.locator('#audit-name').textContent(), 'First task audit');
  assert.deepEqual(errors, []);
  await context.close();
});

test('a text typed just before a switch of audit is still saved', async () => {
  const seed = { 'data/users/viewer1/t1': { id: 't1', order: 1, task: 'Old task' } };
  const { page, context } = await open({ host: true, editor: true, seed });
  await newAudit(page, 'Week two');
  await firstRow(page).locator('textarea[id$="-task"]').pressSequentially('Quick note');
  await page.locator('#prior-audits').click();
  await page.locator('#audit-list button').nth(1).click();
  await page.waitForFunction(() => (localStorage.getItem('__fakedb') || '').includes('Quick note'));
  assert.deepEqual(await tasks(page), ['Old task']);
  await context.close();
});

test('rows saved before audits existed open as the first task audit', async () => {
  const seed = { 'data/users/viewer1/t1': { id: 't1', order: 1, task: 'Old task', energy: 'neutral', emotion: '', mood: '', tools: [], step: '', time: '' } };
  const { page, context } = await open({ host: true, editor: true, seed });
  assert.deepEqual(await tasks(page), ['Old task']);
  assert.equal(await page.locator('#audit-name').textContent(), 'First task audit');
  await context.close();
});

test('with no host, audits are kept in the browser', async () => {
  const { page, context, errors } = await open({ host: false });
  await firstRow(page).locator('textarea[id$="-task"]').fill('Sort the mail');
  await newAudit(page, 'Week two');
  await firstRow(page).locator('textarea[id$="-task"]').fill('Water the plants');
  await firstRow(page).locator('textarea[id$="-task"]').blur();
  await page.reload();
  await page.waitForFunction(() => document.getElementById('audit-name').textContent === 'Week two');
  assert.deepEqual(await tasks(page), ['Water the plants']);
  await page.locator('#prior-audits').click();
  await page.locator('#audit-list button').nth(1).click();
  assert.deepEqual(await tasks(page), ['Sort the mail']);
  assert.deepEqual(errors, []);
  await context.close();
});
