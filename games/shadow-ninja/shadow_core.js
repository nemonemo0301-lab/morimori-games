export const STAGE_HALF_WIDTH = 5.4;
export const GROUND_Y = 0;
export const GRAVITY = -26;
export const JUMP_VEL = 10.6;
export const MOVE_SPEED = 4.4;
export const ROUND_TIME = 60;
export const WINS_NEEDED = 2;
export const MAX_HP = 100;
export const MIN_SEPARATION = 0.92;

export const ATTACKS = {
  light: {
    duration: 0.34,
    activeStart: 0.09,
    activeEnd: 0.21,
    reach: 1.85,
    damage: 11,
    guardDamage: 3,
    knockback: 3.1,
    hitstun: 0.24,
    hitstop: 0.045,
  },
  heavy: {
    duration: 0.62,
    activeStart: 0.21,
    activeEnd: 0.37,
    reach: 2.55,
    damage: 24,
    guardDamage: 7,
    knockback: 5.8,
    hitstun: 0.42,
    hitstop: 0.085,
  },
};

export function createFighter(id, x, facing) {
  return {
    id,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: MAX_HP,
    state: "idle", // idle | walk | jump | light | heavy | guard | hitstun | ko
    stateTime: 0,
    attackHit: false,
    flashTime: 0,
    aiCooldown: 0.25,
    aiAction: "idle",
  };
}

export function createMatch(streak = 0) {
  const m = {
    phase: "fighting", // fighting | round_over | match_over
    round: 1,
    timer: ROUND_TIME,
    playerWins: 0,
    cpuWins: 0,
    winner: null, // "player" | "cpu" | null
    roundWinner: null,
    roundPause: 0,
    hitstop: 0,
    shake: 0,
    streak: Math.max(0, Number(streak || 0)),
    player: createFighter("player", -2.2, 1),
    cpu: createFighter("cpu", 2.2, -1),
    events: [],
  };
  return m;
}

export function resetRound(match) {
  match.round += 1;
  match.timer = ROUND_TIME;
  match.phase = "fighting";
  match.roundWinner = null;
  match.roundPause = 0;
  match.hitstop = 0;
  match.shake = 0;
  match.player = createFighter("player", -2.2, 1);
  match.cpu = createFighter("cpu", 2.2, -1);
  match.events = [];
}

