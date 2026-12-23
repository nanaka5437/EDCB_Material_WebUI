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

function app() {
  const window = { location: new URL('https://example.test/E3/#epg') }, entries = [window.location.href]; let at = 0;
  const history = { pushState(_, __, url) { entries.splice(++at, Infinity, url); window.location = new URL(url); } };
  const context = { window, history };
  const a = Object.assign(methods('    updateParams()', '    // リロードなしで', context), methods('    handleLocationChange()', '    loadPreferences()', context),
    methods('    async loadAll()', '    ensureActiveTuner()', context), methods('    setNetwork(index)', '    // 日付を前後にずらす', context),
    methods('    setDate(date, hour)', '    // ヘッダー表示用の日付テキスト', context));
  Object.assign(a, { page: '#epg', params: {}, routeUrl: window.location.href, now: new Date(2026, 11, 23, 12).getTime(), epg: { activeNetwork: 1 }, shown: null,
    player: {}, sidePanel: { close() {}, el: {} }, cancelSidePanelRestore() {}, beginRefresh() {}, rollThumbLeave() {}, isPage(...v) { return v.includes(this.page); },
    loadEpg() { const d = new Date(this.epg.epgStartTime); this.shown = `${this.epg.activeNetwork}/${d.getDate()}`; } });
  const move = step => { at += step; window.location = new URL(entries[at]); a.handleLocationChange(); };
  return { a, entries, back: () => move(-1), forward: () => move(1) };
}
test('back and forward restore the date and network without rewriting history', () => {
  const { a, entries, back, forward } = app(); a.loadAll(); assert.equal(a.shown, '1/23');
  a.setDate('2026-12-25'); assert.equal(a.shown, '1/25');
  a.setNetwork(3); assert.equal(a.shown, '3/25'); assert.equal(entries.length, 3);
  back(); assert.equal(a.shown, '1/25'); back(); assert.equal(a.shown, '1/23');
  forward(); assert.equal(a.shown, '1/25'); forward(); assert.equal(a.shown, '3/25'); assert.equal(entries.length, 3);
});
