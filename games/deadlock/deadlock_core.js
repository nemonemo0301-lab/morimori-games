export const ITEMS = {
  magnifier: { id: "magnifier", icon: "🔍", name: "虫眼鏡", desc: "次弾を確認" },
  beer: { id: "beer", icon: "🍺", name: "ビール", desc: "次弾を排出" },
  cuffs: { id: "cuffs", icon: "🔗", name: "手錠", desc: "相手1回休み" },
  saw: { id: "saw", icon: "🪚", name: "のこぎり", desc: "実弾2倍撃" },
  smoke: { id: "smoke", icon: "🚬", name: "タバコ", desc: "HP+1回復" },
};

export const ITEM_POOL = ["magnifier", "beer", "cuffs", "saw", "smoke"];
export const MAX_ITEMS = 4;

export const PRIZE_LADDER = [10, 30, 80, 200, 500, 1200, 3000];

export function prizeForRound(roundNum) {
  const idx = Math.max(0, roundNum - 1);
  if (idx < PRIZE_LADDER.length) return PRIZE_LADDER[idx];
  return PRIZE_LADDER[PRIZE_LADDER.length - 1] * Math.pow(2, idx - PRIZE_LADDER.length + 1);
}

export function hpForRound(roundNum) {
  if (roundNum <= 1) return 3;
  if (roundNum === 2) return 4;
  return 5;
}

function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateMagazine(roundNum = 1, rng = Math.random) {
  const total = roundNum <= 1
    ? 4 + Math.floor(rng() * 2) // 4..5
    : 5 + Math.floor(rng() * 3); // 5..7
  const liveCount = Math.max(1, Math.min(total - 1, Math.round(total * (0.4 + rng() * 0.25))));
  const blankCount = total - liveCount;
  const shells = [];
  for (let i = 0; i < liveCount; i++) shells.push("live");
  for (let i = 0; i < blankCount; i++) shells.push("blank");
  return {
    shells: shuffle(shells, rng),
    initialLive: liveCount,
    initialBlank: blankCount,
  };
}

export function dealItems(side, count, rng = Math.random) {
  const added = [];
  for (let i = 0; i < count; i++) {
    if (side.items.length >= MAX_ITEMS) break;
    const id = ITEM_POOL[Math.floor(rng() * ITEM_POOL.length)];
    side.items.push(id);
    added.push(id);
  }
  return added;
}

export function createTelemetry() {
  return {
    selfShots: 0,
    selfBlanks: 0,
    selfLives: 0,
    sawKills: 0,
    itemsUsed: 0,
    lowHpBold: 0,
    dealerHits: 0,
    bestMoment: null,
  };
}

export function createGame() {
  const g = {
    phase: "playing", // playing | round_win | game_over | cashed_out
    round: 1,
    turn: "player", // player | dealer
    bankPrize: 0,
    maxHp: hpForRound(1),
    player: { hp: hpForRound(1), items: [], cuffed: false },
    dealer: { hp: hpForRound(1), items: [], cuffed: false },
    shells: [],
    initialLive: 0,
    initialBlank: 0,
    sawActive: false,
    knownNextShell: null, // "live" | "blank" | null (player's peek)
    dealerKnownNext: null, // dealer's peek
    lastReveal: null,
    telemetry: createTelemetry(),
    logs: [],
  };
  loadNextMagazine(g, true);
  return g;
}

export function startNextRound(game, rng = Math.random) {
  game.round += 1;
  game.phase = "playing";
  game.turn = "player";
  game.maxHp = hpForRound(game.round);
  game.player = { hp: game.maxHp, items: [], cuffed: false };
  game.dealer = { hp: game.maxHp, items: [], cuffed: false };
  game.sawActive = false;
  game.knownNextShell = null;
  game.dealerKnownNext = null;
  game.logs = [];
  loadNextMagazine(game, true, rng);
  return game;
}

