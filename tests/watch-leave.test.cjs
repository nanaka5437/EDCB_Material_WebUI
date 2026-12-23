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

test('disposing the player keeps the query of the page being opened', () => {
  const window = { location: new URL('https://example.test/E3/?recid=9#watch') };
  const go = (_, __, url) => { window.location = new URL(url, window.location); };
  const context = { window, history: { pushState: go, replaceState: go }, Alpine: { raw: v => v } };
  const player = methods('      reset() {', '      togglePlay()', context);
  const app = methods('    updateParams()', '    // クエリパラメータを更新して履歴を操作する', context);
  Object.assign(player, { app: Object.assign(app, { params: { recid: '9' }, $refs: {} }), cancelLoad() {}, vid: { reset() {}, destroy() {} } });
  app.loadAll = () => player.destroy();
  app.openPage('#search', { andKey: 'news' });
  assert.equal(window.location.search, '?andKey=news'); assert.equal(app.params.andKey, 'news'); assert.equal(app.params.recid, undefined);
  assert.equal(app.routeUrl, window.location.href); assert.equal(player.vid, null);
});
