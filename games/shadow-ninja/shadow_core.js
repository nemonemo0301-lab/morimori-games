export const STAGE_HALF_WIDTH = 5.4;
export const GROUND_Y = 0;
export const GRAVITY = -26;
export const JUMP_VEL = 10.6;
export const MOVE_SPEED = 4.4;
export const ROUND_TIME = 60;
export const WINS_NEEDED = 2;
export const MAX_HP = 100;
export const MAX_GAUGE = 100;
export const MIN_SEPARATION = 0.92;

export const WEAPONS = [
  {
    id: "katana",
    name: "刀",
    desc: "バランス型",
    reachMul: 1.0,
    dmgMul: 1.0,
    speedMul: 1.0,
    gaugeMul: 1.0,
  },
  {
    id: "dual",
    name: "二刀流",
    desc: "高速・ゲージ速",
    reachMul: 0.86,
    dmgMul: 0.88,
    speedMul: 0.78,
    gaugeMul: 1.4,
  },
  {
    id: "naginata",
    name: "薙刀",
    desc: "長リーチ・重撃",
    reachMul: 1.28,
    dmgMul: 1.18,
    speedMul: 1.18,
    gaugeMul: 0.92,
  },
];

export const STAGES = [
  { id: "moon", name: "月夜の竹林" },
  { id: "sunset", name: "夕焼けの五重塔" },
  { id: "snow", name: "雪の神社" },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export function getStage(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}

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
    gaugeOnHit: 18,
    gaugeOnGuard: 11,
    dashSpeed: 1.4,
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
    gaugeOnHit: 28,
    gaugeOnGuard: 15,
    dashSpeed: 2.2,
  },
  special: {
    duration: 0.68,
    activeStart: 0.14,
    activeEnd: 0.44,
    reach: 3.35,
    damage: 38,
    guardDamage: 14,
    knockback: 7.4,
    hitstun: 0.56,
    hitstop: 0.125,
    gaugeOnHit: 0,
    gaugeOnGuard: 0,
    dashSpeed: 7.2,
  },
};

export function attackSpec(fighter, kind) {
  const base = ATTACKS[kind] || ATTACKS.light;
  const w = getWeapon(fighter.weapon);
  if (kind === "special") {
    return {
      ...base,
      reach: base.reach * Math.max(1, w.reachMul),
      damage: Math.round(base.damage * Math.max(0.95, w.dmgMul)),
    };
  }
  return {
    ...base,
    duration: base.duration * w.speedMul,
    activeStart: base.activeStart * w.speedMul,
    activeEnd: base.activeEnd * w.speedMul,
    reach: base.reach * w.reachMul,
    damage: Math.round(base.damage * w.dmgMul),
    guardDamage: Math.max(1, Math.round(base.guardDamage * w.dmgMul)),
    gaugeOnHit: Math.round(base.gaugeOnHit * w.gaugeMul),
    gaugeOnGuard: Math.round(base.gaugeOnGuard * w.gaugeMul),
  };
}

export function createFighter(id, x, facing, weapon = "katana") {
  return {
    id,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: MAX_HP,
    gauge: 0,
    weapon: getWeapon(weapon).id,
    state: "idle", // idle | walk | jump | light | heavy | special | guard | hitstun | ko
    stateTime: 0,
    stunDur: 0,
    attackHit: false,
    flashTime: 0,
    aiCooldown: 0.25,
    aiAction: "idle",
  };
}

export function createMatch(streak = 0, opts = {}) {
  const playerWeapon = getWeapon(opts.playerWeapon || "katana").id;
  const cpuPool = WEAPONS.map((w) => w.id);
  const cpuWeapon = opts.cpuWeapon
    ? getWeapon(opts.cpuWeapon).id
    : cpuPool[Math.floor(Math.max(0, Number(streak || 0))) % cpuPool.length];
  const stageId = getStage(opts.stageId || "moon").id;

  return {
    phase: "fighting", // fighting | round_over | match_over
    round: 1,
    timer: ROUND_TIME,
    playerWins: 0,
    cpuWins: 0,
    winner: null,
    roundWinner: null,
    roundPause: 0,
    hitstop: 0,
    shake: 0,
    streak: Math.max(0, Number(streak || 0)),
    stageId,
    playerWeapon,
    cpuWeapon,
    player: createFighter("player", -2.2, 1, playerWeapon),
    cpu: createFighter("cpu", 2.2, -1, cpuWeapon),
    events: [],
  };
}

export function resetRound(match) {
  const pGauge = Math.min(40, Math.round(match.player.gauge * 0.4));
  const cGauge = Math.min(40, Math.round(match.cpu.gauge * 0.4));
  match.round += 1;
  match.timer = ROUND_TIME;
  match.phase = "fighting";
  match.roundWinner = null;
  match.roundPause = 0;
  match.hitstop = 0;
  match.shake = 0;
  match.player = createFighter("player", -2.2, 1, match.playerWeapon);
  match.cpu = createFighter("cpu", 2.2, -1, match.cpuWeapon);
  match.player.gauge = pGauge;
  match.cpu.gauge = cGauge;
  match.events = [];
}