export function loadNextMagazine(game, isRoundStart = false, rng = Math.random) {
  const mag = generateMagazine(game.round, rng);
  game.shells = mag.shells;
  game.initialLive = mag.initialLive;
  game.initialBlank = mag.initialBlank;
  game.knownNextShell = null;
  game.dealerKnownNext = null;
  game.sawActive = false;
  game.lastReveal = { live: mag.initialLive, blank: mag.initialBlank };

  const dealN = isRoundStart ? Math.min(3, 1 + game.round) : 2;
  dealItems(game.player, dealN, rng);
  dealItems(game.dealer, dealN, rng);

  game.logs.unshift({
    kind: "load",
    text: `装填：実弾 ${mag.initialLive}発 ／ 空砲 ${mag.initialBlank}発`,
  });
  return mag;
}

export function shellCounts(game) {
  let live = 0;
  let blank = 0;
  for (const s of game.shells) {
    if (s === "live") live += 1;
    else blank += 1;
  }
  return { live, blank, total: game.shells.length };
}

export function useItem(game, actor, itemIndex) {
  if (game.phase !== "playing" || game.turn !== actor) return { ok: false };
  const side = game[actor];
  const opp = actor === "player" ? game.dealer : game.player;
  if (itemIndex < 0 || itemIndex >= side.items.length) return { ok: false };

  const itemId = side.items[itemIndex];
  if (itemId === "smoke" && side.hp >= game.maxHp) {
    return { ok: false, reason: "HP満タン" };
  }
  if (itemId === "cuffs" && opp.cuffed) {
    return { ok: false, reason: "既に拘束中" };
  }
  if (itemId === "saw" && game.sawActive) {
    return { ok: false, reason: "既に2倍撃中" };
  }

  side.items.splice(itemIndex, 1);
  if (actor === "player") game.telemetry.itemsUsed += 1;
  const who = actor === "player" ? "あなた" : "ディーラー";

  if (itemId === "magnifier") {
    const next = game.shells[0] || null;
    if (actor === "player") {
      game.knownNextShell = next;
      const label = next === "live" ? "実弾（赤）" : "空砲（青）";
      game.logs.unshift({ kind: "info", text: `🔍 虫眼鏡：次の1発は「${label}」だ…！` });
    } else {
      game.dealerKnownNext = next;
      game.logs.unshift({ kind: "info", text: `🔍 ディーラーが虫眼鏡で次弾を覗いた…` });
    }
    return { ok: true, itemId, revealed: next };
  }

  if (itemId === "beer") {
    const ejected = game.shells.shift() || null;
    game.knownNextShell = null;
    game.dealerKnownNext = null;
    const label = ejected === "live" ? "実弾（赤）" : "空砲（青）";
    game.logs.unshift({ kind: "info", text: `🍺 ${who}がビールを一気！排出：${label}` });
    if (game.shells.length === 0) {
      loadNextMagazine(game, false);
      return { ok: true, itemId, ejected, reloaded: true };
    }
    return { ok: true, itemId, ejected, reloaded: false };
  }

  if (itemId === "cuffs") {
    opp.cuffed = true;
    game.logs.unshift({ kind: "info", text: `🔗 ${who}が手錠を装着！相手は次の1ターン休み` });
    return { ok: true, itemId };
  }

  if (itemId === "saw") {
    game.sawActive = true;
    game.logs.unshift({ kind: "warn", text: `🪚 ${who}が銃身を切り詰めた！次弾ダメージ2倍！` });
    return { ok: true, itemId };
  }

  if (itemId === "smoke") {
    side.hp = Math.min(game.maxHp, side.hp + 1);
    game.logs.unshift({ kind: "good", text: `🚬 ${who}が一服して HP+1（残 ${side.hp}）` });
    return { ok: true, itemId };
  }

  return { ok: false };
}

function advanceTurn(game, keepTurn) {
  if (keepTurn) return;
  const next = game.turn === "player" ? "dealer" : "player";
  if (game[next].cuffed) {
    game[next].cuffed = false;
    const skipped = next === "player" ? "あなた" : "ディーラー";
    game.logs.unshift({ kind: "info", text: `🔗 ${skipped}は手錠で1ターン休み！` });
    return;
  }
  game.turn = next;
}

