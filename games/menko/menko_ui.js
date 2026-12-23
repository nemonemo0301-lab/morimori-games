import {
  CHARGE_DURATION_MS,
  chargeDurationForStreak,
  npcBonusForStreak,
  MAX_ROUNDS,
  MENKOS,
  createBattle,
  formatShareText,
  resolveNpcCounter,
  resolvePlayerSlam,
  windGainPerTap,
} from "./menko_core.js";

const STORAGE_KEY = "morimori_menko_stats_v1";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { plays: 0, wins: 0, streak: 0, bestStreak: 0, bestWind: 0, lastMenko: "kaiju" };
    const o = JSON.parse(raw);
    return {
      plays: Number(o.plays || 0),
      wins: Number(o.wins || 0),
      streak: Number(o.streak || 0),
      bestStreak: Number(o.bestStreak || 0),
      bestWind: Number(o.bestWind || 0),
      lastMenko: typeof o.lastMenko === "string" ? o.lastMenko : "kaiju",
    };
  } catch {
    return { plays: 0, wins: 0, streak: 0, bestStreak: 0, bestWind: 0, lastMenko: "kaiju" };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートモード等で保存できなくても動作継続
  }
}

const state = {
  stats: loadStats(),
  selectedMenko: loadStats().lastMenko,
  battle: null,
  phase: "select", // select | ready | charging | resolving | result
  windPct: 0,
  chargeStart: 0,
  timerId: null,
  logs: [],
};

const els = {};

function makeDisc(menko, size = "lg", flipped = false) {
  const disc = document.createElement("div");
  disc.className = `menko-disc ${menko.shape} ${size} theme-${menko.theme}` + (flipped ? " flipped" : "");

  const emoji = document.createElement("span");
  emoji.className = "disc-emoji";
  emoji.textContent = menko.icon;
  disc.appendChild(emoji);

  if (size === "lg") {
    const lbl = document.createElement("span");
    lbl.className = "disc-label";
    lbl.textContent = menko.name;
    disc.appendChild(lbl);
  }
  return disc;
}

function renderStats() {
  els.statStreak.textContent = String(state.stats.streak);
  els.statBestStreak.textContent = String(state.stats.bestStreak);
  els.statBestWind.textContent = state.stats.bestWind ? `${state.stats.bestWind}%` : "—";
  const nextSec = (chargeDurationForStreak(state.stats.streak) / 1000).toFixed(1);
  const nextBonus = npcBonusForStreak(state.stats.streak);
  const hint = document.getElementById("streak-hint");
  if (hint) {
    hint.textContent = state.stats.streak > 0
      ? `🔥 次の相手：強化+${nextBonus} / 連打時間 ${nextSec}秒`
      : `制限時間 ${nextSec}秒（連勝するほど相手強化＆時間短縮！）`;
  }
}

function renderMenkoList() {
  els.menkoList.textContent = "";
  for (const m of MENKOS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "menko-choice" + (m.id === state.selectedMenko ? " selected" : "");

    const disc = makeDisc(m, "sm", false);

    const meta = document.createElement("div");
    meta.className = "menko-meta";

    const name = document.createElement("div");
    name.className = "menko-name";
    name.textContent = `${m.name}（${m.shape === "round" ? "丸" : "角"}）`;

    const desc = document.createElement("div");
    desc.className = "menko-desc";
    desc.textContent = m.desc;

    const pips = document.createElement("div");
    pips.className = "pip-row";
    pips.textContent = `重さ:${m.weight}  風圧:${m.wind}  めくり:${m.flip}`;

    meta.append(name, desc, pips);
    btn.append(disc, meta);
    btn.addEventListener("click", () => {
      state.selectedMenko = m.id;
      state.stats.lastMenko = m.id;
      saveStats(state.stats);
      renderMenkoList();
    });
    els.menkoList.appendChild(btn);
  }
}

