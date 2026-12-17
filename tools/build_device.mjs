// TheoryQuest_Stage.amxd / .maxpat を生成する。
// Live 同梱の「Max MIDI Effect.amxd」テンプレートのヘッダー（MIDI エフェクト種別）を使い、パッチ本体だけ差し替える。
// 実行：node tools/build_device.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runtimeFiles } from './runtime_files.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const templatePath = process.env.TQ_MIDI_TEMPLATE || "/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Misc/Max Devices/Max MIDI Effect.amxd";
const NAME = "TheoryQuest_Stage";
const DEVICE_W = 340;

for (const f of runtimeFiles(root).filter(f=>!/^TheoryQuest_Stage\.(?:amxd|maxpat)$/.test(f))) {
  if (!fs.existsSync(path.join(root, f))) throw new Error(`依存ファイルがありません: ${f}`);
}

const template = fs.readFileSync(templatePath);
if (template.toString("ascii", 0, 4) !== "ampf" || template.toString("ascii", 24, 28) !== "ptch") throw new Error("テンプレート形式が想定と違います");
const srcLen = template.readUInt32LE(28);
const doc = JSON.parse(template.subarray(32, 32 + srcLen).toString("utf8").replace(/\0+$/, ""));
const P = doc.patcher;
const appversion = P.appversion;

P.title = "Theory Quest スコア・ステージ M38";
P.description = "MIDI 鍵盤で楽譜を読んで拍に合わせるゲーム。MIDI は加工せずに後段の音源へ通す。";
P.rect = [60, 60, 1240, 760];
P.openinpresentation = 1;
P.devicewidth = DEVICE_W;
P.boxes = [];
P.lines = [];

function box(list, b) { list.push({ box: b }); return b.id; }
function mkApi(boxes, lines) {
  return {
    obj(id, text, rect, nin, nout, otype = []) { return box(boxes, { id, maxclass: "newobj", text, patching_rect: rect, numinlets: nin, numoutlets: nout, outlettype: otype }); },
    msg(id, text, rect) { return box(boxes, { id, maxclass: "message", text, patching_rect: rect, numinlets: 2, numoutlets: 1, outlettype: [""] }); },
    raw(b) { return box(boxes, b); },
    wire(s, so, d, di) { lines.push({ patchline: { source: [s, so], destination: [d, di] } }); },
  };
}
const A = mkApi(P.boxes, P.lines);

// ---------- 表示（Live のデバイス枠 340×169） ----------
A.raw({ id: "ui-bg", maxclass: "panel", patching_rect: [700, 20, 340, 169], presentation: 1, presentation_rect: [0, 0, DEVICE_W, 169],
  numinlets: 1, numoutlets: 0, bgcolor: [0.106, 0.078, 0.251, 1.0], mode: 0, background: 1, border: 0 });
function comment(id, text, rect, prect, extra = {}) {
  return A.raw({ id, maxclass: "comment", text, patching_rect: rect, presentation: 1, presentation_rect: prect,
    numinlets: 1, numoutlets: 0, fontname: "Hiragino Sans", fontsize: 11, textcolor: [1, 0.965, 0.89, 1], ...extra });
}
comment("ui-title", "Theory Quest  スコア・ステージ", [700, 200, 300, 20], [8, 5, 324, 20], { fontsize: 14, fontface: 1, textcolor: [1, 0.882, 0.302, 1] });
A.raw({ id: "ui-open", maxclass: "live.text", text: "ステージを開く", texton: "ステージを開く", mode: 0,
  patching_rect: [40, 470, 120, 22], presentation: 1, presentation_rect: [8, 30, 130, 24],
  numinlets: 1, numoutlets: 2, outlettype: ["", ""], parameter_enable: 0, varname: "ui-open" });
comment("ui-hint", "ゲーム画面は別ウィンドウ", [700, 225, 200, 18], [146, 33, 190, 18], { textcolor: [0.79, 0.75, 0.93, 1] });
comment("ui-s1", "状態：起動中…", [700, 250, 320, 18], [8, 60, 324, 18]);
comment("ui-s2", "Live：-", [700, 270, 320, 18], [8, 79, 324, 18]);
comment("ui-s3", "MIDI：まだ入力なし", [700, 290, 320, 18], [8, 98, 324, 18]);
A.raw({ id: "ui-calib", maxclass: "live.numbox", patching_rect: [300, 470, 52, 15], presentation: 1, presentation_rect: [8, 124, 56, 17],
  numinlets: 1, numoutlets: 2, outlettype: ["", "float"], parameter_enable: 1, varname: "ui-calib",
  saved_attribute_attributes: { valueof: { parameter_longname: "Judge Offset", parameter_shortname: "Offset", parameter_type: 0,
    parameter_mmin: -150.0, parameter_mmax: 150.0, parameter_initial: [0.0], parameter_initial_enable: 1, parameter_unitstyle: 2 } } });
