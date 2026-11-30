// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Flat canvas shapes and text;
// all art is drawn in code, there are no image assets.
import { FIELD, FIGHTER, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STARS = (() => {
  const rand = createRandom(7);
  const list = [];
  for (let i = 0; i < 90; i += 1) {
    list.push({ x: rand() * FIELD.width, y: rand() * 300, r: 1 + rand() * 1.8, a: 0.35 + rand() * 0.6 });
  }
  return list;
})();

const LANTERNS = [180, 330, 480, 640, 800, 950, 1100];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let skyGrad = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGrad = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGrad.addColorStop(0, PALETTE.skyTop);
    skyGrad.addColorStop(0.55, PALETTE.skyMid);
    skyGrad.addColorStop(1, PALETTE.skyLow);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky() {
    context.fillStyle = skyGrad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const s of STARS) {
      context.globalAlpha = s.a;
      context.fillStyle = '#fff6d8';
      context.fillRect(s.x, s.y, s.r, s.r);
    }
    context.globalAlpha = 1;
    // Moon, top right.
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(1080, 110, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.skyMid;
    context.beginPath();
    context.arc(1062, 98, 44, 0, Math.PI * 2);
    context.fill();
    // Far rooftops.
    context.fillStyle = PALETTE.rooftopFar;
    context.fillRect(0, 470, 260, 150);
    context.fillRect(220, 430, 300, 190);
    context.fillRect(760, 450, 280, 170);
    context.fillRect(1020, 420, 260, 200);
    context.fillStyle = PALETTE.rooftopNear;
    context.fillRect(0, 540, 420, 80);
    context.fillRect(860, 530, 420, 90);
  }

  function drawLanterns() {
    context.strokeStyle = '#3a2330';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 84);
    context.quadraticCurveTo(640, 130, 1280, 84);
    context.stroke();
    for (const x of LANTERNS) {
      const y = 84 + Math.sin((x / 1280) * Math.PI) * 34 + 26;
      context.strokeStyle = '#3a2330';
      context.beginPath();
      context.moveTo(x, y - 26);
      context.lineTo(x, y - 8);
      context.stroke();
      context.fillStyle = PALETTE.lanternGlow;
      context.globalAlpha = 0.25;
      context.beginPath();
      context.arc(x, y + 14, 30, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = PALETTE.lantern;
      context.beginPath();
      context.ellipse(x, y + 14, 15, 20, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd27d';
      context.fillRect(x - 2, y - 6, 4, 40);
    }
  }

  function drawPlatform() {
    context.fillStyle = PALETTE.platform;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.platformTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.tile;
    for (let x = 0; x < FIELD.width; x += 80) {
      context.fillRect(x, FIELD.groundY + 34, 74, 6);
      context.fillRect(x + 40, FIELD.groundY + 66, 74, 6);
    }
    // Stage edge posts with small lanterns.
    for (const x of [60, 1220]) {
      context.fillStyle = '#2c1c2a';
      context.fillRect(x - 6, FIELD.groundY - 120, 12, 120);
      context.fillStyle = PALETTE.lantern;
      context.beginPath();
      context.arc(x, FIELD.groundY - 132, 16, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFighter(f, colors, elapsed) {
    const cx = f.x + f.width / 2;
    const ground = FIELD.groundY;
    if (f.state === 'ko') {
      context.fillStyle = colors.deep;
      context.fillRect(f.x - 20, ground - 34, f.width + 40, 30);
      context.fillStyle = '#f5ead9';
      context.beginPath();
      context.arc(f.x + (f.facing > 0 ? f.width + 8 : -8), ground - 26, 16, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const bob = f.state === 'walk' ? Math.sin(elapsed * 14) * 3 : 0;
    const lean = f.state === 'attack' ? f.facing * 8 : 0;
    const top = f.y + bob;
    // Robe.
    context.fillStyle = colors.main;
    context.beginPath();
    context.moveTo(f.x + 8, top + 52);
    context.lineTo(f.x + f.width - 8, top + 52);
    context.lineTo(f.x + f.width - 2, ground);
    context.lineTo(f.x + 2, ground);
    context.closePath();
    context.fill();
    // Sash.
    context.fillStyle = colors.glow;
    context.fillRect(f.x + 4, top + 92, f.width - 8, 10);
    // Legs.
    context.fillStyle = colors.deep;
    const step = f.state === 'walk' ? Math.sin(elapsed * 14) * 10 : 0;
    context.fillRect(f.x + 12 + step, ground - 26, 12, 26);
    context.fillRect(f.x + f.width - 24 - step, ground - 26, 12, 26);
    // Head.
    context.fillStyle = '#f5d9b8';
    context.beginPath();
    context.arc(cx + lean * 0.4, top + 34, 21, 0, Math.PI * 2);
    context.fill();
    // Hair / crest: Ember's flame, Tide's wave.
    context.fillStyle = colors.main;
    if (f.name === 'Ember') {
      context.beginPath();
      context.moveTo(cx - 20, top + 30);
      context.quadraticCurveTo(cx - 26, top - 6, cx - 6, top + 8);
      context.quadraticCurveTo(cx, top - 22, cx + 8, top + 6);
      context.quadraticCurveTo(cx + 24, top - 4, cx + 20, top + 30);
      context.closePath();
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(cx - 22, top + 28);
      context.quadraticCurveTo(cx - 18, top + 2, cx, top + 14);
      context.quadraticCurveTo(cx + 18, top + 2, cx + 22, top + 28);
      context.closePath();
      context.fill();
      context.fillStyle = colors.glow;
      context.beginPath();
      context.arc(cx, top + 8, 7, 0, Math.PI * 2);
      context.fill();
    }
    // Eyes, looking toward the foe.
    context.fillStyle = '#241a33';
    context.fillRect(cx + f.facing * 6 - 3, top + 30, 5, 7);
    // Arms: guard when blocking, extended fist when attacking.
    context.strokeStyle = colors.main;
    context.lineWidth = 10;
    context.lineCap = 'round';
    if (f.state === 'block') {
      context.beginPath();
      context.moveTo(cx, top + 62);
      context.lineTo(cx + f.facing * 26, top + 62);
      context.stroke();
      context.beginPath();
      context.moveTo(cx, top + 82);
      context.lineTo(cx + f.facing * 26, top + 82);
      context.stroke();
    } else if (f.attack !== null) {
      const reach = f.attack.kind === 'heavy' ? 58 : 44;
      context.beginPath();
      context.moveTo(cx, top + 66);
      context.lineTo(cx + f.facing * reach, top + 66);
      context.stroke();
      context.fillStyle = colors.glow;
      context.beginPath();
      context.arc(cx + f.facing * reach, top + 66, 11, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(cx, top + 62);
      context.lineTo(cx + f.facing * 18, top + 84);
      context.stroke();
    }
    // Hit flash.
    if (f.flashT > 0) {
      context.globalAlpha = 0.55;
      context.fillStyle = '#ffffff';
      context.fillRect(f.x, top, f.width, ground - top);
      context.globalAlpha = 1;
    }
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const me = state.fighters[p.owner];
      const colors = me.id === 0
        ? { main: PALETTE.ember, glow: PALETTE.emberGlow }
        : { main: PALETTE.tide, glow: PALETTE.tideGlow };
      context.fillStyle = colors.glow;
      context.globalAlpha = 0.4;
      context.beginPath();
      context.arc(p.x + 11 - p.vx * 0.03, p.y + 11, 22, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = colors.main;
      context.beginPath();
      context.arc(p.x + 11, p.y + 11, 15, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff6d8';
      context.beginPath();
      context.arc(p.x + 11, p.y + 11, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFloats(state) {
    for (const fl of state.floats) {
      context.globalAlpha = Math.max(0, 1 - fl.t);
      text(fl.text, fl.x, fl.y - fl.t * 46, 26, fl.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, flip) {
    context.fillStyle = PALETTE.hpBack;
    context.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    context.fillStyle = color;
    if (flip) context.fillRect(x + w - fw, y, fw, h);
    else context.fillRect(x, y, fw, h);
    context.strokeStyle = '#0f0a14';
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
  }

  function drawHud(state, info) {
    const [a, b] = state.fighters;
    // Health bars.
    bar(24, 24, 500, 26, a.hp / FIGHTER.maxHp, PALETTE.ember, false);
    bar(FIELD.width - 524, 24, 500, 26, b.hp / FIGHTER.maxHp, PALETTE.tide, true);
    text('EMBER', 24, 62, 22, PALETTE.emberGlow, 'left');
    text('TIDE', FIELD.width - 24, 62, 22, PALETTE.tideGlow, 'right');
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.wins ? PALETTE.ko : PALETTE.hpBack;
      context.beginPath();
      context.arc(36 + i * 26, 78, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < b.wins ? PALETTE.ko : PALETTE.hpBack;
      context.beginPath();
      context.arc(FIELD.width - 36 - i * 26, 78, 9, 0, Math.PI * 2);
      context.fill();
    }
    // Timer.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(FIELD.width / 2, 44, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.max(0, Math.ceil(state.timer))), FIELD.width / 2, 56, 32, PALETTE.text, 'center');
    text(`ROUND ${state.round}`, FIELD.width / 2, 104, 20, PALETTE.muted, 'center');
    // Meter bars.
    bar(24, FIELD.height - 34, 300, 14, a.meter / 100, PALETTE.emberGlow, false);
    bar(FIELD.width - 324, FIELD.height - 34, 300, 14, b.meter / 100, PALETTE.tideGlow, true);
    text(a.meter >= 50 ? 'SPECIAL READY — H' : 'METER', 24, FIELD.height - 42, 16, a.meter >= 50 ? PALETTE.ko : PALETTE.muted, 'left');
    text(b.meter >= 50 ? 'SPECIAL READY — /' : 'METER', FIELD.width - 24, FIELD.height - 42, 16, b.meter >= 50 ? PALETTE.ko : PALETTE.muted, 'right');
    if (info && info.muted) text('MUTED (M)', FIELD.width / 2, FIELD.height - 42, 16, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const w = 680;
    const h = 150 + lines.length * 36;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.globalAlpha = 0.94;
    context.fillRect(x, y, w, h);
    context.globalAlpha = 1;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
    text(title, FIELD.width / 2, y + 76, 52, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 36, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + h - 30, 24, PALETTE.ko, 'center');
  }

  /** Paint one frame: the field, the fighters, then the HUD or a panel. */
  function draw(state, screen, info) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0f0a14';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawSky();
    drawLanterns();
    drawPlatform();
    drawProjectiles(state);
    const colors = [
      { main: PALETTE.ember, deep: PALETTE.emberDeep, glow: PALETTE.emberGlow },
      { main: PALETTE.tide, deep: PALETTE.tideDeep, glow: PALETTE.tideGlow },
    ];
    for (const f of state.fighters) drawFighter(f, colors[f.id], state.elapsed);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER & TIDE', ['Lantern Duel — a two-player fighting game', 'P1 Ember: A D move · W jump · S block', 'F punch · G kick · H special', 'P2 Tide: arrows move · jump · block', ', punch · . kick · / special', 'Best of 3 rounds · 60 seconds · meter for a special'], 'Press 1: two players · 2: VS CPU · Enter: start');
      return;
    }
    drawHud(state, info);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The lanterns wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const w = state.matchWinner;
      if (w) {
        drawPanel(`${w.name.toUpperCase()} WINS!`, [`${w.name} takes the match ${w.wins}–${state.fighters[1 - w.id].wins}.`, ''], 'Press R to rematch');
      } else if (state.winner) {
        drawPanel('K.O.!', [`${state.winner.name} takes round ${state.round}.`], '');
      }
    } else if (state.phase === 'roundEnd' || state.phase === 'matchEnd') {
      const w = state.winner;
      if (w) drawPanel('K.O.!', [`${w.name} takes round ${state.round}.`], '');
    } else if (state.phase === 'intro') {
      text(`ROUND ${state.round}`, FIELD.width / 2, 300, 64, PALETTE.text, 'center');
      text('FIGHT!', FIELD.width / 2, 380, 44, PALETTE.ko, 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
