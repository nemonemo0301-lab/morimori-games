import assert from "node:assert/strict";
import { createGame, resolveTurn, buildRanking, formatShareText } from "../games/keihi/keihi_core.js";

// 1. 摘発成功＋濡れ衣＋確定内部監査（sus >= 5）＋3ターン完走
{
  const g = createGame("Aさん");
  const r1 = resolveTurn(g, "big", () => 0.0, { npc_bucho: "audit", npc_takashi: "work" });
  assert.equal(r1.finished, false);
  assert.ok(r1.events.some((e) => e.text.includes("摘発成功")));
  assert.equal(g.players.me.money, 0);
  assert.equal(g.players.me.sus, 3);
  assert.equal(g.players.npc_bucho.money, 5);

  const r2 = resolveTurn(g, "big", () => 0.0, { npc_bucho: "work", npc_takashi: "work" });
  assert.ok(r2.events.some((e) => e.text.includes("内部監査発動")));
  assert.equal(g.players.me.money, -4);
  assert.equal(g.players.me.sus, 0);

  const r3 = resolveTurn(g, "audit", () => 0.0, { npc_bucho: "work", npc_takashi: "work" });
  assert.equal(r3.finished, true);
  assert.ok(r3.events.some((e) => e.text.includes("濡れ衣")));
  assert.ok(r3.ranking.some((r) => r.tag.includes("伝説の経理マスター")));
  assert.ok(formatShareText(r3.ranking).includes("架空社畜カンパニー決算"));
}

// 2. 疑惑4の50%内部監査（発動 vs ギリギリセーフ）
{
  const gCaught = createGame("A");
  gCaught.players.me.sus = 3;
  const rCaught = resolveTurn(gCaught, "small", () => 0.1, { npc_bucho: "work", npc_takashi: "work" });
  assert.ok(rCaught.events.some((e) => e.text.includes("内部監査発動")));
  assert.equal(gCaught.players.me.money, -4);

  const gSafe = createGame("A");
  gSafe.players.me.sus = 3;
  const rSafe = resolveTurn(gSafe, "small", () => 0.9, { npc_bucho: "work", npc_takashi: "work" });
  assert.ok(rSafe.events.some((e) => e.text.includes("ギリギリセーフ")));
  assert.equal(gSafe.players.me.money, 3);
  assert.equal(gSafe.players.me.sus, 4);
}

// 3. 同点全員1位なら最下位ラベルを出さない
{
  const g = createGame("X");
  g.players.me.money = 7;
  g.players.npc_bucho.money = 7;
  g.players.npc_takashi.money = 7;
  const ranking = buildRanking(g);
  assert.ok(ranking.every((r) => r.rank === 1 && r.medal === "🥇"));
  assert.ok(ranking.every((r) => !r.tag.includes("始末書作成係")));
}

console.log("ALL KEIHI_CORE TESTS PASS");
