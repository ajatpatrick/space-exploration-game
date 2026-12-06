// Simulation for The Lantern Drift: ship physics with thrust and drift,
// scanning worlds, resources, hazards, the discovery log, win and loss.

import { SECTOR, createSector, distance } from './world.js';

export const CHART_GOAL = 8;

export function createGame(seed) {
  const sector = createSector(seed);
  const state = {
    mode: 'title',
    time: 0,
    sector,
    ship: {
      x: sector.beacon.x + 90, y: sector.beacon.y,
      vx: 0, vy: 0, angle: 0, thrust: 0, radius: 16,
    },
    fuel: 100, hull: 100, ore: 0, data: 0, charted: 0,
    log: [],
    banner: null,
    waypoint: null,
    scanTarget: null,
    scanProgress: 0,
    particles: [],
    shake: 0,
    alarmCooldown: 0,
    endReason: '',
    stats: { scans: 0, distance: 0, pickups: 0 },
  };
  addLog(state, 'Survey orders received: chart ' + CHART_GOAL + ' worlds, then bring the data home.', 'order');
  addLog(state, 'The Lantern leaves the Home Beacon. Fuel is the leash; curiosity is the engine.', 'ship');
  return state;
}

export function addLog(state, text, kind) {
  state.log.unshift({ text, kind: kind || 'note', at: state.time });
  if (state.log.length > 30) state.log.length = 30;
}

export function startRun(state) {
  state.mode = 'playing';
  addLog(state, 'Course plotted into the uncharted drift. Nearest worlds marked on the chart.', 'ship');
}

function showBanner(state, title, sub) {
  state.banner = { title, sub, until: state.time + 3.4 };
}

function spawnParticles(state, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.25 + Math.random() * 0.75) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.9, age: 0, color, r: 1.4 + Math.random() * 2.4,
    });
  }
}

export function nearestWorld(state) {
  let best = null;
  let bestDist = Infinity;
  for (const world of state.sector.worlds) {
    const d = distance(state.ship, world) - world.radius;
    if (d < bestDist) { bestDist = d; best = world; }
  }
  return { world: best, dist: bestDist };
}

function finishScan(state, world, audio) {
  world.charted = true;
  world.scanned = 1;
  state.charted += 1;
  state.stats.scans += 1;
  const rich = world.rich ? 1.7 : 1;
  let gainText = '';
  if (world.type.reward === 'fuel') {
    const gain = Math.round(26 * rich);
    state.fuel = Math.min(120, state.fuel + gain);
    gainText = 'Ice scooped: +' + gain + ' fuel.';
  } else if (world.type.reward === 'ore') {
    const gain = Math.round(14 * rich);
    state.ore += gain;
    gainText = 'Ore seams mapped: +' + gain + ' ore.';
  } else {
    const gain = Math.round(18 * rich);
    state.data += gain;
    gainText = 'Survey data sealed: +' + gain + ' data.';
  }
  state.data += 10;
  addLog(state, 'Charted ' + world.name + ' (' + world.type.label + '). ' + world.trait + '. ' + gainText, 'discovery');
  const echo = state.sector.worlds
    .filter((w) => !w.charted)
    .sort((a, b) => distance(world, a) - distance(world, b))[0];
  if (echo) {
    addLog(state, 'Long-range echo: ' + echo.name + ' (' + echo.type.label + ') lies ' +
      Math.round(distance(world, echo)) + ' m from here.', 'note');
    state.waypoint = { x: echo.x, y: echo.y };
  }
  showBanner(state, world.name + ' charted', world.trait + '  ·  ' + gainText);
  spawnParticles(state, world.x, world.y, 42, 'hsl(' + world.type.hue + ' 90% 72%)', 130);
  if (state.charted === CHART_GOAL) {
    addLog(state, 'Chart complete. The beacon is calling — bring the data home.', 'order');
    showBanner(state, 'Chart complete', 'Return to the Home Beacon to deliver the survey.');
  }
  if (audio) audio.discovery();
}

