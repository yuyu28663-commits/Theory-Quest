/*
 * Theory Quest Reboot — 主人公「テンポ」 ベクター・カットアウトリグ
 * 原创角色。SVG パーツ＋関節回転で動かす（Spine 型 2D カットアウトの試作）。
 * 座標：y 下向き、原点 = 両足の間の地面。全高 ≒ 300 単位。キャラは画面右を向く 3/4 ビュー。
 * 角度（度）：腕・脚は 0 = 真下、正 = 前（画面右）へ振る。膝は正で後ろへ曲がる。
 */
(function (global) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  var PAL = {
    ink: "#1E1638", night: "#1B1440", night2: "#2B1F63", night3: "#3D2E85",
    pink: "#FF3D8B", pinkD: "#D41F6C", pinkL: "#FF8DBA",
    cyan: "#2EE6D6", cyanD: "#13A99C", lemon: "#FFE14D", lemonD: "#F2B705",
    paper: "#FFF6E3", skin: "#FFE6D6", skinS: "#F6BCA8", blush: "#FF8FB1",
    hair: "#3A2C86", hairD: "#271C63", hairL: "#5A49C6", sheen: "#8FF3F0",
    white: "#FFFFFF", glove: "#FFFFFF", gray: "#9C93BE"
  };

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function g(parent, cls) { return el("g", cls ? { "class": cls } : null, parent); }
  var SW = 3.2; // 主線幅
  function inkPath(d, fill, parent, extra) {
    var a = { d: d, fill: fill, stroke: PAL.ink, "stroke-width": SW, "stroke-linejoin": "round", "stroke-linecap": "round" };
    if (extra) for (var k in extra) a[k] = extra[k];
    return el("path", a, parent);
  }
  // 輪郭付きの太い線（髪束・タクトなど）
  function tube(d, w, color, parent) {
    el("path", { d: d, fill: "none", stroke: PAL.ink, "stroke-width": w + SW * 2, "stroke-linecap": "round", "stroke-linejoin": "round" }, parent);
    return el("path", { d: d, fill: "none", stroke: color, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, parent);
  }
  function capsule(len, w, fill, parent) { // +y 方向へ伸びるカプセル
    var r = w / 2;
    return inkPath("M" + (-r) + ",0 L" + (-r) + "," + len + " A" + r + "," + r + " 0 0 0 " + r + "," + len + " L" + r + ",0 A" + r + "," + r + " 0 0 0 " + (-r) + ",0 Z", fill, parent);
  }
  function star(cx, cy, r, fill, parent, rot) {
    var d = "", i, a, rr;
    for (i = 0; i < 10; i++) {
      a = (rot || 0) * Math.PI / 180 - Math.PI / 2 + i * Math.PI / 5;
      rr = i % 2 ? r * 0.48 : r;
      d += (i ? "L" : "M") + (cx + rr * Math.cos(a)).toFixed(2) + "," + (cy + rr * Math.sin(a)).toFixed(2);
    }
    return inkPath(d + "Z", fill, parent, { "stroke-width": SW * 0.8 });
  }

  var uid = 0;

  /* ---------- パーツ構築 ---------- */
  function build(root) {
    var id = "tqc" + (++uid);
    var defs = el("defs", null, root);
    var ig = el("linearGradient", { id: id + "iris", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: "0", "stop-color": "#2A1F6E" }, ig);
    el("stop", { offset: "0.55", "stop-color": "#7A2FB8" }, ig);
    el("stop", { offset: "1", "stop-color": PAL.pink }, ig);
    var bg = el("radialGradient", { id: id + "glow" }, defs);
    el("stop", { offset: "0", "stop-color": PAL.lemon, "stop-opacity": "1" }, bg);
    el("stop", { offset: "1", "stop-color": PAL.lemon, "stop-opacity": "0" }, bg);

    var P = {};
    P.shadow = el("ellipse", { cx: 0, cy: 2, rx: 52, ry: 9, fill: "#000", opacity: 0.28 }, root);
    P.body = g(root);           // translate + squash
    var body = P.body;

    // --- 遠い腕（左腕、体の奥）
    P.armF = g(body); buildArm(P.armF, P, "F", false);
    // --- 遠い脚
    P.legF = g(body); buildLeg(P.legF, P, "F", false);
    // --- 胴（腰中心で回る）
    P.torso = g(body);
    // 燕尾（音符の旗）
    P.coat = g(P.torso);
    inkPath("M0,0 C-10,10 -24,26 -30,52 C-20,42 -10,40 -2,42 C-8,30 -6,18 2,8 Z", PAL.night2, P.coat);
    inkPath("M6,2 C2,14 -6,30 -6,56 C2,46 10,44 18,46 C10,34 10,20 14,8 Z", PAL.night3, P.coat);
    el("path", { d: "M-4,14 C-12,24 -18,34 -22,44", stroke: PAL.pink, "stroke-width": 3, fill: "none", "stroke-linecap": "round" }, P.coat);
    // 近い脚（胴の後ろ、スカートの下）
    P.legN = g(body); buildLeg(P.legN, P, "N", true);
    // スカート（腰）
    P.skirt = g(body);
    inkPath("M-23,-10 L23,-10 L33,22 C20,27 -20,27 -33,20 Z", PAL.night2, P.skirt);
    el("path", { d: "M-31,18 C-18,24 18,25 32,19", stroke: PAL.cyan, "stroke-width": 4, fill: "none" }, P.skirt);
    el("path", { d: "M-10,-8 L-15,22 M5,-8 L4,24 M17,-8 L22,22", stroke: PAL.ink, "stroke-width": 2, fill: "none", opacity: 0.55 }, P.skirt);
    // ジャケット
    var J = g(P.torso);
    inkPath("M-23,-4 C-26,-26 -30,-48 -27,-62 Q-23,-72 -9,-73 L13,-73 Q27,-72 30,-61 C32,-46 30,-26 25,-4 Q2,2 -23,-4 Z", PAL.pink, J);
    el("path", { d: "M18,-70 C25,-50 26,-24 22,-6 Q24,-4 25,-4 C30,-26 32,-46 30,-61 Q28,-68 22,-71 Z", fill: PAL.pinkD, opacity: 0.85 }, J);
    // ベルト（黄）
    inkPath("M-24,-12 Q1,-6 25,-12 L25,-3 Q1,3 -24,-3 Z", PAL.lemon, J, { "stroke-width": 2.4 });
    star(4, -7.5, 5.5, PAL.white, J);
    // 胸の飾り紐（マーチングバンド）
    [-50, -40, -30].forEach(function (y) {
      inkPath("M-6," + y + " h20 a3,3 0 0 1 0,6 h-20 a3,3 0 0 1 0,-6 Z", PAL.lemon, J, { "stroke-width": 2 });
    });
    // 襟とリボン
    inkPath("M-9,-73 L4,-56 L17,-73 Z", PAL.white, J, { "stroke-width": 2.6 });
    inkPath("M4,-62 L-8,-69 L-8,-55 Z M4,-62 L16,-69 L16,-55 Z", PAL.cyan, J, { "stroke-width": 2.4 });
    el("circle", { cx: 4, cy: -62, r: 3.4, fill: PAL.cyanD, stroke: PAL.ink, "stroke-width": 2 }, J);
    // 遠い肩の肩章
    inkPath("M20,-71 q10,-2 13,7 l-3,4 l-3,-3 l-2,4 l-3,-3 l-3,3 Z", PAL.lemon, J, { "stroke-width": 2.2 });
    // 首
    P.neck = el("rect", { x: -5, y: -82, width: 12, height: 12, rx: 3, fill: PAL.skinS, stroke: PAL.ink, "stroke-width": 2.4 }, P.torso);

    // --- 頭（首の付け根で回る）
    P.head = g(P.torso);
    buildHead(P.head, P, id);
    // --- 近い腕＋タクト（最前面）
    P.armN = g(body); buildArm(P.armN, P, "N", true);
    // 汗・記号レイヤー
    P.fx = g(root);
    return P;
  }

  function buildLeg(G, P, k, near) {
    var thigh = g(G);
    capsule(34, 17, PAL.skin, thigh);
    var knee = g(thigh);
    knee.setAttribute("transform", "translate(0,34)");
    // すね＋靴下（近い脚＝鍵盤柄、遠い脚＝黒）
    capsule(36, 15.5, near ? PAL.white : PAL.night2, knee);
    if (near) {
      var keys = g(knee);
      for (var i = 0; i < 3; i++) el("rect", { x: -6 + i * 5, y: 3, width: 2.6, height: 9, fill: PAL.ink }, keys);
      el("path", { d: "M-7.7,14 L7.7,14", stroke: PAL.ink, "stroke-width": 1.6 }, keys);
    } else {
      el("path", { d: "M-7.7,6 L7.7,6", stroke: PAL.cyan, "stroke-width": 2.4 }, knee);
    }
    var foot = g(knee);
    foot.setAttribute("transform", "translate(0,36)");
    // 厚底スニーカー（つま先は前＝右）
    inkPath("M-10,-6 C-10,-12 2,-13 8,-9 C16,-5 24,-3 24,4 L24,8 L-11,8 Z", near ? PAL.cyan : PAL.cyanD, foot);
    inkPath("M-11,4 L24,4 L24,9 Q24,11 22,11 L-9,11 Q-11,11 -11,9 Z", PAL.white, foot, { "stroke-width": 2.4 });
    el("path", { d: "M2,-8 L6,-2 M7,-7 L11,-1", stroke: PAL.white, "stroke-width": 2, "stroke-linecap": "round" }, foot);
    P["thigh" + k] = thigh; P["knee" + k] = knee; P["foot" + k] = foot;
  }

  function buildArm(G, P, k, near) {
    var up = g(G);
    capsule(24, 15, near ? PAL.pink : PAL.pinkD, up);
    var el2 = g(up);
    el2.setAttribute("transform", "translate(0,24)");
    capsule(21, 13.5, near ? PAL.pink : PAL.pinkD, el2);
    // 袖口（黄）
    inkPath("M-8,14 h16 v7 h-16 Z", PAL.lemon, el2, { "stroke-width": 2.2 });
    var hand = g(el2);
    hand.setAttribute("transform", "translate(0,26)");
    var baton = null;
    if (near) {
      baton = g(hand);
      // タクト：白い棒＋星の先端
      var glow = el("circle", { cx: 0, cy: 64, r: 20, fill: "url(#" + "GLOW" + ")", opacity: 0 }, baton);
      P.batonGlow = glow;
      tube("M0,2 L0,58", 4.2, PAL.white, baton);
      star(0, 63, 9, PAL.lemon, baton);
    }
    // 白手袋
    inkPath("M-7.5,-2 C-8.5,6 -6,11 0,11 C6,11 8.5,6 7.5,-2 Z", PAL.glove, hand);
    el("path", { d: "M-3,9 L-3,5 M1,10 L1,5", stroke: PAL.ink, "stroke-width": 1.5, opacity: 0.5 }, hand);
    P["up" + k] = up; P["el" + k] = el2; P["hand" + k] = hand;
    if (baton) P.baton = baton;
  }

  function buildHead(H, P, id) {
    // 後ろ髪
    inkPath("M-44,-66 C-50,-112 -6,-126 22,-120 C56,-112 66,-82 58,-50 C54,-30 46,-20 40,-14 L-36,-14 C-46,-30 -46,-48 -44,-66 Z", PAL.hair, H);
    // ト音記号のテール（揺れる）
    P.tail = g(H);
    P.tail.setAttribute("transform", "translate(-42,-74)");
    var tl = P.tail;
    tube("M0,0 C-26,6 -40,30 -34,58 C-30,80 -6,86 2,70 C8,58 -4,46 -16,54 C-24,60 -20,72 -12,72", 15, PAL.hair, tl);
    el("path", { d: "M-6,2 C-26,10 -34,30 -30,52", stroke: PAL.sheen, "stroke-width": 2.6, fill: "none", "stroke-linecap": "round", opacity: 0.9 }, tl);
    // ヘアゴム（黄色の星）
    star(-1, 0, 10, PAL.lemon, tl, 12);
    // 耳
    inkPath("M-26,-46 c-10,-4 -14,6 -10,12 c3,5 8,5 11,2 Z", PAL.skin, H, { "stroke-width": 2.6 });
    // 顔
    inkPath("M-30,-62 C-32,-28 -8,-8 18,-8 C42,-9 56,-30 55,-56 C54,-84 34,-100 10,-100 C-14,-100 -29,-86 -30,-62 Z", PAL.skin, H);
    // 頬
    P.blushN = el("ellipse", { cx: -3, cy: -34, rx: 8, ry: 4.5, fill: PAL.blush, opacity: 0.6 }, H);
    P.blushF = el("ellipse", { cx: 44, cy: -34, rx: 6, ry: 4, fill: PAL.blush, opacity: 0.6 }, H);
    // 目・口（表情差分）
    P.face = g(H);
    buildFace(P.face, P, id);
    // 前髪
    inkPath("M-36,-60 C-40,-104 -4,-118 24,-112 C50,-106 64,-84 58,-52 L52,-64 L46,-54 L40,-74 L30,-62 L22,-80 L10,-66 L1,-84 L-10,-64 C-16,-72 -24,-72 -30,-56 Z", PAL.hair, H);
    el("path", { d: "M-24,-86 C-16,-102 6,-108 26,-104", stroke: PAL.hairL, "stroke-width": 6, fill: "none", "stroke-linecap": "round" }, H);
    el("path", { d: "M-20,-92 C-12,-100 0,-104 10,-104", stroke: PAL.sheen, "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }, H);
    // 遠い側の触覚毛（顔の右）
    inkPath("M53,-66 C64,-44 62,-22 54,-4 C50,-20 48,-40 48,-56 Z", PAL.hair, H);
    // アホ毛（八分音符の旗）
    P.ahoge = g(H);
    P.ahoge.setAttribute("transform", "translate(8,-112)");
    tube("M0,4 C-4,-16 8,-28 24,-22 C14,-20 8,-12 10,-2", 5, PAL.hair, P.ahoge);
    // 星のヘアピン
    star(40, -96, 8.5, PAL.lemon, H, -10);
  }

  function buildFace(F, P, id) {
    var iris = "url(#" + id + "iris)";
    P.ex = {};
    // open（通常）
    var open = g(F);
    function eye(cx, rx, parent) {
      var e = g(parent);
      el("ellipse", { cx: cx, cy: -50, rx: rx + 1.5, ry: 13, fill: PAL.white, stroke: PAL.ink, "stroke-width": 2 }, e);
      el("ellipse", { cx: cx + 1, cy: -49, rx: rx, ry: 11.5, fill: iris }, e);
      el("ellipse", { cx: cx + 1, cy: -47, rx: rx * 0.45, ry: 5, fill: "#160F35" }, e);
      el("circle", { cx: cx - rx * 0.25, cy: -55, r: 3.4, fill: PAL.white }, e);
      el("circle", { cx: cx + rx * 0.4, cy: -43, r: 1.6, fill: PAL.white }, e);
      el("path", { d: "M" + (cx - rx - 3) + ",-60 Q" + cx + ",-68 " + (cx + rx + 3) + ",-59", stroke: PAL.ink, "stroke-width": 3.6, fill: "none", "stroke-linecap": "round" }, e);
      return e;
    }
    eye(8, 8.5, open); eye(37, 6.5, open);
    el("path", { d: "M2,-71 Q9,-75 16,-72 M33,-72 Q38,-75 43,-72", stroke: PAL.ink, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }, open);
    P.ex.open = open;
    // joy（^ ^）
    var joy = g(F);
    el("path", { d: "M0,-48 Q8,-60 16,-48 M31,-48 Q37,-58 43,-48", stroke: PAL.ink, "stroke-width": 3.6, fill: "none", "stroke-linecap": "round" }, joy);
    el("path", { d: "M1,-70 Q9,-76 17,-71 M32,-71 Q38,-75 44,-70", stroke: PAL.ink, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }, joy);
    P.ex.joy = joy;
    // wince（> <）
    var wince = g(F);
    el("path", { d: "M1,-58 L14,-50 L1,-43 M44,-58 L32,-50 L44,-43", stroke: PAL.ink, "stroke-width": 3.4, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, wince);
    el("path", { d: "M1,-66 L15,-70 M31,-70 L44,-66", stroke: PAL.ink, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }, wince);
    P.ex.wince = wince;
    // focus（キリッ）：通常目＋つり眉は open を流用し眉だけ差し替え
    var focus = g(F);
    eye(8, 8.5, focus); eye(37, 6.5, focus);
    el("path", { d: "M0,-74 L17,-67 M31,-67 L45,-73", stroke: PAL.ink, "stroke-width": 3, fill: "none", "stroke-linecap": "round" }, focus);
    P.ex.focus = focus;
    // think（上目づかい）
    var think = g(F);
    var t1 = eye(8, 8.5, think), t2 = eye(37, 6.5, think);
    t1.setAttribute("transform", "translate(0,-1)"); t2.setAttribute("transform", "translate(0,-1)");
    el("path", { d: "M1,-72 Q9,-77 17,-71 M32,-73 Q38,-78 44,-74", stroke: PAL.ink, "stroke-width": 2.2, fill: "none", "stroke-linecap": "round" }, think);
    P.ex.think = think;

    // 口
    P.mouth = {};
    var m = g(F);
    P.mouth.smile = inkPath("M17,-30 Q25,-26 32,-31 Q30,-21 24,-21 Q18,-21 17,-30 Z", "#B8234F", m, { "stroke-width": 2.4 });
    P.mouth.big = inkPath("M13,-32 Q25,-28 36,-33 Q35,-16 25,-15 Q14,-16 13,-32 Z", "#B8234F", m, { "stroke-width": 2.6 });
    P.mouth.bigTongue = el("ellipse", { cx: 25, cy: -19, rx: 6, ry: 3.2, fill: "#FF7AA0" }, m);
    P.mouth.line = el("path", { d: "M19,-27 Q25,-25 31,-28", stroke: PAL.ink, "stroke-width": 2.8, fill: "none", "stroke-linecap": "round" }, m);
    P.mouth.wave = el("path", { d: "M16,-26 q3,-4 6,0 t6,0 t6,0", stroke: PAL.ink, "stroke-width": 2.6, fill: "none", "stroke-linecap": "round" }, m);
    P.mouth.o = inkPath("M21,-28 a4,4.5 0 1 0 8,0 a4,4.5 0 1 0 -8,0 Z", "#B8234F", m, { "stroke-width": 2.4 });
    // 汗
    P.sweat = inkPath("M-26,-88 C-30,-80 -34,-74 -30,-70 C-26,-67 -21,-71 -22,-76 C-23,-80 -25,-84 -26,-88 Z", "#BFF7FF", F, { "stroke-width": 2 });
    // きらきら（喜び）
    P.spark = g(F);
    star(66, -104, 7, PAL.lemon, P.spark); star(-46, -110, 5, PAL.cyan, P.spark);
  }

  /* ---------- ポーズ ---------- */
  // 値：x,y（体の移動）, sq（縦伸縮 1=通常）, torso, head, uN,eN,bN（近い腕：肩・肘・タクト）, uF,eF（遠い腕）,
  //     hN,kN,fN（近い脚：股・膝・足首）, hF,kF,fF, tail, coat, ahoge
  var BASE = { x: 0, y: 0, sq: 1, torso: 4, head: 2, uN: 18, eN: 42, bN: -8, uF: -18, eF: 28,
               hN: -6, kN: 8, fN: -2, hF: 12, kF: 10, fF: -22, tail: 0, coat: 0, ahoge: 0, glow: 0 };
  var POSES = {
    idle:   {},
    // 打つ：音の高さで 3 種
    hitHigh:{ y: -16, torso: -6, head: -10, uN: 100, eN: 4, bN: 46, uF: -40, eF: 40, hN: -14, kN: 24, hF: 22, kF: 36, fF: -30, glow: 1 },
    hitMid: { y: -4, x: 6, torso: 14, head: 4, uN: 94, eN: -4, bN: 2, uF: -52, eF: 30, hN: -26, kN: 14, hF: 30, kF: 30, fF: -20, glow: 1 },
    hitLow: { y: 8, x: 8, torso: 22, head: 10, uN: 70, eN: -6, bN: -22, uF: -60, eF: 26, hN: -32, kN: 46, fN: 10, hF: 40, kF: 64, fF: -16, glow: 1 },
    // ミス：のけぞり
    miss:   { x: -8, y: 2, torso: -14, head: -16, uN: 14, eN: 30, bN: -60, uF: 40, eF: 70, hN: 10, kN: 18, hF: -6, kF: 26, fF: 0 },
    // 考える（学習中）
    think:  { torso: 2, head: 9, uN: 24, eN: 70, bN: -40, uF: 64, eF: 136, hN: -4, kN: 6, hF: 8, kF: 8 },
    // 連続（コンボ）：タクトを高く掲げ片足立ち
    combo:  { y: -26, torso: -6, head: -12, uN: 104, eN: 12, bN: 30, uF: 150, eF: 20, hN: -10, kN: 10, hF: 60, kF: 90, fF: -10, glow: 1 },
    // クリア：大ジャンプ
    clear:  { y: -58, sq: 1.04, torso: -8, head: -14, uN: 172, eN: 4, bN: 0, uF: 160, eF: 12, hN: -26, kN: 58, fN: 10, hF: 36, kF: 84, fF: 0, glow: 1 },
    // 予備動作（しゃがみ）
    crouch: { y: 12, sq: 0.94, torso: 12, head: 6, uN: 10, eN: 90, bN: -30, uF: -30, eF: 50, hN: -34, kN: 64, fN: 14, hF: 26, kF: 66, fF: -10 },
    // 決めポーズ（結果画面）
    cheer:  { torso: -4, head: -6, uN: 140, eN: 30, bN: 10, uF: 50, eF: 120, hN: -14, kN: 4, hF: 22, kF: 14 },
    wave:   { torso: 0, head: 6, uN: 30, eN: 66, bN: -20, uF: 150, eF: 40 }
  };
  var EXPR_OF = { idle: "open", hitHigh: "focus", hitMid: "focus", hitLow: "focus", miss: "wince", think: "think",
                  combo: "joy", clear: "joy", crouch: "focus", cheer: "joy", wave: "open" };
  var MOUTH_OF = { open: "smile", focus: "line", joy: "big", wince: "wave", think: "o" };

  function poseOf(name) {
    var o = {}, k, p = POSES[name] || {};
    for (k in BASE) o[k] = (k in p) ? p[k] : BASE[k];
    return o;
  }

  /* ---------- コントローラ ---------- */
  function create(parent, opts) {
    opts = opts || {};
    var root = g(parent, "tq-char");
    var P = build(root);
    // glow gradient id fix
    var gid = root.querySelector("radialGradient").getAttribute("id");
    if (P.batonGlow) P.batonGlow.setAttribute("fill", "url(#" + gid + ")");

    var cur = poseOf("idle"), tgt = poseOf("idle");
    var vel = { tail: 0, coat: 0, ahoge: 0 };
    var action = null;           // {name, t0, hold, out, expr}
    var exprName = "open", forcedExpr = null;
    var lastY = 0, now = 0, sweatT = -9, sparkT = -9;
    var base = opts.base || "idle";

    function setExpr(e) {
      exprName = e;
      for (var k in P.ex) P.ex[k].style.display = (k === e) ? "" : "none";
      var m = MOUTH_OF[e] || "smile";
      for (var j in P.mouth) P.mouth[j].style.display = "none";
      P.mouth[m].style.display = "";
      if (m === "big") P.mouth.bigTongue.style.display = "";
    }

    function apply(p) {
      var s = p.sq;
      P.body.setAttribute("transform", "translate(" + p.x.toFixed(2) + "," + p.y.toFixed(2) + ") scale(" + (2 - s).toFixed(3) + "," + s.toFixed(3) + ")");
      var hip = "translate(0,-80)";
      P.skirt.setAttribute("transform", hip + " rotate(" + (p.torso * 0.35).toFixed(2) + ")");
      P.torso.setAttribute("transform", hip + " rotate(" + p.torso.toFixed(2) + ")");
      P.head.setAttribute("transform", "translate(1,-71) rotate(" + p.head.toFixed(2) + ")");
      P.coat.setAttribute("transform", "translate(-20,-14) rotate(" + (p.coat).toFixed(2) + ")");
      P.tail.setAttribute("transform", "translate(-42,-74) rotate(" + p.tail.toFixed(2) + ")");
      P.ahoge.setAttribute("transform", "translate(8,-112) rotate(" + p.ahoge.toFixed(2) + ")");
      // 腕は胴の回転に追従させる（肩位置を胴で回して求める）
      var t = p.torso * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t);
      function sh(lx, ly) { return [lx * c - ly * sn, -80 + lx * sn + ly * c]; }
      var sN = sh(-15, -64), sF = sh(20, -64);
      P.armN.setAttribute("transform", "translate(" + sN[0].toFixed(2) + "," + sN[1].toFixed(2) + ")");
      P.armF.setAttribute("transform", "translate(" + sF[0].toFixed(2) + "," + sF[1].toFixed(2) + ")");
      P.upN.setAttribute("transform", "rotate(" + (-p.uN).toFixed(2) + ")");
      P.elN.setAttribute("transform", "translate(0,24) rotate(" + (-p.eN).toFixed(2) + ")");
      if (P.baton) P.baton.setAttribute("transform", "rotate(" + (-p.bN).toFixed(2) + ")");
      P.upF.setAttribute("transform", "rotate(" + (-p.uF).toFixed(2) + ")");
      P.elF.setAttribute("transform", "translate(0,24) rotate(" + (-p.eF).toFixed(2) + ")");
      P.legN.setAttribute("transform", "translate(-7,-82)");
      P.legF.setAttribute("transform", "translate(9,-82)");
      P.thighN.setAttribute("transform", "rotate(" + (-p.hN).toFixed(2) + ")");
      P.kneeN.setAttribute("transform", "translate(0,34) rotate(" + p.kN.toFixed(2) + ")");
      P.footN.setAttribute("transform", "translate(0,36) rotate(" + (p.hN - p.kN + p.fN).toFixed(2) + ")");
      P.thighF.setAttribute("transform", "rotate(" + (-p.hF).toFixed(2) + ")");
      P.kneeF.setAttribute("transform", "translate(0,34) rotate(" + p.kF.toFixed(2) + ")");
      P.footF.setAttribute("transform", "translate(0,36) rotate(" + (p.hF - p.kF + p.fF).toFixed(2) + ")");
      if (P.batonGlow) P.batonGlow.setAttribute("opacity", Math.max(0, Math.min(1, p.glow)).toFixed(2));
      // 影：高く跳ぶほど小さく
      var h = Math.max(0, -p.y);
      P.shadow.setAttribute("rx", (52 - h * 0.35).toFixed(1));
      P.shadow.setAttribute("opacity", (0.28 - h * 0.002).toFixed(3));
    }

    function trigger(name, o) {
      o = o || {};
      var dur = { hitHigh: [0.11, 0.17], hitMid: [0.11, 0.17], hitLow: [0.11, 0.17], miss: [0.2, 0.24],
                  combo: [0.26, 0.24], clear: [9e9, 0.3], think: [9e9, 0.25], crouch: [0.08, 0.1], cheer: [9e9, 0.3], wave: [9e9, 0.3] }[name] || [0.15, 0.2];
      action = { name: name, t0: now, hold: o.hold != null ? o.hold : dur[0], out: dur[1] };
      forcedExpr = EXPR_OF[name];
      if (name === "miss") sweatT = now;
      if (name === "combo" || name === "clear") sparkT = now;
      // 打撃は 1 フレームで 6 割まで入れる（即時反応）
      if (/^hit|combo|miss/.test(name)) {
        var p = poseOf(name);
        for (var k in cur) if (k !== "tail" && k !== "coat" && k !== "ahoge") cur[k] += (p[k] - cur[k]) * 0.6;
      }
    }
    function release() { if (action) { action.hold = now - action.t0; } }

    function update(dt, beatPhase, energy) {
      now += dt;
      var b = beatPhase == null ? (now * 1.6) % 1 : beatPhase;
      energy = energy == null ? 1 : energy;
      var idle = poseOf(base);
      // 拍ノリ：拍頭で沈み、裏で戻る
      var dip = Math.pow(1 - b, 3);
      idle.y += 5 * dip * energy;
      idle.sq -= 0.035 * dip * energy;
      idle.torso += 2 * dip * energy;
      idle.head += Math.sin(b * Math.PI * 2) * 2.2 * energy;
      idle.uN += 6 * dip * energy;
      idle.uF -= 5 * dip * energy;
      idle.kN += 10 * dip * energy; idle.kF += 10 * dip * energy;
      idle.hN -= 5 * dip * energy; idle.hF += 5 * dip * energy;

      var w = 0, pose = null;
      if (action) {
        var t = now - action.t0;
        if (t < action.hold) w = 1;
        else if (t < action.hold + action.out) { var u = (t - action.hold) / action.out; w = 1 - u * u * (3 - 2 * u); }
        else { action = null; forcedExpr = null; }
        if (action) pose = poseOf(action.name);
        if (action && action.name === "combo") pose.bN = 30 - 360 * Math.min(1, t / 0.3);
      }
      for (var k in tgt) tgt[k] = pose ? idle[k] + (pose[k] - idle[k]) * w : idle[k];
      // 一次：速い追従（約 50ms で 9 割）
      var a = 1 - Math.exp(-dt * 38);
      for (k in cur) if (k !== "tail" && k !== "coat" && k !== "ahoge") cur[k] += (tgt[k] - cur[k]) * a;
      // 二次：髪・燕尾・アホ毛はバネで遅れる
      var vy = (cur.y - lastY) / Math.max(dt, 1e-4); lastY = cur.y;
      var goals = { tail: -cur.torso * 0.8 + vy * 0.05, coat: -cur.torso * 0.6 + vy * 0.04 - Math.abs(vy) * 0.01, ahoge: -cur.head * 0.8 + vy * 0.06 };
      for (k in goals) {
        var gk = Math.max(-40, Math.min(40, goals[k]));
        var stiff = k === "ahoge" ? 260 : 120, damp = k === "ahoge" ? 12 : 9;
        vel[k] += ((gk - cur[k]) * stiff - vel[k] * damp) * dt;
        cur[k] += vel[k] * dt;
      }
      var ex = forcedExpr || (base === "think" ? "think" : "open");
      if (ex !== exprName) setExpr(ex);
      P.sweat.style.display = (now - sweatT < 0.5) ? "" : "none";
      P.spark.style.display = (now - sparkT < 0.6 || base === "cheer") ? "" : "none";
      apply(cur);
    }

    function setStatic(name, expr) {
      action = null; forcedExpr = null;
      base = POSES[name] && !/^hit|miss|combo|crouch/.test(name) ? name : base;
      var p = poseOf(name);
      for (var k in cur) cur[k] = p[k];
      // 二次も静止形
      cur.tail = -p.torso * 0.8 + (name === "clear" || name === "combo" ? 24 : 0);
      cur.coat = -p.torso * 0.6 + (name === "clear" || name === "combo" ? 18 : 0);
      cur.ahoge = -p.head * 0.8;
      setExpr(expr || EXPR_OF[name] || "open");
      P.sweat.style.display = name === "miss" ? "" : "none";
      P.spark.style.display = (name === "combo" || name === "clear" || name === "cheer") ? "" : "none";
      apply(cur);
    }
    function setBase(name) { base = name; }

    setExpr("open");
    P.sweat.style.display = "none"; P.spark.style.display = "none";
    apply(cur);
    return { root: root, parts: P, update: update, trigger: trigger, release: release, setStatic: setStatic, setExpr: setExpr, setBase: setBase,
             batonTip: function () { // ワールド座標（キャラ root 内）でのタクト先端
               var m = P.baton.getCTM(), r = root.getCTM().inverse();
               var pt = root.ownerSVGElement.createSVGPoint(); pt.x = 0; pt.y = 63;
               return pt.matrixTransform(r.multiply(m)); } };
  }

  global.TQChar = { create: create, PAL: PAL, POSES: POSES, star: function (cx, cy, r, f, p, rot) { return star(cx, cy, r, f, p, rot); }, el: el };
})(window);
