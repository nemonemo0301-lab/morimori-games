import assert from "node:assert/strict";
import {
  MAX_GAUGE,
  MAX_HP,
  STAGES,
  WEAPONS,
  WINS_NEEDED,
  attackSpec,
  createMatch,
  formatShareText,
  stepMatch,
} from "../games/shadow-ninja/shadow_core.js";

// 1. 移動・ジャンプの物理挙動
{
  const m = createMatch(0);
  const x0 = m.player.x;
  for (let i = 0; i < 10; i++) {
    stepMatch(m, { right: true, jump: i === 0 }, 0.03, () => 0.99);
  }
  assert.ok(m.player.x > x0);
  assert.ok(m.player.y > 0);
}

// 2. 弱攻撃・強攻撃の命中とガード軽減＋ゲージ増加
{
  const m = createMatch(0, { playerWeapon: "dual", stageId: "sunset" });
  assert.equal(m.player.weapon, "dual");
  assert.equal(m.stageId, "sunset");
  m.player.x = 0;
  m.cpu.x = 1.3;
  m.cpu.aiCooldown = 99;
  m.cpu.aiAction = "idle";

  stepMatch(m, { light: true }, 0.016, () => 0.99);
  let sawHit = false;
  for (let i = 0; i < 25; i++) {
    stepMatch(m, {}, 0.02, () => 0.99);
    if (m.events.some((e) => e.type === "hit" && e.attack === "light")) sawHit = true;
  }
  assert.equal(sawHit, true);
  assert.ok(m.cpu.hp < MAX_HP);
  assert.ok(m.player.gauge > 0);

  // ガード時はダメージが小さい
  const hpBeforeGuard = m.cpu.hp;
  m.player.state = "idle";
  m.player.x = 0;
  m.cpu.x = 1.3;
  m.cpu.state = "guard";
  m.cpu.facing = -1;
  m.cpu.aiAction = "guard";
  m.cpu.aiCooldown = 99;
  stepMatch(m, { heavy: true }, 0.016, () => 0.99);
  for (let i = 0; i < 30; i++) {
    stepMatch(m, {}, 0.02, () => 0.99);
  }
  const taken = hpBeforeGuard - m.cpu.hp;
  assert.ok(taken > 0 && taken < 24, `expected guarded damage < 24, got ${taken}`);
}

// 3. 武器差（薙刀のリーチ > 刀 > 二刀流）＋ ステージ3種
{
  assert.equal(WEAPONS.length, 3);
  assert.equal(STAGES.length, 3);
  const k = attackSpec({ weapon: "katana" }, "heavy");
  const d = attackSpec({ weapon: "dual" }, "heavy");
  const n = attackSpec({ weapon: "naginata" }, "heavy");
  assert.ok(n.reach > k.reach && k.reach > d.reach);
  assert.ok(d.gaugeOnHit > k.gaugeOnHit);
}

// 4. 必殺技「影斬り」発動と大ダメージ
{
  const m = createMatch(0, { playerWeapon: "katana", stageId: "snow" });
  m.player.gauge = MAX_GAUGE;
  m.player.x = 0;
  m.cpu.x = 2.6;
  m.cpu.aiCooldown = 99;
  m.cpu.aiAction = "idle";
  stepMatch(m, { special: true }, 0.016, () => 0.99);
  assert.equal(m.player.state, "special");
  assert.equal(m.player.gauge, 0);
  let sawSpecialHit = false;
  for (let i = 0; i < 35; i++) {
    stepMatch(m, {}, 0.02, () => 0.99);
    if (m.events.some((e) => e.type === "hit" && e.attack === "special")) sawSpecialHit = true;
  }
  assert.equal(sawSpecialHit, true);
  assert.ok(m.cpu.hp <= MAX_HP - 38);
}

// 5. 2本先取（BO3）でマッチ決着
{
  const m = createMatch(1);
  m.cpu.hp = 1;
  m.player.x = 0;
  m.cpu.x = 1.2;
  m.cpu.aiCooldown = 99;
  m.cpu.aiAction = "idle";

  stepMatch(m, { light: true }, 0.016, () => 0.99);
  for (let i = 0; i < 20; i++) stepMatch(m, {}, 0.02, () => 0.99);
  assert.equal(m.playerWins, 1);
  assert.equal(m.phase, "round_over");

  for (let i = 0; i < 50; i++) stepMatch(m, {}, 0.05, () => 0.99);
  assert.equal(m.round, 2);
  assert.equal(m.phase, "fighting");

  m.cpu.hp = 1;
  m.player.x = 0;
  m.cpu.x = 1.2;
  m.cpu.aiCooldown = 99;
  m.cpu.aiAction = "idle";
  stepMatch(m, { light: true }, 0.016, () => 0.99);
  for (let i = 0; i < 20; i++) stepMatch(m, {}, 0.02, () => 0.99);

  assert.equal(m.playerWins, WINS_NEEDED);
  assert.equal(m.phase, "match_over");
  assert.equal(m.winner, "player");
  assert.ok(formatShareText(m, 2).includes("影刃（KAGEBA）3D"));
}

console.log("ALL SHADOW_CORE TESTS PASS");
