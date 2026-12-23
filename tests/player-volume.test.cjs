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

test('muting follows the volume being set, not the previous one', () => {
  const p = methods('      setVolume(value) {', '      toggleMute()'); Object.assign(p, { video: {}, set: { volume: 0 } });
  p.setVolume('0.5'); assert.equal(p.video.volume, 0.5); assert.equal(p.video.muted, false);
  p.set.volume = 0.5; p.setVolume('0'); assert.equal(p.video.volume, 0); assert.equal(p.video.muted, true);
});