comment("ui-calib-l", "判定補正（＋＝遅く聞こえる環境向け）", [360, 470, 260, 18], [68, 123, 270, 18], { textcolor: [0.79, 0.75, 0.93, 1] });
comment("ui-thru", "MIDI は加工せずに次の音源へ通します", [700, 310, 300, 18], [8, 146, 324, 18], { textcolor: [0.18, 0.9, 0.84, 1] });

// ---------- MIDI 直通（演奏音の経路。ゲーム側の状態に関係なく常に通る。M38 判定音は jweb 内の独立バス） ----------
A.obj("midi-in", "midiin", [40, 40, 50, 22], 1, 1, ["int"]);
A.obj("midi-out", "midiout", [40, 120, 55, 22], 1, 0);
A.wire("midi-in", 0, "midi-out", 0);

// ---------- 判定用の観測分岐 ----------
A.obj("midi-parse", "midiparse", [200, 80, 90, 22], 1, 8, ["", "", "", "int", "int", "", "int", ""]);
A.wire("midi-in", 0, "midi-parse", 0);
A.obj("note-trig", "t l b", [200, 120, 50, 22], 1, 2, ["", "bang"]);
A.wire("midi-parse", 0, "note-trig", 0);
A.obj("note-pre", "prepend note", [200, 330, 85, 22], 1, 1, [""]);
A.wire("note-trig", 0, "note-pre", 0);

// Live の再生位置（打鍵の直前と、時計 tick の直前に問い合わせる）
A.obj("transport", "transport", [330, 200, 160, 22], 2, 9, ["int", "int", "float", "float", "float", "", "int", "float", ""]);
A.wire("note-trig", 1, "transport", 0);
A.obj("tp-res", "prepend res", [330, 250, 75, 22], 1, 1, [""]);
A.obj("tp-tempo", "prepend tp", [410, 250, 70, 22], 1, 1, [""]);
A.obj("tp-state", "prepend st", [485, 250, 70, 22], 1, 1, [""]);
A.obj("tp-ticks", "prepend tk", [560, 250, 70, 22], 1, 1, [""]);
A.wire("transport", 3, "tp-res", 0);
A.wire("transport", 4, "tp-tempo", 0);
A.wire("transport", 6, "tp-state", 0);
A.wire("transport", 7, "tp-ticks", 0);

// 起動：live.thisdevice → js init、時計の開始、ステージ窓を一度開く
A.obj("this-device", "live.thisdevice", [40, 200, 100, 22], 1, 3, ["bang", "int", "int"]);
A.obj("boot-trig", "t b b b", [40, 240, 60, 22], 1, 3, ["bang", "bang", "bang"]);
A.wire("this-device", 0, "boot-trig", 0);
A.msg("msg-init", "init", [40, 290, 35, 22]);
A.msg("msg-one", "1", [110, 290, 25, 22]);
A.obj("open-delay", "delay 600", [150, 290, 65, 22], 2, 1, ["bang"]);
A.wire("boot-trig", 2, "msg-init", 0);
A.wire("boot-trig", 1, "msg-one", 0);
A.wire("boot-trig", 0, "open-delay", 0);

A.obj("metro", "metro 15", [110, 330, 60, 22], 2, 1, ["bang"]);
A.wire("msg-one", 0, "metro", 0);
A.obj("tick-trig", "t b b", [110, 370, 40, 22], 1, 2, ["bang", "bang"]);
A.wire("metro", 0, "tick-trig", 0);
A.wire("tick-trig", 1, "transport", 0);
A.msg("msg-tick", "tick", [110, 410, 35, 22]);
A.wire("tick-trig", 0, "msg-tick", 0);

// ゲーム中枢
A.obj("core", "js tq_device.js", [200, 420, 110, 22], 1, 2, ["", ""]);
for (const id of ["note-pre", "tp-res", "tp-tempo", "tp-state", "tp-ticks", "msg-init", "msg-tick"]) A.wire(id, 0, "core", 0);
A.obj("calib-pre", "prepend calib", [300, 495, 85, 22], 1, 1, [""]);
A.wire("ui-calib", 0, "calib-pre", 0);
A.wire("calib-pre", 0, "core", 0);

// パネルの状態表示
A.obj("st-route", "route s1 s2 s3", [330, 560, 110, 22], 1, 4, ["", "", "", ""]);
A.wire("core", 1, "st-route", 0);
["ui-s1", "ui-s2", "ui-s3"].forEach((id, i) => {
  A.obj(`st-set${i}`, "prepend set", [330 + i * 90, 600, 75, 22], 1, 1, [""]);
  A.wire("st-route", i, `st-set${i}`, 0);
  A.wire(`st-set${i}`, 0, id, 0);
});