function renderArena() {
  const b = state.battle;
  if (!b) return;
  els.roundBadge.textContent = `ラウンド ${b.round} / ${MAX_ROUNDS}・連勝 ${state.stats.streak}・制限 ${(b.chargeDurationMs / 1000).toFixed(1)}秒`;
  els.powerSummary.textContent = `累計パワー あなた:${b.playerTotalPower} / 相手:${b.npcTotalPower}`;

  els.playerSlot.textContent = "";
  els.playerSlot.appendChild(makeDisc(b.player, "lg", b.playerFlipped));
  const pCap = document.createElement("span");
  pCap.className = "arena-caption";
  pCap.textContent = `あなた（耐:${36 + b.player.weight * 9}）`;
  els.playerSlot.appendChild(pCap);

  els.npcSlot.textContent = "";
  els.npcSlot.appendChild(makeDisc(b.npc, "lg", b.npcFlipped));
  const nCap = document.createElement("span");
  nCap.className = "arena-caption";
  const bonusLabel = b.npcBonus > 0 ? " / 強化+" + b.npcBonus : "";
  nCap.textContent = `相手（耐:${36 + b.npc.weight * 9 + b.npcBonus}${bonusLabel}）`;
  els.npcSlot.appendChild(nCap);
}

function renderLogs(container, entries) {
  container.textContent = "";
  if (!entries.length) {
    container.classList.add("hidden");
    return;
  }
  container.classList.remove("hidden");
  for (const e of entries) {
    const p = document.createElement("p");
    p.className = "log-line " + (e.kind || "");
    p.textContent = e.text;
    container.appendChild(p);
  }
}

function updateGauge(pct, timeLeftSec = null) {
  const p = Math.round(Math.max(0, Math.min(100, pct)));
  els.gaugeFill.style.width = `${p}%`;
  els.gaugeLabel.textContent = `風圧ゲージ ${p}%`;
  els.timerLabel.textContent = timeLeftSec === null ? "連打でスタート！" : `残り ${timeLeftSec.toFixed(1)}秒`;
}

function triggerBoom() {
  els.arena.classList.remove("shake");
  els.shockwave.classList.remove("boom");
  void els.arena.offsetWidth;
  els.arena.classList.add("shake");
  els.shockwave.classList.add("boom");
}

function showView(mode) {
  els.selectCard.classList.toggle("hidden", mode !== "select");
  els.battleCard.classList.toggle("hidden", mode !== "battle");
  els.resultCard.classList.toggle("hidden", mode !== "result");
}

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function startBattle() {
  stopTimer();
  state.battle = createBattle(state.selectedMenko, state.stats.streak);
  state.logs = [];
  state.windPct = 0;
  state.phase = "ready";

  els.slamBtn.disabled = false;
  els.slamBtn.className = "slam-btn ready";
  els.slamBtn.textContent = "叩きつけスタート！（連打！）";
  updateGauge(0, null);
  renderArena();
  renderLogs(els.battleLog, []);
  showView("battle");
}

function handleTap() {
  if (state.phase === "ready") {
    state.phase = "charging";
    state.chargeStart = performance.now();
    state.windPct = windGainPerTap(state.battle.player);
    els.slamBtn.className = "slam-btn";
    els.slamBtn.textContent = "連打！連打！連打！";
    const durMs = state.battle.chargeDurationMs;
    updateGauge(state.windPct, durMs / 1000);

    state.timerId = setInterval(() => {
      const elapsed = performance.now() - state.chargeStart;
      const left = Math.max(0, (state.battle.chargeDurationMs - elapsed) / 1000);
      updateGauge(state.windPct, left);
      if (elapsed >= state.battle.chargeDurationMs) {
        finishChargeAndSlam();
      }
    }, 50);
    return;
  }

  if (state.phase === "charging") {
    state.windPct = Math.min(100, state.windPct + windGainPerTap(state.battle.player));
    const elapsed = performance.now() - state.chargeStart;
    const left = Math.max(0, (state.battle.chargeDurationMs - elapsed) / 1000);
    updateGauge(state.windPct, left);
    if (state.windPct >= 100) {
      finishChargeAndSlam();
    }
  }
}

