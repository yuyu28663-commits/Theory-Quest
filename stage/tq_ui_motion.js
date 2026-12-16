/* M35: presentation only. Core state, input acceptance and character motion
   never wait for these short, interruptible animations. */
(function (global) {
  "use strict";
  var preference = matchMedia("(prefers-reduced-motion: reduce)");
  var running = new Map(), phase = null, resultStart = null, pressed = null;
  var ease = "cubic-bezier(.22,.8,.28,1)";
  function sample(el) {
    var style = getComputedStyle(el);
    return { transform: style.transform, opacity: style.opacity };
  }
  function stop(el) {
    var record = running.get(el);
    if (!record) return;
    running.delete(el); record.animation.onfinish = null; record.animation.cancel();
  }
  function cancel(kind) {
    running.forEach(function (record, el) { if (!kind || record.kind === kind) stop(el); });
  }
  function play(el, frames, duration, kind, elapsed, timelineStart) {
    stop(el);
    if (preference.matches || document.hidden || elapsed >= duration) return;
    var animation = el.animate(frames, { duration: duration, easing: frames[0].easing ? "linear" : ease, fill: "both" });
    running.set(el, { animation: animation, kind: kind });
    if (timelineStart !== undefined) animation.startTime = timelineStart;
    else if (elapsed) animation.currentTime = elapsed;
    animation.onfinish = function () { if (running.get(el) && running.get(el).animation === animation) stop(el); };
  }
  function settle(el, from, kind) {
    stop(el);
    var to = sample(el);
    if (from.transform !== to.transform || from.opacity !== to.opacity) play(el, [from, to], 160, kind);
  }
  // Per-segment easing preserves the time of the peak, even on a short tap.
  function nudge(el, peak, duration, kind, rebound) {
    var from = sample(el);
    from.easing = "cubic-bezier(.23,.7,.36,1)";
    var frames = [from, { transform: peak, opacity: 1, offset: .34, easing: "ease-in-out" }];
    if (rebound) frames.push({ transform: rebound, opacity: 1, offset: .72, easing: ease });
    frames.push({ transform: "none", opacity: 1 });
    play(el, frames, duration, kind);
  }
  function clearPress() {
    if (pressed) pressed.el.classList.remove("ui-pressed");
    pressed = null;
  }
  function control(target) {
    return target && target.closest ? target.closest("button,summary") : null;
  }
  function press(el, source, id) {
    clearPress();
    if (!el || el.disabled) return;
    pressed = { el: el, source: source, id: id, bounds: el.getBoundingClientRect() };
    el.classList.add("ui-pressed");
  }
  global.addEventListener("pointerdown", function (event) {
    if (event.button === 0) press(control(event.target), "pointer", event.pointerId);
  }, true);
  global.addEventListener("pointermove", function (event) {
    if (!pressed || pressed.source !== "pointer" || pressed.id !== event.pointerId) return;
    var b = pressed.bounds, inside = event.clientX >= b.left && event.clientX <= b.right && event.clientY >= b.top && event.clientY <= b.bottom;
    pressed.el.classList.toggle("ui-pressed", inside);
  }, true);
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (type) {
    global.addEventListener(type, function (event) { if (pressed && pressed.source === "pointer" && pressed.id === event.pointerId) clearPress(); }, true);
  });
  global.addEventListener("keydown", function (event) {
    if (!event.repeat && (event.key === " " || event.key === "Enter")) press(control(event.target), "key", event.key);
    if (event.key === "Escape") clearPress();
  }, true);
  global.addEventListener("keyup", function (event) { if (pressed && pressed.source === "key" && pressed.id === event.key) clearPress(); }, true);
  // Pointerdown on B precedes focusout on A. Only B losing focus cancels B.
  global.addEventListener("focusout", function (event) {
    if (pressed && pressed.el === event.target) clearPress();
  }, true);
  global.addEventListener("blur", clearPress);
  global.addEventListener("visibilitychange", function () { if (document.hidden) { clearPress(); cancel(); resultStart = null; } });
  preference.addEventListener("change", function () {
    if (preference.matches) { cancel(); resultStart = null; }
  });
  function changePhase(value) {
    if (phase === value) return;
    phase = value; clearPress();
    if (value !== "result") { cancel("result"); resultStart = null; }
  }
  function result(enter) {
    if (enter) resultStart = preference.matches || document.hidden ? null : document.timeline.currentTime;
    cancel("result");
    if (resultStart == null) return;
    var elapsed = document.timeline.currentTime - resultStart;
    var box = document.getElementById("result");
    // Numbers and actions are already final and opaque before this is called.
    // Re-rendering a snapshot/naming preference resumes the same timeline.
    box.querySelectorAll(".hd,.sc").forEach(function (el, i) {
      var start = i === 0 ? "translateY(5px)" : "translateY(10px)";
      play(el, [
        { transform: start, easing: "linear" },
        { transform: start, offset: i * .1, easing: ease },
        { transform: "none" }
      ], 300, "result", elapsed, resultStart);
    });
    box.querySelectorAll(".barFill").forEach(function (el) {
      if (el.style.display !== "none") play(el, [{ transform: "scaleY(.12)" }, { transform: "scaleY(1)" }], 420, "result", elapsed, resultStart);
    });
    box.querySelectorAll(".rank").forEach(function (el, i) {
      if (el.style.display === "none" || el.textContent === "—") return;
      var beat = .24 + .12 * i;
      play(el, [
        { transform: "scale(.79) rotate(-9deg)", easing: "linear" },
        { transform: "scale(.79) rotate(-9deg)", offset: beat, easing: ease },
        { transform: "scale(1.09) rotate(2deg)", offset: beat + .27, easing: "ease-in-out" },
        { transform: "none" }
      ], 410, "result", elapsed, resultStart);
    });
  }
  global.TQUIMotion = { sample: sample, settle: settle, nudge: nudge, cancel: cancel, phase: changePhase, result: result };
})(window);