export function fireShot(game, actor, target, rng = Math.random) {
  if (game.phase !== "playing" || game.turn !== actor) return { ok: false };
  if (target !== "self" && target !== "opponent") return { ok: false };
  if (game.shells.length === 0) loadNextMagazine(game, false, rng);

  const shell = game.shells.shift();
  const isLive = shell === "live";
  const dmg = isLive ? (game.sawActive ? 2 : 1) : 0;
  const wasSaw = game.sawActive;
  game.sawActive = false;
  game.knownNextShell = null;
  game.dealerKnownNext = null;

  const targetSideKey = target === "self"
    ? actor
    : (actor === "player" ? "dealer" : "player");
  const targetSide = game[targetSideKey];
  const actorLabel = actor === "player" ? "あなた" : "ディーラー";
  const targetLabel = targetSideKey === "player" ? "自分" : "相手";

  if (actor === "player" && target === "self") {
    game.telemetry.selfShots += 1;
    if (game.player.hp <= 1) game.telemetry.lowHpBold += 1;
    if (isLive) game.telemetry.selfLives += 1;
    else {
      game.telemetry.selfBlanks += 1;
      if (game.player.hp <= 1) {
        game.telemetry.bestMoment = "残りHP1で自分に引き金を引いて空砲生還！";
      }
    }
  }

  if (isLive) {
    targetSide.hp = Math.max(0, targetSide.hp - dmg);
    if (actor === "player" && targetSideKey === "dealer") {
      game.telemetry.dealerHits += 1;
      if (wasSaw) {
        game.telemetry.sawKills += 1;
        game.telemetry.bestMoment = "のこぎり倍撃でディーラーを吹き飛ばした！";
      }
    }
    const extra = wasSaw ? "（💥2倍撃！）" : "";
    game.logs.unshift({
      kind: "live",
      text: `💥 ドーン！${actorLabel}→${targetLabel}：実弾 ${dmg}ダメージ！${extra}`,
    });
  } else {
    const bonus = target === "self" ? " → もう1ターン！" : "";
    game.logs.unshift({
      kind: "blank",
      text: `💨 カチッ…${actorLabel}→${targetLabel}：空砲！${bonus}`,
    });
  }

  // 勝敗チェック
  let reloaded = false;
  if (game.dealer.hp <= 0) {
    game.phase = "round_win";
    game.bankPrize = prizeForRound(game.round);
    game.logs.unshift({
      kind: "good",
      text: `🏆 ROUND ${game.round} 勝利！賞金 ${game.bankPrize}万円！`,
    });
  } else if (game.player.hp <= 0) {
    game.phase = "game_over";
    if (!game.telemetry.bestMoment && game.telemetry.selfLives > 0) {
      game.telemetry.bestMoment = "強気で自分に撃ったら実弾だった…！";
    }
    game.logs.unshift({ kind: "live", text: "💀 敗北…賞金は闇に消えた。" });
  } else {
    const keepTurn = !isLive && target === "self";
    advanceTurn(game, keepTurn);
    if (game.shells.length === 0) {
      loadNextMagazine(game, false, rng);
      reloaded = true;
    }
  }

  return {
    ok: true,
    actor,
    target,
    targetSideKey,
    shell,
    damage: dmg,
    wasSaw,
    reloaded,
    keepTurn: !isLive && target === "self",
  };
}

export function cashOut(game) {
  if (game.phase !== "round_win") return { ok: false };
  game.phase = "cashed_out";
  return { ok: true, prize: game.bankPrize };
}

