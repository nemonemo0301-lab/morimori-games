import assert from "node:assert/strict";
import {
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
} from "../games/deadlock/deadlock_core.js";

// 1. 初期装填と弾数カウント
{
  const g = createGame();
  const c = shellCounts(g);
  assert.ok(c.live >= 1 && c.blank >= 1 && c.total >= 4);
}

// 2. 自分に空砲 -> もう1ターン維持
{
  const g = createGame();
  g.shells = ["blank", "live"];
  const r = fireShot(g, "player", "self");
  assert.equal(r.ok, true);
  assert.equal(r.shell, "blank");
  assert.equal(r.keepTurn, true);
  assert.equal(g.turn, "player");
}

// 3. 虫眼鏡・のこぎり・手錠・ビール・タバコの動作
{
  const g = createGame();
  g.shells = ["live", "blank", "live"];
  g.player.items = ["magnifier", "saw", "cuffs", "beer"];
  const m = useItem(g, "player", 0);
  assert.equal(m.revealed, "live");
  assert.equal(g.knownNextShell, "live");

  const s = useItem(g, "player", 0);
  assert.equal(s.itemId, "saw");
  assert.equal(g.sawActive, true);

  const c = useItem(g, "player", 0);
  assert.equal(c.itemId, "cuffs");
  assert.equal(g.dealer.cuffed, true);

  // のこぎり倍撃で2ダメージ＆相手は手錠でターンが戻る
  const hp0 = g.dealer.hp;
  const shot = fireShot(g, "player", "opponent");
  assert.equal(shot.damage, 2);
  assert.equal(g.dealer.hp, hp0 - 2);
  assert.equal(g.turn, "player");
  assert.equal(g.dealer.cuffed, false);
}

// 4. 勝利 -> 持ち逃げ or 倍プッシュ続行 -> 性格診断＆シェア文
{
  const g = createGame();
  g.dealer.hp = 1;
  g.shells = ["live", "blank"];
  fireShot(g, "player", "opponent");
  assert.equal(g.phase, "round_win");
  assert.equal(g.bankPrize, prizeForRound(1));

  // 倍プッシュでR2へ
  startNextRound(g);
  assert.equal(g.round, 2);
  assert.equal(g.phase, "playing");

  g.dealer.hp = 1;
  g.shells = ["live", "blank"];
  fireShot(g, "player", "opponent");
  assert.equal(g.bankPrize, prizeForRound(2));

  cashOut(g);
  assert.equal(g.phase, "cashed_out");
  const d = buildDiagnosis(g);
  assert.equal(d.won, true);
  assert.equal(d.prize, prizeForRound(2));
  assert.ok(formatShareText(g).includes("DEADLOCK"));
}

// 5. ディーラーAIが有効な手を返す
{
  const g = createGame();
  g.turn = "dealer";
  g.shells = ["live"];
  g.dealer.items = [];
  const act = chooseDealerAction(g);
  assert.equal(act.kind, "fire");
  assert.equal(act.target, "opponent");
}

console.log("ALL DEADLOCK_CORE TESTS PASS");
