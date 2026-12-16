// tq_core.js の論理テスト（node --test）。Max / Live / ハードウェアの確認ではない。
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const TQCore = require("../tq_core.js");

const TEMPO = 120;              // 1 拍 = 0.5 秒（計算しやすい）
const SPB = 60 / TEMPO;

function setup() {
  const evs = [];
  let wall = 0;
  const core = TQCore.create({ emit: (e) => evs.push(e), wall: () => wall });
  return { core, evs, setWall: (w) => { wall = w; }, last: (t) => evs.filter((e) => e.t === t).pop(), all: (t) => evs.filter((e) => e.t === t) };
}
// 時計を少しずつ進める（4 拍を超える一気の移動は「位置ジャンプ」と見なされるため）
function runTo(h, to, step = 0.25) {
  let b = h.core.clock().beat;
  while (b < to) { b = Math.min(to, b + step); h.core.tick(b, 1, TEMPO); }
}
function toChallenge(h, beat = 0.25) {
  h.core.tick(beat, 1, TEMPO);
  h.core.ui("challenge");
  const ph = h.last("phase");
  assert.equal(ph.phase, "challenge");
  return ph;
}

test("学習で教える音だけでチャレンジ譜面ができている（P2 教材集合）", () => {
  const S = TQCore.STAGE1;
  const learned = new Set(S.learn.map((l) => l.m % 12));
  const used = new Set(S.chart.map((c) => c[1] % 12));
  for (const pc of used) assert.ok(learned.has(pc), `未学習の音 ${pc}`);
  assert.equal(S.chart.length, 28);
  for (const l of S.learn) assert.ok(!/髪/.test(l.ok + l.q + l.hint), "旧キャラの髪に依存する説明が残っている");
});

test("描画/時計が先に進んでも、打鍵時刻の入力は弾き逃しにならない（P2 判定順序）", () => {
  const h = setup();
  const ph = toChallenge(h);
  const nb = ph.startBeat + 0;                 // 1 音目 C
  runTo(h, nb + 0.4 / SPB);        // 0.4 秒先まで時計が進む（窓 0.135 + 猶予 0.08 を超える）
  assert.equal(h.last("judge").grade, "miss");  // いったん弾き逃し
  h.core.noteOn(60, 100, nb);                   // 打鍵時刻は音符ちょうど。届くのが遅れただけ
  const j = h.last("judge");
  assert.equal(j.grade, "perfect"); assert.equal(j.pitchOk, true); assert.equal(j.revise, true);
  const st = h.core.state().stats;
  assert.equal(st.mis, 0); assert.equal(st.per, 1); assert.equal(st.pitchOk, 1);
});

test("猶予内なら tick が先でも弾き逃しを出さない", () => {
  const h = setup();
  const ph = toChallenge(h);
  const nb = ph.startBeat;
  runTo(h, nb + 0.2 / SPB);        // 0.2 秒 < 0.135 + 0.08
  assert.equal(h.all("judge").length, 0);
  h.core.noteOn(60, 100, nb + 0.01 / SPB);
  assert.equal(h.last("judge").grade, "perfect");
});

test("クリア演出中は打鍵をゲームとして扱わない（P2 clear 上書き）", () => {
  const h = setup();
  const ph = toChallenge(h);
  runTo(h, ph.startBeat + 31);
  assert.equal(h.last("phase").phase, "closing");
  const n = h.evs.length;
  h.core.noteOn(60, 100, ph.startBeat + 31);
  const after = h.evs.slice(n);
  assert.deepEqual(after.map((e) => e.t), ["key"]);   // 鍵盤表示だけ。free / judge は出ない
  runTo(h, ph.startBeat + 36.1);
  assert.equal(h.last("phase").phase, "result");
});

test("読譜は弾いた音だけで計算し、弾き逃しを混ぜない（P2 指標）", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.noteOn(60, 100, ph.startBeat);            // 1 音だけ正しく弾く
  runTo(h, ph.startBeat + 37);
  const r = h.last("phase").result;
  assert.equal(r.answered, 1); assert.equal(r.pitchPct, 100); assert.equal(r.miss, 27);
  assert.equal(r.coverageLow, true);
  assert.ok(r.rhythmPct < 10);
});

test("1 音も弾かなければ読譜は「未評価」", () => {
  const h = setup();
  const ph = toChallenge(h);
  runTo(h, ph.startBeat + 37);
  const r = h.last("phase").result;
  assert.equal(r.pitchPct, null); assert.equal(r.pitchRank, null); assert.equal(r.miss, 28);
});

test("ちがう音：タイミングと音を別々に記録する", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.noteOn(62, 100, ph.startBeat + 0.07 / SPB);   // 0.07 秒おそい D（正解 C）
  const j = h.last("judge");
  assert.equal(j.grade, "great"); assert.equal(j.pitchOk, false); assert.equal(j.dev, 70);
  const st = h.core.state().stats;
  assert.equal(st.gre, 1); assert.equal(st.pitchNg, 1); assert.equal(st.late, 1); assert.equal(st.wrongBy[60], 1);
});

test("近くに音符がない打鍵は減点しない", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.noteOn(60, 100, ph.startBeat + 1);     // 拍 1 には音符がない
  assert.equal(h.last("free").why, "none");
  assert.equal(h.all("judge").length, 0);
  h.core.noteOn(60, 100, ph.countBeat + 1);     // カウントイン中
  assert.equal(h.last("free").why, "count");
});

