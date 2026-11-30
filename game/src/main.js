// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and match over. In VS CPU mode the second fighter
// is driven by the autopilot.
//
// ?seed=N fixes the random pattern. ?shot=title|fight|special|ko (or
// ?scene=, same names) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, aiInput, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_SPECIAL } from './world.js';
import { ACTION_CONFIRM, ACTION_MODE_2P, ACTION_MODE_CPU, ACTION_MUTE, ACTION_PAUSE, ACTION_REMATCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot') || params.get('scene');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = '2p';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch(nextMode) {
    mode = nextMode;
    world.reset();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.round();
    announce(`Round 1. ${mode === 'cpu' ? 'You are Ember, against Tide the CPU.' : 'Two players. Ember versus Tide.'}`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_REMATCH && screen !== SCREEN_TITLE) {
      startMatch(mode);
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MODE_2P) startMatch('2p');
      else if (actions & ACTION_MODE_CPU) startMatch('cpu');
      else if (actions & ACTION_CONFIRM) startMatch(mode);
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startMatch(mode);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_KO) {
      audio.ko();
      screen = SCREEN_OVER;
      const w = world.state.matchWinner;
      if (w) announce(`${w.name} wins the match.`);
    }
  }

  function step() {
    const [in1, in2] = input.takeFighterInputs();
    let inputs = [in1, in2];
    if (mode === 'cpu' && screen === SCREEN_PLAY) {
      const s = world.state;
      inputs = [in1, aiInput(s, s.fighters[1], s.fighters[0], Math.random, 1.0)];
    }
    handleEvents(world.step(STEP, inputs));
    if (world.state.phase === 'matchEnd' && screen === SCREEN_PLAY) screen = SCREEN_OVER;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { muted: audio.isMuted() });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember and Tide, Lantern Duel. Press 1 for two players, 2 for VS CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