export function chooseDealerAction(game, rng = Math.random) {
  const { live, blank, total } = shellCounts(game);
  const d = game.dealer;

  // 1. 回復
  const smokeIdx = d.items.indexOf("smoke");
  if (smokeIdx >= 0 && d.hp < game.maxHp && (d.hp <= 2 || rng() < 0.65)) {
    return { kind: "item", index: smokeIdx };
  }

  // 2. 虫眼鏡（中身を知らないとき）
  const magIdx = d.items.indexOf("magnifier");
  if (magIdx >= 0 && game.dealerKnownNext === null && total > 1 && live > 0 && blank > 0) {
    return { kind: "item", index: magIdx };
  }

  // 3. 中身が確定している場合
  if (game.dealerKnownNext === "live") {
    const cuffsIdx = d.items.indexOf("cuffs");
    if (cuffsIdx >= 0 && !game.player.cuffed) return { kind: "item", index: cuffsIdx };
    const sawIdx = d.items.indexOf("saw");
    if (sawIdx >= 0 && !game.sawActive) return { kind: "item", index: sawIdx };
    return { kind: "fire", target: "opponent" };
  }
  if (game.dealerKnownNext === "blank") {
    return { kind: "fire", target: "self" };
  }

  // 4. 確率判断
  const liveProb = total > 0 ? live / total : 0.5;
  const beerIdx = d.items.indexOf("beer");
  if (beerIdx >= 0 && total >= 2 && liveProb >= 0.45 && liveProb <= 0.65 && rng() < 0.4) {
    return { kind: "item", index: beerIdx };
  }

  const sawIdx = d.items.indexOf("saw");
  if (sawIdx >= 0 && !game.sawActive && liveProb >= 0.68) {
    return { kind: "item", index: sawIdx };
  }

  const cuffsIdx = d.items.indexOf("cuffs");
  if (cuffsIdx >= 0 && !game.player.cuffed && liveProb >= 0.6 && total >= 2) {
    return { kind: "item", index: cuffsIdx };
  }

  if (liveProb === 1) return { kind: "fire", target: "opponent" };
  if (liveProb === 0) return { kind: "fire", target: "self" };

  // 連勝するほど読みが鋭い
  const skill = Math.min(0.92, 0.55 + (game.round - 1) * 0.12);
  if (liveProb >= 0.52) return { kind: "fire", target: "opponent" };
  if (liveProb <= 0.36 && rng() < skill) return { kind: "fire", target: "self" };
  return { kind: "fire", target: rng() < 0.55 ? "opponent" : "self" };
}

export function buildDiagnosis(game) {
  const t = game.telemetry;
  const cashed = game.phase === "cashed_out";
  const bravery = Math.min(100, Math.max(8, 25 + t.selfShots * 18 + t.lowHpBold * 25 + t.sawKills * 15 - (cashed && game.round <= 1 ? 15 : 0)));
  const coward = Math.max(0, 100 - bravery);

  let title = "🎲 勝負師の卵";
  if (t.lowHpBold >= 1 && t.selfBlanks >= 1) title = "🧠 氷の心理術師";
  else if (t.selfShots >= 3 && t.selfLives === 0) title = "✨ 運命の申し子";
  else if (t.sawKills >= 1 && bravery >= 70) title = "🔥 脳筋ギャンブラー";
  else if (cashed && game.round === 1) title = "🏃 ギリギリ臆病者";
  else if (game.phase === "game_over" && t.selfLives >= 1) title = "💥 漢気の自爆王";
  else if (cashed && game.bankPrize >= 80) title = "👑 闇カジノの覇者";

  let moment = t.bestMoment;
  if (!moment) {
    if (cashed) moment = `${game.bankPrize}万円を前に華麗に持ち逃げ成功！`;
    else if (t.selfBlanks >= 1) moment = `自分に引き金を引いて空砲生還（計${t.selfBlanks}回）！`;
    else moment = "ギリギリの確率戦でディーラーと殴り合った！";
  }

  return {
    title,
    bravery,
    coward,
    moment,
    prize: cashed ? game.bankPrize : 0,
    round: game.round,
    won: cashed,
  };
}

export function formatShareText(game) {
  const d = buildDiagnosis(game);
  const outcome = d.won ? `💰 ${d.prize}万円 持ち逃げ！（R${d.round}制覇）` : `💀 R${d.round} で破産…`;
  return [
    "🎲 DEADLOCK｜闇カジノの1発勝負",
    `称号：${d.title}`,
    outcome,
    `度胸 ${d.bravery}% ／ ビビり度 ${d.coward}%`,
    `名シーン：「${d.moment}」`,
  ].join("\n");
}
