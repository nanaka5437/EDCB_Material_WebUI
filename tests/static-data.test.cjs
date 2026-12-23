const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = fs.readFileSync(path.join(__dirname, '../HttpPublic/E3/js/app.js'), 'utf8');
function methods(first, last, context = {}) {
  const a = source.indexOf(first), b = source.indexOf(last, a); assert.ok(a >= 0 && b > a, first);
  return vm.runInNewContext(`({${source.slice(a, b)}})`, { URL, URLSearchParams, console: { warn() {}, error() {} }, ...context });
}

const ok = data => ({ ok: true, json: async () => data });
async function refresh(service, preset) {
  const a = methods('    async refreshStaticData(', '    async getData()'); const saved = [], errors = [];
  Object.assign(a, { ROOT: '', pageMap: { service: { api: 'EnumService' }, recpreset: { api: 'EnumRecPreset' } }, beginRefresh: () => () => true,
    allData: { service: new Map([['old', {}]]), recpreset: new Map([['old', {}]]) }, lastUpdated: {}, saveCache: d => saved.push(d),
    getNetworkIndex: () => 1, getDataKey: d => d.sid ?? d.id, snackbar: { add() {}, error: e => errors.push(e) },
    fetch: async url => url.includes('EnumService') ? service : preset });
  await a.refreshStaticData(true); return { a, saved, errors };
}
test('an error response keeps the current services and presets', async () => {
  const error = { err: 'EPGデータを読み込み中、または存在しません' };
  for (const [service, preset] of [[ok(error), ok([])], [ok([]), ok(error)], [{ ok: false, status: 500, json: async () => [] }, ok([])], [ok(null), ok([])]]) {
    const { a, saved, errors } = await refresh(service, preset);
    assert.ok(a.allData.service.has('old')); assert.ok(a.allData.recpreset.has('old'));
    assert.equal(saved.length, 0); assert.equal(errors.length, 1); assert.equal(a.loading, false);
  }
});
test('valid responses replace both lists', async () => {
  const { a, saved, errors } = await refresh(ok([{ onid: 1, tsid: 1, sid: 5 }]), ok([{ id: 0 }]));
  assert.deepEqual([...a.allData.service.keys()], [5]); assert.deepEqual([...a.allData.recpreset.keys()], [0]);
  assert.equal(saved.length, 1); assert.equal(errors.length, 0);
});
