import assert from "node:assert/strict";
import {
  MENKOS,
  chargeDurationForStreak,
  npcBonusForStreak,
  npcWindForStreak,
  createBattle,
  formatShareText,
  resolveNpcCounter,
  resolvePlayerSlam,
  windGainPerTap,
} from "../games/menko/menko_core.js";

// 1. メンコ5種類と風圧ゲインの妥当性
assert.equal(MENKOS.length, 5);
assert.ok(windGainPerTap(MENKOS[2]) > windGainPerTap(MENKOS[1])); // 屋台ラーメン > 昭和急行

// 2. 高風圧＋高フリップ（黄金社長）なら1発で裏返して勝利
{
  const b = createBattle("president", 0, () => 0.9);
  const res = resolvePlayerSlam(b, 100, () => 0.9);
  assert.equal(res.flipped, true);
  assert.equal(b.active, false);
  assert.equal(b.winner, "player");
  assert.ok(formatShareText(b, 1).includes("爆風メンコバトル結果"));
}

// 3. 低風圧だと耐えられ、反撃で負ける場合がある
{
  const b = createBattle("ramen", 2, () => 0.1);
  const slam = resolvePlayerSlam(b, 10, () => 0.1);
  assert.equal(slam.flipped, false);
  assert.equal(b.active, true);
  const counter = resolveNpcCounter(b, () => 0.99);
  assert.equal(counter.flipped, true);
  assert.equal(b.winner, "npc");
}

// 4. 3ラウンド耐え切った場合は累計パワーで必ず決着する
{
  const b = createBattle("express", 0, () => 0.0);
  for (let r = 1; r <= 3; r++) {
    const slam = resolvePlayerSlam(b, 0, () => 0.0);
    assert.equal(slam.flipped, false);
    const counter = resolveNpcCounter(b, () => 0.0);
    if (r < 3) {
      assert.equal(b.active, true);
      assert.equal(b.round, r + 1);
    } else {
      assert.equal(counter.decidedByTotal, true);
      assert.equal(b.active, false);
      assert.ok(b.winner === "player" || b.winner === "npc");
    }
  }
}


// 5. 連勝するたびに相手強化＆制限時間短縮される
{
  assert.equal(chargeDurationForStreak(0), 3500);
  assert.equal(chargeDurationForStreak(3), 2900);
  assert.equal(chargeDurationForStreak(10), 1600);
  assert.equal(chargeDurationForStreak(20), 1600);
  assert.equal(npcBonusForStreak(0), 0);
  assert.equal(npcBonusForStreak(3), 9);
  assert.equal(npcBonusForStreak(12), 30);
  assert.ok(npcWindForStreak(6, () => 0.5) > npcWindForStreak(0, () => 0.5));
  const b5 = createBattle("kaiju", 5, () => 0.2);
  assert.equal(b5.chargeDurationMs, 2500);
  assert.equal(b5.npcBonus, 15);
}

console.log("ALL MENKO_CORE TESTS PASS");
