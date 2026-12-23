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

function player() {
  const timers = [], made = [];
  class Chapter {
    constructor() { made.push(this); }
    reset() {} destroy() { this.destroyed = true; }
    setChapters(chapters, duration) { this.args = [chapters, duration]; return [[], [{ start: 1, end: 2 }]]; }
  }
  const context = { setTimeout: fn => timers.push(fn), Alpine: { raw: v => v }, chapterTvt: Chapter, TsThumb: class { reset() {} },
    document: { createElement: () => ({ canPlayType: () => '' }) } };
  const p = Object.assign(methods('      loadLive(id) {', '      reset() {', context), methods('      thumbInit() {', '\n    },\n\n    nvram:', context));
  let respond; const sources = [];
  Object.assign(p, { loadRequestId: 0, live: true, chap: null, thumb: null, set: {}, $refs: { video: {} }, video: { setAttribute() {} },
    vid: { reset() {}, loadSource: src => sources.push(src) }, cancelLoad() { this.loadRequestId++; }, seek() {},
    app: { ROOT: '', ctok: {}, isPage: () => true, fetch: () => new Promise(r => respond = r) } });
  return { p, made, sources, runTimers() { for (const fn of timers.splice(0)) fn(); },
    respond: info => respond({ ok: true, json: async () => info }) };
}
const info = { path: '/rec/a.ts', chapters: 'c-10ixc-20oxc', meta: { duration: 60 } };

test('switching from live to a recording creates chapters and thumbnails', async () => {
  const s = player(); const loading = s.p.loadVideo({ h: 'x' });
  s.p.$refs.chap = s.p.$refs.thumb = {}; s.runTimers();
  s.respond(info); await loading;
  assert.equal(s.made.length, 1); assert.deepEqual(s.made[0].args, [info.chapters, 60]);
  assert.equal(s.p.skips.length, 1); assert.ok(s.p.thumb); assert.equal(s.sources.length, 1);
});

test('chapters are applied even when their container is rendered after the details arrive', async () => {
  const s = player(); const loading = s.p.loadVideo({ h: 'x' });
  s.respond(info); await loading; assert.equal(s.sources.length, 1);
  s.p.$refs.chap = s.p.$refs.thumb = {}; s.runTimers();
  assert.deepEqual(s.made[0].args, [info.chapters, 60]); assert.equal(s.p.skips.length, 1);
});

test('returning to live disposes them, and pending creation is abandoned', () => {
  const s = player(); s.p.loadVideo({ recid: 1 });
  s.p.loadLive('1-2-3'); s.p.$refs.chap = s.p.$refs.thumb = {}; s.runTimers(); assert.equal(s.made.length, 0);
  s.p.loadVideo({ recid: 1 }); const chap = s.p.chap; assert.ok(chap);
  s.p.loadLive('1-2-3'); assert.equal(chap.destroyed, true); assert.equal(s.p.chap, null); assert.equal(s.p.thumb, null);
});
