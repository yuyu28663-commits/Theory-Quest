/*
 * テンポ 07（Cubism モデル）と袖の舞台制御。M25。
 *
 *   API：{ root, update(dt), trigger(pose), release(), setStatic(base), setBase(base), setSceneBase(base), setExpr(), batonTip(), ready, status() }
 *
 * - 体の 17 パラメータ：codex_live2d_06/actions/tempo_actions.py の target / event_frame / think_entry_frame /
 *   parameters / native_turn を移植。元ファイル検証用の式は保持。舞台の通常打撃は
 *   表示中の姿勢から 75ms で入り、110ms の拍点と 280ms の長さを保持。連撃も同じ入りで 320ms / 520ms を保持。読譜正解は従来の 110ms。思考中の答え（学習・S5）は空手を胸前に保ち、残り 5% 以下で手型を戻す。
 * - 眉眼口（瞬き・口の開閉を含む）と髪・帯：Codex の motion3 曲線を時刻で読む（各通道 1 回だけ書く）。
 *   場面の切り替わりで値が飛ばないよう、髪・帯と「戻り」の顔だけ連続化オフセットを指数減衰させる。
 * - 描画・頂点・棒尖：TQTempoRenderer（Codex 提供、PurismCore）。ここでは描画しない・モデル値を変えない。
 * - 判定・計分・時計には触れない。
 */
