/*
 * テンポ（洗足版）ビットマップ骨格 — Reboot v1 の動作機構を Codex の拆件に載せたもの
 *
 * 素材：assets/rig/rig.js（tools/build_rig_assets.mjs が codex_art_06/rig_tempo_04 から生成）
 *   - 各部件は元画布 1024×1536 の座標（off）に置く。pivot は Codex の rig_manifest.json の値。
 *   - 描画順は manifest の default_draw_order。顔は head_*、近い手は hand_near_* の 1 枚だけを差し替える。
 * 動作機構（tq_char.js と同じ）：
 *   - 入力の 1 フレーム目で目標姿勢の 6 割、追従率 38/s（約 50ms でほぼ到達）
 *   - 次の入力で即上書き。hold / out の重みで待機に戻る
 *   - 待機は拍に合わせて沈む（energy 倍率）
 *   - 二次運動：飾り帯 2 本・アホ毛・後ろ髪はバネで遅れる
 * API は TQChar.create と同じ：{ root, update, trigger, release, setStatic, setExpr, setBase, batonTip }
 */
(function (global) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var R = global.TQ_RIG;
  var D2R = Math.PI / 180;
  var GROUND = [505, 1505];          // 足元（キャラ原点）
  var RS = 0.2;                      // 元画布 → 表示単位（1 = 約 300px 身長）

  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  /* ---------- 骨（部件名 → 親・回転中心・先端） ---------- */
  function piv(n) { return R.parts[n].pivot; }
  var BONES = {
    root:           { parent: null,             p: GROUND },
    shorts:         { parent: "root",           p: piv("shorts") },
    torso:          { parent: "root",           p: piv("torso") },
    neck:           { parent: "torso",          p: piv("neck") },
    head:           { parent: "torso",          p: piv("head_open") },
    hair_back:      { parent: "head",           p: piv("hair_back") },
    ahoge:          { parent: "head",           p: piv("ahoge") },
    sash_a:         { parent: "torso",          p: piv("sash_a") },
    sash_b:         { parent: "torso",          p: piv("sash_b") },
    arm_near_upper: { parent: "torso",          p: piv("arm_near_upper"), tip: piv("arm_near_lower") },
    arm_near_lower: { parent: "arm_near_upper", p: piv("arm_near_lower"), tip: piv("hand_near_open") },
    hand_near:      { parent: "arm_near_lower", p: piv("hand_near_open"), tip: [118, 790] },
    arm_far_upper:  { parent: "torso",          p: piv("arm_far_upper"), tip: piv("arm_far_lower") },
    arm_far_lower:  { parent: "arm_far_upper",  p: piv("arm_far_lower"), tip: piv("hand_far") },
    hand_far:       { parent: "arm_far_lower",  p: piv("hand_far"), tip: piv("baton") },
    baton:          { parent: "hand_far",       p: piv("baton"), tip: [950, 893] },
    leg_a_thigh:    { parent: "shorts",         p: piv("leg_a_thigh"), tip: piv("leg_a_shin") },
    leg_a_shin:     { parent: "leg_a_thigh",    p: piv("leg_a_shin"), tip: piv("foot_a") },
    foot_a:         { parent: "leg_a_shin",     p: piv("foot_a") },
    leg_b_thigh:    { parent: "shorts",         p: piv("leg_b_thigh"), tip: piv("leg_b_shin") },
    leg_b_shin:     { parent: "leg_b_thigh",    p: piv("leg_b_shin"), tip: piv("foot_b") },
    foot_b:         { parent: "leg_b_shin",     p: piv("foot_b") }
  };
  var ORDER_B = ["root", "shorts", "torso", "neck", "head", "hair_back", "ahoge", "sash_a", "sash_b",
    "arm_near_upper", "arm_near_lower", "hand_near", "arm_far_upper", "arm_far_lower", "hand_far", "baton",
    "leg_a_thigh", "leg_a_shin", "foot_a", "leg_b_thigh", "leg_b_shin", "foot_b"];
  // 骨の向き：下向き 0°、前（画面右）が正
  function dirOf(a, b) { return Math.atan2(b[0] - a[0], b[1] - a[1]) / D2R; }
  for (var bn in BONES) if (BONES[bn].tip) BONES[bn].bind = dirOf(BONES[bn].p, BONES[bn].tip);
  function len(n) { var b = BONES[n]; return Math.hypot(b.tip[0] - b.p[0], b.tip[1] - b.p[1]); }

  /* ---------- 姿勢 ----------
   * x,y：体の移動（元画布 px、上が負）／sq：縦伸縮
   * pelvis, torso, head：前傾（度、正＝前へ倒れる）
   * nU,nL,nH：近い腕（上腕・前腕・手）の向き、fU,fL,fH,fB：遠い腕と指揮棒の向き（下 0°、前 +）
   * lift：脚を地面から離す（跳躍）、tuck：跳躍中の膝の曲げ
   * hand：近い手の差し替え（open / fist / think）、front：遠い腕を胴の前に描く
   */
  var BASE = { x: 0, y: 0, sq: 1, pelvis: 0, torso: 1, head: 0,
    nU: -24, nL: -36, nH: -52, fU: 16, fL: 34, fH: 42, fB: 62,
    lift: 0, tuck: 0, glow: 0 };
  var POSES = {
    idle:    {},
    hitHigh: { torso: -3, head: -4, fU: 125, fL: 152, fH: 155, fB: 165, nU: -30, nL: -55, nH: -65, hand: "fist", front: 1, glow: 1 },
    hitMid:  { x: 8, y: 8, torso: 5, head: 2, fU: 60, fL: 82, fH: 85, fB: 92, nU: -32, nL: -60, nH: -70, hand: "fist", front: 1, glow: 1 },
    // m4l_06：手を体の前へ出し、棒先が膝の前を指す（待機の「腰の横で下向き」と区別できる形）
    hitLow:  { x: 8, y: 24, torso: 9, head: 3, fU: 42, fL: 62, fH: 62, fB: 40, nU: -36, nL: -70, nH: -78, hand: "fist", front: 1, glow: 1 },
    miss:    { x: -8, y: 6, torso: -6, head: -6, fU: -2, fL: 12, fH: 18, fB: 30, nU: -30, nL: -42, nH: -32, hand: "open" },
    crouch:  { y: 10, torso: 3, head: 1, fU: 20, fL: 38, fB: 58, nU: -26, nL: -44 },
    think:   { torso: 1, head: 4, nU: -5, nL: 125, nH: 155, hand: "think", fU: 12, fL: 30, fH: 36, fB: 58 },
    // Codex art06: closed grip stays rigid. Combo is a small forearm/wrist flourish, not a 360-degree finger spin.
    combo:   { y: 4, torso: -2, head: -4, fU: 70, fL: 82, fH: 72, fB: 96, nU: -40, nL: -140, nH: -150, hand: "fist", front: 1, glow: 1 },
    clear:   { y: -42, torso: -3, head: -4, fU: 140, fL: 158, fH: 162, fB: 170, nU: -100, nL: -145, nH: -155, hand: "open", front: 1, glow: 1, lift: 1, tuck: 4 },
    cheer:   { torso: -2, head: -3, fU: 125, fL: 150, fH: 155, fB: 165, nU: -25, nL: 10, nH: 25, hand: "fist", front: 1, glow: 1 },
    wave:    { torso: 0, head: 2, nU: -110, nL: -155, nH: -165, hand: "open", fU: 14, fL: 30, fB: 58 }
  };
  var EXPR_OF = { idle: "open", hitHigh: "focus", hitMid: "focus", hitLow: "focus", miss: "wince", think: "think",
                  combo: "joy", clear: "joy", crouch: "focus", cheer: "joy", wave: "open" };
  function poseOf(name) {
    var o = {}, k, p = POSES[name] || {};
    for (k in BASE) o[k] = (k in p) ? p[k] : BASE[k];
    o.hand = p.hand || "open"; o.front = p.front || 0;
    return o;
  }

  /* ---------- 2D 行列 ---------- */
  function mul(a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
  function rotAt(deg, p) { var r = deg * D2R, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, p[0] - c * p[0] + s * p[1], p[1] - s * p[0] - c * p[1]]; }
  function apply(m, p) { return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]]; }
  function inverse(m) { var d = m[0] * m[3] - m[1] * m[2]; return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d]; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function wrap(v) { return ((v + 180) % 360 + 360) % 360 - 180; }
  function constrain(p) {
    p.x=clamp(p.x,-10,12); p.y=clamp(p.y,-55,28); p.sq=clamp(p.sq,.99,1.01);
    p.torso=clamp(p.torso,-8,12); p.head=clamp(p.head,-8,8); p.pelvis=clamp(p.pelvis,-3,3);
    p.nU=clamp(p.nU,-145,90); p.fU=clamp(p.fU,-20,155);
    p.nL=p.nU+clamp(wrap(p.nL-p.nU),-130,130); p.fL=p.fU+clamp(wrap(p.fL-p.fU),-120,120);
    p.nH=p.nL+clamp(wrap(p.nH-p.nL),-30,30); p.fH=p.fL+clamp(wrap(p.fH-p.fL),-25,25);
    p.fB=p.fH+clamp(wrap(p.fB-p.fH),-40,40); p.tuck=clamp(p.tuck,0,8); p.lift=clamp(p.lift,0,1);
    return p;
  }

  // 2 骨 IK：股 h から足首 t へ。knee は前（+x）側に曲げる
  function ik2(h, t, l1, l2) {
    var dx = t[0] - h[0], dy = t[1] - h[1], d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    d = Math.max(d, Math.abs(l1 - l2) + 0.01);
    var a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)), base = Math.atan2(dy, dx);
    // This 3/4 character faces screen-right. Both knees bend forward on one
    // fixed branch, never switch to an outward frog-leg solution mid-frame.
    return [h[0] + l1 * Math.cos(base - a), h[1] + l1 * Math.sin(base - a)];
  }

  function create(parent, opts) {
    opts = opts || {};
    var root = el("g", { "class": "tq-rig" }, parent);
    var shadow = el("ellipse", { cx: 0, cy: 0, rx: 70, ry: 12, fill: "#0B0722", opacity: 0.3 }, root);
    var glow = el("circle", { cx: 0, cy: 0, r: 4.5, fill: "#FFF6C8", stroke: "#FFE14D", "stroke-width": 2, opacity: 0 }, root);
    var inner = el("g", { transform: "scale(" + RS + ") translate(" + (-GROUND[0]) + "," + (-GROUND[1]) + ")" }, root);
    var base = (opts.assets || "assets/rig/");
    var img = {};
    for (var n in R.parts) {
      var P = R.parts[n];
      img[n] = el("image", { href: base + P.file, x: P.off[0], y: P.off[1], width: P.size[0], height: P.size[1] });
    }
    var expr = "open", hand = "open", front = 0, forcedExpr = null, baseName = opts.base || "idle";
    // m4l_06：動作が終わった直後 0.12 秒は表情を残す（8 分音符の連打で 1 フレームだけ通常顔に戻るちらつき防止）
    var lingerExpr = null, lingerUntil = -1;
    var cur = poseOf("idle"), tgt = poseOf("idle");
    var spring = { sa: 0, sb: 0, ah: 0, hb: 0 }, sv = { sa: 0, sb: 0, ah: 0, hb: 0 };
    var action = null, now = 0, lastY = 0, dtLast = 1 / 60;
    // m4l_08：同じ場面での idle→think だけ 0.22 秒の緩入緩出（Codex 05 提案を基に、入口を idle に限定）。
    // 打撃の初手 60%・38/s 追従には関与しない。手は前半は元の手のまま、胸〜あごに来た後段で think 手へ。
    var THINK_ENTRY = 0.22, THINK_HAND_AT = opts.thinkHandAt != null ? opts.thinkHandAt : 0.95;
    var thinkEntry = null, thinkEntryE = 1;
    // Codex isolated reference: retain the hit hand until the near arm is back near think.
    // This selects a bitmap slot only; no pose, blend, timing or bone values are changed.
    var thinkHitReturn = null;
    // View only: 0 = right palm, 1 = right dorsum. Pose/semantic hand stay unchanged.
    var NEAR_VIEW_SECONDS = 0.08, NEAR_PALM_MAX = 0.2, NEAR_BACK_MIN = 0.8;
    var nearView = 0, nearViewTarget = 0, nearViewFirstClench = false;
    // Demo 1: display-only life. Never feed these offsets back into the pose,
    // IK, hands, rod or judgement; living:false provides an exact M12 control.
    var livingEnabled = opts.living !== false, livingAmount = 0;
    var livingTime = 0, livingHeadX = 0, livingHeadY = 0, livingHeadAngle = 0;
    var livingHair = 0, livingAhoge = 0, blinkStart = -1, blinkExpr = null;
    var blinkCount = 0, nextBlink = 3.6;
    var BLINK_GAPS = [3.6, 4.8, 3.25, 4.2, 3.9, 4.65];

    function resetLiving() {
      livingAmount = 0; livingTime = 0;
      livingHeadX = 0; livingHeadY = 0; livingHeadAngle = 0;
      livingHair = 0; livingAhoge = 0;
      blinkStart = -1; blinkExpr = null; blinkCount = 0; nextBlink = now + BLINK_GAPS[0];
    }
    function updateLiving(dt) {
      if (!livingEnabled) return;
      livingTime += Math.max(0, dt);
      // The thinking finger stays at the chin: keep that head motion tiny.
      var quiet = !action && !thinkEntry && now >= lingerUntil;
      var target = quiet ? (baseName === "think" ? 0.18 : 1) : 0;
      livingAmount += (target - livingAmount) * (1 - Math.exp(-Math.max(0, dt) * (quiet ? 3 : 24)));
      var p = livingTime * Math.PI * 2;
      livingHeadX = livingAmount * 0.9 * Math.sin(p / 7.1);
      livingHeadY = livingAmount * 1.5 * (Math.cos(p / 4.3) - 1);
      livingHeadAngle = livingAmount * (0.6 * Math.sin(p / 6.5) + 0.15 * Math.sin(p / 3.7));
      // The back-hair cut has no painted overlap for an extra relative rotation:
      // it follows the head and keeps the original motion-driven spring. The
      // separate ahoge can lag freely without exposing the cut seam.
      livingHair = 0;
      livingAhoge = livingAmount * (2.8 * Math.sin(p / 4.3 - 0.95) + 1.2 * Math.sin(p / 2.9 - 0.3));
      var canBlink = quiet && (expr === "open" || expr === "focus" || expr === "think");
      if (!canBlink) {
        blinkStart = -1; blinkExpr = null;
        if (nextBlink <= now + 0.35) nextBlink = now + BLINK_GAPS[blinkCount % BLINK_GAPS.length];
        return;
      }
      // Deterministic irregular intervals are independent of BPM and replayable.
      // Every fourth blink has one short follow-up, never a continuous eye flicker.
      while (now >= nextBlink) {
        blinkStart = nextBlink; blinkExpr = expr; blinkCount++;
        nextBlink += blinkCount % 5 === 4 ? 0.29 : BLINK_GAPS[blinkCount % BLINK_GAPS.length];
      }
    }
    function headPart() {
      var part = "head_" + expr;
      if (livingEnabled && blinkExpr === expr && blinkStart >= 0 && now - blinkStart < 0.115) {
        part += "_blink";
        if (!img[part]) throw new Error("Missing blink sprite: " + part);
      }
      return part;
    }
    function livingMatrix(n, m) {
      if (!livingEnabled || livingAmount < 1e-8 || !(/^head_/.test(n) || n === "hair_back" || n === "ahoge")) return m;
      var local = mul([1, 0, 0, 1, livingHeadX, livingHeadY], rotAt(livingHeadAngle, BONES.head.p));
      var delta = mul(mul(W.head, local), inverse(W.head));
      var moved = mul(delta, m);
      if (n === "ahoge") moved = mul(moved, rotAt(livingAhoge, BONES.ahoge.p));
      return moved;
    }

    function advanceNearView(dt, target) {
      nearViewTarget = target;
      // The first hit frame clenches the visible back-facing hand before it turns.
      if (nearViewFirstClench) { nearViewFirstClench = false; return; }
      // A dropped frame may compress time, but must still show a side-view frame.
      var step = Math.min(0.59, Math.max(0, dt) / NEAR_VIEW_SECONDS);
      if (nearView < target) nearView = Math.min(target, nearView + step);
      else if (nearView > target) nearView = Math.max(target, nearView - step);
    }
    function nearViewPart() {
      var part;
      if (nearView >= NEAR_BACK_MIN) part = hand === "think" ? "hand_near_think" : "hand_near_fist_back";
      else if (nearView > NEAR_PALM_MAX) part = "hand_near_fist_side";
      else part = hand === "think" ? "hand_near_fist" : "hand_near_" + hand;
      if (!img[part]) throw new Error("Missing near-hand view sprite: " + part);
      return part;
    }
    var W = {};   // 骨のワールド行列
    var batonSpin = 0, batonHeading = null, batonVelocity = 0, batonHandoff = false;

    function settleBaton(dt) {
      var m = W.baton, desired = Math.atan2(m[1], m[0]) / D2R;
      if (batonHeading == null || !dt) { batonHeading = desired; batonVelocity = 0; return; }
      var previous = batonHeading;
      desired = previous + wrap(desired - previous);
      if (batonHandoff) {
        // Preserve the last rendered WORLD heading and angular velocity when a
        // hit replaces a spin. The new arm pose may react immediately; the rod
        // settles continuously from its visible heading instead of combining
        // two unrelated pose/spin angle jumps on the first frame.
        var rate = 32, offset = previous - desired;
        var temp = (batonVelocity + rate * offset) * dt, decay = Math.exp(-rate * dt);
        batonHeading = desired + (offset + temp) * decay;
        batonVelocity = (batonVelocity - rate * temp) * decay;
        var grip = apply(m, BONES.baton.p);
        W.baton = mul(rotAt(batonHeading - desired, grip), m);
        if (Math.abs(batonHeading - desired) < .05 && Math.abs(batonVelocity) < 2) batonHandoff = false;
      } else {
        batonHeading = desired;
        batonVelocity = (desired - previous) / dt;
      }
    }

    function bonesFrom(p, dt) {
      constrain(p);
      var L = {}, k;
      for (k in BONES) L[k] = 0;
      var s = p.sq;
      // root：移動と縦伸縮（足元基準）
      var M = {};
      M.root = mul([1, 0, 0, 1, p.x, p.y], [2 - s, 0, 0, s, GROUND[0] * (1 - (2 - s)), GROUND[1] * (1 - s)]);
      L.shorts = p.pelvis; L.torso = p.torso; L.head = p.head - p.torso * 0.25;
      // 腕：絶対向き → 局所回転（SVG 正＝時計回り＝下向きの骨を後ろへ）
      function chain(names, dirs) {
        var acc = names[0] === "arm_near_upper" || names[0] === "arm_far_upper" ? p.torso : 0;
        for (var i = 0; i < names.length; i++) {
          var b = BONES[names[i]], want = (BONES[names[i]].bind - dirs[i]);
          L[names[i]] = want - acc; acc = want;
        }
      }
      chain(["arm_near_upper", "arm_near_lower", "hand_near"], [p.nU, p.nL, p.nH]);
      chain(["arm_far_upper", "arm_far_lower", "hand_far", "baton"], [p.fU, p.fL, p.fH, p.fB]);
      L.baton += batonSpin;
      L.sash_a = spring.sa - p.torso * 0.6; L.sash_b = spring.sb - p.torso * 0.6;
      L.ahoge = spring.ah; L.hair_back = spring.hb;
      // 先に脚以外を計算
      function world(n) {
        var b = BONES[n];
        if (n === "root") { W.root = M.root; return; }
        W[n] = mul(W[b.parent], rotAt(L[n], b.p));
      }
      ORDER_B.forEach(function (n) { if (!/^(leg|foot)/.test(n)) world(n); });
      // 脚：接地なら足首を元の位置に固定（IK）、跳躍なら膝を曲げて体についていく
      ["a", "b"].forEach(function (s2) {
        var th = "leg_" + s2 + "_thigh", sh = "leg_" + s2 + "_shin", ft = "foot_" + s2;
        var hip = BONES[th].p, ankBind = BONES[sh].tip;
        // A fading scalar must not act as a permanent airborne boolean. Only
        // actual body elevation lifts the feet; all ground poses plant them.
        var airborne = p.y < -0.05;
        var targetW = airborne ? apply(W.root, ankBind) : ankBind;
        if (airborne) targetW = [targetW[0], targetW[1] - p.tuck * 1.2];
        // Solve with unscaled bone lengths in pelvis-local coordinates. The
        // forward matrices then reapply the root scale exactly once.
        var target = apply(inverse(W.shorts), targetW);
        var l1 = len(th), l2 = len(sh);
        var knee = ik2(hip, target, l1, l2);
        var thDir = dirOf(hip, knee), shDir = dirOf(knee, target);
        L[th] = BONES[th].bind - thDir;
        L[sh] = (BONES[sh].bind - shDir) - (BONES[th].bind - thDir);
        L[ft] = -(BONES[sh].bind - shDir) - p.pelvis + (airborne ? -p.tuck * 0.5 : 0);
        W[th] = mul(W.shorts, rotAt(L[th], BONES[th].p));
        W[sh] = mul(W[th], rotAt(L[sh], BONES[sh].p));
        W[ft] = mul(W[sh], rotAt(L[ft], BONES[ft].p));
      });
      settleBaton(dt || 0);
    }

    function boneOfPart(n) { return /^head_/.test(n) ? "head" : /^hand_near_/.test(n) ? "hand_near" : n; }
    var FAR_FRONT = { baton: 1, hand_far: 1, arm_far_lower: 1 };
    function draw() {
      while (inner.firstChild) inner.removeChild(inner.firstChild);
      var order = R.order.slice();
      // 差し替え槽
      order = order.map(function (n) { return n === "head_open" ? headPart() : n === "hand_near_open" ? nearViewPart() : n; });
      if (front) {   // 振り上げ・突き出しでは遠い腕の前腕・手・棒を胴の前（頭の後ろ）へ
        order = order.filter(function (n) { return !FAR_FRONT[n]; });
        var i = order.indexOf("arm_far_upper");
        order.splice(i + 1, 0, "arm_far_lower", "baton", "hand_far");
      }
      for (var k = 0; k < order.length; k++) {
        var n = order[k], m = W[boneOfPart(n)], im = img[n];
        if (!m || !im) continue;
        m = livingMatrix(n, m);
        // Shape and viewpoint are independent. Keep the action shape observable
        // while the single visible bitmap turns through the radial side view.
        if (/^hand_near_/.test(n)) im.setAttribute("data-hand-shape", hand);
        im.setAttribute("transform", "matrix(" + m.map(function (v) { return v.toFixed(4); }).join(",") + ")");
        inner.appendChild(im);
      }
      var h = Math.max(0, -cur.y);
      shadow.setAttribute("rx", (70 - h * 0.06).toFixed(1));
      shadow.setAttribute("opacity", (0.3 - h * 0.0006).toFixed(3));
      var tip = tipLocal();
      glow.setAttribute("cx", tip.x.toFixed(1)); glow.setAttribute("cy", tip.y.toFixed(1));
      glow.setAttribute("opacity", (Math.max(0, Math.min(1, cur.glow)) * 0.9).toFixed(2));
    }
    function tipLocal() { var t = apply(W.baton, BONES.baton.tip); return { x: (t[0] - GROUND[0]) * RS, y: (t[1] - GROUND[1]) * RS }; }

    function setExpr(e) { expr = e; }
    function chooseDiscrete(p, w) {
      hand = p.hand; front = p.front;
      var e = forcedExpr || (now < lingerUntil ? lingerExpr : null) || EXPR_OF[baseName] || "open";
      expr = e;
    }

    function trigger(name, o) {
      blinkStart = -1; blinkExpr = null;
      nearViewFirstClench = /^hit(High|Mid|Low)$/.test(name) && nearView >= NEAR_BACK_MIN;
      thinkEntry = null;
      thinkHitReturn = null;
      o = o || {};
      var dur = { hitHigh: [0.11, 0.17], hitMid: [0.11, 0.17], hitLow: [0.11, 0.17], miss: [0.2, 0.24],
                  combo: [0.32, 0.2], clear: [0.64, 0.14], think: [9e9, 0.25], crouch: [0.08, 0.1], cheer: [9e9, 0.3], wave: [9e9, 0.3] }[name] || [0.15, 0.2];
      // The closed hand and rod move together; combo never launches an independent rod handoff.
      action = { name: name, t0: now, hold: o.hold != null ? o.hold : dur[0], out: dur[1] };
      forcedExpr = EXPR_OF[name];
      if (/^hit|combo|miss/.test(name)) {   // 1 フレーム目で 6 割
        var p = poseOf(name);
        for (var k in BASE) cur[k] += (p[k] - cur[k]) * 0.6;
        cur.hand = p.hand; cur.front = p.front;
      }
    }
    function release() { if (action) action.hold = now - action.t0; }

    function update(dt, beatPhase, energy) {
      now += dt; dtLast = Math.max(1e-4, dt);
      var b = beatPhase == null ? (now * 1.6) % 1 : beatPhase;
      energy = energy == null ? 1 : energy;
      var idle = poseOf(baseName);
      var dip = Math.pow(1 - b, 3);
      idle.y += 4 * dip * energy;
      idle.torso += 1 * dip * energy;
      idle.head += Math.sin(b * Math.PI * 2) * 1.2 * energy;
      idle.fU -= 2 * dip * energy; idle.nU -= 2 * dip * energy;
      var w = 0, pose = null;
      if (action) {
        var t = now - action.t0;
        if (t < action.hold) w = 1;
        else if (t < action.hold + action.out) { var u = (t - action.hold) / action.out; w = 1 - u * u * (3 - 2 * u); }
        else { if (forcedExpr) { lingerExpr = forcedExpr; lingerUntil = now + 0.12; } action = null; forcedExpr = null; }
        if (action) {
          pose = poseOf(action.name);
          if (action.name === "combo") {
            // One restrained rise-and-settle inside the existing 0.32 s hold.
            // The rod keeps its 24-degree relationship to the hand throughout the flourish.
            var flourish = Math.sin(Math.PI * Math.min(1, Math.max(0, t / 0.32)));
            pose.fL += 8 * flourish; pose.fH += 8 * flourish; pose.fB = pose.fH + 24;
          }
          if (action.name === "clear") {
            // One small hop, then a soft landing. Closing can stay on screen
            // for seconds without leaving the character suspended in mid-air.
            if (t < .12) { pose.y = 8 * Math.pow(Math.sin(Math.PI * t / .12), 2); pose.lift = 0; pose.tuck = 0; }
            else if (t < .48) { var uJump = (t - .12) / .36, jump = 4 * uJump * (1 - uJump); pose.y = -42 * jump; pose.lift = jump; pose.tuck = 4 * jump; }
            else { pose.y = 5 * Math.sin(Math.PI * Math.min(1, (t - .48) / .16)); pose.lift = 0; pose.tuck = 0; }
          }
        }
      }
      for (var k in BASE) tgt[k] = pose ? idle[k] + (pose[k] - idle[k]) * w : idle[k];
      if (thinkEntry && !action) {
        var uEntry = Math.min(1, Math.max(0, (now - thinkEntry.t0) / THINK_ENTRY));
        thinkEntryE = uEntry * uEntry * (3 - 2 * uEntry);
        for (k in BASE) cur[k] = thinkEntry.from[k] + (tgt[k] - thinkEntry.from[k]) * thinkEntryE;
      } else {
        var a = 1 - Math.exp(-dt * 38);
        for (k in BASE) cur[k] += (tgt[k] - cur[k]) * a;
      }
      // No independent rotation inside a closed gripping hand.
      batonSpin = 0;
      // Select the view from the same pose as the semantic hand, including active overrides.
      var selectedPoseName = pose && w > 0.35 ? action.name : baseName;
      chooseDiscrete(pose && w > 0.35 ? pose : idle);
      if (thinkEntry) {
        if (thinkEntryE < THINK_HAND_AT) hand = thinkEntry.hand;
        if (thinkEntryE >= 1) thinkEntry = null;
      }
      // Only a hit returning into a think base delays its near-hand bitmap.
      var nearViewReturning = false;
      if (baseName !== "think") thinkHitReturn = null;
      else if (action && /^hit(High|Mid|Low)$/.test(action.name)) thinkHitReturn = poseOf(action.name);
      if (thinkHitReturn && hand === "think") {
        var returnKeys = ["nU", "nL", "nH"], remaining = 0;
        for (var ri = 0; ri < returnKeys.length; ri++) {
          var rk = returnKeys[ri];
          remaining = Math.max(remaining, Math.abs(cur[rk] - idle[rk]) / Math.max(1, Math.abs(thinkHitReturn[rk] - idle[rk])));
        }
        // Turn back only after the fist has returned near the chest/chin.
        nearViewReturning = remaining <= 0.35;
        // The arm has completed at least 95% of its return in each direction parameter.
        // This is a visual trial threshold, not a universal anatomy constraint.
        if (remaining > 0.05) hand = thinkHitReturn.hand;
        else thinkHitReturn = null;
      }
      var viewTarget = selectedPoseName === "cheer" || hand === "think" || nearViewReturning ? 1 : 0;
      if (thinkEntry) viewTarget = thinkEntryE > 0.5 ? 1 : 0;
      advanceNearView(dt, viewTarget);
      // 二次運動
      var vy = (cur.y - lastY) / dtLast; lastY = cur.y;
      var goals = { sa: -cur.torso * 0.8 + vy * 0.012, sb: -cur.torso * 0.9 + vy * 0.016, ah: -cur.head * 0.8 + vy * 0.02, hb: vy * 0.006 };
      for (k in goals) {
        var gk = Math.max(-35, Math.min(35, goals[k]));
        var stiff = k === "ah" ? 260 : k === "hb" ? 300 : 110, damp = k === "ah" ? 12 : k === "hb" ? 18 : 9;
        sv[k] += ((gk - spring[k]) * stiff - sv[k] * damp) * dt;
        spring[k] += sv[k] * dt;
      }
      updateLiving(dt);
      bonesFrom(cur, dt); draw();
    }

    function setStatic(name, e) {
      thinkEntry = null;
      thinkHitReturn = null;
      action = null; forcedExpr = null; lingerExpr = null; lingerUntil = -1;
      batonSpin = 0; batonHeading = null; batonVelocity = 0; batonHandoff = false;
      if (POSES[name] && !/^hit|miss|combo|crouch/.test(name)) baseName = name;
      cur = poseOf(name); tgt = poseOf(name);
      for (var k in spring) { spring[k] = 0; sv[k] = 0; }
      hand = cur.hand; front = cur.front; expr = e || EXPR_OF[name] || "open";
      nearView = nearViewTarget = name === "cheer" || hand === "think" ? 1 : 0;
      nearViewFirstClench = false;
      resetLiving();
      bonesFrom(cur); draw();
    }
    // 同じ base の再指定は何もしない（学習中のスナップショット更新で過渡を再開しない）。
    // 緩入は「動作なし・idle から think」だけ。wave→think など他の経路は従来どおり（舞台では場面切替で setStatic を使う）。
    function setBase(name) {
      if (name === baseName) return;
      blinkStart = -1; blinkExpr = null;
      nearViewFirstClench = false;
      thinkEntry = null;
      thinkHitReturn = null;
      if (name === "think" && baseName === "idle" && !action) {
        var from = {};
        for (var k in BASE) from[k] = cur[k];
        thinkEntry = { t0: now, from: from, hand: hand };
        thinkEntryE = 0;
      }
      baseName = name;
    }

    setStatic("idle");
    return { root: root, update: update, trigger: trigger, release: release, setStatic: setStatic, setExpr: setExpr, setBase: setBase,
             batonTip: tipLocal, poses: POSES, _world: function () { return W; },
             _living: function () { return { enabled: livingEnabled, amount: livingAmount,
               head: [livingHeadX, livingHeadY, livingHeadAngle], hair: livingHair, ahoge: livingAhoge,
               blink: /_blink$/.test(headPart()), headPart: headPart(), blinkCount: blinkCount }; } };
  }

  global.TQSpriteRig = { create: create, POSES: POSES, BONES: BONES, RS: RS };
})(window);
