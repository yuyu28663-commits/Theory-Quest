/*
 * Theory Quest — Max [js] の受け口（Max for Live MIDI エフェクト内）
 *
 * 音は扱わない。MIDI はパッチ側で [midiin] → [midiout] に無条件で直通しており、
 * このスクリプトが止まっても、エラーになっても、後段の音源にはそのまま届く。
 *
 * 入口のメッセージ（パッチから）
 *   tk <raw ticks> / tp <tempo> / st <0|1> / res <ppq>   … [transport] の出力（打鍵・tick の直前に届く）
 *   note <pitch> <velocity>                               … [midiparse] のノート（velocity 0 = ノートオフ）
 *   tick                                                  … [metro 15]
 *   ui <cmd> [arg]                                        … ステージ画面（jweb）からの操作
 *   calib <ms>                                            … 判定補正（live.numbox）
 *   init                                                  … live.thisdevice
 * 出口
 *   0 → [p stage] の jweb へ：readfile <path> / ev <json> / clk <beat> <tempo> <run>
 *   1 → パネルの表示：s1 <text> / s2 <text> / s3 <text>
 */
autowatch = 0;
inlets = 1;
outlets = 2;

include("tq_core.js");

var T = { ticks: 0, tempo: 120, run: 0, res: 480 };
var tickCount = 0;
var lastNoteText = "まだ入力なし";
var core = TQCore.create({ emit: send });

var PHASE_JP = { title: "タイトル", learn: "学習中", practice: "自分のペースで練習中", ready: "チャレンジ待ち", challenge: "チャレンジ中", closing: "クリア演出", result: "結果" };

function send(ev) {
  outlet(0, "ev", JSON.stringify(ev));
  if (ev.t === "phase" || ev.t === "notice" || ev.t === "stage") panel();
}

function beatNow() { return T.ticks / (T.res || 480); }

function panel() {
  var s = core.state();
  outlet(1, "s1", "状態：" + (PHASE_JP[s.phase] || s.phase) + " / " + (s.stageId || "s1").toUpperCase());
  outlet(1, "s2", "Live：" + (T.run ? "再生中 " : "停止中 ") + (Math.round(T.tempo * 10) / 10) + " BPM");
  outlet(1, "s3", "MIDI：" + lastNoteText);
}

function tk(v) { T.ticks = v; }
function tp(v) {
  if (T.tempo === v) return;
  T.tempo = v;
  outlet(1, "s2", "Live：" + (T.run ? "再生中 " : "停止中 ") + (Math.round(T.tempo * 10) / 10) + " BPM");
}
function st(v) { var was = T.run; T.run = v ? 1 : 0; if (was !== T.run) panel(); }
function res(v) { if (v > 0) T.res = v; }

function note(p, v) {
  var nm = TQCore.nameOf(p);
  if (v > 0) {
    lastNoteText = nm[0] + "（" + nm[1] + (Math.floor(p / 12) - 1) + "） 強さ " + v;
    outlet(1, "s3", "MIDI：" + lastNoteText);
    // note の直前に問い合わせた transport の全値を同じ判定に反映する。
    // metro が次に来るまで古い tempo / run を使わない。
    // S5 の解析終了と同時の打鍵を、まだ表示していない次問の答えにしない。
    // 時計は同期するが、逐問の進行は通常の metro tick に任せる。
    core.tick(beatNow(), T.run, T.tempo, true);
    core.noteOn(p, v, T.run ? beatNow() : null);
  } else {
    core.noteOff(p);
  }
}

function tick() {
  core.tick(beatNow(), T.run, T.tempo);
  if (++tickCount % 2 === 0) outlet(0, "clk", beatNow(), T.tempo, T.run);
}

function ui(cmd, arg) {
  if (cmd === "hello") { send(core.snapshot()); panel(); return; }
  // m4l_18：ステージの人物モデル（テンポ05）の読込結果。判定・計分には渡さない。
  if (cmd === "tempo") { post("TQ: Tempo05 " + Array.prototype.slice.call(arguments, 1).join(" ") + "\n"); return; }
  core.ui(cmd, arg);
}

function calib(ms) { core.setCalib(ms); }

// ステージ画面（stage/stage.html）を jweb に読み込む。デバイスと同じフォルダーの stage/ を探す。
function init() {
  var p = this.patcher.filepath;   // 例 "Macintosh HD:/Users/.../TheoryQuest_Stage.amxd"
  if (!p) { post("TQ: デバイスのパスが取れません（未保存のパッチ？）\n"); return; }
  var dir = p.substring(0, p.lastIndexOf("/"));
  var page = dir + "/stage/stage.html";
  var f = new File(page, "read");
  var ok = f.isopen; f.close();
  if (!ok) { post("TQ: ステージ画面が見つかりません " + page + "\n"); outlet(1, "s1", "ステージ画面が見つかりません"); return; }
  outlet(0, "readfile", page);
  panel();
}

function anything() {
  post("TQ: 不明なメッセージ " + messagename + "\n");
}
