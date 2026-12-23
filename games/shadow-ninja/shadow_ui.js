import { createShadowRenderer } from "./shadow_3d.js";
import { MAX_HP, WINS_NEEDED, createMatch, formatShareText, stepMatch } from "./shadow_core.js";

const STORAGE_KEY = "morimori_shadow_ninja_stats_v1";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { wins: 0, streak: 0, bestStreak: 0 };
    const o = JSON.parse(raw);
    return {
      wins: Number(o.wins || 0),
      streak: Number(o.streak || 0),
      bestStreak: Number(o.bestStreak || 0),
    };
  } catch {
    return { wins: 0, streak: 0, bestStreak: 0 };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートモード等では保存スキップ
  }
}

const inputState = {
  left: false,
  right: false,
  jump: false,
  light: false,
  heavy: false,
  guard: false,
};

let pendingLight = false;
let pendingHeavy = false;
let pendingJump = false;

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
};

const stats = loadStats();
let match = createMatch(stats.streak);
let running = false;
let matchRecorded = false;
let lastTime = performance.now();
let bannerText = "";
let bannerTimer = 0;

const els = {};
let renderer = null;

function showBanner(text, sec = 1.2) {
  bannerText = text;
  bannerTimer = sec;
  els.banner.textContent = text;
  els.banner.classList.remove("hidden");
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
  els.p1Hp.style.width = `${Math.max(0, (match.player.hp / MAX_HP) * 100)}%`;
  els.cpuHp.style.width = `${Math.max(0, (match.cpu.hp / MAX_HP) * 100)}%`;
  els.timer.textContent = String(Math.ceil(match.timer));
  els.roundLabel.textContent = `R${match.round}`;
  renderOrbs(els.p1Orbs, match.playerWins, "p1");
  renderOrbs(els.cpuOrbs, match.cpuWins, "cpu");
}

function startNewMatch() {
  match = createMatch(stats.streak);
  matchRecorded = false;
  running = true;
  els.startOverlay.classList.add("hidden");
  els.resultOverlay.classList.add("hidden");
  els.toast.textContent = "";
  updateHud();
  showBanner(`第 ${match.round} 幕　勝負！`, 1.25);
}

function bindTouchButton(btn, action) {
  const down = (ev) => {
    ev.preventDefault();
    btn.classList.add("pressed");
    if (action === "light") pendingLight = true;
    else if (action === "heavy") pendingHeavy = true;
    else if (action === "jump") pendingJump = true;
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
  if (action === "light") pendingLight = true;
  else if (action === "heavy") pendingHeavy = true;
  else if (action === "jump") pendingJump = true;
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
    };
    pendingLight = false;
    pendingHeavy = false;
    pendingJump = false;

    const prevRound = match.round;
    stepMatch(match, inp, dt);

    if (match.round !== prevRound && match.phase === "fighting") {
      showBanner(`第 ${match.round} 幕　勝負！`, 1.2);
    }

    for (const ev of match.events) {
      if (ev.type === "round_end") {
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
    // タイトル画面でも背景の竹林と忍者は呼吸アニメーション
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
  els.p1Hp = document.getElementById("p1-hp");
  els.cpuHp = document.getElementById("cpu-hp");
  els.p1Orbs = document.getElementById("p1-orbs");
  els.cpuOrbs = document.getElementById("cpu-orbs");
  els.timer = document.getElementById("timer-val");
  els.roundLabel = document.getElementById("timer-round");
  els.hudStreak = document.getElementById("hud-streak");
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

  renderStats();
  updateHud();

  document.getElementById("btn-start").addEventListener("click", startNewMatch);
  document.getElementById("btn-replay").addEventListener("click", startNewMatch);
  document.getElementById("btn-copy").addEventListener("click", copyResult);

  for (const btn of document.querySelectorAll("[data-ctrl]")) {
    bindTouchButton(btn, btn.dataset.ctrl);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  lastTime = performance.now();
  requestAnimationFrame(loop);
}

document.addEventListener("DOMContentLoaded", init);
