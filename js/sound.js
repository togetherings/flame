/* Sound made with Web Audio, with no sound files: piano notes and metronome clicks.
   Browsers only start sound after a tap or a key, so FlameSound.start() is called from one.

   Timing: every click is put on the sound card's own clock (AudioContext.currentTime) ahead of time, so
   it never drifts, and FlameSound.toPageTime() gives the moment it is heard on the page's clock
   (performance.now(), the clock taps are measured with: event.timeStamp). */
(function (root) {
  "use strict";
  var ctx = null, out = null;

  function start() {
    if (!ctx) {
      var Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function frequency(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /** Plays a MIDI note now (or at `when`, on the sound clock), sounding for `seconds` (0.8 if not given), so a
      long note sounds long. */
  function note(midi, seconds, when) {
    if (!start()) return;
    var t = when === undefined ? ctx.currentTime : when, len = seconds || 0.8;
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = frequency(midi);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
    var settle = Math.min(0.3, len * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.25, t + settle);
    gain.gain.setValueAtTime(0.25, t + Math.max(settle, len - 0.06));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + len + 0.05);
  }

  /** Starts a note now and keeps it sounding until the function it gives back is called (a key held down). */
  function hold(midi) {
    if (!start()) return function () {};
    var t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain(), done = false;
    osc.type = "triangle";
    osc.frequency.value = frequency(midi);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.3);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    return function () {
      if (done) return;
      done = true;
      var now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.stop(now + 0.1);
    };
  }

  /** A metronome click at `when` on the sound clock; a higher one on the first beat of a bar. */
  function click(when, first) {
    if (!start()) return;
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = first ? 1760 : 1320;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.5, when + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(when);
    osc.stop(when + 0.06);
  }

  /** The sound clock now, in seconds (0 before sound has started). */
  function now() { return ctx ? ctx.currentTime : 0; }

  /** When a sound put at `when` on the sound clock is heard, on the page's clock (ms). */
  function toPageTime(when) {
    var latency = ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0;
    return performance.now() + (when - now() + latency) * 1000;
  }

  root.FlameSound = { start: start, note: note, hold: hold, click: click, now: now, toPageTime: toPageTime };
})(this);
