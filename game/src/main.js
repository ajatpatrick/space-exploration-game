// Boot and main loop for The Lantern Drift. Also stages deterministic
// screenshot scenes when the page is opened with ?shot=cover|title|scan|end,
// so the maker's screenshots are real renders of this same game code.

import { createGame, startRun, updateGame, addLog } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawGame, makeView } from './render.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed')) || 20261207;
let state = createGame(seed);
const input = createInput(canvas);
const audio = createAudio();
let view = makeView(canvas, state);
let last = performance.now();

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view = makeView(canvas, state);
}
window.addEventListener('resize', resize);
resize();

function announce() {
  status.textContent = 'Worlds charted ' + state.charted + ' of 8. Fuel ' +
    Math.round(state.fuel) + '. Hull ' + Math.round(state.hull) + '.';
}

function stageShot(name) {
  state.shot = name;
  state.time = 42;
  const worlds = state.sector.worlds;
  if (name === 'title') {
    state.ship.x = worlds[2].x - 260;
    state.ship.y = worlds[2].y + 120;
    state.ship.angle = -0.4;
    return;
  }
  startRun(state);
  // A mid-voyage cover: several worlds charted, log full, resources spent.
  const hero = worlds.reduce((a, b) => (b.radius > a.radius ? b : a), worlds[0]);
  const near = [...worlds].sort((a, b) =>
    Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
  near.slice(1, 6).forEach((world, i) => {
    if (i < 4) { world.charted = true; world.scanned = 1; }
  });
  state.charted = 4;
  state.fuel = 63; state.hull = 84; state.ore = 31; state.data = 96;
  state.ship.x = hero.x - hero.radius - 150;
  state.ship.y = hero.y + 86;
  state.ship.angle = -0.32;
  state.ship.thrust = 1;
  state.waypoint = { x: near[5].x, y: near[5].y };
  state.log = [];
  addLog(state, 'Charted ' + near[1].name + ' (' + near[1].type.label + '). ' + near[1].trait + '.', 'discovery');
  addLog(state, 'Salvaged the silent relay: +18 fuel, +14 hull, +8 ore.', 'pickup');
  addLog(state, 'Charted ' + near[2].name + ' (' + near[2].type.label + '). ' + near[2].trait + '.', 'discovery');
  addLog(state, 'Ion storm shear on the last leg — fuel bleeding into the static.', 'danger');
  addLog(state, 'Approaching ' + hero.name + ', ' + hero.type.label.toLowerCase() + '. Orbit looks clear.', 'ship');
  if (name === 'scan') {
    state.scanTarget = hero;
    state.scanProgress = 0.64;
    hero.scanned = 0.64;
    state.ship.thrust = 0;
    state.banner = {
      title: 'Scanning ' + hero.name,
      sub: hero.trait + ' — hold orbit while the Lantern listens.',
      until: Infinity,
    };
  }
  if (name === 'end') {
    state.mode = 'won';
    state.charted = 8;
    state.data = 214; state.ore = 58; state.fuel = 27; state.hull = 71;
    state.ship.x = state.sector.beacon.x + 170;
    state.ship.y = state.sector.beacon.y - 60;
    state.ship.angle = 2.7;
    state.endReason = 'The Lantern docks with 8 worlds charted, 214 data and 58 ore aboard. ' +
      'Every light on the chart has a name now.';
    addLog(state, 'Survey delivered. The drift has names now.', 'order');
  }
  view.camX = state.ship.x;
  view.camY = state.ship.y;
}

if (shot) stageShot(shot);

function newSector() {
  seed = Math.floor(Math.random() * 1e9) + 1;
  state = createGame(seed);
  startRun(state);
  view = makeView(canvas, state);
  announce();
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    if (input.justPressed('m')) audio.toggleMute();
    if (state.mode === 'title' && (input.justPressed('enter', ' ') || input.justPressed('pointer'))) {
      audio.unlock();
      startRun(state);
      announce();
    } else if (state.mode === 'playing' && input.justPressed('p')) {
      state.mode = 'paused';
    } else if (state.mode === 'paused' && input.justPressed('p', 'enter')) {
      state.mode = 'playing';
    } else if ((state.mode === 'won' || state.mode === 'lost') && input.justPressed('r', 'enter')) {
      newSector();
    } else if (state.mode === 'playing' && input.justPressed('r')) {
      newSector();
    }
    if (state.mode === 'playing') audio.unlock();
    updateGame(state, input, dt, view, audio);
  }
  drawGame(ctx, state, view);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
