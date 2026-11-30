// Keyboard input for both fighters on one keyboard. Held keys give a move
// direction and block; one-shot presses (jump, attacks, start, pause) are
// queued as edge flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_REMATCH = 8;
export const ACTION_MODE_2P = 16;
export const ACTION_MODE_CPU = 32;

// P1: A/D move, W jump, S block, F light, G heavy, H special.
// P2: arrows move/jump/block, , light, . heavy, / special.
const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  light: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  special: new Set(['KeyH']),
};
const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  light: new Set(['Comma']),
  heavy: new Set(['Period']),
  special: new Set(['Slash']),
};
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const REMATCH = new Set(['KeyR']);
const MODE_2P = new Set(['Digit1']);
const MODE_CPU = new Set(['Digit2']);

function blankFighterInput() {
  return { move: 0, jump: false, block: false, light: false, heavy: false, special: false };
}

export function createInput() {
  const held = { p1: new Set(), p2: new Set() };
  let actions = 0;
  const pressed = { p1: blankFighterInput(), p2: blankFighterInput() };
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (REMATCH.has(code)) {
      if (!event.repeat) actions |= ACTION_REMATCH;
    } else if (MODE_2P.has(code)) {
      if (!event.repeat) actions |= ACTION_MODE_2P;
    } else if (MODE_CPU.has(code)) {
      if (!event.repeat) actions |= ACTION_MODE_CPU;
    } else {
      // Fighter keys: check P1 first, then P2; record held + edge presses.
      let handled = false;
      for (const [key, set] of Object.entries(P1)) {
        if (!set.has(code)) continue;
        handled = true;
        if (key === 'jump' || key === 'light' || key === 'heavy' || key === 'special') {
          if (!event.repeat) pressed.p1[key] = true;
        }
        held.p1.add(code);
      }
      if (!handled) {
        for (const [key, set] of Object.entries(P2)) {
          if (!set.has(code)) continue;
          handled = true;
          if (key === 'jump' || key === 'light' || key === 'heavy' || key === 'special') {
            if (!event.repeat) pressed.p2[key] = true;
          }
          held.p2.add(code);
        }
      }
      if (!handled) return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.p1.delete(event.code);
    held.p2.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.p1.clear();
    held.p2.clear();
  });

  function fighterInput(which, map) {
    const out = blankFighterInput();
    const heldSet = held[which];
    const pr = pressed[which];
    const left = [...map.left].some((c) => heldSet.has(c));
    const right = [...map.right].some((c) => heldSet.has(c));
    out.move = (right ? 1 : 0) - (left ? 1 : 0);
    out.block = [...map.block].some((c) => heldSet.has(c));
    out.jump = pr.jump;
    out.light = pr.light;
    out.heavy = pr.heavy;
    out.special = pr.special;
    return out;
  }

  return {
    /** Per-fighter input for this step; edge presses are consumed. */
    takeFighterInputs() {
      const a = fighterInput('p1', P1);
      const b = fighterInput('p2', P2);
      pressed.p1 = blankFighterInput();
      pressed.p2 = blankFighterInput();
      return [a, b];
    },
    /** One-shot menu actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
