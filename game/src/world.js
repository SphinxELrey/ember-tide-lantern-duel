// The game's rules and state, with no drawing and no browser in it: two
// fighters on a rooftop, movement, jumping, blocking, three attacks with
// different ranges, meter and projectiles, rounds and a timer. step()
// advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, announcements) without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { FIELD, FIGHTER, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_SPECIAL = 4;
export const EVENT_KO = 8;
export const EVENT_ROUND = 16;
export const EVENT_MATCH = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

function overlaps(ax, aw, bx, bw) {
  return ax < bx + bw && ax + aw > bx;
}

function makeFighter(id, name, x, facing) {
  return {
    id,
    name,
    x,
    y: FIELD.groundY - FIGHTER.height,
    vx: 0,
    vy: 0,
    width: FIGHTER.width,
    height: FIGHTER.height,
    facing,
    hp: FIGHTER.maxHp,
    meter: 0,
    wins: 0,
    state: 'idle',
    stateT: 0,
    attack: null,
    blocking: false,
    onGround: true,
    hitT: 0,
    flashT: 0,
  };
}

export function createWorld(random) {
  const fighters = [
    makeFighter(0, 'Ember', FIELD.width * 0.32, 1),
    makeFighter(1, 'Tide', FIELD.width * 0.68, -1),
  ];
  const projectiles = [];
  for (let i = 0; i < 4; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, damage: 0 });
  const state = {
    fighters,
    projectiles,
    round: 1,
    timer: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseT: 0,
    winner: null,
    matchWinner: null,
    hitstop: 0,
    shake: 0,
    floats: [],
    elapsed: 0,
  };

  function resetPositions() {
    fighters[0].x = FIELD.width * 0.32;
    fighters[1].x = FIELD.width * 0.68;
    for (const f of fighters) {
      f.y = FIELD.groundY - FIGHTER.height;
      f.vx = 0;
      f.vy = 0;
      f.hp = FIGHTER.maxHp;
      f.meter = Math.min(f.meter, FIGHTER.maxMeter);
      f.state = 'idle';
      f.stateT = 0;
      f.attack = null;
      f.blocking = false;
      f.onGround = true;
      f.hitT = 0;
      f.flashT = 0;
      f.facing = f.id === 0 ? 1 : -1;
    }
    for (const p of projectiles) p.active = false;
    state.floats.length = 0;
    state.timer = ROUND_TIME;
  }

  function reset() {
    for (const f of fighters) {
      f.wins = 0;
      f.meter = 0;
    }
    state.round = 1;
    state.winner = null;
    state.matchWinner = null;
    state.hitstop = 0;
    state.shake = 0;
    state.elapsed = 0;
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, t: 0 });
  }

  function startAttack(f, kind) {
    const move = MOVES[kind];
    f.attack = { kind, t: 0, hitDone: false };
    f.state = 'attack';
    f.stateT = 0;
    return move;
  }

  function fireSpecial(f) {
    const move = MOVES.special;
    if (f.meter < move.cost) return false;
    f.meter -= move.cost;
    let p = null;
    for (const q of projectiles) if (!q.active) { p = q; break; }
    if (p === null) return false;
    p.active = true;
    p.owner = f.id;
    p.damage = move.damage;
    p.x = f.x + (f.facing > 0 ? f.width + 6 : -22);
    p.y = f.y + 52;
    p.vx = f.facing * move.speed;
    f.attack = { kind: 'special', t: 0, hitDone: true };
    f.state = 'attack';
    f.stateT = 0;
    return true;
  }

  function hurt(defender, attacker, damage, knock, chip) {
    const blocked = defender.blocking && defender.onGround && defender.state !== 'hit';
    const dealt = blocked ? 1 : damage;
    defender.hp = Math.max(0, defender.hp - dealt);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + 4);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + (chip ? 2 : 8));
    if (blocked) {
      defender.vx = knock * 0.25 * attacker.facing;
      addFloat(defender.x + defender.width / 2, defender.y - 8, 'BLOCK', '#c9a98f');
      return EVENT_BLOCK;
    }
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitT = 0.28;
    defender.flashT = 0.14;
    defender.attack = null;
    defender.vx = knock * attacker.facing;
    if (!defender.onGround) defender.vy = -260;
    addFloat(defender.x + defender.width / 2, defender.y - 8, `-${dealt}`, '#ffcf4d');
    return EVENT_HIT;
  }

  function attackHit(f, foe) {
    const move = MOVES[f.attack.kind];
    const front = f.facing > 0 ? f.x + f.width : f.x - move.range;
    const inRange = overlaps(front, move.range, foe.x, foe.width);
    const vertical = Math.abs((f.y + f.height / 2) - (foe.y + foe.height / 2)) < 130;
    if (!inRange || !vertical) return 0;
    f.attack.hitDone = true;
    state.hitstop = move.hitstop;
    state.shake = f.attack.kind === 'heavy' ? 7 : 4;
    return hurt(foe, f, move.damage, move.knock, false);
  }

  function stepFighter(f, foe, input) {
    if (f.hitT > 0) f.hitT -= STEP;
    if (f.flashT > 0) f.flashT -= STEP;
    if (f.state === 'ko') return;

    // Facing always tracks the opponent while standing.
    if (f.onGround && f.state !== 'attack') f.facing = foe.x + foe.width / 2 > f.x + f.width / 2 ? 1 : -1;

    // Hitstun: the fighter cannot move, block or attack until it ends.
    if (f.hitT > 0) {
      f.vx = 0;
      f.blocking = false;
      return 0;
    }

    if (f.attack !== null) {
      const move = MOVES[f.attack.kind];
      f.attack.t += STEP;
      const total = move.startup + move.active + move.recover;
      if (!f.attack.hitDone && f.attack.t >= move.startup && f.attack.t < move.startup + move.active) {
        return attackHit(f, foe);
      }
      if (f.attack.t >= total) {
        f.attack = null;
        f.state = 'idle';
        f.stateT = 0;
      }
      // No movement while attacking, except the lunge of a heavy kick.
      f.vx = 0;
      return 0;
    }

    f.blocking = input.block && f.onGround;
    if (f.blocking) {
      f.state = 'block';
      f.vx = 0;
    } else if (!f.onGround) {
      f.state = 'jump';
      f.vx = input.move * FIGHTER.speed;
    } else if (input.move !== 0) {
      f.state = 'walk';
      f.vx = input.move * FIGHTER.speed;
    } else {
      f.state = 'idle';
      f.vx = 0;
    }

    if (input.jump && f.onGround && !f.blocking) {
      f.vy = -FIGHTER.jumpVel;
      f.onGround = false;
      f.state = 'jump';
    }
    if (input.light && f.onGround) startAttack(f, 'light');
    else if (input.heavy && f.onGround) startAttack(f, 'heavy');
    else if (input.special && f.onGround) {
      if (fireSpecial(f)) return EVENT_SPECIAL;
    }
    return 0;
  }

  function stepProjectiles() {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * STEP;
      const foe = fighters[1 - p.owner];
      const me = fighters[p.owner];
      if (p.x < -40 || p.x > FIELD.width + 40) {
        p.active = false;
        continue;
      }
      if (overlaps(p.x, 22, foe.x, foe.width) && Math.abs((p.y + 11) - (foe.y + foe.height / 2)) < 110) {
        p.active = false;
        state.hitstop = MOVES.special.hitstop;
        state.shake = 5;
        events |= hurt(foe, me, p.damage, MOVES.special.knock, false);
      }
    }
    return events;
  }

  function endRound(winner) {
    state.winner = winner;
    winner.wins += 1;
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    let events = EVENT_ROUND;
    if (winner.wins >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
      state.phase = PHASE_MATCH_END;
      events |= EVENT_MATCH;
    }
    for (const f of fighters) {
      if (f !== winner) {
        f.state = 'ko';
        f.stateT = 0;
      } else {
        f.state = 'idle';
        f.attack = null;
      }
    }
    return events;
  }

  /** One fixed step. `inputs` is [p1, p2] fighter input; ignored outside a fight. */
  function step(dt, inputs) {
    let events = 0;
    state.elapsed += dt;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    for (const fl of state.floats) fl.t += dt;
    state.floats = state.floats.filter((fl) => fl.t < 0.9);

    if (state.phase === PHASE_INTRO) {
      state.phaseT += dt;
      if (state.phaseT >= 1.1) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      return 0;
    }
    if (state.phase === PHASE_ROUND_END) {
      state.phaseT += dt;
      if (state.phaseT >= 2.0) {
        state.round += 1;
        resetPositions();
        state.phase = PHASE_INTRO;
        state.phaseT = 0;
      }
      return 0;
    }
    if (state.phase === PHASE_MATCH_END) return 0;

    // PHASE_FIGHT
    state.timer -= dt;
    const [in1, in2] = inputs;
    events |= stepFighter(fighters[0], fighters[1], in1);
    events |= stepFighter(fighters[1], fighters[0], in2);
    events |= stepProjectiles();

    for (const f of fighters) {
      if (f.state !== 'attack') {
        f.vy += FIGHTER.gravity * dt;
        f.y += f.vy * dt;
      }
      f.x += f.vx * dt;
      const minX = 40;
      const maxX = FIELD.width - 40 - f.width;
      if (f.x < minX) f.x = minX;
      if (f.x > maxX) f.x = maxX;
      if (f.y >= FIELD.groundY - f.height) {
        f.y = FIELD.groundY - f.height;
        f.vy = 0;
        f.onGround = true;
      } else {
        f.onGround = false;
      }
      // Fighters cannot pass through each other.
      const other = fighters[1 - f.id];
      if (overlaps(f.x, f.width, other.x, other.width) && Math.abs(f.y - other.y) < 100) {
        const push = (f.x + f.width / 2 < other.x + other.width / 2 ? -1 : 1) * 2;
        f.x = Math.min(maxX, Math.max(minX, f.x + push));
      }
      if (f.stateT !== undefined) f.stateT += dt;
    }

    const [a, b] = fighters;
    if (a.hp <= 0 && b.hp <= 0) return events | endRound(a.hp >= b.hp ? a : b);
    if (a.hp <= 0) return events | endRound(b) | EVENT_KO;
    if (b.hp <= 0) return events | endRound(a) | EVENT_KO;
    if (state.timer <= 0) {
      state.timer = 0;
      const winner = a.hp === b.hp ? (a.meter >= b.meter ? a : b) : (a.hp > b.hp ? a : b);
      return events | endRound(winner);
    }
    return events;
  }

  reset();
  return { state, reset, step, resetPositions };
}

/** A simple autopilot / CPU brain: approach, attack in range, block sometimes. */
export function aiInput(state, me, foe, random, aggression) {
  const out = { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
  const dist = Math.abs((foe.x + foe.width / 2) - (me.x + me.width / 2));
  const dir = foe.x > me.x ? 1 : -1;
  if (me.state === 'attack' || me.state === 'hit' || me.state === 'ko') return out;
  if (foe.attack !== null && dist < 170 && random() < 0.35) {
    out.block = true;
    return out;
  }
  if (dist > 120) {
    out.move = dir;
    if (random() < 0.02) out.jump = true;
  } else if (dist <= 120) {
    const roll = random();
    if (me.meter >= 50 && roll < 0.18 * aggression) out.special = true;
    else if (roll < 0.45 * aggression) out.light = true;
    else if (roll < 0.6 * aggression) out.heavy = true;
    else if (roll < 0.7) out.block = true;
  }
  return out;
}
