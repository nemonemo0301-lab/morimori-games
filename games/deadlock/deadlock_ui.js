import {
  ITEMS,
  MAX_ITEMS,
  buildDiagnosis,
  cashOut,
  chooseDealerAction,
  createGame,
  fireShot,
  formatShareText,
  prizeForRound,
  shellCounts,
  startNextRound,
  useItem,
} from "./deadlock_core.js";
import { createDeadlockSfx } from "./deadlock_sfx.js";

const STORAGE_KEY = "morimori_deadlock_stats_v1";

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestPrize: 0, plays: 0, muted: false };
    const o = JSON.parse(raw);
    return {
      bestPrize: Number(o.bestPrize || 0),
      plays: Number(o.plays || 0),
      muted: Boolean(o.muted),
    };
  } catch {
    return { bestPrize: 0, plays: 0, muted: false };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // プライベートモード等ではスキップ
  }
}

const stats = loadStats();
const sfx = createDeadlockSfx();
sfx.setMuted(stats.muted);

let game = null;
let dealerBusy = false;
let heartbeatTimer = null;
const els = {};

function showView(mode) {
  els.startCard.classList.toggle("hidden", mode !== "start");
  els.playCard.classList.toggle("hidden", mode !== "play");
  els.roundWinCard.classList.toggle("hidden", mode !== "round_win");
  els.resultCard.classList.toggle("hidden", mode !== "result");
  updateDangerState();
}

