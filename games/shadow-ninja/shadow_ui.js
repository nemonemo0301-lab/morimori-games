import { createShadowRenderer } from "./shadow_3d.js";
import {
  MAX_GAUGE,
  MAX_HP,
  STAGES,
  WEAPONS,
  WINS_NEEDED,
  createMatch,
  formatShareText,
  getWeapon,
  stepMatch,
} from "./shadow_core.js";
import { createSfx } from "./shadow_sfx.js";

const STORAGE_KEY = "morimori_shadow_ninja_stats_v1";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { wins: 0, streak: 0, bestStreak: 0, weapon: "katana", stage: "moon", muted: false };
    const o = JSON.parse(raw);
    return {
      wins: Number(o.wins || 0),
      streak: Number(o.streak || 0),
      bestStreak: Number(o.bestStreak || 0),
      weapon: typeof o.weapon === "string" ? o.weapon : "katana",
      stage: typeof o.stage === "string" ? o.stage : "moon",
      muted: Boolean(o.muted),
    };
  } catch {
    return { wins: 0, streak: 0, bestStreak: 0, weapon: "katana", stage: "moon", muted: false };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートモード等では保存スキップ
  }
}

const inputState = { left: false, right: false, guard: false };
let pendingLight = false;
let pendingHeavy = false;
let pendingJump = false;
let pendingSpecial = false;

const keyMap = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  ArrowDown: "guard",
  KeyS: "guard",
  KeyL: "guard",
  KeyJ: "light",
  KeyZ: "light",
  KeyK: "heavy",
  KeyX: "heavy",
  Space: "special",
  KeyU: "special",
  KeyC: "special",
};

const stats = loadStats();
const sfx = createSfx();
sfx.setMuted(stats.muted);

let match = createMatch(stats.streak, { playerWeapon: stats.weapon, stageId: stats.stage });
let running = false;
let matchRecorded = false;
let lastTime = performance.now();
let bannerTimer = 0;

const els = {};
let renderer = null;

function showBanner(text, sec = 1.2) {
  bannerTimer = sec;
  els.banner.textContent = text;
  els.banner.classList.remove("hidden");
}

function renderPickers() {
  els.weaponPicks.textContent = "";
  for (const w of WEAPONS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick-btn" + (stats.weapon === w.id ? " active" : "");
    b.textContent = w.name;
    const sub = document.createElement("span");
    sub.className = "sub";
    sub.textContent = w.desc;
    b.appendChild(sub);
    b.addEventListener("click", () => {
      sfx.unlock();
      stats.weapon = w.id;
      match.player.weapon = w.id;
      match.playerWeapon = w.id;
      saveStats(stats);
      renderPickers();
    });
    els.weaponPicks.appendChild(b);
  }

  els.stagePicks.textContent = "";
  for (const s of STAGES) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pick-btn" + (stats.stage === s.id ? " active" : "");
    b.textContent = s.name;
    b.addEventListener("click", () => {
      sfx.unlock();
      stats.stage = s.id;
      match.stageId = s.id;
      saveStats(stats);
      renderPickers();
    });
    els.stagePicks.appendChild(b);
  }
}

function renderStats() {
  for (const [id, val] of [
    ["stat-wins", stats.wins],
    ["stat-streak", stats.streak],
    ["stat-best", stats.bestStreak],
    ["res-wins", stats.wins],
    ["res-streak", stats.streak],
    ["res-best", stats.bestStreak],
  ]) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }
  els.hudStreak.textContent = `連勝: ${stats.streak}`;
  els.muteBtn.textContent = sfx.isMuted() ? "🔇" : "🔊";
}

function renderOrbs(container, count, cls) {
  container.textContent = "";
  for (let i = 0; i < WINS_NEEDED; i++) {
    const o = document.createElement("span");
    o.className = "orb " + cls + (i < count ? " on" : "");
    container.appendChild(o);
  }
}

function updateHud() {
  els.p1Label.textContent = `あなた（${getWeapon(match.playerWeapon).name}）`;
  els.p1Hp.style.width = `${Math.max(0, (match.player.hp / MAX_HP) * 100)}%`;
  els.cpuHp.style.width = `${Math.max(0, (match.cpu.hp / MAX_HP) * 100)}%`;

  const p1G = Math.max(0, Math.min(100, (match.player.gauge / MAX_GAUGE) * 100));
  const cpuG = Math.max(0, Math.min(100, (match.cpu.gauge / MAX_GAUGE) * 100));
  els.p1Gauge.style.width = `${p1G}%`;
  els.cpuGauge.style.width = `${cpuG}%`;
  els.p1Gauge.classList.toggle("ready", match.player.gauge >= MAX_GAUGE);
  els.cpuGauge.classList.toggle("ready", match.cpu.gauge >= MAX_GAUGE);
  els.specialBtn.classList.toggle("ready", match.player.gauge >= MAX_GAUGE);

  els.timer.textContent = String(Math.ceil(match.timer));
  els.roundLabel.textContent = `R${match.round}`;
  renderOrbs(els.p1Orbs, match.playerWins, "p1");
  renderOrbs(els.cpuOrbs, match.cpuWins, "cpu");
}

function startNewMatch() {
  sfx.unlock();
  sfx.playGong();
  match = createMatch(stats.streak, { playerWeapon: stats.weapon, stageId: stats.stage });
  matchRecorded = false;
  running = true;
  els.startOverlay.classList.add("hidden");
  els.resultOverlay.classList.add("hidden");
  els.toast.textContent = "";
  updateHud();
  showBanner(`第 ${match.round} 幕　勝負！`, 1.25);
}

function openSettings() {
  running = false;
  renderPickers();
  els.resultOverlay.classList.add("hidden");
  els.startOverlay.classList.remove("hidden");
}

