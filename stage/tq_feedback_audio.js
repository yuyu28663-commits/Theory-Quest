/* M34: pre-rendered percussion. No transport, MIDI, scoring or music clock. */
(function (root) {
  "use strict";
  var profiles = {
    correct:   { duration: .065, low: 1050, high: 4700, level: .13, seed: 17, body: 1760, edge: .52 },
    great:     { duration: .056, low: 800,  high: 3400, level: .117, seed: 17, body: 1410, edge: .38 },
    good:      { duration: .047, low: 570,  high: 2400, level: .102, seed: 17, body: 1040, edge: .25 },
    milestone: { duration: .1,   low: 750,  high: 4200, level: .155, seed: 61, body: 815, edge: .42, shine: true },
    wrong:     { duration: .09,  low: 180,  high: 1150, level: .11, seed: 29 },
    miss:      { duration: .04,  low: 420,  high: 1500, level: .065, seed: 43 }
  };
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function makeBuffer(ctx, p) {
    var b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * p.duration), ctx.sampleRate), d = b.getChannelData(0);
    var lo = 0, hi = 0, seed = p.seed, peak = 0;
    var al = 1 - Math.exp(-2 * Math.PI * p.low / ctx.sampleRate), ah = 1 - Math.exp(-2 * Math.PI * p.high / ctx.sampleRate);
    for (var i = 0; i < d.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var n = seed / 2147483648 - 1, t = i / ctx.sampleRate;
      lo += al * (n - lo); hi += ah * (n - hi);
      var envelope = Math.min(1, t / .0012) * Math.exp(-6 * t / p.duration) * Math.min(1, (p.duration - t) / .008);
      // A very short, downward bending wooden knock with inharmonic modes.
      // The fifth hit gets a brighter decay in the SAME buffer, no second attack.
      var sample = hi - lo;
      if (p.body) {
        var phase = 2 * Math.PI * p.body * (t + .00085 * (1 - Math.exp(-t / .003)));
        sample = sample * p.edge + .44 * Math.sin(phase) * Math.exp(-t / .012)
          + .23 * Math.sin(phase * 1.71) * Math.exp(-t / .008);
        if (p.shine) sample += .21 * (1 - Math.exp(-t / .005)) *
          (Math.sin(phase * 3.42) + .62 * Math.sin(phase * 4.83));
      }
      d[i] = sample * envelope; peak = Math.max(peak, Math.abs(d[i]));
    }
    for (var j = 0; j < d.length; j++) d[j] *= p.level / peak;
    return b;
  }
  // The same graph renders in AudioContext and OfflineAudioContext. Scheduling
  // is explicit; the browser-facing engine below owns gesture/state policy.
  function createGraph(ctx, destination) {
    var sum = ctx.createGain(), limit = ctx.createWaveShaper(), level = ctx.createGain(), output = ctx.createGain();
    var curve = new Float32Array(4097);
    for (var i = 0; i < curve.length; i++) { var x = i * 2 / (curve.length - 1) - 1; curve[i] = .32 * Math.tanh(x / .32); }
    limit.curve = curve; level.gain.value = .75;
    sum.connect(limit); limit.connect(level); level.connect(output); output.connect(destination || ctx.destination);
    var buffers = {}, voices = [], played = 0, stolen = 0, cancelled = 0, muted = false, volume = .75;
    Object.keys(profiles).forEach(function (k) { buffers[k] = makeBuffer(ctx, profiles[k]); });
    function retire(v, at, fade) {
      if (v.end <= at) return;
      v.cancelled = true;
      if (fade && v.at < at) {
        v.gain.gain.cancelScheduledValues(at); v.gain.gain.setValueAtTime(1, at); v.gain.gain.linearRampToValueAtTime(0, at + .004);
        v.source.stop(at + .005); v.end = at + .005;
      } else { v.source.stop(at); v.end = at; }
    }
    function cancel(at) {
      at = at == null ? ctx.currentTime : at;
      voices.forEach(function (v) { if (!v.cancelled && v.end > at) { retire(v, at, !muted); cancelled++; } });
    }
    function play(kind, at) {
      if (!profiles[kind]) throw new Error("Unknown feedback kind: " + kind);
      if (muted || volume === 0) return false;
      at = Math.max(ctx.currentTime, at == null ? ctx.currentTime : at);
      voices = voices.filter(function (v) { return v.end > ctx.currentTime; });
      var overlap = voices.filter(function (v) { return !v.cancelled && v.at <= at && v.end > at; });
      if (overlap.length >= 4) { retire(overlap[0], at, false); stolen++; }
      var source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffers[kind]; source.connect(gain); gain.connect(sum);
      var v = { source: source, gain: gain, at: at, end: at + source.buffer.duration, kind: kind };
      voices.push(v); played++;
      source.onended = function () { source.disconnect(); gain.disconnect(); voices = voices.filter(function (a) { return a !== v; }); };
      source.start(at); source.stop(v.end);
      return { at: at, end: v.end, kind: kind };
    }
    return {
      output: output, play: play, cancel: cancel,
      setMuted: function (value) { muted = !!value; output.gain.cancelScheduledValues(ctx.currentTime); output.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime); if (muted) cancel(); },
      // A finite endpoint is required: Chromium can leave setTargetAtTime's
      // asymptotic value stale while this source-less branch is idle. The first
      // cue after a long pause must use the requested gain, not the old one.
      setVolume: function (value) { if (!Number.isFinite(+value)) throw new Error("Invalid feedback volume"); volume = clamp(+value, 0, 1); var at = ctx.currentTime, from = level.gain.value; level.gain.cancelScheduledValues(at); level.gain.setValueAtTime(from, at); level.gain.linearRampToValueAtTime(volume, at + .008); if (!volume) cancel(); },
      report: function () { return { active: voices.filter(function (v) { return !v.cancelled && v.end > ctx.currentTime; }).length, played: played, stolen: stolen, cancelled: cancelled, muted: muted, volume: volume, peakCeiling: .32 * volume }; }
    };
  }
  function create(options) {
    options = options || {};
    var ctx = null, graph = null, muted = false, volume = .75, visible = true, error = "", disposed = false, phase = "title", observation = null;
    var plays = 0, dropped = 0, last = null, lastCancel = "", events = [], pending = null;
    function report() { return { state: disposed ? "closed" : error ? "error" : !ctx ? "locked" : ctx.state, muted: muted, volume: volume, visible: visible, error: error, plays: plays, dropped: dropped, last: last, lastCancel: lastCancel, events: events.slice(), graph: graph ? graph.report() : null, baseLatency: ctx ? ctx.baseLatency || 0 : null, outputLatency: ctx ? ctx.outputLatency || 0 : null }; }
    function notify() { if (options.onStatus) options.onStatus(report()); }
    function fail(e) { error = (e.name || "AudioError") + ": " + (e.message || String(e)); notify(); return false; }
    function cancel(reason) { if (graph) graph.cancel(); lastCancel = reason; }
    function unlock(event) {
      if (disposed || !event || !event.isTrusted) return Promise.resolve(false);
      if (pending) return pending;
      try {
        if (!ctx) {
          var Constructor = root.AudioContext || root.webkitAudioContext;
          if (!Constructor) throw new Error("Web Audio API is unavailable");
          ctx = new Constructor({ latencyHint: "interactive" }); graph = createGraph(ctx);
          graph.setMuted(muted); graph.setVolume(volume);
          ctx.onstatechange = function () { if (ctx.state !== "running") cancel("audio-" + ctx.state); notify(); };
        }
        if (ctx.state === "running") { error = ""; notify(); return Promise.resolve(true); }
        pending = ctx.resume().then(function () { pending = null; error = ""; notify(); return ctx.state === "running"; }, function (e) { pending = null; return fail(e); });
        return pending;
      } catch (e) { return Promise.resolve(fail(e)); }
    }
    return {
      get context() { return ctx; }, get output() { return graph ? graph.output : null; },
      unlock: unlock, report: report, cancel: cancel,
      setVisible: function (value) { visible = !!value; if (!visible) cancel("hidden"); },
      setMuted: function (value) { muted = !!value; if (graph) graph.setMuted(muted); if (muted) lastCancel = "mute"; notify(); },
      setVolume: function (value) { if (!Number.isFinite(+value)) throw new Error("Invalid feedback volume"); volume = clamp(+value, 0, 1); if (graph) graph.setVolume(volume); notify(); },
      phase: function (value) { cancel("phase-" + value); phase = value; observation = null; },
      observe: function (sample) {
        var rhythmic = phase === "challenge" || phase === "ready" || phase === "closing";
        if (rhythmic && observation) {
          var expected = observation.beat + (observation.running ? (sample.time - observation.time) * observation.tempo / 60 : 0);
          if (observation.running && !sample.running) cancel("transport-stop");
          else if (sample.running && observation.running && Math.abs(sample.beat - expected) > .45) cancel("transport-seek");
        }
        observation = sample;
      },
      play: function (kind, running) {
        if (disposed || !visible || muted || !volume || !ctx || ctx.state !== "running" || (phase === "challenge" && running === false)) { dropped++; return false; }
        try {
          var event = graph.play(kind, ctx.currentTime + .002);
          if (!event) { dropped++; return false; }
          plays++; last = event; events.push(event); if (events.length > 64) events.shift(); return event;
        } catch (e) { return fail(e); }
      },
      dispose: function () { if (disposed) return; cancel("pagehide"); disposed = true; if (ctx && ctx.state !== "closed") ctx.close().catch(fail); notify(); }
    };
  }
  root.TQFeedbackAudio = { create: create, createGraph: createGraph, profiles: profiles };
})(typeof window === "object" ? window : globalThis);