test("学習の説明は自動で進まず、同じ音の再打鍵か「つぎへ」で進む（解説停留）", () => {
  const h = setup();
  h.core.noteOn(60, 100, null);                 // タイトルで C → 学習
  assert.equal(h.last("phase").phase, "learn");
  h.core.noteOn(65, 100, null);                 // F はまちがい
  h.core.noteOn(62, 100, null);
  const w = h.last("learnWrong"); assert.equal(w.wrongs, 2); assert.equal(w.guide, true);
  h.setWall(10); h.core.noteOn(60, 100, null);
  assert.equal(h.last("learnOk").idx, 0);
  h.setWall(30);                                 // 20 秒たっても進まない
  h.core.tick(0, 0, 120);
  assert.equal(h.last("learnQ").idx, 0);
  h.setWall(30.1); h.core.noteOn(64, 100, null); // ちがう音では進まない
  assert.equal(h.last("learnQ").idx, 0);
  h.core.noteOn(60, 100, null);                  // 同じ音で進む
  assert.equal(h.last("learnQ").idx, 1);
  h.core.noteOn(64, 100, null); h.setWall(30.2);
  h.core.noteOn(64, 100, null);                  // 0.6 秒以内の連打では飛ばさない
  assert.equal(h.last("learnQ").idx, 1);
  h.core.ui("next");
  assert.equal(h.last("learnQ").idx, 2);
  h.core.noteOn(67, 100, null); h.core.ui("next");
  assert.equal(h.last("phase").phase, "ready");
});

test("Live 停止中はカウントを始めず、再生でカウントイン 1 小節のあと開始", () => {
  const h = setup();
  h.core.tick(0, 0, TEMPO);
  h.core.ui("challenge");
  let ph = h.last("phase");
  assert.equal(ph.phase, "ready"); assert.match(ph.msg, /再生/);
  h.core.tick(5.3, 1, TEMPO);
  ph = h.last("phase");
  assert.equal(ph.phase, "challenge"); assert.equal(ph.countBeat, 8); assert.equal(ph.startBeat, 12);
});

test("途中で Live を止める・位置が飛ぶとやり直し", () => {
  const h = setup();
  const ph = toChallenge(h);
  runTo(h, ph.startBeat + 1);
  h.core.tick(ph.startBeat + 1.02, 0, TEMPO);
  assert.equal(h.last("phase").phase, "ready");
  h.core.tick(0.2, 1, TEMPO);                 // 再生（頭から）
  assert.equal(h.last("phase").phase, "challenge");
  const sb = h.last("phase").startBeat;
  runTo(h, sb - 1);
  h.core.tick(sb - 3, 1, TEMPO);              // ループで戻った
  assert.equal(h.last("notice").msg.includes("ジャンプ"), true);
});

test("判定補正（calib）：遅れて聞こえる環境の打鍵を補正する", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.setCalib(80);
  h.core.noteOn(60, 100, ph.startBeat + 0.08 / SPB);
  assert.equal(h.last("judge").grade, "perfect");
});

test("ノートオフ（velocity 0）はゲーム判定に使わない", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.noteOn(60, 0, ph.startBeat);
  assert.equal(h.all("judge").length, 0);
  assert.equal(h.last("key").v, 0);
});

test("全問正解の流れ：コンボ・5 連続の大技・結果", () => {
  const h = setup();
  const ph = toChallenge(h);
  for (const [b, m] of TQCore.STAGE1.chart) h.core.noteOn(m, 100, ph.startBeat + b);
  const js = h.all("judge");
  assert.equal(js.length, 28);
  assert.equal(js.filter((j) => j.big).length, 5);
  runTo(h, ph.startBeat + 37);
  const r = h.last("phase").result;
  assert.equal(r.pitchPct, 100); assert.equal(r.rhythmPct, 100); assert.equal(r.maxCombo, 28); assert.equal(r.pitchRank, "S");
});

test("snapshot は JSON にできる（jweb へ送る形）", () => {
  const h = setup();
  const ph = toChallenge(h);
  h.core.noteOn(60, 100, ph.startBeat);
  const s = JSON.parse(JSON.stringify(h.core.snapshot()));
  assert.equal(s.phase, "challenge"); assert.equal(s.notes[0][3], "ok");
});

test("結果から学習を始めると前回の点数・コンボ・集計をリセットし、結果確定前には消さない", () => {
  const h=setup(),ph=toChallenge(h);
  for(const [b,m] of TQCore.STAGE1.chart)h.core.noteOn(m,100,ph.startBeat+b);
  runTo(h,ph.startBeat+37);
  assert.equal(h.core.state().phase,'result');
  assert.equal(h.core.state().score,32060);
  assert.equal(h.core.state().combo,28);
  assert.equal(h.core.state().stats.per,28);
  const result=JSON.stringify(h.core.state().result);
  h.core.ui('hello');
  assert.equal(h.core.snapshot().score,32060,'result snapshot preserves score');
  assert.equal(JSON.stringify(h.core.state().result),result);
  h.core.ui('learn');
  const s=h.core.snapshot();
  assert.equal(s.phase,'learn');assert.equal(s.score,0);assert.equal(s.combo,0);
  assert.equal(h.core.state().maxCombo,0);assert.equal(h.core.state().stats.per,0);
  assert.equal(h.core.state().result,null);
});