function finishChargeAndSlam() {
  if (state.phase !== "charging") return;
  stopTimer();
  state.phase = "resolving";
  els.slamBtn.disabled = true;
  els.slamBtn.textContent = "ドーーーン！！";

  const slam = resolvePlayerSlam(state.battle, state.windPct);
  state.logs.unshift({ kind: slam.flipped ? "good" : "normal", text: slam.msg });
  triggerBoom();
  renderArena();
  renderLogs(els.battleLog, state.logs);

  if (!state.battle.active) {
    setTimeout(showResult, 850);
    return;
  }

  // NPC反撃演出
  setTimeout(() => {
    const counter = resolveNpcCounter(state.battle);
    state.logs.unshift({ kind: counter.flipped ? "alert" : "safe", text: counter.msg });
    triggerBoom();
    renderArena();
    renderLogs(els.battleLog, state.logs);

    if (!state.battle.active) {
      setTimeout(showResult, 900);
    } else {
      state.windPct = 0;
      state.phase = "ready";
      els.slamBtn.disabled = false;
      els.slamBtn.className = "slam-btn ready";
      els.slamBtn.textContent = `ラウンド${state.battle.round}！連打で叩きつけろ！`;
      updateGauge(0, null);
    }
  }, 850);
}

function showResult() {
  const b = state.battle;
  const win = b.winner === "player";

  state.stats.plays += 1;
  if (win) {
    state.stats.wins += 1;
    state.stats.streak += 1;
    if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
  } else {
    state.stats.streak = 0;
  }
  if (b.bestWindThisMatch > state.stats.bestWind) {
    state.stats.bestWind = b.bestWindThisMatch;
  }
  saveStats(state.stats);
  renderStats();

  els.resultBanner.className = "result-banner " + (win ? "win" : "lose");
  els.resultBanner.textContent = win
    ? `🏆 勝利！ ${state.stats.streak}連勝中！`
    : "💦 敗北…次はひっくり返そう！";

  els.resultSummary.textContent = `${b.player.icon}${b.player.name} vs ${b.npc.icon}${b.npc.name}（最高風圧 ${b.bestWindThisMatch}% / 累計パワー ${b.playerTotalPower}）`;
  renderLogs(els.resultLog, state.logs);
  els.toast.textContent = "";
  showView("result");
}

async function copyResult() {
  if (!state.battle) return;
  try {
    await navigator.clipboard.writeText(formatShareText(state.battle, state.stats.streak));
    els.toast.textContent = "コピーしたよ！LINEに貼ってみてね";
  } catch {
    els.toast.textContent = "コピーに失敗しました（ブラウザ権限を確認）";
  }
}

function init() {
  els.selectCard = document.getElementById("select-card");
  els.battleCard = document.getElementById("battle-card");
  els.resultCard = document.getElementById("result-card");
  els.menkoList = document.getElementById("menko-list");
  els.statStreak = document.getElementById("stat-streak");
  els.statBestStreak = document.getElementById("stat-best-streak");
  els.statBestWind = document.getElementById("stat-best-wind");
  els.roundBadge = document.getElementById("round-badge");
  els.powerSummary = document.getElementById("power-summary");
  els.arena = document.getElementById("arena");
  els.shockwave = document.getElementById("shockwave");
  els.playerSlot = document.getElementById("player-slot");
  els.npcSlot = document.getElementById("npc-slot");
  els.gaugeLabel = document.getElementById("gauge-label");
  els.timerLabel = document.getElementById("timer-label");
  els.gaugeFill = document.getElementById("gauge-fill");
  els.slamBtn = document.getElementById("btn-slam");
  els.battleLog = document.getElementById("battle-log");
  els.resultBanner = document.getElementById("result-banner");
  els.resultSummary = document.getElementById("result-summary");
  els.resultLog = document.getElementById("result-log");
  els.toast = document.getElementById("toast");

  renderStats();
  renderMenkoList();

  document.getElementById("btn-start").addEventListener("click", startBattle);
  document.getElementById("btn-back-select").addEventListener("click", () => {
    stopTimer();
    renderMenkoList();
    showView("select");
  });
  document.getElementById("btn-next").addEventListener("click", startBattle);
  document.getElementById("btn-change").addEventListener("click", () => {
    renderMenkoList();
    showView("select");
  });
  document.getElementById("btn-copy").addEventListener("click", copyResult);

  // pointerdown でスマホの連打反応を高速化
  els.slamBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    handleTap();
  });

  // PCスペースキー連打対応
  window.addEventListener("keydown", (ev) => {
    if (ev.code === "Space" && !ev.repeat && (state.phase === "ready" || state.phase === "charging")) {
      ev.preventDefault();
      handleTap();
    }
  });

  showView("select");
}

document.addEventListener("DOMContentLoaded", init);
