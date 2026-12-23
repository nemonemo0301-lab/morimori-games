export function createSfx() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.45);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function whoosh(freqStart, freqEnd, dur, vol) {
    const c = ensure();
    if (!c || !noiseBuf) return;
    const t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const filt = c.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(freqStart, t);
    filt.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    filt.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function playSwing(kind = "light") {
    if (kind === "special") {
      whoosh(2400, 260, 0.36, 0.32);
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.28);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    } else if (kind === "heavy") {
      whoosh(1600, 220, 0.24, 0.25);
    } else {
      whoosh(2600, 620, 0.13, 0.16);
    }
  }

  function playHit(kind = "light") {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // 低い打撃インパクト
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    const startF = kind === "special" ? 210 : (kind === "heavy" ? 175 : 150);
    const dur = kind === "special" ? 0.28 : (kind === "heavy" ? 0.19 : 0.12);
    osc.frequency.setValueAtTime(startF, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + dur);
    g.gain.setValueAtTime(kind === "special" ? 0.42 : (kind === "heavy" ? 0.32 : 0.22), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    // 斬撃クラック
    whoosh(3600, 900, 0.09, kind === "special" ? 0.3 : 0.2);
  }

  function playGuard() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    // 鍔迫り合いの「キンッ！」
    for (const [freq, vol, dur] of [
      [1820, 0.14, 0.24],
      [2740, 0.11, 0.19],
      [4120, 0.06, 0.12],
    ]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  function playGong() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    for (const [freq, vol] of [
      [118, 0.26],
      [177, 0.12],
      [265, 0.06],
    ]) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 1.2);
    }
  }

  return {
    unlock: ensure,
    isMuted: () => muted,
    setMuted: (v) => { muted = Boolean(v); },
    toggleMute: () => { muted = !muted; return muted; },
    playSwing,
    playHit,
    playGuard,
    playGong,
  };
}