function emptyInput() {
  return { left: false, right: false, jump: false, light: false, heavy: false, guard: false };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function computeCpuInput(match, dt, rng = Math.random) {
  const cpu = match.cpu;
  const pl = match.player;
  const inp = emptyInput();
  if (match.phase !== "fighting" || cpu.state === "ko" || cpu.state === "hitstun") return inp;

  const dist = Math.abs(pl.x - cpu.x);
  const diff = Math.min(1, match.streak * 0.14); // 0..1
  cpu.aiCooldown -= dt;

  // 反応してガード
  const plAttacking = pl.state === "light" || pl.state === "heavy";
  if (plAttacking && dist < 2.65 && cpu.state !== "light" && cpu.state !== "heavy") {
    if (cpu.aiAction === "guard" || rng() < (0.28 + diff * 0.42) * dt * 8) {
      inp.guard = true;
      cpu.aiAction = "guard";
      if (cpu.aiCooldown <= 0) cpu.aiCooldown = 0.25;
      return inp;
    }
  }

  if (cpu.aiCooldown <= 0) {
    cpu.aiCooldown = Math.max(0.14, 0.42 - diff * 0.22) + rng() * 0.18;
    const r = rng();
    if (dist > 2.55) {
      cpu.aiAction = r < 0.78 ? "approach" : (r < 0.9 ? "jump_in" : "idle");
    } else if (dist > 1.85) {
      if (r < 0.34 + diff * 0.18) cpu.aiAction = "heavy";
      else if (r < 0.65) cpu.aiAction = "approach";
      else if (r < 0.82) cpu.aiAction = "guard";
      else cpu.aiAction = "retreat";
    } else {
      if (r < 0.36 + diff * 0.16) cpu.aiAction = "light";
      else if (r < 0.54 + diff * 0.12) cpu.aiAction = "heavy";
      else if (r < 0.76) cpu.aiAction = "guard";
      else cpu.aiAction = "retreat";
    }
  }

  const towardsLeft = pl.x < cpu.x;
  if (cpu.aiAction === "approach") {
    inp.left = towardsLeft;
    inp.right = !towardsLeft;
  } else if (cpu.aiAction === "retreat") {
    inp.left = !towardsLeft;
    inp.right = towardsLeft;
  } else if (cpu.aiAction === "jump_in") {
    inp.left = towardsLeft;
    inp.right = !towardsLeft;
    inp.jump = true;
    cpu.aiAction = "approach";
  } else if (cpu.aiAction === "light") {
    inp.light = true;
    cpu.aiAction = "idle";
  } else if (cpu.aiAction === "heavy") {
    inp.heavy = true;
    cpu.aiAction = "idle";
  } else if (cpu.aiAction === "guard") {
    inp.guard = true;
  }
  return inp;
}

function updateFighterState(f, opponent, inp, dt) {
  f.stateTime += dt;
  if (f.flashTime > 0) f.flashTime = Math.max(0, f.flashTime - dt);

  if (f.state === "ko") {
    f.vx *= Math.pow(0.05, dt);
    return;
  }

  // 攻撃・被弾中でなければ相手を向く
  const busy = f.state === "light" || f.state === "heavy" || f.state === "hitstun";
  if (!busy && Math.abs(opponent.x - f.x) > 0.05) {
    f.facing = opponent.x >= f.x ? 1 : -1;
  }

  if (f.state === "hitstun") {
    f.vx *= Math.pow(0.04, dt);
    if (f.stateTime >= f.stunDur) {
      f.state = f.y > GROUND_Y ? "jump" : "idle";
      f.stateTime = 0;
    }
    return;
  }

  if (f.state === "light" || f.state === "heavy") {
    const atk = ATTACKS[f.state];
    f.vx *= Math.pow(0.02, dt);
    if (f.stateTime >= atk.duration) {
      f.state = f.y > GROUND_Y ? "jump" : "idle";
      f.stateTime = 0;
      f.attackHit = false;
    }
    return;
  }

  const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

  if (inp.light) {
    f.state = "light";
    f.stateTime = 0;
    f.attackHit = false;
    f.vx = f.facing * 1.4;
    return;
  }
  if (inp.heavy) {
    f.state = "heavy";
    f.stateTime = 0;
    f.attackHit = false;
    f.vx = f.facing * 2.2;
    return;
  }

  if (inp.guard && f.y <= GROUND_Y + 0.001) {
    f.state = "guard";
    f.vx = 0;
    return;
  }

  if (inp.jump && f.y <= GROUND_Y + 0.001) {
    f.vy = JUMP_VEL;
    f.state = "jump";
    f.stateTime = 0;
  }

  f.vx = move * MOVE_SPEED;
  if (f.y <= GROUND_Y + 0.001) {
    f.state = move !== 0 ? "walk" : "idle";
  } else {
    f.state = "jump";
  }
}

function applyPhysics(f, dt) {
  f.x = clamp(f.x + f.vx * dt, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);
  f.vy += GRAVITY * dt;
  f.y += f.vy * dt;
  if (f.y <= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
  }
}

function resolveSeparation(a, b) {
  const dx = b.x - a.x;
  const dist = Math.abs(dx);
  const verticalOverlap = Math.abs(b.y - a.y) < 1.25;
  if (verticalOverlap && dist < MIN_SEPARATION) {
    const push = (MIN_SEPARATION - dist) * 0.5;
    const dir = dx === 0 ? 1 : Math.sign(dx);
    a.x = clamp(a.x - dir * push, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);
    b.x = clamp(b.x + dir * push, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);
  }
}

function checkAttackHit(attacker, defender, match) {
  if (attacker.state !== "light" && attacker.state !== "heavy") return;
  if (attacker.attackHit || defender.state === "ko") return;

  const atk = ATTACKS[attacker.state];
  if (attacker.stateTime < atk.activeStart || attacker.stateTime > atk.activeEnd) return;

  const dx = defender.x - attacker.x;
  const inFront = dx * attacker.facing >= -0.25;
  const dist = Math.abs(dx);
  const dy = Math.abs(defender.y - attacker.y);

  if (inFront && dist <= atk.reach && dy <= 1.45) {
    attacker.attackHit = true;
    const guarded = defender.state === "guard" && defender.facing !== attacker.facing;
    const dmg = guarded ? atk.guardDamage : atk.damage;
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.vx = attacker.facing * (guarded ? atk.knockback * 0.45 : atk.knockback);
    defender.flashTime = 0.14;
    match.hitstop = guarded ? atk.hitstop * 0.65 : atk.hitstop;
    match.shake = guarded ? 0.12 : (attacker.state === "heavy" ? 0.36 : 0.19);

    if (!guarded) {
      defender.state = "hitstun";
      defender.stateTime = 0;
      defender.stunDur = atk.hitstun;
    }

    match.events.push({
      type: guarded ? "guard" : "hit",
      attack: attacker.state,
      attackerId: attacker.id,
      defenderId: defender.id,
      x: (attacker.x + defender.x) * 0.5,
      y: defender.y + 1.28,
      damage: dmg,
    });
  }
}

function finishRound(match, winnerId) {
  match.phase = "round_over";
  match.roundWinner = winnerId;
  match.roundPause = 1.9;
  if (winnerId === "player") {
    match.playerWins += 1;
    if (match.cpu.hp <= 0) {
      match.cpu.state = "ko";
      match.cpu.stateTime = 0;
    }
  } else if (winnerId === "cpu") {
    match.cpuWins += 1;
    if (match.player.hp <= 0) {
      match.player.state = "ko";
      match.player.stateTime = 0;
    }
  } else {
    // 引き分け時は両方カウントせず次ラウンド
  }

  if (match.playerWins >= WINS_NEEDED) {
    match.phase = "match_over";
    match.winner = "player";
  } else if (match.cpuWins >= WINS_NEEDED) {
    match.phase = "match_over";
    match.winner = "cpu";
  }
  match.events.push({ type: "round_end", winner: winnerId });
}

export function stepMatch(match, playerInput, dtRaw, rng = Math.random) {
  const dt = Math.min(0.05, Math.max(0, dtRaw));
  match.events = [];

  if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 1.9);

  if (match.hitstop > 0) {
    match.hitstop = Math.max(0, match.hitstop - dt);
    return match;
  }

  if (match.phase === "match_over") {
    match.player.stateTime += dt;
    match.cpu.stateTime += dt;
    return match;
  }

  if (match.phase === "round_over") {
    match.player.stateTime += dt;
    match.cpu.stateTime += dt;
    applyPhysics(match.player, dt);
    applyPhysics(match.cpu, dt);
    match.roundPause -= dt;
    if (match.roundPause <= 0) {
      resetRound(match);
    }
    return match;
  }

  match.timer = Math.max(0, match.timer - dt);
  const pIn = { ...emptyInput(), ...(playerInput || {}) };
  const cIn = computeCpuInput(match, dt, rng);

  updateFighterState(match.player, match.cpu, pIn, dt);
  updateFighterState(match.cpu, match.player, cIn, dt);

  applyPhysics(match.player, dt);
  applyPhysics(match.cpu, dt);
  resolveSeparation(match.player, match.cpu);

  checkAttackHit(match.player, match.cpu, match);
  checkAttackHit(match.cpu, match.player, match);

  if (match.player.hp <= 0 || match.cpu.hp <= 0) {
    if (match.player.hp <= 0 && match.cpu.hp <= 0) finishRound(match, "draw");
    else if (match.cpu.hp <= 0) finishRound(match, "player");
    else finishRound(match, "cpu");
  } else if (match.timer <= 0) {
    if (match.player.hp > match.cpu.hp) finishRound(match, "player");
    else if (match.cpu.hp > match.player.hp) finishRound(match, "cpu");
    else finishRound(match, "draw");
  }

  return match;
}

export function formatShareText(match, newStreak) {
  const result = match.winner === "player"
    ? `🏆 勝利！（${newStreak}連勝中）`
    : "💦 敗北…リベンジ希望！";
  return [
    "⚔️ 影刃（KAGEBA）3D 結果",
    result,
    `スコア: あなた ${match.playerWins} - ${match.cpuWins} 影の刺客`,
  ].join("\n");
}
