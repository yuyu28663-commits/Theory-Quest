// Display-function checks with a minimal DOM stub, not browser/Max screenshots.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../stage/stage.html', import.meta.url), 'utf8');
const motion = fs.readFileSync(new URL('../stage/tq_ui_motion.js', import.meta.url), 'utf8');
// M16: include the real result helpers and shared state, including S5 -> rhythm
// restoration. Extracting only fillResult omitted its new real dependency.
const from = html.indexOf('var PITCH_K_HTML = null;');
// M36 inserts the scenic SVG initializer between the result helpers and main loop.
// This stub supplies no SVG DOM. The full stage is checked in the browser suite.
const to = html.indexOf('var stageShow = (function () {', from);
assert.ok(from >= 0 && to > from, 'complete result renderer extraction boundary exists');
function render(overrides = {}) {
  const els = new Map();
  const $ = id => {
    if (!els.has(id)) els.set(id, { style: {}, innerHTML: '', textContent: '', className: '' });
    return els.get(id);
  };
  // Load the actual required presentation module. This harness checks final
  // result values only; native animation time/input belongs to the Chrome test.
  const context = { $, stepOf: () => 0, nm: m => String(m),
    document: { hidden: false, timeline: { currentTime: 0 }, getElementById: $ },
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {} };
  context.window = context;
  const ctx = vm.createContext(context);
  vm.runInContext(motion, ctx, { filename: 'tq_ui_motion.js' });
  vm.runInContext(html.slice(from, to), ctx, { filename: 'stage.html/result-renderers' });
  assert.equal(typeof ctx.restoreRhythmResult, 'function', 'load the actual restoration helper');
  ctx.fillResult({ total: 18, answered: 17, pitchOk: 14, pitchNg: 3,
    pitchPct: 82, pitchRank: 'B', rhythmPct: 86, rhythmRank: 'A', coverageLow: false,
    per: 12, gre: 5, goo: 0, miss: 1, early: 2, late: 3, wrongBy: {}, missBy: {}, ...overrides });
  return $;
}
function bars($) {
  return [...$('rBars').innerHTML.matchAll(/class="barFill" style="height:([\d.]+)%;background:([^";]+)(;display:none)?/g)]
    .map(m => ({ height: Number(m[1]), hidden: Boolean(m[3]) }));
}

test('12/5/0/1 bars preserve proportions: zero has no fill, labels share fixed columns', () => {
  const $ = render();
  const b = bars($);
  assert.equal(b.length, 4);
  [12, 5, 0, 1].forEach((n, i) => assert.ok(Math.abs(b[i].height - n / 18 * 100) < 1e-9));
  assert.equal(b[2].hidden, true);
  assert.equal(b[3].hidden, false);
  assert.ok(b[3].height > b[2].height);
  assert.equal(($('rBars').innerHTML.match(/class="barCol"/g) || []).length, 4);
  assert.match($('rBars').innerHTML, /<span>セーフ 0<\/span>/);
  assert.match($('rBars').innerHTML, /<span>ミス 1<\/span>/);
});

test('no played notes shows unevaluated timing tendency while preserving misses', () => {
  const $ = render({ answered: 0, pitchOk: 0, pitchNg: 0, pitchPct: null, pitchRank: null,
    per: 0, gre: 0, goo: 0, miss: 18, early: 0, late: 0, rhythmPct: 0, rhythmRank: 'C' });
  assert.equal($('rPitch').innerHTML, '未評価');
  assert.match($('rTend').innerHTML, /未評価/);
  assert.doesNotMatch($('rTend').innerHTML, /偏りなし/);
  assert.match($('rPitchD').innerHTML, /弾き逃し <b>18<\/b>/);
  assert.deepEqual(bars($).map(b => b.height), [0, 0, 0, 100]);
});

test('all Perfect inputs still have a valid no-bias conclusion', () => {
  const $ = render({ answered: 18, pitchOk: 18, pitchNg: 0, pitchPct: 100, pitchRank: 'S',
    per: 18, gre: 0, goo: 0, miss: 0, early: 0, late: 0, rhythmPct: 100, rhythmRank: 'S' });
  assert.match($('rTend').innerHTML, /偏りなし/);
  assert.doesNotMatch($('rTend').innerHTML, /未評価/);
  assert.deepEqual(bars($).map(b => b.height), [100, 0, 0, 0]);
});

test('an empty total does not emit invalid or visible zero-height fills', () => {
  const $ = render({ total: 0, answered: 0, pitchPct: null, per: 0, gre: 0, goo: 0, miss: 0, early: 0, late: 0 });
  assert.doesNotMatch($('rBars').innerHTML, /NaN|Infinity/);
  assert.deepEqual(bars($), Array.from({ length: 4 }, () => ({ height: 0, hidden: true })));
  assert.equal(($('rBars').innerHTML.match(/<span>/g) || []).length, 4);
});
