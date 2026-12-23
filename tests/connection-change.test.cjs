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

test('the stream restarts only when the connection change selects another quality', () => {
  const setup = (set, type) => {
    let change;
    const connection = { type, addEventListener: (_, fn) => { change = fn; } };
    const app = { sets: { dataSaver: true }, dataSaver: false, reloads: 0, $watch: (_, fn) => { app.saverChanged = fn; } };
    app.player = { get quality() { return app.dataSaver ? set.mobileQuality : set.quality; }, toggleQuality() { app.reloads++; } };
    const a = source.indexOf('const connection = navigator.connection;'), b = source.indexOf("document.addEventListener(\"visibilitychange\"", a);
    assert.ok(a >= 0 && b > a);
    vm.runInNewContext(`(function(toggleSSE, savedSettings) {${source.slice(a, b)}})`, { navigator: { connection } }).call(app, () => {}, {});
    return { app, switchTo(t) { connection.type = t; change(); } };
  };
  // 回線の種類が同じまま速度の推定値だけが変わった場合
  const { app, switchTo } = setup({ quality: 1, mobileQuality: 2 }, 'wifi');
  switchTo('wifi'); switchTo('wifi'); assert.equal(app.reloads, 0);
  switchTo('cellular'); assert.equal(app.reloads, 1);
  switchTo('cellular'); assert.equal(app.reloads, 1);
  app.sets.dataSaver = false; app.saverChanged(); assert.equal(app.reloads, 2);
  // 起動時からモバイル回線なら画質を切り替える
  assert.equal(setup({ quality: 1, mobileQuality: 2 }, 'cellular').app.reloads, 1);
  // どちらも同じ画質なら読み込み直さない
  const same = setup({ quality: 1, mobileQuality: 1 }, 'wifi');
  same.switchTo('cellular'); assert.equal(same.app.reloads, 0); assert.equal(same.app.dataSaver, true);
});
