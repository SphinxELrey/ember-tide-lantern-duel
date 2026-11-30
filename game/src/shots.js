// The screenshot scenes behind ?shot=title|fight|special|ko (or ?scene=).
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by the same autopilot the CPU uses, so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.
import { FIELD, STEP } from './config.js';
import { aiInput } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const BLANK = { move: 0, jump: false, block: false, light: false, heavy: false, special: false };

function autoInputs(world, random, aggression) {
  const s = world.state;
  return [
    aiInput(s, s.fighters[0], s.fighters[1], random, aggression),
    aiInput(s, s.fighters[1], s.fighters[0], random, aggression),
  ];
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name is the title scene.
 */
export function stageShot(name, world, random) {
  world.reset();
  const s = world.state;
  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'fight') {
    for (let i = 0; i < 8 * 60; i += 1) {
      world.step(STEP, autoInputs(world, random, 1.0));
      if (s.phase !== 'fight' && s.phase !== 'intro') break;
      if (s.phase === 'fight' && s.fighters[0].hp < 85 && s.fighters[1].hp < 85) break;
    }
    if (s.phase === 'intro') {
      // Still introducing: run the intro out.
      for (let i = 0; i < 70; i += 1) world.step(STEP, [BLANK, BLANK]);
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    for (let i = 0; i < 20 * 60; i += 1) {
      world.step(STEP, autoInputs(world, random, 1.2));
      if (s.phase === 'roundEnd' || s.phase === 'matchEnd') break;
      if (s.phase !== 'fight') continue;
      const f = s.fighters[0].meter >= 50 ? s.fighters[0] : s.fighters[1].meter >= 50 ? s.fighters[1] : null;
      if (f !== null) {
        // Stage it from a distance so the projectile is mid-flight at capture.
        const foe = s.fighters[1 - f.id];
        f.x = 380;
        foe.x = 820;
        f.y = FIELD.groundY - f.height;
        foe.y = FIELD.groundY - f.height;
        f.facing = 1;
        foe.facing = -1;
        f.attack = null;
        f.state = 'idle';
        foe.attack = null;
        foe.state = 'idle';
        const inp = [BLANK, BLANK];
        inp[f.id] = { move: 0, jump: false, block: false, light: false, heavy: false, special: true };
        // Keep pressing until the projectile exists: a single edge is lost
        // if the fighter is in hitstun or finishing another move that step.
        for (let j = 0; j < 30 && !s.projectiles.some((p) => p.active); j += 1) world.step(STEP, inp);
        for (let j = 0; j < 8; j += 1) world.step(STEP, [BLANK, BLANK]);
        return { screen: SCREEN_PLAY };
      }
    }
    // Meter never filled: grant it and fire anyway, so the scene still shows it.
    s.fighters[0].meter = 50;
    s.fighters[0].x = 380;
    s.fighters[1].x = 820;
    s.fighters[0].facing = 1;
    s.fighters[1].facing = -1;
    s.fighters[0].attack = null;
    s.fighters[0].state = 'idle';
    s.fighters[1].attack = null;
    s.fighters[1].state = 'idle';
    const inp = [{ move: 0, jump: false, block: false, light: false, heavy: false, special: true }, BLANK];
    for (let j = 0; j < 30 && !s.projectiles.some((p) => p.active); j += 1) world.step(STEP, inp);
    for (let j = 0; j < 8; j += 1) world.step(STEP, [BLANK, BLANK]);
    return { screen: SCREEN_PLAY };
  }
  // ko: aggressive play until someone is knocked out.
  for (let i = 0; i < 60 * 60; i += 1) {
    world.step(STEP, autoInputs(world, random, 1.6));
    if (s.phase === 'matchEnd' || s.phase === 'roundEnd') break;
  }
  if (s.phase === 'fight' || s.phase === 'intro') {
    s.fighters[1].hp = 0;
    world.step(STEP, [BLANK, BLANK]);
  }
  return { screen: SCREEN_OVER };
}
