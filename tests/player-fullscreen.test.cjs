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

function setup(screen) {
  const document = { fullscreenElement: null, exitFullscreen() { this.fullscreenElement = null; p.onFullscreenChange(); }, getElementById() {} };
  const p = methods('      toggleFullscreen() {', '      setAudioTrack(', { document, screen });
  Object.assign(p, { isFullscreen: false, showSidePanel: true, lastShowSidePanel: false, moveRemocon() {},
    $refs: { playerWrapper: { requestFullscreen: async () => { document.fullscreenElement = {}; p.onFullscreenChange(); } } } });
  return { p, document };
}
test('leaving fullscreen without the button restores the icon and side panel', async () => {
  for (const screen of [{}, { orientation: { unlock() {} } }, { orientation: { lock: async () => { throw new Error('unsupported'); }, unlock() {} } }]) {
    const { p, document } = setup(screen);
    p.toggleFullscreen(); await new Promise(setImmediate);
    assert.equal(p.isFullscreen, true); assert.equal(p.showSidePanel, false);
    document.fullscreenElement = null; p.onFullscreenChange(); // Esc
    assert.equal(p.isFullscreen, false); assert.equal(p.showSidePanel, true);
    p.toggleFullscreen(); p.toggleFullscreen(); assert.equal(p.isFullscreen, false); assert.equal(p.showSidePanel, true);
  }
});
test('a refused fullscreen request leaves the layout untouched', async () => {
  const { p } = setup({}); p.$refs.playerWrapper.requestFullscreen = async () => { throw new TypeError('denied'); };
  p.toggleFullscreen(); await new Promise(setImmediate); assert.equal(p.isFullscreen, false); assert.equal(p.showSidePanel, true);
});
test('the page listens for fullscreen changes', () => assert.match(source, /addEventListener\('fullscreenchange', \(\) => this\.player\.onFullscreenChange\(\)\)/));
