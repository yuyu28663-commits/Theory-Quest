/*
 * 疑似 Max（?mock=max のときだけ動く）。
 * Max の [js] と同じく、このファイル内で tq_core.js を動かし、
 * jweb の MaxBridge と同じ形（bindInlet / outlet、文字列 JSON、数個の数値）でページに送る。
 * 届くまでに 3〜9ms の揺れを入れて、表示側の補間と再同期を確認するためのもの。
 * 実際の Max / Live / MIDI の確認にはならない。
 */
(function () {
  var q = new URLSearchParams(location.search);
  if (q.get("mock") !== "max") return;
  var handlers = {}, tempo = 104, run = !q.has("stopped"), t0 = performance.now() / 1000 + 0.3, frozen = 0;
  function beat() { return run ? (performance.now() / 1000 - t0) * tempo / 60 : frozen; }
  // 揺れはあっても順番は保つ（Max → jweb のキューは先入れ先出し）
  var lastDue = 0;
  function later(f) { var due = Math.max(lastDue, performance.now() + 3 + Math.random() * 6); lastDue = due; setTimeout(f, due - performance.now()); }
  function send(ev) { var s = JSON.stringify(ev); later(function () { if (handlers.ev) handlers.ev(s); }); }
  var core = TQCore.create({ emit: send });
  window.max = {
    __mock: true,
    bindInlet: function (name, f) { handlers[name] = f; },
    outlet: function () {
      var a = [].slice.call(arguments);
      if (a[0] !== "ui") return;
      later(function () { if (a[1] === "hello") send(core.snapshot()); else core.ui(a[1], a[2]); });
    }
  };
  setInterval(function () { core.tick(beat(), run, tempo); }, 15);
  setInterval(function () { var b = beat(), r = run ? 1 : 0; later(function () { if (handlers.clk) handlers.clk(b, tempo, r); }); }, 30);
  var KEYMAP = { a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72 };
  var held = {};
  addEventListener("keydown", function (e) {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    var k = e.key.toLowerCase();
    if (k === "p") { if (run) { frozen = beat(); run = false; } else { t0 = performance.now() / 1000; run = true; } return; }
    if (KEYMAP[k] != null && !held[k]) { held[k] = true; core.noteOn(KEYMAP[k], 100, run ? beat() : null); }
    if (k === "enter" || k === " ") core.ui("next");
  });
  addEventListener("keyup", function (e) { var k = e.key.toLowerCase(), m = KEYMAP[k]; if (m != null && held[k]) { delete held[k]; core.noteOff(m); } });
  addEventListener("blur", function () { Object.keys(held).forEach(function (k) { core.noteOff(KEYMAP[k]); }); held = {}; });
  window.__mockCore = core;
  window.__mockBeat = beat;
})();
