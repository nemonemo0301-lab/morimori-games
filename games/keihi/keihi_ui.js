import {
  ACTIONS,
  AUDIT_THRESHOLD,
  MAX_TURNS,
  createGame,
  formatMoney,
  formatShareText,
  resolveTurn,
  sanitizeName,
} from "./keihi_core.js";

const STORAGE_KEY = "morimori_keihi_stats_v1";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { plays: 0, wins: 0, best: null, name: "" };
    const obj = JSON.parse(raw);
    return {
      plays: Number(obj.plays || 0),
      wins: Number(obj.wins || 0),
      best: typeof obj.best === "number" ? obj.best : null,
      name: typeof obj.name === "string" ? obj.name.slice(0, 16) : "",
    };
  } catch {
    return { plays: 0, wins: 0, best: null, name: "" };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートモード等で保存できなくても動作継続
  }
}

let state = {
  stats: loadStats(),
  game: null,
  lastEvents: [],
  lastRanking: null,
};

const els = {};

function renderStats() {
  els.statPlays.textContent = String(state.stats.plays);
  els.statWins.textContent = String(state.stats.wins);
  els.statBest.textContent = state.stats.best === null ? "—" : formatMoney(state.stats.best);
}

function renderScoreboard(container, game) {
  container.textContent = "";
  const sorted = Object.values(game.players).sort((a, b) => b.money - a.money);
  for (const p of sorted) {
    const row = document.createElement("div");
    row.className = "player-row" + (p.id === "me" ? " me" : "");

    const name = document.createElement("div");
    name.className = "player-name";
    name.textContent = p.name;

    const right = document.createElement("div");
    right.className = "player-stats";

    const money = document.createElement("div");
    money.className = "money" + (p.money < 0 ? " neg" : "");
    money.textContent = formatMoney(p.money);

    const sus = document.createElement("div");
    const isWarn = p.sus >= AUDIT_THRESHOLD;
    sus.className = "sus" + (isWarn ? " warn" : "");
    sus.textContent = `疑惑 ${p.sus}` + (isWarn ? " 🚨" : "");

    right.append(money, sus);
    row.append(name, right);
    container.appendChild(row);
  }
}

function renderLog(container, events) {
  container.textContent = "";
  if (!events.length) {
    container.classList.add("hidden");
    return;
  }
  container.classList.remove("hidden");
  for (const ev of events) {
    const p = document.createElement("p");
    p.className = "log-line";
    if (ev.kind === "header") p.classList.add("good");
    if (ev.kind === "alert") p.classList.add("alert");
    if (ev.kind === "safe") p.classList.add("safe");
    p.textContent = ev.text;
    container.appendChild(p);
  }
}

function renderActions() {
  els.actionGrid.textContent = "";
  for (const act of ACTIONS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = act.btnClass;
    btn.dataset.action = act.id;

    const main = document.createElement("span");
    main.textContent = `${act.icon} ${act.label}`;

    const sub = document.createElement("span");
    sub.className = "btn-sub";
    sub.textContent = act.sub;

    btn.append(main, sub);
    btn.addEventListener("click", () => handlePick(act.id));
    els.actionGrid.appendChild(btn);
  }
}

function renderRanking(ranking) {
  els.rankList.textContent = "";
  for (const r of ranking) {
    const item = document.createElement("div");
    item.className = "rank-item" + (r.isTop ? " top" : "");

    const left = document.createElement("div");
    left.className = "r-left";

    const medal = document.createElement("span");
    medal.className = "r-medal";
    medal.textContent = r.medal;

    const nameBox = document.createElement("div");
    const name = document.createElement("div");
    name.className = "player-name";
    name.textContent = r.name;
    nameBox.appendChild(name);
    if (r.tag) {
      const tag = document.createElement("span");
      tag.className = "r-tag";
      tag.textContent = r.tag;
      nameBox.appendChild(tag);
    }

    left.append(medal, nameBox);

    const money = document.createElement("div");
    money.className = "money" + (r.money < 0 ? " neg" : "");
    money.textContent = formatMoney(r.money);

    item.append(left, money);
    els.rankList.appendChild(item);
  }
}

function showView(mode) {
  els.startCard.classList.toggle("hidden", mode !== "start");
  els.playCard.classList.toggle("hidden", mode !== "play");
  els.resultCard.classList.toggle("hidden", mode !== "result");
}

function startNewGame() {
  const name = sanitizeName(els.nameInput.value);
  state.stats.name = name === "あなた" ? "" : name;
  saveStats(state.stats);

  state.game = createGame(name);
  state.lastEvents = [];
  state.lastRanking = null;
  els.toast.textContent = "";

  els.turnBadge.textContent = `ターン 1 / ${MAX_TURNS}`;
  renderScoreboard(els.scoreboard, state.game);
  renderLog(els.turnLog, []);
  showView("play");
}

function handlePick(actionId) {
  if (!state.game || !state.game.active) return;
  const res = resolveTurn(state.game, actionId);
  state.lastEvents = res.events;

  if (res.finished && res.ranking) {
    state.lastRanking = res.ranking;
    const me = res.ranking.find((r) => r.isMe);
    if (me) {
      state.stats.plays += 1;
      if (me.isTop) state.stats.wins += 1;
      if (state.stats.best === null || me.money > state.stats.best) {
        state.stats.best = me.money;
      }
      saveStats(state.stats);
      renderStats();
    }
    renderLog(els.resultLog, res.events);
    renderRanking(res.ranking);
    showView("result");
  } else {
    els.turnBadge.textContent = `ターン ${state.game.turn} / ${MAX_TURNS}`;
    renderScoreboard(els.scoreboard, state.game);
    renderLog(els.turnLog, res.events);
  }
}

async function copyResult() {
  if (!state.lastRanking) return;
  const text = formatShareText(state.lastRanking);
  try {
    await navigator.clipboard.writeText(text);
    els.toast.textContent = "コピーしたよ！LINEに貼ってみてね";
  } catch {
    els.toast.textContent = "コピーに失敗しました（ブラウザ権限を確認）";
  }
}

function init() {
  els.nameInput = document.getElementById("player-name");
  els.startCard = document.getElementById("start-card");
  els.playCard = document.getElementById("play-card");
  els.resultCard = document.getElementById("result-card");
  els.turnBadge = document.getElementById("turn-badge");
  els.scoreboard = document.getElementById("scoreboard");
  els.actionGrid = document.getElementById("action-grid");
  els.turnLog = document.getElementById("turn-log");
  els.resultLog = document.getElementById("result-log");
  els.rankList = document.getElementById("rank-list");
  els.statPlays = document.getElementById("stat-plays");
  els.statWins = document.getElementById("stat-wins");
  els.statBest = document.getElementById("stat-best");
  els.toast = document.getElementById("toast");

  els.nameInput.value = state.stats.name;
  renderStats();
  renderActions();

  document.getElementById("btn-start").addEventListener("click", startNewGame);
  document.getElementById("btn-reset").addEventListener("click", startNewGame);
  document.getElementById("btn-replay").addEventListener("click", startNewGame);
  document.getElementById("btn-copy").addEventListener("click", copyResult);
  showView("start");
}

document.addEventListener("DOMContentLoaded", init);
