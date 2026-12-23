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

test('settings without a checkbox stay editable when empty or zero', () => {
  const a = methods('    parsePlugin(', '    async savePlugIn('); a.settings = {};
  const item = (val, def, sub = 0) => ({ section: 'SET', key: 'k', desc: '', def, val, sub });
  a.parsePlugin({ body: [item('', ''), item('0', 5), item('0', false), item('', '', 0), item('1', 1, 3), item('x', '', 0), item('0', 0, 2)] }, 1);
  const [text, number, flag, parent, other] = a.settings.recNamePlugin.body;
  assert.equal(text.check, false); assert.equal(text.checked, true); assert.equal(number.checked, true);
  assert.equal(flag.check, true); assert.equal(flag.checked, false);
  assert.equal(parent.check, true); assert.equal(parent.checked, false); assert.equal(other.checked, true);
});
