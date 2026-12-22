export const MAX_TURNS = 3;
export const AUDIT_THRESHOLD = 4;
export const AUDIT_HARD_THRESHOLD = 5;

export const NPCS = [
  ["npc_bucho", "🤖部長"],
  ["npc_takashi", "🤖たかし"],
];

export const ACTIONS = [
  { id: "small", icon: "🍱", label: "小さく抜く", sub: "+3万 / 疑+1", btnClass: "btn" },
  { id: "big", icon: "💼", label: "ドカンと抜く", sub: "+10万 / 疑+3", btnClass: "btn danger" },
  { id: "work", icon: "💻", label: "まじめに働く", sub: "+1万 / 疑-2", btnClass: "btn primary" },
  { id: "audit", icon: "🕵️", label: "経理監査する", sub: "摘発+5万 / 濡れ衣-3万", btnClass: "btn ghost" },
];

export const FLAVOR = {
  small: [
    "会議用プリン(自分用)を精算",
    "謎の高級カフェ代を接待費に",
    "私物の付箋とボールペンを経費化",
    "コンビニおにぎり「打ち合わせ代」",
  ],
  big: [
    "架空の大阪出張費をドカンと計上",
    "社長の高級ソファ代を自分宛てに",
    "謎の『量子研修合宿』を領収書作成",
    "タクシー代を北海道往復で請求",
  ],
  work: [
    "深夜残業で完璧なアリバイ作成",
    "誰も見ないExcel表を美しく整形",
    "領収書のノリ付けを全力で遂行",
    "給湯室のスポンジ交換で徳を積む",
  ],
  audit: [
    "電卓を叩きながら鋭い視線を送る",
    "シュレッダー横で張り込み捜査",
    "経理部のメガネを光らせて突撃",
  ],
};

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

export function sanitizeName(raw) {
  const s = String(raw ?? "").trim();
  return s ? s.slice(0, 16) : "あなた";
}

export function createGame(playerName = "あなた") {
  const players = {
    me: { id: "me", name: sanitizeName(playerName), money: 0, sus: 0, busts: 0, npc: false },
  };
  for (const [id, name] of NPCS) {
    players[id] = { id, name, money: 0, sus: 0, busts: 0, npc: true };
  }
  return {
    active: true,
    turn: 1,
    players,
    history: [],
  };
}

export function chooseNpcAction(id, sus, rng = Math.random) {
  if (sus >= 3) return pick(["work", "work", "audit", "small"], rng);
  if (id === "npc_bucho") return pick(["big", "small", "work", "audit"], rng);
  return pick(["small", "small", "work", "audit", "big"], rng);
}

