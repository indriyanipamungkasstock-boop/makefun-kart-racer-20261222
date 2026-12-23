// Sunset Sprint GP — boot, game loop, keyboard + mouse input, and the screen
// state machine. The race simulation lives in race.js; this file only wires
// it to the canvas, the renderer and the sound effects.

import { VIEW } from './config.js';
import { Race, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_FINISH } from './race.js';
import { Renderer, START_BUTTON, AGAIN_BUTTON } from './render.js';
import { SoundFX } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '20261222', 10);

const race = new Race(Number.isFinite(seedParam) ? seedParam : 20261222);
const renderer = new Renderer(race.track);
const sfx = new SoundFX();

let stagedPhase = null;
if (shotName) {
  stagedPhase = stageShot(shotName, race).phase;
}

const keys = new Set();
let useItemQueued = false;
let lastCountdown = -1;

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  canvas.style.width = `${VIEW.width}px`;
  canvas.style.height = `${VIEW.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function readInput() {
  return {
    up: keys.has('ArrowUp') || keys.has('KeyW'),
    down: keys.has('ArrowDown') || keys.has('KeyS'),
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    useItem: useItemQueued,
    autopilot: false,
  };
}

function startRace() {
  sfx.ensure();
  race.startCountdown();
  lastCountdown = -1;
  announce('The race is about to start. 3, 2, 1, go!');
}

function announce(text) {
  statusEl.textContent = text;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  sfx.ensure();
  if (e.code === 'Space') useItemQueued = true;
  if (e.code === 'Enter' && race.phase === PHASE_TITLE) startRace();
  if (e.code === 'KeyR' && race.phase === PHASE_FINISH) {
    race.reset();
  }
  if (e.code === 'KeyM') {
    const muted = sfx.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  if (e.code === 'KeyP' && race.phase === PHASE_RACE) {
    race.phase = 'paused';
    announce('Paused. Press P to resume.');
  } else if (e.code === 'KeyP' && race.phase === 'paused') {
    race.phase = PHASE_RACE;
    announce('Resumed.');
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('click', (e) => {
  sfx.ensure();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
  const y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  if (race.phase === PHASE_TITLE) {
    if (x >= START_BUTTON.x && x <= START_BUTTON.x + START_BUTTON.w && y >= START_BUTTON.y && y <= START_BUTTON.y + START_BUTTON.h) {
      startRace();
    }
    return;
  }
  if (race.phase === PHASE_FINISH) {
    if (x >= AGAIN_BUTTON.x && x <= AGAIN_BUTTON.x + AGAIN_BUTTON.w && y >= AGAIN_BUTTON.y && y <= AGAIN_BUTTON.y + AGAIN_BUTTON.h) {
      race.reset();
    }
    return;
  }
  if (race.phase === PHASE_RACE) {
    // Clicking the item slot (bottom-left) fires the item.
    if (x >= 16 && x <= 226 && y >= VIEW.height - 96 && y <= VIEW.height - 16) useItemQueued = true;
  }
});

// Fixed-step loop with an accumulator; rendering interpolates nothing (60 Hz
// steps match the display closely enough for this game).
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
let lastBoost = 0;
let lastFinishAnnounced = false;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;

  if (stagedPhase) {
    // Screenshot scene: frozen frame, no input, no simulation.
    renderer.draw(ctx, race);
    return;
  }

  while (acc >= STEP) {
    acc -= STEP;
    if (race.phase === PHASE_COUNTDOWN) {
      const n = Math.ceil(race.countdown);
      if (n !== lastCountdown && n >= 0) {
        lastCountdown = n;
        sfx.count(n === 0);
      }
      race.step(readInput(), STEP);
    } else if (race.phase === PHASE_RACE) {
      const input = readInput();
      race.step(input, STEP);
      useItemQueued = false;
      if (race.player.item && input.useItem) sfx.boost();
      if (race.player.boostTimer > 0 && lastBoost <= 0) sfx.boost();
      lastBoost = race.player.boostTimer;
      if (race.phase === PHASE_FINISH && !lastFinishAnnounced) {
        lastFinishAnnounced = true;
        sfx.fanfare();
        announce(`Race over. You finished ${race.positionOf(race.player)} of 8.`);
      }
    } else if (race.phase === PHASE_FINISH) {
      // Let the other karts roll on behind the results screen.
      race.step(readInput(), STEP);
    }
  }
  if (race.phase === PHASE_TITLE) lastFinishAnnounced = false;
  sfx.engine(Math.min(1, race.player.speed / 640), race.phase === PHASE_RACE);
  renderer.draw(ctx, race);
}

requestAnimationFrame(frame);
