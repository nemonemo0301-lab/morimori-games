const GAMES = [
  {
    slug: "deadlock",
    title: "🎲 DEADLOCK｜闇カジノの1発勝負",
    status: "PLAYABLE",
    href: "./games/deadlock/",
    desc: "実弾/空砲カウント×アイテム5種の極限心理戦！勝てば「持ち逃げ」か「倍プッシュ」。終局の性格診断＆名シーンをLINEに貼って盛り上がろう。",
    tags: ["NEW", "心理戦", "性格診断＆コピー"],
  },
  {
    slug: "shadow-ninja",
    title: "⚔️ 影刃（KAGEBA）3D",
    status: "PLAYABLE",
    href: "./games/shadow-ninja/",
    desc: "シャドウファイト風の3D忍者格ゲー！必殺「影斬り」・武器3種・ステージ3種・効果音つき。",
    tags: ["3D格ゲー", "Three.js", "2本先取"],
  },
  {
    slug: "menko",
    title: "💥 激突！爆風メンコバトル",
    status: "PLAYABLE",
    href: "./games/menko/",
    desc: "連打で風圧をためて一気にひっくり返せ！連勝するほど相手強化＆制限時間が短くなるスリル満点バトル。",
    tags: ["連打バトル", "メンコ5種", "連勝モード"],
  },
  {
    slug: "keihi",
    title: "🏢 架空社畜カンパニー｜ギリギリ経費ゲーム",
    status: "PLAYABLE",
    href: "./games/keihi/",
    desc: "バレずに一番稼いだ社員が勝ち！🤖部長・🤖たかしを相手に3ターン勝負。疑惑4は50%で内部監査、5以上で確定アウト。",
    tags: ["1人＋NPC2人", "3ターン制", "スマホ対応"],
  },
];

function renderPortal() {
  const root = document.getElementById("game-list");
  if (!root) return;
  root.textContent = "";

  for (const g of GAMES) {
    const el = document.createElement(g.href ? "a" : "div");
    el.className = "game-card" + (g.href ? "" : " coming-soon");
    if (g.href) el.href = g.href;

    const top = document.createElement("div");
    top.className = "game-top";

    const title = document.createElement("h3");
    title.className = "game-title";
    title.textContent = g.title;

    const badge = document.createElement("span");
    badge.className = "tag" + (g.status === "PLAYABLE" ? "" : " gray");
    badge.textContent = g.status === "PLAYABLE" ? "今すぐ遊ぶ" : "準備中";

    top.append(title, badge);

    const desc = document.createElement("p");
    desc.className = "muted";
    desc.textContent = g.desc;

    const meta = document.createElement("div");
    meta.className = "game-meta";
    for (const t of g.tags) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = t;
      meta.appendChild(chip);
    }

    el.append(top, desc, meta);
    root.appendChild(el);
  }
}

document.addEventListener("DOMContentLoaded", renderPortal);