function updateDangerState() {
  const inDanger = Boolean(game && game.phase === "playing" && game.player.hp <= 1);
  document.body.classList.toggle("danger-pulse", inDanger);
  if (inDanger && !heartbeatTimer) {
    sfx.playHeartbeat();
    heartbeatTimer = setInterval(() => {
      if (game && game.phase === "playing" && game.player.hp <= 1) {
        sfx.playHeartbeat();
      }
    }, 1050);
  } else if (!inDanger && heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function flashEffect(kind) {
  els.flashLayer.className = "flash-layer " + kind;
  if (kind === "live") {
    els.playCard.classList.remove("shake");
    void els.playCard.offsetWidth;
    els.playCard.classList.add("shake");
  }
  setTimeout(() => {
    els.flashLayer.className = "flash-layer";
  }, 190);
}

function renderHp(container, hp, maxHp, cls) {
  container.textContent = "";
  for (let i = 0; i < maxHp; i++) {
    const pip = document.createElement("span");
    pip.className = "hp-pip " + cls + (i < hp ? " on" : "");
    container.appendChild(pip);
  }
}

function renderItems(container, items, clickable) {
  container.textContent = "";
  for (let i = 0; i < MAX_ITEMS; i++) {
    const id = items[i];
    if (!id) {
      const slot = document.createElement("div");
      slot.className = "item-slot-empty";
      slot.textContent = "—";
      container.appendChild(slot);
      continue;
    }
    const meta = ITEMS[id];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-btn";
    btn.disabled = !clickable;
    btn.title = meta.desc;

    const ic = document.createElement("span");
    ic.className = "ic";
    ic.textContent = meta.icon;
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = meta.name;
    btn.append(ic, nm);

    if (clickable) {
      btn.addEventListener("click", () => handlePlayerItem(i));
    }
    container.appendChild(btn);
  }
}

function renderPlay() {
  if (!game) return;
  const counts = shellCounts(game);
  els.roundLabel.textContent = `ROUND ${game.round}`;
  els.prizeLabel.textContent = `勝利賞金 ${prizeForRound(game.round)}万円`;
  els.shellLive.textContent = `実弾 ${counts.live}`;
  els.shellBlank.textContent = `空砲 ${counts.blank}`;

  const isPlayerTurn = game.phase === "playing" && game.turn === "player" && !dealerBusy;
  els.playerBox.classList.toggle("active-turn", game.turn === "player");
  els.dealerBox.classList.toggle("active-turn", game.turn === "dealer");
  els.turnBanner.textContent = game.turn === "player" ? "あなたのターン" : "ディーラー思考中…";

  els.dealerCuff.classList.toggle("hidden", !game.dealer.cuffed);
  els.playerCuff.classList.toggle("hidden", !game.player.cuffed);
  els.sawBadge.classList.toggle("hidden", !game.sawActive);

  if (game.knownNextShell) {
    els.peekBadge.className = "peek-badge " + game.knownNextShell;
    els.peekBadge.textContent = game.knownNextShell === "live" ? "🔍 次弾：実弾（赤）！" : "🔍 次弾：空砲（青）！";
  } else {
    els.peekBadge.className = "peek-badge hidden";
  }

  renderHp(els.dealerHp, game.dealer.hp, game.maxHp, "dealer");
  renderHp(els.playerHp, game.player.hp, game.maxHp, "player");
  renderItems(els.dealerItems, game.dealer.items, false);
  renderItems(els.playerItems, game.player.items, isPlayerTurn);

  els.btnSelf.disabled = !isPlayerTurn;
  els.btnOpp.disabled = !isPlayerTurn;

  els.logBox.textContent = "";
  for (const l of game.logs.slice(0, 8)) {
    const p = document.createElement("p");
    p.className = "log-line " + (l.kind || "");
    p.textContent = l.text;
    els.logBox.appendChild(p);
  }
  updateDangerState();
}

function renderStats() {
  els.statBestPrize.textContent = `${stats.bestPrize}万`;
  els.statPlays.textContent = String(stats.plays);
  els.muteBtn.textContent = sfx.isMuted() ? "🔇" : "🔊";
}

function showDiagnosis() {
  stats.plays += 1;
  const d = buildDiagnosis(game);
  if (d.won && d.prize > stats.bestPrize) stats.bestPrize = d.prize;
  saveStats(stats);
  renderStats();

  els.resHeading.textContent = d.won ? `💰 ${d.prize}万円 持ち逃げ成功！` : "💀 破産…闇に消えた";
  els.diagTitle.textContent = d.title;
  els.diagBravery.textContent = `${d.bravery}%`;
  els.diagCoward.textContent = `${d.coward}%`;
  els.diagMoment.textContent = `名シーン：「${d.moment}」`;
  els.toast.textContent = "";
  showView("result");
}

function showRoundWin() {
  sfx.playCash();
  const nextPrize = prizeForRound(game.round + 1);
  els.rwTitle.textContent = `ROUND ${game.round} 勝利！`;
  els.rwPrize.textContent = `${game.bankPrize}万円`;
  els.rwNextDesc.textContent = `倍プッシュなら次は ${nextPrize}万円！（負けると全額没収）`;
  showView("round_win");
}

function startGame() {
  sfx.unlock();
  sfx.playLoad();
  game = createGame();
  dealerBusy = false;
  showView("play");
  renderPlay();
}

function handlePlayerItem(idx) {
  if (!game || game.phase !== "playing" || game.turn !== "player" || dealerBusy) return;
  sfx.unlock();
  const res = useItem(game, "player", idx);
  if (!res.ok) return;
  sfx.playItem(res.itemId);
  if (res.reloaded) setTimeout(() => sfx.playLoad(), 240);
  renderPlay();
}

function handlePlayerFire(target) {
  if (!game || game.phase !== "playing" || game.turn !== "player" || dealerBusy) return;
  sfx.unlock();
  const res = fireShot(game, "player", target);
  if (!res.ok) return;

  if (res.shell === "live") {
    sfx.playLive(res.wasSaw);
    flashEffect("live");
  } else {
    sfx.playBlank();
    flashEffect("blank");
  }
  if (res.reloaded) setTimeout(() => sfx.playLoad(), 360);
  renderPlay();

  if (game.phase === "round_win") {
    setTimeout(showRoundWin, 700);
  } else if (game.phase === "game_over") {
    setTimeout(showDiagnosis, 900);
  } else if (game.turn === "dealer") {
    runDealerTurn();
  }
}

function runDealerTurn() {
  dealerBusy = true;
  renderPlay();

  const step = () => {
    if (!game || game.phase !== "playing" || game.turn !== "dealer") {
      dealerBusy = false;
      renderPlay();
      return;
    }
    const action = chooseDealerAction(game);
    if (action.kind === "item") {
      const res = useItem(game, "dealer", action.index);
      if (res.ok) sfx.playItem(res.itemId);
      if (res.reloaded) setTimeout(() => sfx.playLoad(), 240);
      renderPlay();
      setTimeout(step, 760);
      return;
    }

    const res = fireShot(game, "dealer", action.target);
    if (res.shell === "live") {
      sfx.playLive(res.wasSaw);
      flashEffect("live");
    } else {
      sfx.playBlank();
      flashEffect("blank");
    }
    if (res.reloaded) setTimeout(() => sfx.playLoad(), 360);
    renderPlay();

    if (game.phase === "round_win") {
      dealerBusy = false;
      setTimeout(showRoundWin, 700);
    } else if (game.phase === "game_over") {
      dealerBusy = false;
      setTimeout(showDiagnosis, 900);
    } else if (game.turn === "dealer") {
      setTimeout(step, 920);
    } else {
      dealerBusy = false;
      renderPlay();
    }
  };

  setTimeout(step, 850);
}

async function copyResult() {
  if (!game) return;
  try {
    await navigator.clipboard.writeText(formatShareText(game));
    els.toast.textContent = "コピーしたよ！LINEに貼ってみてね";
  } catch {
    els.toast.textContent = "コピーに失敗しました";
  }
}

function init() {
  for (const [k, id] of [
    ["flashLayer", "flash-layer"],
    ["muteBtn", "btn-mute"],
    ["startCard", "start-card"],
    ["playCard", "play-card"],
    ["roundWinCard", "round-win-card"],
    ["resultCard", "result-card"],
    ["statBestPrize", "stat-best-prize"],
    ["statPlays", "stat-plays"],
    ["roundLabel", "round-label"],
    ["prizeLabel", "prize-label"],
    ["dealerBox", "dealer-box"],
    ["dealerCuff", "dealer-cuff"],
    ["dealerHp", "dealer-hp"],
    ["dealerItems", "dealer-items"],
    ["playerBox", "player-box"],
    ["playerCuff", "player-cuff"],
    ["playerHp", "player-hp"],
    ["playerItems", "player-items"],
    ["shellLive", "shell-live"],
    ["shellBlank", "shell-blank"],
    ["turnBanner", "turn-banner"],
    ["sawBadge", "saw-badge"],
    ["peekBadge", "peek-badge"],
    ["btnSelf", "btn-self"],
    ["btnOpp", "btn-opp"],
    ["logBox", "log-box"],
    ["rwTitle", "rw-title"],
    ["rwPrize", "rw-prize"],
    ["rwNextDesc", "rw-next-desc"],
    ["resHeading", "res-heading"],
    ["diagTitle", "diag-title"],
    ["diagBravery", "diag-bravery"],
    ["diagCoward", "diag-coward"],
    ["diagMoment", "diag-moment"],
    ["toast", "toast"],
  ]) {
    els[k] = document.getElementById(id);
  }

  renderStats();
  document.getElementById("btn-start").addEventListener("click", startGame);
  document.getElementById("btn-replay").addEventListener("click", startGame);
  document.getElementById("btn-copy").addEventListener("click", copyResult);
  document.getElementById("btn-cashout").addEventListener("click", () => {
    cashOut(game);
    sfx.playCash();
    showDiagnosis();
  });
  document.getElementById("btn-double").addEventListener("click", () => {
    sfx.playLoad();
    startNextRound(game);
    showView("play");
    renderPlay();
  });
  els.btnSelf.addEventListener("click", () => handlePlayerFire("self"));
  els.btnOpp.addEventListener("click", () => handlePlayerFire("opponent"));
  els.muteBtn.addEventListener("click", () => {
    stats.muted = sfx.toggleMute();
    saveStats(stats);
    renderStats();
  });

  showView("start");
}

document.addEventListener("DOMContentLoaded", init);