export function updateGame(state, input, dt, view, audio) {
  state.time += dt;
  const ship = state.ship;
  if (state.banner && state.time > state.banner.until) state.banner = null;
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; }
  state.particles = state.particles.filter((p) => p.age < p.life);
  state.shake = Math.max(0, state.shake - dt * 26);
  if (state.mode !== 'playing') { if (audio) audio.setEngine(0); return; }

  // Steering: A/D or arrows rotate; the mouse aims the nose when it moves.
  const turn = 2.9 * dt;
  if (input.down('a', 'arrowleft')) ship.angle -= turn;
  if (input.down('d', 'arrowright')) ship.angle += turn;
  if (input.mouse.seen && (input.mouse.down || input.down('w', 'arrowup'))) {
    const worldMouse = view.screenToWorld(input.mouse.x, input.mouse.y);
    const want = Math.atan2(worldMouse.y - ship.y, worldMouse.x - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-turn * 1.7, Math.min(turn * 1.7, diff));
  }

  const boosting = input.down('shift') && state.fuel > 0;
  const thrusting = (input.down('w', 'arrowup') || input.mouse.down) && state.fuel > 0;
  ship.thrust = thrusting ? (boosting ? 1.8 : 1) : 0;
  if (thrusting) {
    const power = boosting ? 430 : 235;
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    state.fuel -= dt * (boosting ? 3.4 : 1.55);
    const backX = ship.x - Math.cos(ship.angle) * 18;
    const backY = ship.y - Math.sin(ship.angle) * 18;
    state.particles.push({
      x: backX, y: backY,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.42, age: 0, color: boosting ? '#8fd8ff' : '#ffb45e', r: 2.6,
    });
  }
  if (input.down('s', 'arrowdown', ' ')) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
  }
  const drag = Math.pow(0.72, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = boosting ? 520 : 380;
  if (speed > maxSpeed) { ship.vx *= maxSpeed / speed; ship.vy *= maxSpeed / speed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  state.stats.distance += speed * dt;
  ship.x = Math.max(30, Math.min(SECTOR.width - 30, ship.x));
  ship.y = Math.max(30, Math.min(SECTOR.height - 30, ship.y));
  if (audio) audio.setEngine(ship.thrust);

  // Ion storms push the ship and drink fuel.
  for (const storm of state.sector.storms) {
    const d = distance(ship, storm);
    if (d < storm.radius) {
      const swirl = Math.atan2(ship.y - storm.y, ship.x - storm.x) + Math.PI / 2;
      ship.vx += Math.cos(swirl) * 95 * dt;
      ship.vy += Math.sin(swirl) * 95 * dt;
      state.fuel -= dt * 2.6;
      if (Math.random() < dt * 2) addLog(state, 'Ion storm shear — fuel bleeding into the static.', 'danger');
    }
  }
  // Asteroid belts scrape the hull at speed.
  for (const belt of state.sector.belts) {
    for (const rock of belt.rocks) {
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < rock.r + ship.radius && speed > 90) {
        state.hull -= dt * 16;
        state.shake = Math.min(9, state.shake + dt * 30);
        if (audio && Math.random() < dt * 3) audio.thud();
      }
    }
  }

  // Scanning: hold E (or F) in orbit of an uncharted world.
  const { world, dist } = nearestWorld(state);
  const inOrbit = world && dist < 190;
  if (inOrbit && !world.charted && input.down('e', 'f')) {
    if (state.scanTarget !== world) { state.scanTarget = world; state.scanProgress = 0; }
    state.scanProgress += dt / 2.2;
    world.scanned = Math.min(1, state.scanProgress);
    if (audio && Math.random() < dt * 4) audio.scanPing(Math.floor(state.scanProgress * 5));
    if (state.scanProgress >= 1) { finishScan(state, world, audio); state.scanTarget = null; state.scanProgress = 0; }
  } else if (state.scanTarget) {
    state.scanTarget.scanned = state.scanTarget.charted ? 1 : 0;
    state.scanTarget = null;
    state.scanProgress = 0;
  }

  // Derelict sites: drift close to salvage.
  for (const site of state.sector.derelicts) {
    if (!site.looted && distance(ship, site) < 95) {
      site.looted = true;
      state.stats.pickups += 1;
      state.fuel = Math.min(120, state.fuel + 18);
      state.hull = Math.min(100, state.hull + 14);
      state.ore += 8;
      addLog(state, 'Salvaged the ' + site.name.toLowerCase() + ': +18 fuel, +14 hull, +8 ore.', 'pickup');
      showBanner(state, site.name + ' salvaged', '+18 fuel · +14 hull · +8 ore');
      spawnParticles(state, site.x, site.y, 30, '#ffe29a', 110);
      if (audio) audio.pickup();
    }
  }

  // Waypoint from a click on the chart.
  if (input.waypointClick && view.insideChart(input.waypointClick.x, input.waypointClick.y)) {
    state.waypoint = view.screenToWorld(input.waypointClick.x, input.waypointClick.y);
  }

  state.alarmCooldown -= dt;
  if ((state.fuel < 18 || state.hull < 30) && state.alarmCooldown <= 0) {
    state.alarmCooldown = 4;
    if (audio) audio.alarm();
    addLog(state, state.fuel < 18 ? 'Fuel critical. Find ice, a derelict, or turn home.' : 'Hull critical. Slow down in the belts.', 'danger');
  }

  const homeDist = distance(ship, state.sector.beacon);
  if (state.charted >= CHART_GOAL && homeDist < 150) {
    state.mode = 'won';
    state.endReason = 'The Lantern docks with ' + state.charted + ' worlds charted, ' + state.data + ' data and ' + state.ore + ' ore aboard.';
    addLog(state, 'Survey delivered. The drift has names now.', 'order');
    if (audio) { audio.setEngine(0); audio.win(); }
  } else if (state.hull <= 0) {
    state.mode = 'lost';
    state.endReason = 'The hull gave out among the rocks, ' + state.charted + ' worlds charted and the data lost with the ship.';
    if (audio) { audio.setEngine(0); audio.lose(); }
  } else if (state.fuel <= 0 && speed < 14 && homeDist >= 150) {
    state.mode = 'lost';
    state.endReason = 'Out of fuel and drifting, ' + state.charted + ' worlds charted. The beacon light is very far away.';
    if (audio) { audio.setEngine(0); audio.lose(); }
  }
  state.fuel = Math.max(0, state.fuel);
  state.hull = Math.max(0, state.hull);
}
