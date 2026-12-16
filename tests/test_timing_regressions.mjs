// Regression checks of the revised core. No Live, UI or hardware is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const TQ = require('../tq_core.js');

function harness() {
  let wall = 0;
  const events = [];
  const core = TQ.create({ wall: () => wall, emit: e => events.push(e) });
  core.tick(.25, 1, 120); core.ui('challenge');
  return { core, events, start: core.state().startBeat,
    tick(beat, elapsed, tempo = 120) { wall += elapsed; core.tick(beat, 1, tempo); } };
}

test('a multi-second scheduling stall with matching beat progress does not restart', () => {
  const h = harness();
  h.tick(h.start + 2, (h.start + 2 - .25) / 2);
  assert.equal(h.core.state().phase, 'challenge');
  assert.equal(h.core.state().startBeat, h.start);
  assert.equal(h.events.filter(e => e.t === 'notice').length, 0);
});

test('a forward seek in addition to elapsed-time progress restarts', () => {
  const h = harness();
  h.tick(.28, .015);
  h.tick(1.31, .015); // normal .03 beat plus an extra beat
  assert.ok(h.events.some(e => e.t === 'notice' && e.msg.includes('ジャンプ')));
});

test('tempo change over a stalled sample uses the endpoint tempo interval conservatively', () => {
  const h = harness();
  h.tick(3.25, 1, 240); // 3 beats lies between old/new tempo progress over 1 second
  assert.equal(h.events.filter(e => e.t === 'notice').length, 0);
  assert.equal(h.core.clock().tempo, 240);
});

test('revising several expired notes in reverse order yields the same final score and combo', () => {
  const expected = harness(), delayed = harness();
  for (const [b, m] of TQ.STAGE1.chart) expected.core.noteOn(m, 100, expected.start + b);
  delayed.tick(delayed.start + 29.5, (delayed.start + 29.5 - .25) / 2);
  assert.equal(delayed.core.state().stats.mis, 28);
  for (const [b, m] of [...TQ.STAGE1.chart].reverse()) delayed.core.noteOn(m, 100, delayed.start + b);
  const a = expected.core.state(), b = delayed.core.state();
  assert.deepEqual(b.stats, a.stats);
  assert.equal(b.score, a.score);
  assert.equal(b.combo, 28);
  assert.equal(b.maxCombo, 28);
  assert.equal(delayed.events.filter(e => e.t === 'judge' && e.revise && e.big).length, 0);
});

test('revising a miss preserves later mistakes and recalculates score in chart order', () => {
  const expected = harness(), delayed = harness();
  for (const [b, m] of TQ.STAGE1.chart.slice(0, 4)) expected.core.noteOn(b === 4 ? 61 : m, 100, expected.start + b);
  delayed.tick(delayed.start + 6.5, (delayed.start + 6.5 - .25) / 2);
  for (const [b, m] of TQ.STAGE1.chart.slice(0, 4).reverse()) delayed.core.noteOn(b === 4 ? 61 : m, 100, delayed.start + b);
  assert.deepEqual(delayed.core.state().stats, expected.core.state().stats);
  assert.equal(delayed.core.state().combo, 1);
  assert.equal(delayed.core.state().maxCombo, 2);
  assert.equal(delayed.core.state().score, expected.core.state().score);
});

test('late corrections cannot modify the frozen closing/result phase', () => {
  const h = harness();
  h.tick(h.start + 30, (h.start + 30 - .25) / 2);
  assert.equal(h.core.state().phase, 'closing');
  const stats = JSON.stringify(h.core.state().stats), score = h.core.state().score;
  h.core.noteOn(60, 100, h.start);
  assert.equal(JSON.stringify(h.core.state().stats), stats);
  assert.equal(h.core.state().score, score);
});