export function resolveTurn(game, playerAction, rng = Math.random, npcOverride = null) {
  if (!game.active) throw new Error("game already finished");
  const valid = new Set(["small", "big", "work", "audit"]);
  if (!valid.has(playerAction)) throw new Error("invalid action");

  const players = game.players;
  const choices = { me: playerAction };
  for (const [id] of NPCS) {
    if (npcOverride && npcOverride[id]) {
      choices[id] = npcOverride[id];
    } else {
      choices[id] = chooseNpcAction(id, Number(players[id]?.sus || 0), rng);
    }
  }

  const turn = game.turn;
  const events = [
    { kind: "header", text: `📣 ターン ${turn}/${MAX_TURNS} 開票結果！` },
  ];

  const gains = {};
  const thieves = [];
  const auditors = [];

  for (const [pk, act] of Object.entries(choices)) {
    const p = players[pk];
    const desc = pick(FLAVOR[act], rng);
    if (act === "small") {
      gains[pk] = 3;
      p.sus = Number(p.sus || 0) + 1;
      thieves.push(pk);
      events.push({ kind: "normal", text: `🍱 ${p.name}: ${desc}（+3万 / 疑+1）` });
    } else if (act === "big") {
      gains[pk] = 10;
      p.sus = Number(p.sus || 0) + 3;
      thieves.push(pk);
      events.push({ kind: "normal", text: `💼 ${p.name}: ${desc}（+10万 / 疑+3）` });
    } else if (act === "work") {
      gains[pk] = 1;
      p.sus = Math.max(0, Number(p.sus || 0) - 2);
      events.push({ kind: "normal", text: `💻 ${p.name}: ${desc}（+1万 / 疑-2）` });
    } else {
      gains[pk] = 0;
      auditors.push(pk);
      events.push({ kind: "normal", text: `🕵️ ${p.name}: ${desc}` });
    }
  }

  const busted = new Set();
  for (const ak of auditors) {
    const targets = thieves.filter((t) => t !== ak && !busted.has(t));
    const aName = players[ak].name;
    if (targets.length > 0) {
      const target = pick(targets, rng);
      busted.add(target);
      gains[target] = 0;
      gains[ak] = (gains[ak] || 0) + 5;
      players[target].busts = Number(players[target].busts || 0) + 1;
      events.push({
        kind: "alert",
        text: `⚡ 摘発成功！${players[target].name} の今回分を没収！${aName} に報奨金+5万！`,
      });
    } else {
      gains[ak] = (gains[ak] || 0) - 3;
      events.push({
        kind: "alert",
        text: `💦 濡れ衣…！誰も抜いていなかったため ${aName} は謝罪罰金-3万`,
      });
    }
  }

  for (const [pk, delta] of Object.entries(gains)) {
    const p = players[pk];
    const susNow = Number(p.sus || 0);
    const act = choices[pk];
    if ((act === "small" || act === "big") && !busted.has(pk) && susNow >= AUDIT_THRESHOLD) {
      const caught = susNow >= AUDIT_HARD_THRESHOLD || rng() < 0.5;
      if (caught) {
        p.money = Number(p.money || 0) - 4;
        p.sus = 0;
        events.push({
          kind: "alert",
          text: `🚨 内部監査発動！${p.name} の今回分没収＋罰金-4万（疑惑リセット）`,
        });
      } else {
        p.money = Number(p.money || 0) + delta;
        events.push({
          kind: "safe",
          text: `😅 ${p.name} は疑惑${susNow}でギリギリセーフ！監査がトイレに行っていた…`,
        });
      }
    } else {
      p.money = Number(p.money || 0) + delta;
      if (susNow >= AUDIT_HARD_THRESHOLD) {
        p.sus = 0;
      }
    }
  }

  game.history.push({ turn, choices, events });

  let ranking = null;
  if (turn >= MAX_TURNS) {
    game.active = false;
    ranking = buildRanking(game);
  } else {
    game.turn = turn + 1;
  }

  return { events, ranking, finished: !game.active };
}

export function buildRanking(game) {
  const list = Object.values(game.players).sort((a, b) => b.money - a.money);
  const maxM = Math.max(...list.map((p) => p.money));
  const minM = Math.min(...list.map((p) => p.money));

  return list.map((p) => {
    const money = Number(p.money || 0);
    const rank = 1 + list.filter((o) => Number(o.money || 0) > money).length;
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}位`;
    let tag = "";
    if (money === maxM) {
      tag = money >= 0 ? "【伝説の経理マスター】" : "【ギリギリ始末書回避】";
    } else if (money === minM && maxM > minM) {
      tag = "【始末書作成係】";
    }
    if (Number(p.busts || 0) >= 1 && money !== maxM) {
      tag = (tag ? tag + " " : "") + "🕵️社内の犬";
    }
    return {
      id: p.id,
      name: p.name,
      money,
      busts: p.busts,
      rank,
      medal,
      tag,
      isTop: money === maxM,
      isMe: p.id === "me",
    };
  });
}

export function formatMoney(n) {
  return (n >= 0 ? `+${n}` : `${n}`) + "万";
}

export function formatShareText(ranking) {
  const lines = ["🏆 架空社畜カンパニー決算（Web版）"];
  for (const r of ranking) {
    const tag = r.tag ? ` ${r.tag}` : "";
    lines.push(`${r.medal} ${r.name}: ${formatMoney(r.money)}円${tag}`);
  }
  return lines.join("\n");
}
