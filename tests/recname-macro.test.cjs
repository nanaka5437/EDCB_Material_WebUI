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

test('only the 28-hour group offers 28-hour macros', () => {
  const a = source.indexOf('  const RECNAME_MACRO = ['), b = source.indexOf('\n  ]', a);
  const macros = vm.runInNewContext(`${source.slice(a, b)}\n]; RECNAME_MACRO`);
  for (const [i, title] of ['開始時間', '終了時間'].entries()) {
    const [normal, extended] = macros[i].items;
    assert.equal(macros[i].title, title); assert.equal(extended.title, '28時間表記');
    assert.equal(normal.length, 13); assert.equal(extended.items.length, 9);
    assert.ok(normal.every(([, m]) => !m.includes('28'))); assert.ok(extended.items.every(([, m]) => m.endsWith('28$')));
  }
});
