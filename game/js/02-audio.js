LVS.Audio = (function () {
  var ctx = null, hiss = null;
  function ensure() {
    try {
      if (!ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
      if (ctx && ctx.state === "suspended") ctx.resume();
    } catch (e) {}
    return ctx;
  }
  function beep(freq, dur, type, vol, endFreq) {
    var c = ensure(); if (!c) return;
    try {
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(freq, c.currentTime);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g); g.connect(c.destination);
      o.start(); o.stop(c.currentTime + dur);
    } catch (e) {}
  }
  return {
    click: function () { beep(640, 0.05, "triangle", 0.05, 880); },
    step: function () { beep(115, 0.045, "sine", 0.04, 55); },
    // a foot in sand: a soft crunch, duller and shorter where it is wet (js/03zf-sand.js)
    sand: function (wet, run) {
      var c = ensure(); if (!c) return;
      try {
        if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate); var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.random()); }
        var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime, l = (wet > 0.6 ? 0.09 : 0.16) * (run ? 0.8 : 1);
        s.buffer = hiss; f.type = "bandpass"; f.Q.value = 0.8; f.frequency.setValueAtTime(wet > 0.6 ? 700 : 1500, t); f.frequency.exponentialRampToValueAtTime(wet > 0.6 ? 260 : 600, t + l);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(run ? 0.075 : 0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0006, t + l);
        s.connect(f); f.connect(g); g.connect(c.destination); s.start(t, Math.random() * 0.2, l + 0.05);
      } catch (e) {}
    },
    jump: function () { beep(220, 0.16, "sine", 0.07, 460); },
    ring: function () { beep(780, 0.14, "triangle", 0.09, 1320); },
    engine: function (spd) { beep(75 + Math.min(140, Math.abs(spd) * 4), 0.08, "sawtooth", 0.025); },
    hit: function (soft) { beep(soft ? 220 : 140, 0.09, "square", soft ? 0.04 : 0.09, 55); },
    whoosh: function () { beep(520, 0.12, "sine", 0.025, 190); },
    thud: function () { beep(95, 0.3, "sine", 0.12, 40); },
    horn: function () { beep(415, 0.22, "square", 0.035); beep(523, 0.22, "square", 0.025); },
    bell: function () { beep(880, 1.8, "sine", 0.05); beep(1318, 1.3, "sine", 0.025); beep(2205, 0.8, "sine", 0.012); },
    siren: function (t) { beep(620 + Math.sin(t * 6) * 180, 0.12, "square", 0.02); }
  };
})();
  
