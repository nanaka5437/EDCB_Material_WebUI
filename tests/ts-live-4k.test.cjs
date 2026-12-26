// node --test tests/ts-live-4k.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../HttpPublic/E3/js/ts-live-4k.js'), 'utf8');
const player = vm.runInNewContext(source + '\nTsLive4K', {
  URL, location: { href: 'http://localhost/' }
});

test('only BS4K services use the HEVC Main10 path', () => {
  for (const id of ['11-45328-101', '11-45170-141', '11-45234-221']) {
    assert.equal(player.isBroadcast('view.lua?n=3&id=' + id), true);
    assert.equal(player.isBroadcast('/api/view?id=' + id + '&option=11'), true);
  }
  for (const id of ['4-16625-101', '11-45280-102', '6-24704-55', '31760-31760-63488', '']) {
    assert.equal(player.isBroadcast('/api/view?id=' + id), false);
  }
});

test('60000/1001 fps at 60 Hz consumes every timestamp once', () => {
  const frames = Array.from({length: 600}, (_, i) => ({ timestamp: Math.round(i * 1e6 * 1001 / 60000) }));
  const drawn = [];
  for (let i = 0; i < 602; ++i) {
    const frame = player.takeFrame(frames, i * 1e6 / 60);
    if (frame) drawn.push(frame.timestamp);
  }
  assert.equal(new Set(drawn).size, 600);
  assert.equal(frames.length, 0);
});

test('wait for audio, release stale frames and keep the next picture queued', () => {
  const closed = [];
  const frames = [50000, 66683, 83367, 100050, 116733].map(timestamp => ({
    timestamp, close() { closed.push(timestamp); }
  }));
  assert.equal(player.takeFrame(frames, 0), undefined);
  assert.equal(player.takeFrame(frames, 120000).timestamp, 83367);
  assert.deepEqual(closed, [50000, 66683]);
  assert.equal(frames[0].timestamp, 100050);
});
