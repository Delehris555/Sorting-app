/* Chiptune engine for Santa's Helper (Web Audio, no sound files).
   Voices: pulse waves (25% / 50% duty), triangle bass, noise drums.
   Everything is wrapped so a sound problem can never break the game. */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, noiseBuf = null, waves = {};
  var muted = false, timer = 0, sched = null, current = null, userPaused = false;
  var reverbIn = null;
  // COZY: softer, warmer songs (mellow square only, low-pass filter, soft attack and release,
  // a gentle chorus, a touch of reverb and quieter drums). Set to false for the original bright sound.
  var COZY = true;
  try { muted = localStorage.getItem('santasHelperMuted') === '1'; } catch (e) { /* ignore */ }

  var NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function midiOf(tok) {
    var m = /^([a-g])(#|b)?(-?\d)$/.exec(tok);
    if (!m) return null;
    return 12 * (parseInt(m[3], 10) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function pulseWave(duty) {
    var N = 40, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (var n = 1; n <= N; n++) {
      re[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
      im[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
    }
    return ctx.createPeriodicWave(re, im);
  }

  function ensure() {
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      waves.p25 = pulseWave(0.25);
      waves.p50 = pulseWave(0.5);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // a small, warm "room": a decaying-noise impulse response
      try {
        var len = Math.floor(ctx.sampleRate * 2.4), imp = ctx.createBuffer(2, len, ctx.sampleRate);
        for (var ch = 0; ch < 2; ch++) {
          var id = imp.getChannelData(ch);
          for (var j = 0; j < len; j++) id[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / len, 2.6);
        }
        var conv = ctx.createConvolver(), wet = ctx.createGain();
        conv.buffer = imp; wet.gain.value = 0.5;
        reverbIn = ctx.createGain(); reverbIn.gain.value = 0.6;
        reverbIn.connect(conv); conv.connect(wet); wet.connect(master);
      } catch (e) { reverbIn = null; }
    }
    if (ctx.state === 'suspended' && !userPaused && !document.hidden) ctx.resume();
    return true;
  }

  function tone(kind, freq, t, dur, vol, dest, slideTo, env) {
    var o = ctx.createOscillator();
    if (kind === 'tri') o.type = 'triangle';
    else if (waves[kind]) o.setPeriodicWave(waves[kind]);
    else o.type = 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, t + dur);
    var g = ctx.createGain();
    var att = env && env.a ? env.a : 0.008, rel = env && env.rel != null ? env.rel : Math.min(0.06, dur * 0.3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.setValueAtTime(vol, Math.max(t + att, t + dur - rel));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(t, dur, vol, type, freq, dest) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  /* ---------- songs ---------- */
  function findSong(id) {
    var list = window.SantasSongs || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function build(song) {
    var beats = song.beats || 4, tr = song.transpose || 0, t = 0, ev = [];
    String(song.mel || '').replace(/\|/g, ' ').trim().split(/\s+/).forEach(function (tok) {
      if (!tok) return;
      var p = tok.split(':'), d = p[1] ? parseFloat(p[1]) : 1;
      if (p[0] !== 'r') {
        var m = midiOf(p[0]);
        if (m != null) ev.push({ t: t, d: d, v: 'mel', f: hz(m + tr) });
      }
      t += d;
    });
    var pk = song.pickup || 0;                                   // lead-in beats before the first full bar
    var len = pk + Math.max(beats, Math.ceil((t - pk) / beats - 1e-6) * beats);

    var chords = String(song.bass || '').replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean).map(function (tok) {
      var p = tok.split(':'), minor = /m$/.test(p[0]);          // "a2m" = A minor chord
      return { m: midiOf(p[0].replace(/m$/, '')), minor: minor, d: p[1] ? parseFloat(p[1]) : beats };
    }).filter(function (c) { return c.m != null; });
    if (chords.length) {
      var bt = pk, ci = 0;
      while (bt < len - 1e-6) {
        var c = chords[ci % chords.length];
        for (var k = 0; k < c.d && bt + k < len; k++) {
          ev.push({ t: bt + k, d: 0.9, v: 'bass', f: hz(c.m + tr + (k % 2 ? 7 : 0)) });
          if (song.arp !== false) {                              // 16-bit layering: a soft broken chord on the off-beats
            var tones = [12, c.minor ? 15 : 16, 19, c.minor ? 15 : 16];
            for (var h = 0; h < 2; h++) {
              ev.push({ t: bt + k + h * 0.5, d: 0.5, v: 'arp', f: hz(c.m + tr + tones[(k * 2 + h) % 4] + 12) });
            }
          }
        }
        bt += c.d; ci++;
      }
    }
    if (song.perc) {
      for (var b = 0; b < len; b++) {
        ev.push({ t: b, d: 0.1, v: (b % beats) % 2 === 0 ? 'kick' : 'hat' });
        ev.push({ t: b + 0.5, d: 0.04, v: 'hat' });
      }
    }
    ev.sort(function (a, b2) { return a.t - b2.t; });
    return { events: ev, len: len, spb: 60 / (song.bpm || 110) };
  }

  // A converted MIDI file (see tools/convert.ps1): note times are already in seconds (spb = 1)
  function buildMidi(m) {
    var ev = m.notes.map(function (n) { return { t: n[0] / 100, d: n[2] / 100, v: 'm', p: n[1], vel: n[3], k: n[4] }; });
    return { events: ev, len: m.len + 0.6, spb: 1 };
  }

  function midiVoice(e, when, s) {
    var vel = (e.vel || 90) / 127;
    if (e.k >= 2) {                                    // drums
      if (e.k === 2) noise(when, 0.14, 0.2 * vel, 'lowpass', 120, s.bus);
      else if (e.k === 5) noise(when, 0.12, 0.12 * vel, 'lowpass', 260, s.bus);
      else if (e.k === 3) noise(when, 0.1, 0.1 * vel, 'bandpass', 1800, s.bus);
      else noise(when, 0.04, 0.035 * vel, 'highpass', 6000, s.bus);
      return;
    }
    var f = hz(e.p), d = Math.max(0.06, e.d);
    if (e.p < 50) {                                    // low notes: a clean triangle bass
      tone('tri', f, when, d, 0.2 * vel + 0.04, s.bus, null, { a: 0.012, rel: Math.min(0.15, d * 0.5) });
    } else {                                           // mid voices: mellow square; high voices: thin pulse
      tone(e.k === 1 ? 'p25' : 'p50', f, when, d, 0.06 + 0.07 * vel, s.bus, null, { a: 0.015, rel: Math.min(0.25, d * 0.6) });
    }
  }

  function voice(e, when, s) {
    var spb = s.b.spb;
    if (e.v === 'm') { midiVoice(e, when, s); return; }
    if (e.v === 'mel') {
      var d = Math.max(0.08, e.d * spb * (COZY ? 0.97 : 0.92));
      var env = COZY ? { a: 0.03, rel: Math.min(0.28, d * 0.6) } : null;       // soft attack, gentle fade
      tone(s.wave, e.f, when, d, COZY ? 0.15 : 0.2, s.bus, null, env);
      if (COZY) tone('p50', e.f * 1.004, when, d, 0.07, s.bus, null, env);        // slightly detuned twin: chorus
    } else if (e.v === 'bass') {
      tone('tri', e.f, when, e.d * spb, COZY ? 0.3 : 0.32, s.bus, null, COZY ? { a: 0.02, rel: 0.12 } : null);
    } else if (e.v === 'arp') {
      tone('p25', e.f, when, Math.max(0.08, e.d * spb * 0.8), 0.04, s.bus, null, { a: 0.01, rel: 0.1 });
    } else if (e.v === 'kick') {
      if (COZY) noise(when, 0.14, 0.14, 'lowpass', 110, s.bus); else noise(when, 0.12, 0.3, 'lowpass', 180, s.bus);
    } else if (COZY) noise(when, 0.05, 0.025, 'highpass', 5000, s.bus);
    else noise(when, 0.04, 0.07, 'highpass', 7000, s.bus);
  }

  /* ---------- large bell (level 1 ambience) ---------- */
  // One partial of a bell: a sine with a soft attack and a long exponential ring-out.
  function ping(freq, t, dur, vol, dest) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  // A big tower bell: deep "hum" and strike tone, a minor-third "tierce" (what makes a bell sound
  // like a bell), and higher partials that die away faster, plus a short clapper thud.
  var BELL_BASE = 196;                               // G3
  var BELL_PARTIALS = [                              // [ratio to the strike tone, loudness, ring time (s)]
    [0.5, 0.55, 5.5], [1.0, 1.0, 4.5], [1.2, 0.6, 3.6], [1.5, 0.4, 3.2],
    [2.0, 0.5, 2.6], [2.5, 0.25, 1.8], [3.0, 0.16, 1.3], [4.2, 0.1, 0.9]
  ];
  var BELL_EVERY = 2;                                // seconds between strikes
  function bellStrike(t, dest) {
    BELL_PARTIALS.forEach(function (p) {
      ping(BELL_BASE * p[0], t, p[2], 0.13 * p[1], dest);
    });
    ping(BELL_BASE * 1.003, t, 3.8, 0.07, dest);     // slightly detuned twin: the slow "wobble" of a big bell
    noise(t, 0.09, 0.22, 'lowpass', 1400, dest);     // clapper
  }

  function tickBells() {
    var s = sched, now = ctx.currentTime;
    while (s.next < now + 0.35) {
      bellStrike(s.next, s.bus);
      s.next += BELL_EVERY;
    }
  }

  function bells() {
    if (!ensure()) return;
    stop(0.1);
    var bus = ctx.createGain();
    bus.connect(master);
    sched = { bus: bus, bells: true, next: ctx.currentTime + 0.1, n: 0 };
    current = { id: 'bells', title: 'Bell' };
    timer = setInterval(function () { try { tick(); } catch (e) { /* ignore */ } }, 60);
    tick();
  }

  function tick() {
    if (sched && sched.bells && ctx) { tickBells(); return; }
    if (!sched || !ctx || !sched.b.events.length) return;
    var s = sched, now = ctx.currentTime;
    for (var guard = 0; guard < 200; guard++) {
      var e = s.b.events[s.idx], when = s.start + e.t * s.b.spb;
      if (when > now + 0.35) break;
      if (when >= now - 0.05) voice(e, when, s);
      s.idx++;
      if (s.idx >= s.b.events.length) { s.idx = 0; s.start += s.b.len * s.b.spb; }
    }
  }

  function stop(fade) {
    if (timer) { clearInterval(timer); timer = 0; }
    if (sched && ctx) {
      var bus = sched.bus, lpf = sched.lp, f = fade == null ? 0.2 : fade, now = ctx.currentTime;
      try {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(bus.gain.value, now);
        bus.gain.linearRampToValueAtTime(0, now + f);
      } catch (e) { /* ignore */ }
      setTimeout(function () {
        try { bus.disconnect(); } catch (e) { /* ignore */ }
        try { if (lpf) lpf.disconnect(); } catch (e) { /* ignore */ }
      }, (f + 0.5) * 1000);
    }
    sched = null; current = null;
  }

  function play(id) {
    if (!ensure()) return;
    var song = findSong(id);
    var mid = window.SantasMidi && window.SantasMidi[id];      // a converted MIDI file, if there is one for this song
    stop(0.1);
    if (!song && !mid) return;
    if (!song) song = { id: id, title: id };
    var bus = ctx.createGain(), lp = null, head = bus;
    if (mid) {                                         // several voices at once: keep them from clipping
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
      bus.connect(comp); head = comp;
    }
    if (COZY) {                                       // warm it up: roll off the harsh upper harmonics, add a little room
      lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mid ? 3200 : 2200; lp.Q.value = 0.5;
      head.connect(lp); lp.connect(master);
      if (reverbIn) lp.connect(reverbIn);
    } else head.connect(master);
    sched = { bus: bus, lp: lp, b: mid ? buildMidi(mid) : build(song), idx: 0, start: ctx.currentTime + 0.08,
      wave: (!COZY && (song.duty || 0.5) <= 0.3) ? 'p25' : 'p50' };
    current = song;
    timer = setInterval(function () { try { tick(); } catch (e) { /* ignore */ } }, 60);
    tick();
  }

  /* ---------- sound effects ---------- */
  function seq(notes, kind, vol, dest, t0) {
    notes.forEach(function (n) { tone(kind, hz(n[0]), t0 + n[1], n[2], vol, dest); });
  }

  function sfx(name) {
    if (!ensure()) return;
    var t = ctx.currentTime + 0.01, d = master;
    if (name === 'jump') tone('p50', 330, t, 0.12, 0.16, d, 660);
    else if (name === 'jump2') tone('p50', 440, t, 0.12, 0.16, d, 990);
    else if (name === 'collect') seq([[88, 0, 0.07], [95, 0.07, 0.14]], 'p25', 0.18, d, t);
    else if (name === 'hit') { tone('p50', 330, t, 0.28, 0.2, d, 110); noise(t, 0.12, 0.12, 'lowpass', 600, d); }
    else if (name === 'die') { tone('p50', 440, t, 0.5, 0.2, d, 90); noise(t, 0.35, 0.15, 'lowpass', 700, d); }
    else if (name === 'sparkle') seq([[84, 0, 0.09], [88, 0.06, 0.09], [91, 0.12, 0.09], [96, 0.18, 0.3]], 'p25', 0.16, d, t);
    else if (name === 'fanfare') {
      seq([[72, 0, 0.14], [72, 0.16, 0.14], [72, 0.32, 0.14], [76, 0.5, 0.4], [79, 1.0, 0.18],
        [76, 1.2, 0.18], [79, 1.4, 0.18], [84, 1.6, 1.0]], 'p25', 0.2, d, t);
      seq([[64, 0, 0.14], [64, 0.16, 0.14], [64, 0.32, 0.14], [67, 0.5, 0.4], [72, 1.0, 0.18],
        [67, 1.2, 0.18], [72, 1.4, 0.18], [76, 1.6, 1.0]], 'p50', 0.1, d, t);
      seq([[48, 0, 0.45], [55, 0.5, 0.45], [48, 1.0, 0.5], [48, 1.6, 1.0]], 'tri', 0.3, d, t);
    }
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('santasHelperMuted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
    return muted;
  }

  // Pause / resume everything (used by the game's pause). The context's clock stops,
  // so the scheduler stops too and the music continues from the same spot.
  function pause() {
    userPaused = true;
    if (ctx) { try { ctx.suspend(); } catch (e) { /* ignore */ } }
  }
  function resume() {
    userPaused = false;
    if (ctx && !document.hidden) { try { ctx.resume(); } catch (e) { /* ignore */ } }
  }

  try {
    document.addEventListener('visibilitychange', function () {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (!userPaused) ctx.resume();
    });
  } catch (e) { /* ignore */ }

  window.SantasMusic = {
    ensure: ensure, play: play, bells: bells, stop: stop, sfx: sfx, toggleMute: toggleMute,
    pause: pause, resume: resume,
    isMuted: function () { return muted; },
    current: function () { return current; }
  };
})();