function emptyInput() {
  return { left: false, right: false, jump: false, light: false, heavy: false, guard: false, special: false };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function isAttackState(st) {
  return st === "light" || st === "heavy" || st === "special";
}

export function computeCpuInput(match, dt, rng = Math.random) {
  const cpu = match.cpu;
  const pl = match.player;
  const inp = emptyInput();
  if (match.phase !== "fighting" || cpu.state === "ko" || cpu.state === "hitstun") return inp;

  const dist = Math.abs(pl.x - cpu.x);
  const diff = Math.min(1, match.streak * 0.14);
  const reach = attackSpec(cpu, "heavy").reach;
  cpu.aiCooldown -= dt;

  // ゲージ満タンなら時々「影斬り」
  if (cpu.gauge >= MAX_GAUGE && dist < 3.2 && !isAttackState(cpu.state) && rng() < (0.35 + diff * 0.45) * dt * 6) {
    inp.special = true;
    return inp;
  }

  // 反応してガード
  if (isAttackState(pl.state) && dist < reach + 0.5 && !isAttackState(cpu.state)) {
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
    if (dist > reach + 0.1) {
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

function updateFighterState(f, opponent, inp, dt, match) {
  f.stateTime += dt;
  if (f.flashTime > 0) f.flashTime = Math.max(0, f.flashTime - dt);

  if (f.state === "ko") {
    f.vx *= Math.pow(0.05, dt);
    return;
  }

  const busy = isAttackState(f.state) || f.state === "hitstun";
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

  if (isAttackState(f.state)) {
    const atk = attackSpec(f, f.state);
    f.vx *= Math.pow(f.state === "special" ? 0.08 : 0.02, dt);
    if (f.stateTime >= atk.duration) {
      f.state = f.y > GROUND_Y ? "jump" : "idle";
      f.stateTime = 0;
      f.attackHit = false;
    }
    return;
  }

  const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

  if (inp.special && f.gauge >= MAX_GAUGE) {
    const atk = attackSpec(f, "special");
    f.gauge = 0;
    f.state = "special";
    f.stateTime = 0;
    f.attackHit = false;
    f.vx = f.facing * atk.dashSpeed;
    match.events.push({ type: "swing", attack: "special", attackerId: f.id });
    return;
  }
  if (inp.light) {
    const atk = attackSpec(f, "light");
    f.state = "light";
    f.stateTime = 0;
    f.attackHit = false;
    f.vx = f.facing * atk.dashSpeed;
    match.events.push({ type: "swing", attack: "light", attackerId: f.id });
    return;
  }
  if (inp.heavy) {
    const atk = attackSpec(f, "heavy");
    f.state = "heavy";
    f.stateTime = 0;
    f.attackHit = false;
    f.vx = f.facing * atk.dashSpeed;
    match.events.push({ type: "swing", attack: "heavy", attackerId: f.id });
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
  if (!isAttackState(attacker.state)) return;
  if (attacker.attackHit || defender.state === "ko") return;

  const atk = attackSpec(attacker, attacker.state);
  if (attacker.stateTime < atk.activeStart || attacker.stateTime > atk.activeEnd) return;

  const dx = defender.x - attacker.x;
  const inFront = dx * attacker.facing >= -0.25;
  const dist = Math.abs(dx);
  const dy = Math.abs(defender.y - attacker.y);

  if (inFront && dist <= atk.reach && dy <= (attacker.state === "special" ? 1.85 : 1.45)) {
    attacker.attackHit = true;
    const guarded = defender.state === "guard" && defender.facing !== attacker.facing;
    const dmg = guarded ? atk.guardDamage : atk.damage;
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.vx = attacker.facing * (guarded ? atk.knockback * 0.45 : atk.knockback);
    defender.flashTime = attacker.state === "special" ? 0.24 : 0.14;
    match.hitstop = guarded ? atk.hitstop * 0.65 : atk.hitstop;
    match.shake = guarded
      ? 0.14
      : (attacker.state === "special" ? 0.55 : (attacker.state === "heavy" ? 0.36 : 0.19));

    if (attacker.state !== "special") {
      attacker.gauge = Math.min(MAX_GAUGE, attacker.gauge + (guarded ? atk.gaugeOnGuard : atk.gaugeOnHit));
    }
    defender.gauge = Math.min(MAX_GAUGE, defender.gauge + (guarded ? 18 : 14));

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

  updateFighterState(match.player, match.cpu, pIn, dt, match);
  updateFighterState(match.cpu, match.player, cIn, dt, match);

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
  const w = getWeapon(match.playerWeapon).name;
  const s = getStage(match.stageId).name;
  const result = match.winner === "player"
    ? `🏆 勝利！（${newStreak}連勝中）`
    : "💦 敗北…リベンジ希望！";
  return [
    "⚔️ 影刃（KAGEBA）3D 結果",
    `${result}（${w} / ${s}）`,
    `スコア: あなた ${match.playerWins} - ${match.cpuWins} 影の刺客`,
  ].join("\n");
}
