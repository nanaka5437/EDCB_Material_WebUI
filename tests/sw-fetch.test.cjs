const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = fs.readFileSync(path.join(__dirname, '../HttpPublic/E3/sw.js'), 'utf8');
const settle = () => new Promise(setImmediate);
function worker(cached) {
  const handlers = {}, timers = new Map(), requests = [], stored = []; let id = 0;
  const context = { URL, AbortController, navigator: {}, console: { warn() {} },
    // 実際のタイムアウトと同じく、時間が来たら本体の受信中でも中断する
    AbortSignal: { timeout() { const c = new AbortController(); timers.set(++id, () => c.abort(new Error('timeout'))); return c.signal; } },
    setTimeout(fn) { timers.set(++id, fn); return id; }, clearTimeout(n) { timers.delete(n); },
    self: { addEventListener: (name, fn) => handlers[name] = fn },
    caches: { match: async () => cached, open: async () => ({ put: (key, r) => stored.push([key, r]) }) },
    fetch: (request, { signal } = {}) => new Promise((resolve, reject) => { requests.push({ signal, resolve, reject }); signal?.addEventListener('abort', () => reject(signal.reason)); }) };
  vm.runInNewContext(source, context);
  return { requests, stored, expire() { for (const fn of [...timers.values()]) fn(); timers.clear(); },
    get(url) { let r; handlers.fetch({ request: { url, method: 'GET' }, respondWith(p) { r = p; } }); return r; } };
}
const response = () => ({ status: 200, type: 'basic', clone() { return this; } });
const assets = ['https://example.test/E3/js/web_bml.js?x=1', 'https://example.test/E3/css/font.woff2'];

test('a response that has started is not aborted while its body is received', async () => {
  for (const cached of [undefined, { cached: true }]) for (const url of assets) {
    const w = worker(cached), task = w.get(url); await settle();
    const r = response(); w.requests[0].resolve(r); await settle(); w.expire(); await task; await settle();
    assert.notEqual(w.requests[0].signal?.aborted, true, url); assert.equal(w.stored[0][0], url.split('?')[0]);
  }
});
test('without a cached copy a slow server is waited for, and failures are real errors', async () => {
  for (const url of assets) {
    const w = worker(), task = w.get(url); await settle(); w.expire(); await settle();
    const r = response(); w.requests[0].resolve(r); assert.equal(await task, r, url);
    const f = worker(), failed = f.get(url); await settle(); f.requests[0].reject(new Error('offline')); await assert.rejects(failed, /offline/);
  }
});
test('a cached copy is served when the server does not answer in time', async () => {
  const cached = { cached: true };
  for (const url of assets) { const w = worker(cached), task = w.get(url); await settle(); w.expire(); assert.equal(await task, cached, url); }
});
