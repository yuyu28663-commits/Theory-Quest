// 生成した .amxd / .maxpat の構造テスト。Live に読み込んだ結果の確認ではない。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const amxd = fs.readFileSync(path.join(root, "TheoryQuest_Stage.amxd"));
const pat = fs.readFileSync(path.join(root, "TheoryQuest_Stage.maxpat"), "utf8");
const len = amxd.readUInt32LE(28);
const body = amxd.subarray(32, 32 + len).toString("utf8").replace(/\0+$/, "");
const P = JSON.parse(body).patcher;
const boxes = new Map(P.boxes.map(({ box }) => [box.id, box]));
const lines = P.lines.map(({ patchline }) => patchline);

test("AMXD は MIDI エフェクトのヘッダーで、中身は .maxpat と一致", () => {
  assert.equal(amxd.toString("ascii", 0, 4), "ampf");
  // Original 28-byte MIDI effect header, before the variable patch length.
  assert.equal(amxd.subarray(0, 28).toString("hex"), "616d7066040000006d6d6d6d6d657461040000000000000070746368");
  assert.equal(body, pat);
  assert.equal(32 + len, amxd.length);
});

test("midiin → midiout が直結で、midiout への経路はそれ 1 本だけ", () => {
  const toOut = lines.filter((l) => l.destination[0] === "midi-out");
  assert.deepEqual(toOut.map((l) => l.source), [["midi-in", 0]]);
  assert.equal(boxes.get("midi-in").text, "midiin");
  assert.equal(boxes.get("midi-out").text, "midiout");
  const outs = [...boxes.values()].filter((b) => /^(midiout|noteout|ctlout|xnoteout)\b/.test(b.text || ""));
  assert.equal(outs.length, 1);
});

test("判定分支：打鍵の前に transport を問い合わせる順序（t l b）", () => {
  assert.equal(boxes.get("note-trig").text, "t l b");
  assert.ok(lines.some((l) => l.source[0] === "note-trig" && l.source[1] === 1 && l.destination[0] === "transport"));
  assert.ok(lines.some((l) => l.source[0] === "note-trig" && l.source[1] === 0 && l.destination[0] === "note-pre"));
  for (const [o, id] of [[3, "tp-res"], [4, "tp-tempo"], [6, "tp-state"], [7, "tp-ticks"]])
    assert.ok(lines.some((l) => l.source[0] === "transport" && l.source[1] === o && l.destination[0] === id), id);
});

test("ステージ窓は jweb 1280×720、ページからの ui は js へ戻る", () => {
  const st = boxes.get("stage");
  const web = st.patcher.boxes.find(({ box }) => box.maxclass === "jweb").box;
  assert.deepEqual(web.presentation_rect, [0, 0, 1280, 720]);
  assert.ok(lines.some((l) => l.source[0] === "core" && l.destination[0] === "stage" && l.destination[1] === 1));
  assert.ok(lines.some((l) => l.source[0] === "ui-pre" && l.destination[0] === "core"));
});

test("依存ファイルがデバイスと同じフォルダーにある", () => {
  for (const f of ["tq_device.js", "tq_core.js", "stage/stage.html", "stage/tq_char.js", "stage/mock_max.js", "stage/assets/bg_senzoku_night_01.png"])
    assert.ok(fs.existsSync(path.join(root, f)), f);
  const dev = fs.readFileSync(path.join(root, "tq_device.js"), "utf8");
  assert.match(dev, /include\("tq_core\.js"\)/);
});

test("Max の js（ES5）で動くよう、tq_core / tq_device に ES2015 以降の構文がない", () => {
  for (const f of ["tq_core.js", "tq_device.js", "max38_probe.js", "max38_inputs.js"]) {
    const src = fs.readFileSync(path.join(root, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(src, /\b(let|const|class)\s|=>|`/, f);
  }
});