(function (host) {
  "use strict";
  var R = Math.PI / 180;

  /* ---------- tempo_actions.py の移植 ---------- */
  var PIVOTS = {
    ground: [505, 1505], shorts: [505, 690], torso: [505, 640], head: [495, 370],
    arm_far_upper: [603, 519], arm_far_lower: [650, 650], hand_far: [718, 729],
    arm_near_upper: [355, 480], arm_near_lower: [290, 605], hand_near: [205, 710],
    grip: [778, 790], tip: [961.5, 900.5]
  };
  function bearing(a, b) { return Math.atan2(b[0] - a[0], b[1] - a[1]) / R; }
  function bis(name, end) { return bearing(PIVOTS[name], PIVOTS[end]); }
  var KEYS = ["x", "y", "torso", "head", "pelvis", "fU", "fL", "fH", "nU", "nL", "nH", "tuck", "turn", "breath", "gazeX", "gazeY", "headX", "headY"];
  var NEUTRAL = { x: 0, y: 0, torso: 0, head: 0, pelvis: 0,
    fU: bis("arm_far_upper", "arm_far_lower"), fL: bis("arm_far_lower", "hand_far"), fH: bis("hand_far", "grip"),
    nU: bis("arm_near_upper", "arm_near_lower"), nL: bis("arm_near_lower", "hand_near"), nH: bearing(PIVOTS.hand_near, [118, 790]),
    tuck: 0, turn: 1, breath: 0, gazeX: 0, gazeY: 0, headX: 0, headY: 0 };
  function D(o) { return o; }
  var SPEC = {
    idle_breathe_a: ["idle", 4.8, true, "open", "open", {}],
    idle_listen_b: ["idle", 6.4, true, "open", "open", D({ torso: -1.2, head: 2, fU: 23, fL: 46, fH: 49, nU: -28, nL: -43, headX: 4, gazeX: .3 })],
    think_read_a: ["think", 5.4, true, "think", "think", D({ torso: 1, head: 4, nU: -5, nL: 125, nH: 146, fU: 12, fL: 30, fH: 34, turn: 1, gazeX: .52, gazeY: .28, headX: 5 })],
    think_consider_b: ["think", 6.2, true, "think", "think", D({ x: -4, torso: -1, head: -2.5, nU: -12, nL: 115, nH: 136, fU: 20, fL: 38, fH: 45, turn: 1, gazeX: .32, gazeY: .52, headX: 3 })],
    hit_high_a: ["hitHigh", .28, false, "focus", "fist", D({ turn: .55, torso: -3, head: -4, fU: 125, fL: 152, fH: 155, nU: -30, nL: -55, nH: -65, gazeX: .58, gazeY: .53, headX: 9 })],
    hit_high_b: ["hitHigh", .28, false, "focus", "fist", D({ turn: .85, x: 6, y: 2, torso: -1, head: -3, fU: 109, fL: 146, fH: 151, nU: -46, nL: -82, nH: -92, gazeX: .72, gazeY: .37, headX: 7 })],
    hit_mid_a: ["hitMid", .28, false, "focus", "fist", D({ turn: .55, x: 8, y: 8, torso: 5, head: 2, fU: 60, fL: 82, fH: 81, nU: -32, nL: -60, nH: -70, gazeX: .68, gazeY: .04, headX: 9 })],
    hit_mid_b: ["hitMid", .28, false, "focus", "fist", D({ turn: .50, x: 4, y: 3, torso: 2, head: -1, fU: 77, fL: 93, fH: 88, nU: -45, nL: -84, nH: -103, gazeX: .5, gazeY: .11, headX: 7 })],
    hit_low_a: ["hitLow", .28, false, "focus", "fist", D({ turn: .90, x: 8, y: 24, torso: 8, head: 3, fU: 34, fL: 47, fH: 41, nU: -36, nL: -70, nH: -78, gazeX: .63, gazeY: -.48, headX: 6 })],
    hit_low_b: ["hitLow", .28, false, "focus", "fist", D({ turn: .75, x: 3, y: 16, torso: 5, head: 5, fU: 23, fL: 37, fH: 31, nU: -48, nL: -100, nH: -110, gazeX: .53, gazeY: -.62, headX: 4 })],
    miss_surprise_a: ["miss", .44, false, "wince", "open", D({ x: -8, y: 6, torso: -6, head: -6, fU: 7, fL: 35, fH: 41, nU: -30, nL: -42, nH: -32, headX: -6, gazeX: -.25 })],
    miss_recover_b: ["miss", .44, false, "wince", "open", D({ x: -4, y: 14, torso: -3, head: 5, fU: 12, fL: 42, fH: 40, nU: -47, nL: -80, nH: -68, gazeY: -.21, headX: -3 })],
    crouch_ready: ["crouch", .18, false, "focus", "open", D({ y: 10, torso: 3, head: 1, fU: 22, fL: 41, fH: 42, nU: -26, nL: -44 })],
    combo_accent_a: ["combo", .52, false, "joy", "fist", D({ turn: .5, y: 4, torso: -2, head: -4, fU: 70, fL: 82, fH: 82, nU: -40, nL: -140, nH: -150, gazeX: .65, gazeY: .21 })],
    combo_accent_b: ["combo", .52, false, "joy", "fist", D({ turn: .5, x: 6, y: 7, torso: 3, head: -2, fU: 87, fL: 103, fH: 102, nU: -52, nL: -120, nH: -126, gazeX: .71, gazeY: .3 })],
    clear_hop_a: ["clear", .78, false, "joy", "open", D({ turn: 0, torso: -3, head: -4, fU: 130, fL: 151, fH: 154, nU: -100, nL: -145, nH: -155, headX: 5, gazeY: .49 })],
    clear_salute_b: ["clear", .78, false, "joy", "open", D({ turn: .25, x: 5, torso: -1, head: -2, fU: 98, fL: 130, fH: 138, nU: -51, nL: -79, nH: -89, headX: 9, gazeY: .35 })],
    cheer_proud_a: ["cheer", 4.8, true, "joy", "back", D({ torso: -2, head: -3, fU: 117, fL: 145, fH: 150, nU: -25, nL: 10, nH: 25, turn: 1, headX: 5 })],
    cheer_relief_b: ["cheer", 6., true, "joy", "back", D({ x: -4, y: 4, torso: 1, head: 3, fU: 75, fL: 106, fH: 108, nU: -29, nL: 3, nH: 16, turn: 1, headX: 2 })],
    wave_greet_a: ["wave", 2.4, true, "open", "open", D({ turn: 0, head: 2, nU: -105, nL: -151, nH: -157, fU: 15, fL: 32, fH: 36, headX: -3 })],
    wave_small_b: ["wave", 3.2, true, "open", "open", D({ turn: 0, x: -4, head: -1, nU: -70, nL: -128, nH: -140, fU: 18, fL: 37, fH: 39, headX: -5 })]
  };
  var HOLD = { hitHigh: .11, hitMid: .11, hitLow: .11, miss: .20, crouch: .08, combo: .32, clear: .64 };
  var READING_REACTIONS = { hitHigh: 14, hitMid: 17, hitLow: 20, miss: 27 };
  var ARM_SCALES = { U: 150, L: 145, H: 30 };
  var FORMS = { open: 0, fist: 1, back: 1, think: 2 };
  var HAND_VIEW_EDGES = [.125, .25, .375, .50, .75], HAND_VIEW_PAD = .0021;

  function smooth(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }
  function pmod(a, b) { var r = a % b; return r < 0 ? r + b : r; }
  function copyPose(p) { var o = {}; for (var i = 0; i < KEYS.length; i++) o[KEYS[i]] = p[KEYS[i]]; return o; }

  function target(name, t) {
    var s = SPEC[name], action = s[0], duration = s[1], loop = s[2], expr = s[3], hand = s[4], off = s[5];
    var phase = loop ? pmod(t, duration) / duration : Math.min(1, Math.max(t, 0) / duration);
    var p = copyPose(NEUTRAL), k;
    for (k in off) p[k] = off[k];
    if (loop) {
      var cyc = 2 * Math.PI * phase, breath = (1 - Math.cos(cyc)) / 2;
      p.breath = breath;
      p.head += 1.1 * Math.sin(cyc);
      p.headX += (action === "think" ? 2.8 : 3.7) * Math.sin(cyc);
      p.headY += 1.4 * Math.sin(2 * cyc);
      p.torso += .7 * breath;
      p.y += 2.5 * breath;
      p.gazeX += .09 * Math.sin(cyc);
      p.gazeY += .08 * Math.sin(2 * cyc);
      if (action === "wave") {
        var amp = name === "wave_greet_a" ? 9 : 5;
        p.nL += amp * .25 * Math.sin(2 * cyc);
        p.nH += amp * Math.sin(2 * cyc);
      }
      if (action === "idle" && name === "idle_listen_b") { p.fL += 3 * breath; p.fH += 4 * breath; }
    } else if (action === "combo") {
      var pulse = Math.sin(Math.PI * Math.min(1, Math.max(0, t) / .32));
      p.fL += 8 * pulse; p.fH += 8 * pulse;
    } else if (action === "clear") {
      if (name === "clear_hop_a") {
        if (t < .12) p.y = 8 * Math.pow(Math.sin(Math.PI * Math.max(0, t) / .12), 2);
        else if (t < .48) { var u = (t - .12) / .36; p.y = -40 * 4 * u * (1 - u); p.tuck = 4 * 4 * u * (1 - u); }
        else p.y = 5 * Math.sin(Math.PI * Math.min(1, (t - .48) / .16));
      } else {
        p.y = 5 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(t, 0) / .50)), 2);
      }
    }
    return { p: p, hand: hand, expr: expr };
  }
  function weight(name, t) {
    var s = SPEC[name], action = s[0], duration = s[1];
    if (s[2]) return 1;
    if (t < 0 || t >= duration) return 0;
    var hold = HOLD[action];
    var attack = (action !== "clear" && action !== "crouch") ? (.60 + .40 * (1 - Math.exp(-38 * t))) : smooth(t / (action === "clear" ? .10 : .05));
    return attack * (1 - smooth((t - hold) / (duration - hold)));
  }
  // A correct reading answer starts at the displayed pose. Reach the original
  // high/mid/low hold on time, even if another answer interrupts the lift.
  function readingHit(hand, action) {
    return hand === "think" && (action === "hitHigh" || action === "hitMid" || action === "hitLow");
  }
  function answerEntry(age, hold) { return smooth(age / hold); }
  function adaptFreeArmToBase(p, base, baseHand, action) {
    if (baseHand === "think" && READING_REACTIONS[action] != null) {
      var travel = READING_REACTIONS[action];
      p.nU = base.nU - 5; p.nL = base.nL - travel; p.nH = base.nH - travel;
      p.turn = base.turn;
    }
  }
  // sample()：動作ファイル（固定の休止姿勢から始まる）と同じ値。検証用。
  function sample(name, t, base) {
    var a = target(name, t), p = a.p;
    if (SPEC[name][2]) { p.hand = a.hand; p.expr = a.expr; return p; }
    var b = base ? target(base, t) : { p: copyPose(NEUTRAL), hand: "open", expr: "open" };
    adaptFreeArmToBase(p, b.p, b.hand, SPEC[name][0]);
    var w = weight(name, t), r = {};
    for (var i = 0; i < KEYS.length; i++) { var k = KEYS[i]; r[k] = b.p[k] + (p[k] - b.p[k]) * w; }
    var thr = (b.hand === "think" && READING_REACTIONS[SPEC[name][0]] != null) ? .05 : .35;
    if (a.hand === "fist") r.turn = p.turn + (b.p.turn - p.turn) * smooth(1 - w / .35);
    r.hand = w > thr ? a.hand : b.hand; r.expr = w > 0 ? a.expr : b.expr;
    return r;
  }
  // 任意の割り込み：entry＝直前に表示した姿勢。base_t＝打鍵時点の base ループ位相。
  function eventFrame(name, t, entry, base, baseT) {
    var s = SPEC[name], sem = s[0], duration = s[1];
    if (s[2]) throw new Error("eventFrame requires a non-loop action");
    var L = target(base, baseT + Math.max(t, 0)), live = L.p, lh = L.hand, le = L.expr;
    var A = target(name, t), p = A.p, hand = A.hand, expr = A.expr, k, i;
    if (t < 0) { var e0 = copyPose(entry); e0.hand = entry.hand; e0.expr = entry.expr; return e0; }
    if (t >= duration) { var d = copyPose(live); d.hand = lh; d.expr = t < duration + .12 ? expr : le; return d; }
    var hold = HOLD[sem];
    adaptFreeArmToBase(p, live, lh, sem);
    var enter = function (a) { return (sem !== "clear" && sem !== "crouch") ? (.60 + .40 * (1 - Math.exp(-38 * a))) : smooth(a / (sem === "clear" ? .1 : .05)); };
    var e = enter(Math.min(t, hold)), r = 1 - smooth((t - hold) / (duration - hold)), out = {};
    if (readingHit(lh, sem)) e *= answerEntry(t, hold);
    for (i = 0; i < KEYS.length; i++) { k = KEYS[i]; out[k] = live[k] + (entry[k] + (p[k] - entry[k]) * e - live[k]) * r; }
    var remaining = 0, arm = ["nU", "nL", "nH"];
    for (i = 0; i < 3; i++) { k = arm[i]; remaining = Math.max(remaining, Math.abs(out[k] - live[k]) / Math.max(1, Math.abs(p[k] - live[k]))); }
    var thinkReturn = lh === "think" && READING_REACTIONS[sem] != null && t >= hold;
    if (thinkReturn) {
      out.hand = remaining <= .05 ? lh : hand;
      var tw = smooth((.35 - remaining) / .30);
      out.turn = p.turn + (live.turn - p.turn) * tw;
    } else {
      out.hand = r > .35 ? hand : lh;
      var dest = r > .35 ? p.turn : live.turn;
      out.turn = entry.turn + (dest - entry.turn) * smooth(t / .08);
    }
    if (hand === "fist") out.turn = p.turn + (live.turn - p.turn) * smooth(1 - r / .35);
    out.expr = expr;
    return out;
  }
  // M25 performance layer: keep the authored samples available unchanged.
  // Breathing moves shoulders and forearms, not the planted pelvis/feet.
  function performanceBase(name, t) {
    var p = sample(name, t), s = SPEC[name];
    if (s[0] !== "idle") return p;
    var a = 2 * Math.PI * pmod(t, s[1]) / s[1];
    var breathe = .5 - .5 * Math.cos(a), sway = Math.sin(a);
    var listen = name === "idle_listen_b", follow = Math.sin(2 * a);
    p.torso += (listen ? .8 : .55) * sway;
    p.head -= .35 * sway;
    p.headX -= 1.1 * sway;
    p.fU += (listen ? 1.7 : 1.2) * breathe;
    p.fL += (listen ? 3 : 4.5) * breathe - 1.1 * follow;
    p.fH += (listen ? 4 : 6.5) * breathe - 1.6 * follow;
    p.nU -= 1.1 * breathe;
    p.nL -= 2.6 * breathe + .45 * follow;
    p.nH -= 1.6 * breathe + .65 * follow;
    return p;
  }
  function conductedHit(base, name) {
    return SPEC[base][4] !== "think" && /^(hitHigh|hitMid|hitLow|combo)$/.test(SPEC[name][0]);
  }
  function performanceFrame(name, t, entry, base, baseT) {
    var out = eventFrame(name, t, entry, base, baseT), s = SPEC[name];
    var live = performanceBase(base, baseT + Math.max(0, t));
    var raw = sample(base, baseT + Math.max(0, t)), hold = HOLD[s[0]];
    var r = 1 - smooth((t - hold) / (s[1] - hold)), i, k;
    // Other reactions retain their authored attack; blend only the idle
    // breathing addition as they return to the ongoing base phase.
    if (!conductedHit(base, name) || t < 0) {
      for (i = 0; i < KEYS.length; i++) { k = KEYS[i]; out[k] += (live[k] - raw[k]) * (1 - r); }
      return out;
    }
    if (t >= s[1]) {
      live.expr = out.expr;
      return live;
    }
    var goal = target(name, t).p;
    // Low notes use a wrist/elbow cue rather than a whole-body crouch.
    if (s[0] === "hitLow") { goal.y *= .35; goal.torso *= .7; goal.head *= .65; }
    var attack = smooth(t / .075), rebound = Math.pow(Math.sin(Math.PI * Math.max(0, (t - hold) / (s[1] - hold))), 2);
    for (i = 0; i < KEYS.length; i++) {
      k = KEYS[i];
      // A few milliseconds of wrist lead stays within the relative wrist
      // range; a separate 25ms wrist jump would twist it against the elbow.
      var seconds = k === "fH" ? .070 : k === "fL" ? .073 : .075;
      var e = smooth(t / seconds);
      out[k] = live[k] + (entry[k] + (goal[k] - entry[k]) * e - live[k]) * r;
    }
    out.fL += 1.5 * rebound; out.fH += 3 * rebound;
    out.hand = attack > .35 && r > .35 ? "fist" : t < hold ? entry.hand : live.hand;
    out.turn = live.turn + (entry.turn + (goal.turn - entry.turn) * attack - live.turn) * r;
    out.expr = t === 0 ? entry.expr : out.expr;
    return out;
  }
  // 同じ画面での base の入り（Codex は idle→think を定義。他の base も同じ 0.22 秒・95% で手型）。
  function baseEntryFrame(name, t, entry, duration) {
    var b = sample(name, Math.max(0, t)), f = smooth(t / (duration || .22)), p = {};
    for (var i = 0; i < KEYS.length; i++) { var k = KEYS[i]; p[k] = entry[k] + (b[k] - entry[k]) * f; }
    p.hand = f >= .95 ? b.hand : entry.hand; p.expr = b.expr;
    return p;
  }
  function nativeTurn(v) {
    for (var i = 0; i < HAND_VIEW_EDGES.length; i++) {
      var cut = HAND_VIEW_EDGES[i];
      if (Math.abs(v - cut) < HAND_VIEW_PAD) return v >= cut ? cut + HAND_VIEW_PAD : cut - HAND_VIEW_PAD;
    }
    return v;
  }
  function gripView(shoulder) { return shoulder <= -.48077 ? 2 : shoulder <= -.21135 ? 1 : 0; }
  function parameters(p) {
    var v = { ParamAngleX: p.headX, ParamAngleY: p.headY, ParamAngleZ: p.head - .25 * p.torso,
      ParamBodyAngleX: p.x, ParamBodyAngleY: p.y / (p.y < 0 ? 4 : 2.4), ParamBodyAngleZ: p.torso,
      ParamEyeBallX: p.gazeX, ParamEyeBallY: p.gazeY, ParamBreath: p.breath,
      ParamTQHandEmptyTurn: nativeTurn(p.turn), ParamTQHandEmptyForm: FORMS[p.hand] };
    var sides = [["Grip", "f"], ["Empty", "n"]], joints = [["Shoulder", "U"], ["Elbow", "L"], ["Wrist", "H"]];
    for (var s = 0; s < 2; s++) {
      var parent = p.torso;
      for (var j = 0; j < 3; j++) {
        var key = sides[s][1] + joints[j][1], abs = NEUTRAL[key] - p[key];
        v["ParamTQ" + joints[j][0] + sides[s][0]] = (abs - parent) / ARM_SCALES[joints[j][1]];
        parent = abs;
      }
    }
    // Compatibility telemetry only. The native 07 mesh opacity is driven by joint parameters.
    v.ParamTQGripView = gripView(v.ParamTQShoulderGrip);
    return v;
  }
  // 描画前・失敗時だけ使う棒尖の推定（geometry() の持棒腕だけ）。本番はモデル頂点（renderer.anchor）。
  function mul(A, B) { return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]]; }
  function rot(pt, deg) { var c = Math.cos(deg * R), s = Math.sin(deg * R), x = pt[0], y = pt[1]; return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; }
  function geometryTip(p) {
    var waist = PIVOTS.torso, st = 1 + .003 * p.breath;
    var w = mul([1, 0, 0, 1, 0, p.y], mul([1, 0, 0, 1, p.x, 0], mul(rot(waist, p.torso), [1, 0, 0, st, 0, waist[1] * (1 - st)])));
    var prev = p.torso, parts = [["arm_far_upper", "fU"], ["arm_far_lower", "fL"], ["hand_far", "fH"]];
    for (var i = 0; i < 3; i++) { var des = NEUTRAL[parts[i][1]] - p[parts[i][1]]; w = mul(w, rot(PIVOTS[parts[i][0]], des - prev)); prev = des; }
    var tp = PIVOTS.tip;
    return { x: ((w[0] * tp[0] + w[2] * tp[1] + w[4]) - 505) * .2, y: ((w[1] * tp[0] + w[3] * tp[1] + w[5]) - 1505) * .2 };
  }

  /* ---------- motion3 曲線 ---------- */
  var FACE = ["ParamEyeLOpen", "ParamEyeROpen", "ParamTQEyeSmile", "ParamBrowLY", "ParamBrowRY", "ParamTQBrowTilt", "ParamMouthOpenY", "ParamMouthForm"];
  var SLEEVES = ["ParamTQSleeveNearSwing", "ParamTQSleeveNearHem", "ParamTQSleeveFarSwing", "ParamTQSleeveFarHem"];
  var SECONDARY = ["ParamHairFront", "ParamHairSide", "ParamHairBack", "ParamTQAhoge", "ParamTQSash"].concat(SLEEVES);
  function curveAt(c, t) {
    var T = c.t, V = c.v, n = T.length;
    if (t <= T[0]) return V[0];
    if (t >= T[n - 1]) return V[n - 1];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    var k = c.k[lo], t0 = T[lo], t1 = T[hi], v0 = V[lo], v1 = V[hi];
    if (k === 2) return v0;           // ステップ：次の点まで保持
    if (k === 3) return v1;           // 逆ステップ
    if (k && k.length) {              // ベジェ（AreBeziersRestricted＝時間方向は単調）
      var u = (t - t0) / (t1 - t0), a = 1 - u;
      return a * a * a * v0 + 3 * a * a * u * k[2] + 3 * a * u * u * k[4] + u * u * u * v1;
    }
    return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  }
  function clipValues(motion, t, ids, out) {
    var time = motion.loop ? pmod(t, motion.duration) : Math.min(Math.max(t, 0), motion.duration);
    // Only the four Editor sleeve tracks can use the first 100 ms of the
    // existing recovery interval. Never retime a strike, loop or other track.
    var sleeveTime = motion.loop ? time : Math.min(Math.max(t, 0), motion.duration + .10);
    // In the authored reading example the key just before 0.21 s is only
    // 0.1 ms earlier. Bridge that interval and the attack from the last
    // unstruck key. Keep the raw keys and every Editor sleeve value intact.
    var cue = motion.answerCue;
    var entering = cue && time >= cue.from && time < cue.at + HOLD.hitHigh;
    var blend = entering ? answerEntry(time - cue.at, HOLD.hitHigh) : 1;
    function bridge(c) {
      var from = curveAt(c, cue.from);
      return from + (curveAt(c, time) - from) * blend;
    }
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], c = motion.byId[id];
      if (!c) continue;
      if (SLEEVES.indexOf(id) >= 0) out[id] = curveAt(c, sleeveTime);
      else if (!entering || id === "ParamTQHandEmptyForm") out[id] = curveAt(c, time);
      else if (id === "ParamTQGripView") out[id] = gripView(bridge(motion.byId.ParamTQShoulderGrip));
      else out[id] = bridge(c);
    }
    return out;
  }
  function indexMotions(data) {
    Object.keys(data.motions).forEach(function (name) {
      var m = data.motions[name]; m.byId = {};
      m.curves.forEach(function (c) { m.byId[c.id] = c; });
      if (name === "reading_correct") {
        var keys = m.byId.ParamTQShoulderGrip.t, at = keys.indexOf(.21);
        if (at < 1) throw Error("Missing reading_correct answer entry at 0.21 s");
        m.answerCue = { from: keys[at - 1], at: keys[at] };
      }
      SLEEVES.forEach(function (id) {
        if (!!m.byId[id] !== data.baked) throw Error("Unexpected sleeve track state: " + name + " / " + id);
      });
    });
    return data;
  }

  /* ---------- 状態機械（描画と無関係。Node でも動く） ---------- */
  var GROUP_OF_POSE = { hitHigh: "hitHigh", hitMid: "hitMid", hitLow: "hitLow", miss: "miss", crouch: "crouch", combo: "combo", clear: "clear", cheer: "cheer", wave: "wave", idle: "idle", think: "think" };
  // The wrist marks the beat. A small rebound gives way to a longer preparation.
  // Gaze leads the forearm, the head follows the beat, weight travels over four beats.
  function lift(beat) {
    var t = pmod(beat, 1);
    if (t < .17) return .23 * smooth(t / .17);
    if (t < .30) return .23 - .055 * smooth((t - .17) / .13);
    if (t < .70) return .175 + .825 * smooth((t - .30) / .40);
    return 1 - smooth((t - .70) / .30);
  }
  function prepare(p, beat, gain, tempo) {
    var bar = Math.PI * beat / 2, sway = Math.sin(bar - .9);
    var inhale = .5 - .5 * Math.cos(bar + .65), accent = .86 + .14 * Math.cos(bar + .48);
    var arm = lift(beat + .045), wrist = lift(beat), look = lift(beat + .14);
    var nod = Math.cos(2 * Math.PI * (beat - .09));
    var a = gain * accent * Math.min(1, 144 / tempo);
    p.torso += gain * (.70 * sway - .45 * inhale);
    p.breath += gain * .48 * (inhale - p.breath);
    p.head += gain * (.65 * Math.sin(bar - .4) - .25 * nod);
    p.headX += gain * (1.4 + 1.2 * Math.sin(bar + .2));
    p.headY += gain * (.8 * inhale - .35 * nod);
    p.gazeX += gain * (.18 + .075 * Math.sin(bar + .8));
    p.gazeY += gain * (.11 * look - .035);
    p.fU += a * (1.8 + 3.3 * arm);
    p.fL += a * (5 + 12 * arm);
    p.fH += a * (6 + 20 * wrist);
    p.nU -= gain * 1.25 * Math.sin(bar - 1.25);
    p.nL -= gain * 2.1 * Math.sin(bar - 1.46);
    p.nH -= gain * 1.9 * Math.sin(bar - 1.55);
  }

  function createController(data) {
    indexMotions(data);
    var groups = data.groups, counters = {};
    function pick(group) {
      var list = groups[group]; if (!list || !list.length) throw new Error("Tempo: 動作グループがありません " + group);
      var n = counters[group] || 0; counters[group] = n + 1;
      return list[n % list.length];        // A, B, A, B …（記録して再現できる）
    }
    var S = { clock: 0, base: null, baseAge: 0, entry: null, event: null, pose: null, face: {}, sec: {}, faceOff: {}, secOff: {}, log: [], params: null };
    var sleeveEntry = null, armEntry = null;
    var emptyArm = ["nU", "nL", "nH"];
    var cueBeat = null, cueGain = 0, cueRunning = false, rejoin = null;
    function visible() { var p = copyPose(S.pose); p.hand = S.pose.hand; p.expr = S.pose.expr; return p; }
    function note(kind, name, extra) { var e = { at: +S.clock.toFixed(4), kind: kind, name: name }; if (extra) for (var k in extra) e[k] = extra[k]; S.log.push(e); if (S.log.length > 400) S.log.shift(); }
    function startBase(group, cut, keepName) {
      var previousGroup = S.base && SPEC[S.base][0], name = keepName || pick(group);
      cueGain = 0; rejoin = null;
      S.base = name; S.baseAge = 0; S.event = null; armEntry = null;
      if (cut || !S.pose) {
        S.entry = null;
        var p = performanceBase(name, 0); S.pose = p;
        S.faceOff = {}; S.secOff = {};          // 切場：古い手勢・揺れの速度を残さない
      } else {
        S.entry = { from: visible(), age: 0 };
        // The forearm can travel almost 280 degrees from the chest to a
        // greeting. Give that arc time, even when reversing partway through it.
        if (group === "wave" || previousGroup === "wave") {
          var travel = Math.abs(target(name, 0).p.nL - S.entry.from.nL);
          S.entry.duration = Math.max(.22, Math.min(.72, travel / 390));
        }
      }
      note(cut ? "static" : "base", name, { group: group });
    }
    function setBase(group) {
      if (!groups[group]) return;
      if (S.base && SPEC[S.base][0] === group) return;   // 同じ base の再送は位相を保つ
      startBase(group, false);
    }
    function setSceneBase(group) {
      if (!groups[group]) return;
      var same = S.base && SPEC[S.base][0] === group;
      if (same && !S.event) return;
      startBase(group, false, same ? S.base : null);
      S.secJump = true;
    }
    function setStatic(group) {
      if (!groups[group]) return;
      if (S.base && SPEC[S.base][0] === group && !S.event && !S.entry) { note("static-keep", S.base); return; }
      // 直前の setBase で選んだ変体のまま静止へ切る（stage は setBase→setStatic の順で送る）
      startBase(group, true, S.base && SPEC[S.base][0] === group ? S.base : null);
    }
    function trigger(pose) {
      var group = GROUP_OF_POSE[pose];
      if (!group || !groups[group] || SPEC[groups[group][0]][2]) return;   // ループ動作は setBase で
      if (!S.base) startBase("idle", true);
      var name = pick(group);
      // 入る base の位相：入り途中でも打撃が持ち主。base はそのまま、表示中の姿勢から打つ。
      S.event = { name: name, age: 0, fresh: true, entry: visible(), baseT0: S.baseAge };
      if (conductedHit(S.base, name)) S.event.onsetFrom = S.params;
      if (readingHit(SPEC[S.base][4], SPEC[name][0])) {
        S.event.answerFrom = S.params;
        // If the player answers during the long sweep from a greeting, let
        // the empty arm finish that sweep while the baton responds on time.
        if (S.entry && S.entry.duration > .22) {
          armEntry = S.entry;
          armEntry.target = sample(S.base, S.baseAge);
        }
        if (armEntry) emptyArm.forEach(function (k) { S.event.entry[k] = armEntry.target[k]; });
      } else armEntry = null;
      cueGain = 0; rejoin = null; S.entry = null; S.secJump = true;
      note("trigger", name, { pose: pose, base: S.base });
    }
    // prev は前フレームに実際に出した値（オフセット込み）。新しいオフセット＝その値−今回の曲線値。
    function offsetsTo(off, prev, now, ids) { for (var i = 0; i < ids.length; i++) { var k = ids[i]; if (prev[k] != null && now[k] != null) off[k] = prev[k] - now[k]; } }
    function decay(off, rate, dt) { var f = Math.exp(-rate * dt); for (var k in off) { off[k] *= f; if (Math.abs(off[k]) < 1e-5) delete off[k]; } }
    function update(dt, cue) {
      dt = Math.max(0, Math.min(0.1, +dt || 0));
      if (!S.base) startBase("idle", true);
      S.clock += dt;
      // Finish one greeting, then lower the arm across a longer arc on the title.
      // Keep the gameplay A/B selector independent of time spent on this screen.
      if (cue && cue.title && SPEC[S.base][0] === "wave" && !S.event && S.baseAge >= SPEC[S.base][1]) {
        startBase("idle", false, "idle_breathe_a");
        S.entry.duration = .84;
      }
      var ev = S.event, pose, faceClip, faceT, secClip, secT, returning = false;
      if (ev) {
        if (ev.fresh) ev.fresh = false; else ev.age += dt;     // 打鍵後の最初の描画は t=0（通常・読譜打撃とも現在姿勢）
        var dur = SPEC[ev.name][1];
        if (ev.age >= dur + .12) {
          S.baseAge = ev.baseT0 + ev.age; S.event = null; ev = null; returning = true;
          note("return", S.base);
        }
      } else S.baseAge += dt;
      if (ev) {
        pose = performanceFrame(ev.name, ev.age, ev.entry, S.base, ev.baseT0);
        faceClip = ev.name; faceT = ev.age; secClip = ev.name; secT = ev.age;
      } else if (S.entry) {
        S.entry.age += dt;
        var duration = S.entry.duration || .22;
        pose = baseEntryFrame(S.base, S.entry.age, S.entry.from, duration);
        var styled = performanceBase(S.base, S.entry.age), rawBase = sample(S.base, S.entry.age);
        for (var bi = 0; bi < KEYS.length; bi++) {
          var bk = KEYS[bi]; pose[bk] += (styled[bk] - rawBase[bk]) * smooth(S.entry.age / duration);
        }
        if (S.entry.age >= duration) S.entry = null;
        faceClip = S.base; faceT = S.baseAge; secClip = S.base; secT = S.baseAge;
      } else {
        var b = performanceBase(S.base, S.baseAge); pose = b;
        faceClip = S.base; faceT = S.baseAge; secClip = S.base; secT = S.baseAge;
      }
      // Read the stage clock only. When stopped, rehearse at the displayed BPM.
      // Rejoin a seek or transport start over a short interval without jumping the wrist.
      if (cue && Number.isFinite(cue.beat) && Number.isFinite(cue.tempo) && cue.tempo > 0) {
        var step = dt * cue.tempo / 60;
        if (cueBeat === null) cueBeat = cue.beat - step;
        var next = cueBeat + step;
        if (cue.running) {
          var gap = pmod(cue.beat - next + 2, 4) - 2;
          if ((!cueRunning || Math.abs(gap) > .18) && cueGain > 0) rejoin = { from: visible(), age: 0 };
          next = cue.beat;
        }
        cueRunning = cue.running; cueBeat = next;
        if (!ev && !S.entry && SPEC[S.base][0] === "idle") {
          cueGain += Math.max(-dt / .16, Math.min(dt / .28, cue.amount - cueGain));
          if (cueGain > 0) prepare(pose, cueBeat, smooth(cueGain), cue.tempo);
          if (rejoin) {
            rejoin.age += dt;
            var mix = smooth(rejoin.age / .20);
            for (var j = 0; j < KEYS.length; j++) {
              var key = KEYS[j];
              pose[key] = rejoin.from[key] + mix * (pose[key] - rejoin.from[key]);
            }
            if (mix === 1) rejoin = null;
          }
        }
      }
      if (armEntry) {
        if (!ev || ev.age > 0) armEntry.age += dt;
        var arc = smooth(armEntry.age / armEntry.duration);
        emptyArm.forEach(function (k) {
          armEntry.target[k] = pose[k];
          pose[k] = armEntry.from[k] + (pose[k] - armEntry.from[k]) * arc;
        });
        if (arc === 1) armEntry = null;
      }
      S.pose = pose;
      var motions = data.motions, face = clipValues(motions[faceClip], faceT, FACE, {}), sec = clipValues(motions[secClip], secT, SECONDARY, {});
      // Only the explicitly unbaked development bundle uses the neutral keyforms.
      if (!data.baked) SLEEVES.forEach(function (id) { sec[id] = 0; });
      // 顔：打撃の入りは即時（新しい動作が表情を持つ）。打撃明け・base の入りだけ 0.1 秒弱で前の値から寄せる。
      if (returning || (S.entry && S.entry.age <= dt + 1e-9)) offsetsTo(S.faceOff, S.face, face, FACE);
      if (ev && ev.age === 0) S.faceOff = {};
      // 髪・帯：曲線の形は変えず、切り替えの段差だけを減衰させる（静止切場ではゼロから）。
      if (S.secClip !== secClip || S.secJump) offsetsTo(S.secOff, S.sec, sec, SECONDARY);
      // Ordinary and combo strikes share the continuous 75ms arm onset. Blend into
      // the Editor values at the same source time (no retiming/rebaking).
      // Reading keeps its existing 1/30s sleeve onset; other reactions keep
      // their 92% first frame. Returns retain the existing slower handoff.
      if (S.secClip !== secClip || S.secJump) {
        sleeveEntry = ev && S.sec[SLEEVES[0]] != null ? S.sec : null;
      }
      if (sleeveEntry) {
        var blend = ev.onsetFrom ? smooth(ev.age / .075) : ev.answerFrom ? smooth(ev.age * 30) : .92 + .08 * smooth(ev.age * 30);
        SLEEVES.forEach(function (id) {
          delete S.secOff[id];
          sec[id] = sleeveEntry[id] * (1 - blend) + sec[id] * blend;
        });
        if (blend === 1) sleeveEntry = null;
      }
      S.secClip = secClip; S.secJump = false;
      decay(S.faceOff, 22, dt); decay(S.secOff, 7, dt);
      var params = parameters(pose), i, k;
      for (i = 0; i < FACE.length; i++) { k = FACE[i]; params[k] = face[k] + (S.faceOff[k] || 0); }
      for (i = 0; i < SECONDARY.length; i++) { k = SECONDARY[i]; params[k] = sec[k] + (S.secOff[k] || 0); }
      // The approved art shows the fingertips by default. Honor an explicit clip key.
      clipValues(motions[secClip], secT, ["ParamTQNearTips"], params);
      if (params.ParamTQNearTips == null) params.ParamTQNearTips = 1;
      SLEEVES.forEach(function (id) { params[id] = Math.max(-1, Math.min(1, params[id])); });
      // Carry the last visible expression, hair and sash through the onset.
      // The answer and its score are dispatched immediately by the stage.
      if (ev && (ev.answerFrom || ev.onsetFrom) && ev.age < 1 / 30) {
        var fromOnset = ev.answerFrom || ev.onsetFrom, mixAnswer = smooth(ev.age * 30);
        for (i = 0; i < FACE.length; i++) {
          k = FACE[i];
          params[k] = face[k] = fromOnset[k] + (params[k] - fromOnset[k]) * mixAnswer;
        }
        for (i = 0; i < SECONDARY.length; i++) {
          k = SECONDARY[i];
          if (SLEEVES.indexOf(k) < 0) params[k] = sec[k] = fromOnset[k] + (params[k] - fromOnset[k]) * mixAnswer;
        }
      }
      S.face = face; for (k in S.faceOff) S.face[k] = params[k];
      S.sec = sec; for (k in S.secOff) S.sec[k] = params[k];
      S.params = params;
      return params;
    }
    function state() {
      return { clock: S.clock, base: S.base, baseAge: S.baseAge, entering: !!S.entry,
        event: S.event ? { name: S.event.name, age: S.event.age, baseT0: S.event.baseT0 } : null,
        pose: S.pose ? visible() : null, params: S.params, log: S.log.slice() };
    }
    return { update: update, setBase: setBase, setSceneBase: setSceneBase, setStatic: setStatic, trigger: trigger, state: state, pose: function () { return S.pose; } };
  }

  /* ---------- 舞台（SVG）への取り付け ---------- */
  var SVGNS = "http://www.w3.org/2000/svg", XHTML = "http://www.w3.org/1999/xhtml";
  function create(parent, opts) {
    opts = opts || {};
    var doc = parent.ownerDocument, root = doc.createElementNS(SVGNS, "g");
    root.setAttribute("data-tempo", "loading");
    parent.appendChild(root);
    var layout = (host.TQTempoRenderer && host.TQTempoRenderer.layout) || { x: -152.2, y: -326.6, width: 307.2, height: 358.4 };
    var fo = doc.createElementNS(SVGNS, "foreignObject");
    fo.setAttribute("x", layout.x); fo.setAttribute("y", layout.y); fo.setAttribute("width", layout.width); fo.setAttribute("height", layout.height);
    fo.setAttribute("data-tempo-canvas", "1");
    var canvas = doc.createElementNS(XHTML, "canvas");
    canvas.setAttribute("style", "display:block;width:100%;height:100%;pointer-events:none");
    fo.appendChild(canvas); root.appendChild(fo);

    var status = { status: "loading", startedAt: Date.now(), runtime: null, mocSha256: null, textureSha256: null, artSetSha256: null, drawables: null, parameters: null,
      motions: null, error: null, resource: null, frames: 0, fallback: null };
    var ctl = null, renderer = null, fallback = null, pending = [];
    function mark(s) {
      status.status = s; root.setAttribute("data-tempo", s);
      if (doc.body) doc.body.setAttribute("data-tempo", s);
      if (opts.onStatus) try { opts.onStatus(status); } catch (e) { /* 表示側の失敗で人物を止めない */ }
    }
    function fail(err, resource) {
      status.error = String(err && err.message || err); status.resource = resource || status.resource;
      if (renderer) { try { renderer.dispose(); } catch (e) { } renderer = null; }
      fo.setAttribute("display", "none");
      var t = doc.createElementNS(SVGNS, "text");
      t.setAttribute("x", 0); t.setAttribute("y", -320); t.setAttribute("text-anchor", "middle"); t.setAttribute("font-size", 11);
      t.setAttribute("font-weight", 800); t.setAttribute("fill", "#FF6B8B"); t.setAttribute("stroke", "#1E1638"); t.setAttribute("stroke-width", 3); t.setAttribute("paint-order", "stroke");
      t.setAttribute("data-tempo-error", "1");
      t.textContent = "テンポ M25 読込失敗：" + (status.resource || "") + " " + status.error.slice(0, 80);
      root.appendChild(t);
      // 遊べる状態は保つ：旧 M16 人物で代替し、失敗表示は残す
      if (host.TQSpriteRig && opts.fallback !== false) {
        try {
          var g = doc.createElementNS(SVGNS, "g"); root.insertBefore(g, t);
          fallback = host.TQSpriteRig.create(g);
          var st = ctl ? ctl.state() : null, base = st && st.base ? SPEC[st.base][0] : "idle";
          fallback.setBase(base); fallback.setStatic(base);
          status.fallback = "M16 sprite rig";
        } catch (e) { status.fallback = "none: " + e; }
      }
      mark("error");
      if (host.console) console.error("[Tempo M25]", status.resource, status.error);
    }
    function need(name, file) { if (!host[name]) throw { message: "スクリプト未読込 " + name, resource: file }; }
    try {
      need("TQTempoMotions", "tempo07/tempo_motions.js");
      ctl = createController(host.TQTempoMotions);
      status.motions = Object.keys(host.TQTempoMotions.motions).length;
    } catch (e) { ctl = null; setTimeout(function () { fail(e, e.resource || "tempo07/tempo_motions.js"); }, 0); }

    var ready = new Promise(function (resolve) {
      if (!ctl) { setTimeout(function () { resolve(status); }, 0); return; }
      try {
        need("PurismCore", "tempo07/purismcore.js");
        need("TQTempoAssets", "tempo07/tempo_assets.js");
        need("TQTempoRenderer", "tempo07/tq_tempo_renderer.js");
      } catch (e) { fail(e, e.resource); resolve(status); return; }
      if (host.TQTempoMotions.mocSha256 !== host.TQTempoAssets.moc.sha256) { fail(new Error("動作データと MOC の指紋が違う"), "tempo07/tempo_motions.js"); resolve(status); return; }
      host.TQTempoRenderer.create(canvas, { preserveDrawingBuffer: !!opts.preserveDrawingBuffer }).then(function (r) {
        renderer = r;
        var inf = r.info || {};
        status.runtime = inf.runtime; status.mocSha256 = inf.mocSha256; status.textureSha256 = inf.textureSha256; status.artSetSha256 = inf.artSetSha256;
        status.motionSha256 = host.TQTempoMotions.motionSha256; status.baked = host.TQTempoMotions.baked; status.source = host.TQTempoMotions.source; status.sleeveReturnSeconds = .10; status.drawables = inf.drawables; status.parameters = inf.parameters; status.canvasPixels = inf.canvasPixels;
        status.readyMs = Date.now() - status.startedAt;
        // 読み込み中の最新の場面・動作で最初の絵を出す（まだ 1 フレームも進んでいなければ時間 0 で今の姿勢を求める）
        renderer.update(ctl.state().params || ctl.update(0)); status.frames++;
        mark("ready"); resolve(status);
      }, function (e) { fail(e, /: (.+)$/.test(String(e && e.message)) ? RegExp.$1 : "tempo07/tq_tempo_renderer.js"); resolve(status); });
    });
    mark("loading");

    function forward(fn, arg) { if (fallback) fallback[fn](arg); }
    var api = {
      root: root, ready: ready, canvas: canvas,
      update: function (dt, beatPhase, energy, cue) {
        if (fallback) { fallback.update(dt, beatPhase, energy); }
        if (!ctl) return;
        var params = ctl.update(dt, cue);
        if (renderer) {
          try { renderer.update(params); status.frames++; }
          catch (e) { fail(e, "tempo07/tq_tempo_renderer.js"); }
        }
      },
      trigger: function (pose) { if (ctl) ctl.trigger(pose); forward("trigger", pose); },
      release: function () { if (fallback && fallback.release) fallback.release(); },
      setStatic: function (base) { if (ctl) ctl.setStatic(base); forward("setStatic", base); },
      setSceneBase: function (base) { if (ctl) ctl.setSceneBase(base); forward("setBase", base); forward("setStatic", base); },
      setBase: function (base) { if (ctl) ctl.setBase(base); forward("setBase", base); },
      setExpr: function () { /* 表情は各動作の曲線が持つ（Codex 契約：動作再生時は全通道を曲線から） */ },
      batonTip: function () {
        if (renderer) { try { return renderer.anchor("batonTip"); } catch (e) { /* 下の推定へ */ } }
        if (fallback) return fallback.batonTip();
        return geometryTip(ctl && ctl.pose() ? ctl.pose() : NEUTRAL);
      },
      status: function () { return status; },
      state: function () { return ctl ? ctl.state() : null; }
    };
    return api;
  }

  var TQTempoRig = { create: create, createController: createController,
    _test: { NEUTRAL: NEUTRAL, KEYS: KEYS, SPEC: SPEC, HOLD: HOLD, target: target, sample: sample, eventFrame: eventFrame, baseEntryFrame: baseEntryFrame,
      performanceBase: performanceBase, performanceFrame: performanceFrame, prepare: prepare, parameters: parameters, nativeTurn: nativeTurn, geometryTip: geometryTip, curveAt: curveAt, clipValues: clipValues, FACE: FACE, SECONDARY: SECONDARY } };
  host.TQTempoRig = TQTempoRig;
  if (typeof module !== "undefined" && module.exports) module.exports = TQTempoRig;
})(typeof window !== "undefined" ? window : globalThis);
