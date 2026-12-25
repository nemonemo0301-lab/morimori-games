export function createDeadlockSfx() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function click(freq, dur, vol, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.35, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playLoad() {
    // ガチャッ・ガチャッ（装填音）
    click(920, 0.06, 0.16, 0.0);
    click(1380, 0.07, 0.18, 0.11);
    click(760, 0.08, 0.2, 0.24);
  }

  function playBlank() {
    // 空砲「カチッ…」
    click(2100, 0.045, 0.22, 0.0);
    click(980, 0.035, 0.12, 0.03);
  }

  function playLive(saw = false) {
    // 実弾「ドーン！」
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(saw ? 160 : 140, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + (saw ? 0.5 : 0.36));
    g.gain.setValueAtTime(saw ? 0.52 : 0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (saw ? 0.52 : 0.38));
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.55);

    if (noiseBuf) {
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const filt = c.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(saw ? 3800 : 2800, t);
      filt.frequency.exponentialRampToValueAtTime(220, t + 0.34);
      const ng = c.createGain();
      ng.gain.setValueAtTime(saw ? 0.42 : 0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      src.connect(filt).connect(ng).connect(c.destination);
      src.start(t);
      src.stop(t + 0.4);
    }
  }

  function playItem(itemId) {
    if (itemId === "magnifier") {
      click(1480, 0.16, 0.12, 0);
      click(1980, 0.22, 0.1, 0.08);
    } else if (itemId === "cuffs") {
      click(2400, 0.09, 0.15, 0);
      click(2800, 0.11, 0.13, 0.09);
    } else if (itemId === "saw") {
      click(240, 0.16, 0.22, 0);
      click(310, 0.16, 0.18, 0.12);
    } else if (itemId === "smoke") {
      click(440, 0.24, 0.12, 0);
      click(554, 0.26, 0.1, 0.12);
    } else {
      click(680, 0.1, 0.16, 0);
      click(980, 0.12, 0.12, 0.1);
    }
  }

  function playHeartbeat() {
    // ドクン…ドクン…
    click(72, 0.14, 0.24, 0);
    click(58, 0.16, 0.16, 0.17);
  }

  function playCash() {
    click(587, 0.18, 0.16, 0);
    click(784, 0.18, 0.16, 0.1);
    click(1046, 0.36, 0.18, 0.2);
  }

  return {
    unlock: ensure,
    isMuted: () => muted,
    setMuted: (v) => { muted = Boolean(v); },
    toggleMute: () => { muted = !muted; return muted; },
    playLoad,
    playBlank,
    playLive,
    playItem,
    playHeartbeat,
    playCash,
  };
}
