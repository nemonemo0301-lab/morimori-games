export const MAX_ROUNDS = 3;
export const CHARGE_DURATION_MS = 3500;

export const MENKOS = [
  {
    id: "kaiju",
    name: "怪獣キング",
    shape: "round",
    icon: "🦖",
    desc: "バランス型の王道メンコ",
    weight: 3,
    wind: 3,
    flip: 3,
    theme: "red",
  },
  {
    id: "express",
    name: "昭和急行",
    shape: "rect",
    icon: "🚃",
    desc: "どっしり安定・めくられにくい",
    weight: 5,
    wind: 2,
    flip: 2,
    theme: "blue",
  },
  {
    id: "ramen",
    name: "屋台ラーメン",
    shape: "round",
    icon: "🍜",
    desc: "連打ブースト型・風圧が溜まりやすい",
    weight: 2,
    wind: 5,
    flip: 3,
    theme: "amber",
  },
  {
    id: "president",
    name: "黄金社長",
    shape: "rect",
    icon: "👑",
    desc: "一撃ロマン型・めくり力が高い",
    weight: 2,
    wind: 3,
    flip: 5,
    theme: "gold",
  },
  {
    id: "takashi",
    name: "たかし製メカ",
    shape: "round",
    icon: "🤖",
    desc: "堅実だけどちょっとクセ強",
    weight: 4,
    wind: 3,
    flip: 2,
    theme: "green",
  },
];

export function getMenko(id) {
  return MENKOS.find((m) => m.id === id) || MENKOS[0];
}

export function pickNpcMenko(playerId, rng = Math.random) {
  const pool = MENKOS.filter((m) => m.id !== playerId);
  return pool[Math.floor(rng() * pool.length)];
}

export function windGainPerTap(menko) {
  // wind: 2..5 -> 1タップあたり 約5.6% 〜 9.5%（11〜18連打で100%到達）
  return 3.0 + menko.wind * 1.3;
}

export function chargeDurationForStreak(streak) {
  const s = Math.max(0, Number(streak || 0));
  return Math.max(1600, CHARGE_DURATION_MS - s * 200);
}

export function npcBonusForStreak(streak) {
  const s = Math.max(0, Number(streak || 0));
  return Math.min(30, s * 3);
}

export function npcWindForStreak(streak, rng = Math.random) {
  const s = Math.max(0, Number(streak || 0));
  const base = Math.min(94, 42 + s * 7);
  const variance = (rng() - 0.5) * 24;
  return Math.round(Math.max(25, Math.min(100, base + variance)));
}

export function createBattle(playerMenkoId, streak = 0, rng = Math.random) {
  const player = getMenko(playerMenkoId);
  const npc = pickNpcMenko(player.id, rng);
  return {
    active: true,
    round: 1,
    streak,
    chargeDurationMs: chargeDurationForStreak(streak),
    npcBonus: npcBonusForStreak(streak),
    player,
    npc,
    playerTotalPower: 0,
    npcTotalPower: 0,
    playerFlipped: false,
    npcFlipped: false,
    winner: null, // "player" | "npc"
    bestWindThisMatch: 0,
    history: [],
  };
}

export function calcAttack(attacker, windPct, rng = Math.random, difficultyBonus = 0) {
  const clamped = Math.max(0, Math.min(100, Number(windPct || 0)));
  const bonus = clamped >= 100 ? 12 : clamped >= 85 ? 6 : 0;
  const jitter = (rng() - 0.5) * 14;
  return Math.round(clamped * 0.58 + attacker.flip * 6 + bonus + difficultyBonus + jitter);
}

export function calcResist(defender, difficultyBonus = 0) {
  return Math.round(36 + defender.weight * 9 + difficultyBonus);
}

export function resolvePlayerSlam(battle, windPct, rng = Math.random) {
  if (!battle.active) throw new Error("battle already finished");
  const clamped = Math.round(Math.max(0, Math.min(100, Number(windPct || 0))));
  if (clamped > battle.bestWindThisMatch) battle.bestWindThisMatch = clamped;

  const npcBonus = npcBonusForStreak(battle.streak);
  const attack = calcAttack(battle.player, clamped, rng, 0);
  const resist = calcResist(battle.npc, npcBonus);
  const flipped = attack >= resist;

  battle.playerTotalPower += attack;
  if (flipped) {
    battle.npcFlipped = true;
    battle.active = false;
    battle.winner = "player";
  }

  return {
    windPct: clamped,
    attack,
    resist,
    flipped,
    msg: flipped
      ? `💥 ドカーン！風圧${clamped}%（力${attack} vs 耐${resist}）→ ${battle.npc.name} が裏返った！`
      : `💨 バチン！風圧${clamped}%（力${attack} vs 耐${resist}）→ あと一歩！耐えられた！`,
  };
}

export function resolveNpcCounter(battle, rng = Math.random) {
  if (!battle.active) throw new Error("battle already finished");
  const npcWind = npcWindForStreak(battle.streak, rng);
  const npcBonus = npcBonusForStreak(battle.streak);
  const attack = calcAttack(battle.npc, npcWind, rng, Math.round(npcBonus * 0.7));
  const resist = calcResist(battle.player, 0);
  const flipped = attack >= resist;

  battle.npcTotalPower += attack;
  let decidedByTotal = false;

  if (flipped) {
    battle.playerFlipped = true;
    battle.active = false;
    battle.winner = "npc";
  } else if (battle.round >= MAX_ROUNDS) {
    decidedByTotal = true;
    battle.active = false;
    battle.winner = battle.playerTotalPower >= battle.npcTotalPower ? "player" : "npc";
  } else {
    battle.round += 1;
  }

  const msg = flipped
    ? `😱 反撃！相手の風圧${npcWind}%（力${attack} vs 耐${resist}）→ ${battle.player.name} が裏返された…`
    : decidedByTotal
      ? `⚖️ 3ラウンド終了！累計パワー判定（あなた ${battle.playerTotalPower} vs 相手 ${battle.npcTotalPower}）`
      : `🛡️ セーフ！相手の風圧${npcWind}%（力${attack} vs 耐${resist}）をギリギリ耐えた！`;

  return {
    windPct: npcWind,
    attack,
    resist,
    flipped,
    decidedByTotal,
    msg,
  };
}

export function formatShareText(battle, newStreak) {
  const resultLabel = battle.winner === "player" ? `🏆 勝利！（${newStreak}連勝中）` : "💦 敗北…リベンジ希望！";
  return [
    "💥 爆風メンコバトル結果",
    `${battle.player.icon}${battle.player.name} vs ${battle.npc.icon}${battle.npc.name}`,
    resultLabel,
    `最高風圧: ${battle.bestWindThisMatch}% / 累計パワー: ${battle.playerTotalPower}`,
  ].join("\n");
}