function bindTouchButton(btn, action) {
  const down = (ev) => {
    ev.preventDefault();
    sfx.unlock();
    btn.classList.add("pressed");
    if (action === "light") pendingLight = true;
    else if (action === "heavy") pendingHeavy = true;
    else if (action === "jump") pendingJump = true;
    else if (action === "special") pendingSpecial = true;
    else inputState[action] = true;
  };
  const up = (ev) => {
    ev.preventDefault();
    btn.classList.remove("pressed");
    if (action === "left" || action === "right" || action === "guard") {
      inputState[action] = false;
    }
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("pointerleave", up);
}

function onKeyDown(ev) {
  const action = keyMap[ev.code];
  if (!action) return;
  if (running) ev.preventDefault();
  if (ev.repeat) return;
  sfx.unlock();
  if (action === "light") pendingLight = true;
  else if (action === "heavy") pendingHeavy = true;
  else if (action === "jump") pendingJump = true;
  else if (action === "special") pendingSpecial = true;
  else inputState[action] = true;
}

function onKeyUp(ev) {
  const action = keyMap[ev.code];
  if (!action) return;
  if (action === "left" || action === "right" || action === "guard") {
    inputState[action] = false;
  }
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(formatShareText(match, stats.streak));
    els.toast.textContent = "コピーしたよ！LINEに貼ってみてね";
  } catch {
    els.toast.textContent = "コピーに失敗しました";
  }
}

function loop(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
  lastTime = nowMs;
  const nowSec = nowMs / 1000;

  if (running) {
    const inp = {
      left: inputState.left,
      right: inputState.right,
      guard: inputState.guard,
      light: pendingLight,
      heavy: pendingHeavy,
      jump: pendingJump,
      special: pendingSpecial,
    };
    pendingLight = false;
    pendingHeavy = false;
    pendingJump = false;
    pendingSpecial = false;

    const prevRound = match.round;
    stepMatch(match, inp, dt);

    if (match.round !== prevRound && match.phase === "fighting") {
      sfx.playGong();
      showBanner(`第 ${match.round} 幕　勝負！`, 1.2);
    }

    for (const ev of match.events) {
      if (ev.type === "swing") {
        sfx.playSwing(ev.attack);
        if (ev.attack === "special") showBanner("影斬り！", 0.75);
      } else if (ev.type === "hit") {
        sfx.playHit(ev.attack);
      } else if (ev.type === "guard") {
        sfx.playGuard();
      } else if (ev.type === "round_end") {
        sfx.playGong();
        if (ev.winner === "player") showBanner("一本！", 1.3);
        else if (ev.winner === "cpu") showBanner("被弾…！", 1.3);
        else showBanner("相討ち！", 1.3);
      }
    }

    if (match.phase === "match_over" && !matchRecorded) {
      matchRecorded = true;
      const win = match.winner === "player";
      if (win) {
        stats.wins += 1;
        stats.streak += 1;
        if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
      } else {
        stats.streak = 0;
      }
      saveStats(stats);
      renderStats();
      els.resTitle.textContent = win ? "🏆 勝利！影を制した！" : "💀 敗北…もう一度挑戦！";
      els.resDesc.textContent = `スコア：あなた ${match.playerWins} - ${match.cpuWins} 影の刺客`;
      setTimeout(() => {
        running = false;
        els.resultOverlay.classList.remove("hidden");
      }, 950);
    }

    updateHud();
  } else {
    match.events = [];
  }

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) els.banner.classList.add("hidden");
  }

  if (renderer) renderer.render(match, dt, nowSec);
  requestAnimationFrame(loop);
}

function init() {
  els.canvas = document.getElementById("game-canvas");
  els.p1Label = document.getElementById("p1-label");
  els.p1Hp = document.getElementById("p1-hp");
  els.cpuHp = document.getElementById("cpu-hp");
  els.p1Gauge = document.getElementById("p1-gauge");
  els.cpuGauge = document.getElementById("cpu-gauge");
  els.specialBtn = document.getElementById("btn-special");
  els.p1Orbs = document.getElementById("p1-orbs");
  els.cpuOrbs = document.getElementById("cpu-orbs");
  els.timer = document.getElementById("timer-val");
  els.roundLabel = document.getElementById("timer-round");
  els.hudStreak = document.getElementById("hud-streak");
  els.muteBtn = document.getElementById("btn-mute");
  els.weaponPicks = document.getElementById("weapon-picks");
  els.stagePicks = document.getElementById("stage-picks");
  els.banner = document.getElementById("center-banner");
  els.startOverlay = document.getElementById("start-overlay");
  els.resultOverlay = document.getElementById("result-overlay");
  els.resTitle = document.getElementById("res-title");
  els.resDesc = document.getElementById("res-desc");
  els.toast = document.getElementById("toast");

  try {
    renderer = createShadowRenderer(els.canvas);
  } catch (err) {
    els.banner.textContent = "WebGLの初期化に失敗しました";
    els.banner.classList.remove("hidden");
    console.error(err);
  }

  renderPickers();
  renderStats();
  updateHud();

  document.getElementById("btn-start").addEventListener("click", startNewMatch);
  document.getElementById("btn-replay").addEventListener("click", startNewMatch);
  document.getElementById("btn-copy").addEventListener("click", copyResult);
  document.getElementById("btn-settings").addEventListener("click", openSettings);
  els.muteBtn.addEventListener("click", () => {
    stats.muted = sfx.toggleMute();
    saveStats(stats);
    renderStats();
  });

  for (const btn of document.querySelectorAll("[data-ctrl]")) {
    bindTouchButton(btn, btn.dataset.ctrl);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  lastTime = performance.now();
  requestAnimationFrame(loop);
}

document.addEventListener("DOMContentLoaded", init);