// ステージ窓（サブパッチ：jweb 1280×720）。左インレット＝pcontrol、右インレット＝ jweb へのメッセージ
const sub = { boxes: [], lines: [] };
const B = mkApi(sub.boxes, sub.lines);
B.raw({ id: "s-ctl", maxclass: "inlet", patching_rect: [20, 20, 30, 30], numinlets: 0, numoutlets: 1, outlettype: [""], comment: "pcontrol" });
B.raw({ id: "s-in", maxclass: "inlet", patching_rect: [80, 20, 30, 30], numinlets: 0, numoutlets: 1, outlettype: [""], comment: "to jweb" });
B.raw({ id: "s-web", maxclass: "jweb", patching_rect: [20, 70, 1280, 720], presentation: 1, presentation_rect: [0, 0, 1280, 720],
  numinlets: 1, numoutlets: 1, outlettype: [""], rendermode: 1 });
B.raw({ id: "s-out", maxclass: "outlet", patching_rect: [20, 800, 30, 30], numinlets: 1, numoutlets: 0, comment: "from jweb" });
B.wire("s-in", 0, "s-web", 0);
B.wire("s-web", 0, "s-out", 0);
A.raw({ id: "stage", maxclass: "newobj", text: "p stage", patching_rect: [200, 500, 70, 22], numinlets: 2, numoutlets: 1, outlettype: [""],
  patcher: { fileversion: 1, appversion, classnamespace: "box", rect: [80, 80, 1280, 720], openinpresentation: 1,
    toolbarvisible: 0, enablehscroll: 0, enablevscroll: 0, default_fontsize: 12, default_fontname: "Arial",
    boxes: sub.boxes, lines: sub.lines } });
A.wire("core", 0, "stage", 1);
A.obj("pctl", "pcontrol", [120, 500, 60, 22], 1, 1, [""]);
A.wire("pctl", 0, "stage", 0);
A.msg("msg-open", "open", [120, 470, 40, 22]);
A.wire("msg-open", 0, "pctl", 0);
A.wire("open-delay", 0, "msg-open", 0);
A.obj("open-trig", "t b", [40, 500, 30, 22], 1, 1, ["bang"]);
A.wire("ui-open", 0, "open-trig", 0);
A.wire("open-trig", 0, "msg-open", 0);
// ページからの操作（"ui next" など）。url / title など jweb 自体の出力は捨てる
A.obj("web-route", "route ui", [200, 540, 60, 22], 1, 2, ["", ""]);
A.wire("stage", 0, "web-route", 0);
A.obj("ui-pre", "prepend ui", [200, 575, 70, 22], 1, 1, [""]);
A.wire("web-route", 0, "ui-pre", 0);
A.wire("ui-pre", 0, "core", 0);

// 背景パネルを最背面に
const bgIdx = P.boxes.findIndex(({ box }) => box.id === "ui-bg");
P.boxes.unshift(P.boxes.splice(bgIdx, 1)[0]);

P.dependency_cache = ["tq_device.js", "tq_core.js"].map((name) => ({ name, bootpath: ".", patcherrelativepath: ".", type: "TEXT", implicit: 1 }));

// ---------- 検査 ----------
function validate(boxes, lines, label) {
  const m = new Map(boxes.map(({ box }) => [box.id, box]));
  if (m.size !== boxes.length) throw new Error(`${label}: id 重複`);
  for (const { patchline: l } of lines) {
    const s = m.get(l.source[0]), d = m.get(l.destination[0]);
    if (!s || !d) throw new Error(`${label}: 存在しない接続 ${l.source[0]} -> ${l.destination[0]}`);
    if (l.source[1] >= s.numoutlets || l.destination[1] >= d.numinlets) throw new Error(`${label}: 端子番号が範囲外 ${s.id} -> ${d.id}`);
  }
  for (const { box: b } of boxes) {
    if (!b.presentation_rect || label !== "device") continue;
    const [x, y, w, h] = b.presentation_rect;
    if (x < 0 || y < 0 || x + w > DEVICE_W || y + h > 169) throw new Error(`表示がデバイス枠の外: ${b.id}`);
  }
}
validate(P.boxes, P.lines, "device");
validate(sub.boxes, sub.lines, "stage");

const text = `${JSON.stringify(doc, null, "\t")}\n`;
fs.writeFileSync(path.join(root, `${NAME}.maxpat`), text, "utf8");
const chunk = Buffer.from(`${text}\0`, "utf8");
const header = Buffer.from(template.subarray(0, 32));
header.writeUInt32LE(chunk.length, 28);
fs.writeFileSync(path.join(root, `${NAME}.amxd`), Buffer.concat([header, chunk]));
console.log(`${NAME}.amxd / .maxpat を生成：オブジェクト ${P.boxes.length}、接続 ${P.lines.length}（サブパッチ ${sub.boxes.length} / ${sub.lines.length}）`);
