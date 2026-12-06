// Rendering for The Lantern Drift: parallax starfield, nebulae, worlds with
// rings and moons, the ship and its engine flame, HUD, minimap, discovery
// log, title and end screens. All art is drawn in code on canvas.

import { SECTOR } from './world.js';
import { CHART_GOAL, nearestWorld } from './game.js';

const PANEL_W = 308;

export function makeView(canvas, state) {
  const view = {
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    camX: state.ship.x,
    camY: state.ship.y,
  };
  view.chartWidth = view.width > 980 ? view.width - PANEL_W : view.width;
  view.screenToWorld = (sx, sy) => ({
    x: view.camX + (sx - view.chartWidth / 2),
    y: view.camY + (sy - view.height / 2),
  });
  view.insideChart = (sx) => sx < view.chartWidth;
  return view;
}

function panel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(8, 13, 28, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, x, y, maxWidth, lineHeight, maxLines) {
  const words = value.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines += 1; }
  return lines;
}

function drawWorld(ctx, world, sx, sy, time) {
  const { hue, sat, light } = world.type;
  const r = world.radius;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 2.1);
  glow.addColorStop(0, 'hsla(' + hue + ',' + sat + '%,' + light + '%,0.34)');
  glow.addColorStop(1, 'hsla(' + hue + ',' + sat + '%,' + light + '%,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, r * 2.1, 0, 6.29); ctx.fill();
  if (world.ring) {
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(-0.32);
    ctx.strokeStyle = 'hsla(' + hue + ',70%,82%,0.55)';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.72, r * 0.46, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'hsla(' + hue + ',70%,88%,0.3)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.02, r * 0.55, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }
  const body = ctx.createRadialGradient(sx - r * 0.42, sy - r * 0.42, r * 0.15, sx, sy, r * 1.05);
  body.addColorStop(0, 'hsl(' + hue + ',' + sat + '%,' + Math.min(88, light + 26) + '%)');
  body.addColorStop(0.55, 'hsl(' + hue + ',' + sat + '%,' + light + '%)');
  body.addColorStop(1, 'hsl(' + hue + ',' + Math.min(90, sat + 8) + '%,' + Math.max(12, light - 30) + '%)');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.clip();
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 5; i++) {
    const yy = sy - r + ((world.bandSeed + i * 37) % (r * 2));
    ctx.fillStyle = i % 2 ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.ellipse(sx, yy, r * 1.05, r * (0.1 + (i % 3) * 0.05), 0.08, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(sx - r, sy, sx + r, sy);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = 'hsla(' + hue + ',90%,85%,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.stroke();
  for (let i = 0; i < world.moons; i++) {
    const a = time * (0.14 + i * 0.05) + world.bandSeed + i * 2.4;
    const mx = sx + Math.cos(a) * (r + 26 + i * 17);
    const my = sy + Math.sin(a) * (r + 26 + i * 17) * 0.72;
    ctx.fillStyle = '#cfd8e8';
    ctx.beginPath(); ctx.arc(mx, my, 4.5 - i, 0, 6.29); ctx.fill();
  }
  if (world.charted) {
    ctx.strokeStyle = 'rgba(126, 240, 190, 0.75)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.arc(sx, sy, r + 13, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
  }
  text(ctx, world.name, sx, sy + r + 22, 14, world.charted ? '#9ff0c4' : '#e8eefc', 'center', 700);
  text(ctx, world.charted ? world.type.label + ' · charted' : world.type.label + (world.rich ? ' · rich' : ''), sx, sy + r + 39, 11, 'rgba(190,205,235,0.85)', 'center', 500);
}

function drawShip(ctx, state, sx, sy) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrust > 0) {
    const flame = 26 + ship.thrust * 22 + Math.sin(state.time * 42) * 5;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    grad.addColorStop(0, 'rgba(255,240,200,0.95)');
    grad.addColorStop(0.4, ship.thrust > 1 ? 'rgba(120,200,255,0.85)' : 'rgba(255,160,70,0.85)');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-13, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2b3a55';
  ctx.beginPath();
  ctx.moveTo(-8, -15); ctx.lineTo(-19, -24); ctx.lineTo(-13, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8, 15); ctx.lineTo(-19, 24); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill();
  const hull = ctx.createLinearGradient(0, -13, 0, 13);
  hull.addColorStop(0, '#f4f7ff');
  hull.addColorStop(0.5, '#aebdd6');
  hull.addColorStop(1, '#5d6f8f');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(8, -10); ctx.lineTo(-15, -8); ctx.lineTo(-19, 0);
  ctx.lineTo(-15, 8); ctx.lineTo(8, 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,55,0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(7, 0, 5.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath(); ctx.arc(8.6, -1.6, 2, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff7a5c';
  ctx.fillRect(-16, -8.5, 5, 3);
  ctx.fillRect(-16, 5.5, 5, 3);
  ctx.restore();
  text(ctx, 'SV Lantern', sx, sy + 34, 11, 'rgba(220,232,255,0.9)', 'center', 600);
}

function resourceBar(ctx, x, y, w, label, value, max, color) {
  text(ctx, label, x, y, 12, 'rgba(200,214,242,0.95)', 'left', 700);
  text(ctx, String(Math.round(value)), x + w, y, 13, '#ffffff', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath(); ctx.roundRect(x, y + 10, w, 8, 4); ctx.fill();
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = frac < 0.18 ? '#ff6b5c' : color;
  ctx.beginPath(); ctx.roundRect(x, y + 10, Math.max(8, w * frac), 8, 4); ctx.fill();
}

function drawSidePanel(ctx, state, view) {
  const x = view.width - PANEL_W + 14;
  const w = PANEL_W - 28;
  panel(ctx, view.width - PANEL_W + 6, 10, PANEL_W - 16, view.height - 20, 16);
  text(ctx, 'THE LANTERN DRIFT', x, 36, 19, '#ffffff', 'left', 800);
  text(ctx, 'Chart ' + CHART_GOAL + ' worlds · return home', x, 58, 12.5, 'rgba(190,205,235,0.95)', 'left', 600);
  resourceBar(ctx, x, 88, w, 'FUEL', state.fuel, 120, '#ffb45e');
  resourceBar(ctx, x, 132, w, 'HULL', state.hull, 100, '#7ee2a8');
  const stats = [
    ['WORLDS', state.charted + ' / ' + CHART_GOAL],
    ['DATA', String(state.data)],
    ['ORE', String(state.ore)],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + i * (w / 3);
    text(ctx, label, sx, 182, 10.5, 'rgba(170,190,228,0.95)', 'left', 700);
    text(ctx, value, sx, 204, 21, '#ffffff', 'left', 800);
  });
  // Minimap
  const mapY = 232;
  const mapH = 168;
  text(ctx, 'SECTOR CHART', x, mapY - 8, 11, 'rgba(170,190,228,0.95)', 'left', 700);
  ctx.fillStyle = 'rgba(10,16,34,0.9)';
  ctx.beginPath(); ctx.roundRect(x, mapY, w, mapH, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(140,180,255,0.3)';
  ctx.stroke();
  const mx = (wx) => x + (wx / SECTOR.width) * w;
  const my = (wy) => mapY + (wy / SECTOR.height) * mapH;
  for (const storm of state.sector.storms) {
    ctx.fillStyle = 'hsla(' + storm.hue + ',80%,70%,0.2)';
    ctx.beginPath(); ctx.arc(mx(storm.x), my(storm.y), (storm.radius / SECTOR.width) * w, 0, 6.29); ctx.fill();
  }
  for (const world of state.sector.worlds) {
    ctx.fillStyle = world.charted ? '#7ef0be' : 'hsl(' + world.type.hue + ',85%,72%)';
    ctx.beginPath(); ctx.arc(mx(world.x), my(world.y), world.charted ? 4 : 3.2, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(mx(state.sector.beacon.x), my(state.sector.beacon.y), 4.6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(mx(state.ship.x), my(state.ship.y), 5.4, 0, 6.29); ctx.stroke();
  // Discovery log
  const logY = mapY + mapH + 30;
  text(ctx, 'DISCOVERY LOG', x, logY - 10, 11, 'rgba(170,190,228,0.95)', 'left', 700);
  ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cursor = logY + 8;
  const colors = { discovery: '#b8f4d2', danger: '#ffb0a3', pickup: '#ffe29a', order: '#a9c8ff', ship: '#d7e2f7', note: '#d7e2f7' };
  for (const entry of state.log.slice(0, 7)) {
    ctx.fillStyle = colors[entry.kind] || '#d7e2f7';
    const used = wrapText(ctx, '› ' + entry.text, x, cursor, w, 15.5, 3);
    cursor += used * 15.5 + 7;
    if (cursor > view.height - 70) break;
  }
  text(ctx, 'W thrust · A/D turn · E scan · Shift boost', x, view.height - 44, 11, 'rgba(170,190,228,0.9)', 'left', 600);
  text(ctx, 'Mouse aims · click sets waypoint · P pause', x, view.height - 26, 11, 'rgba(170,190,228,0.9)', 'left', 600);
}

function drawBanner(ctx, state, view) {
  if (!state.banner) return;
  const w = Math.min(560, view.chartWidth - 60);
  const x = (view.chartWidth - w) / 2;
  panel(ctx, x, 22, w, 74, 14);
  text(ctx, state.banner.title, view.chartWidth / 2, 48, 21, '#ffffff', 'center', 800);
  ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(205,220,248,0.98)';
  ctx.textAlign = 'center';
  wrapText(ctx, state.banner.sub, view.chartWidth / 2, 74, w - 36, 16, 1);
}

function drawPrompt(ctx, state, view) {
  if (state.mode !== 'playing') return;
  const { world, dist } = nearestWorld(state);
  let message = '';
  if (state.charted >= CHART_GOAL) {
    const home = Math.round(Math.hypot(state.ship.x - state.sector.beacon.x, state.ship.y - state.sector.beacon.y));
    message = 'Chart complete — return to the Home Beacon (' + home + ' m)';
  } else if (world && dist < 190 && !world.charted) {
    message = 'Hold E to scan ' + world.name;
  } else if (world) {
    message = 'Nearest world: ' + world.name + ' · ' + Math.max(0, Math.round(dist)) + ' m';
  }
  if (!message) return;
  const w = Math.min(520, view.chartWidth - 60);
  panel(ctx, (view.chartWidth - w) / 2, view.height - 58, w, 40, 12);
  text(ctx, message, view.chartWidth / 2, view.height - 38, 15, '#ffffff', 'center', 700);
}

function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(3,6,16,0.58)';
  ctx.fillRect(0, 0, view.chartWidth, view.height);
  const cx = view.chartWidth / 2;
  text(ctx, 'THE LANTERN DRIFT', cx, view.height * 0.3, 54, '#ffffff', 'center', 800);
  text(ctx, 'Chart eight unknown worlds. Mind your fuel. Come home with the data.', cx, view.height * 0.3 + 48, 17, '#cfe0ff', 'center', 600);
  const lines = [
    'W / mouse — thrust        A · D — turn        S — brake',
    'Hold E in orbit to scan a world        Shift — boost',
    'Ice and gas worlds refill fuel · belts scrape the hull · storms drink fuel',
    'Click the chart to set a waypoint        P pause · M mute · R new sector',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, view.height * 0.3 + 104 + i * 27, 15, 'rgba(220,232,255,0.95)', 'center', 600));
  const pulse = 0.72 + Math.sin(state.time * 3.2) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press Enter or click to launch', cx, view.height * 0.3 + 248, 20, '#ffd98a', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state, view) {
  ctx.fillStyle = state.mode === 'won' ? 'rgba(4,18,14,0.62)' : 'rgba(20,6,8,0.62)';
  ctx.fillRect(0, 0, view.chartWidth, view.height);
  const cx = view.chartWidth / 2;
  text(ctx, state.mode === 'won' ? 'SURVEY DELIVERED' : 'SIGNAL LOST', cx, view.height * 0.32, 48, '#ffffff', 'center', 800);
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#d7e2f7';
  ctx.textAlign = 'center';
  wrapText(ctx, state.endReason, cx, view.height * 0.32 + 52, Math.min(620, view.chartWidth - 90), 22, 3);
  const summary = 'Worlds ' + state.charted + '/' + CHART_GOAL + '   ·   Data ' + state.data +
    '   ·   Ore ' + state.ore + '   ·   Fuel left ' + Math.round(state.fuel);
  text(ctx, summary, cx, view.height * 0.32 + 132, 17, '#ffd98a', 'center', 700);
  text(ctx, 'Press R or Enter to fly a new sector', cx, view.height * 0.32 + 178, 17, '#ffffff', 'center', 700);
}

export function drawGame(ctx, state, view) {
  const { width, height, chartWidth } = view;
  const ship = state.ship;
  view.camX += (ship.x - view.camX) * 0.08;
  view.camY += (ship.y - view.camY) * 0.08;
  if (state.shot) { view.camX = ship.x; view.camY = ship.y; }
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const toX = (wx) => chartWidth / 2 + (wx - view.camX) + shakeX;
  const toY = (wy) => height / 2 + (wy - view.camY) + shakeY;

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#070b1d');
  sky.addColorStop(0.55, '#05070f');
  sky.addColorStop(1, '#0a0d22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, chartWidth, height); ctx.clip();
  for (const neb of state.sector.nebulae) {
    const sx = chartWidth / 2 + (neb.x - view.camX * 0.55) % (SECTOR.width * 0.7);
    const sy = height / 2 + (neb.y - view.camY * 0.55) % (SECTOR.height * 0.7);
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.radius);
    grad.addColorStop(0, 'hsla(' + neb.hue + ',85%,65%,' + neb.alpha + ')');
    grad.addColorStop(1, 'hsla(' + neb.hue + ',85%,65%,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx, sy, neb.radius, 0, 6.29); ctx.fill();
  }
  for (const star of state.sector.stars) {
    const sx = toX(star.x * star.layer + view.camX * (1 - star.layer));
    const sy = toY(star.y * star.layer + view.camY * (1 - star.layer));
    if (sx < -4 || sy < -4 || sx > chartWidth + 4 || sy > height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + star.tw);
    ctx.fillStyle = 'rgba(230,238,255,' + (0.35 + 0.6 * tw * star.layer) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, star.r, 0, 6.29); ctx.fill();
  }
  // Sector boundary
  ctx.strokeStyle = 'rgba(120,160,255,0.35)';
  ctx.setLineDash([10, 12]);
  ctx.strokeRect(toX(0), toY(0), SECTOR.width, SECTOR.height);
  ctx.setLineDash([]);
  // Ion storms
  for (const storm of state.sector.storms) {
    const sx = toX(storm.x); const sy = toY(storm.y);
    if (sx < -storm.radius || sy < -storm.radius || sx > chartWidth + storm.radius || sy > height + storm.radius) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, storm.radius);
    grad.addColorStop(0, 'hsla(' + storm.hue + ',90%,72%,0.30)');
    grad.addColorStop(0.7, 'hsla(' + storm.hue + ',90%,62%,0.16)');
    grad.addColorStop(1, 'hsla(' + storm.hue + ',90%,62%,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx, sy, storm.radius, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'hsla(' + storm.hue + ',95%,82%,0.4)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx, sy, storm.radius * (0.35 + i * 0.24), state.time * 0.5 + i, state.time * 0.5 + i + 3.6);
      ctx.stroke();
    }
    text(ctx, 'ION STORM', sx, sy - storm.radius * 0.55, 11, 'hsla(' + storm.hue + ',95%,86%,0.9)', 'center', 700);
  }
  // Asteroid belts
  for (const belt of state.sector.belts) {
    for (const rock of belt.rocks) {
      const sx = toX(rock.x); const sy = toY(rock.y);
      if (sx < -30 || sy < -30 || sx > chartWidth + 30 || sy > height + 30) continue;
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(rock.spin);
      ctx.fillStyle = '#6d6a72';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.29;
        const rr = rock.r * (0.72 + ((i * 37) % 10) / 22);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(-rock.r * 0.25, -rock.r * 0.25, rock.r * 0.32, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }
  // Home beacon
  const beacon = state.sector.beacon;
  const bx = toX(beacon.x); const by = toY(beacon.y);
  const pulse = 1 + Math.sin(state.time * 2.6) * 0.12;
  ctx.strokeStyle = 'rgba(255,217,138,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, 44 * pulse, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.beginPath(); ctx.arc(bx, by, 150, 0, 6.29); ctx.stroke();
  ctx.save();
  ctx.translate(bx, by); ctx.rotate(state.time * 0.4);
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(7, -8); ctx.lineTo(-7, -8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(bx, by, 10, 0, 6.29); ctx.fill();
  text(ctx, 'Home Beacon', bx, by + 62, 14, '#ffe9b8', 'center', 700);
  // Derelicts
  for (const site of state.sector.derelicts) {
    if (site.looted) continue;
    const sx = toX(site.x); const sy = toY(site.y);
    if (sx < -60 || sy < -60 || sx > chartWidth + 60 || sy > height + 60) continue;
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(site.angle);
    ctx.fillStyle = '#8b93a5';
    ctx.fillRect(-24, -6, 48, 12);
    ctx.fillStyle = '#5d6577';
    ctx.fillRect(-6, -14, 16, 28);
    ctx.fillStyle = Math.sin(state.time * 5) > 0 ? '#ff8a70' : '#7a3a30';
    ctx.beginPath(); ctx.arc(20, 0, 3.4, 0, 6.29); ctx.fill();
    ctx.restore();
    text(ctx, site.name, sx, sy + 30, 11.5, 'rgba(220,228,245,0.95)', 'center', 600);
  }
  // Worlds
  for (const world of state.sector.worlds) {
    const sx = toX(world.x); const sy = toY(world.y);
    if (sx < -220 || sy < -220 || sx > chartWidth + 220 || sy > height + 220) continue;
    drawWorld(ctx, world, sx, sy, state.time);
  }
  // Waypoint
  if (state.waypoint) {
    const sx = toX(state.waypoint.x); const sy = toY(state.waypoint.y);
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 13, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy); ctx.lineTo(sx - 7, sy);
    ctx.moveTo(sx + 7, sy); ctx.lineTo(sx + 20, sy);
    ctx.moveTo(sx, sy - 20); ctx.lineTo(sx, sy - 7);
    ctx.moveTo(sx, sy + 7); ctx.lineTo(sx, sy + 20);
    ctx.stroke();
  }
  // Scan ring
  if (state.scanTarget) {
    const world = state.scanTarget;
    const sx = toX(world.x); const sy = toY(world.y);
    ctx.strokeStyle = 'rgba(143,216,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, world.radius + 26, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * 6.29);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(143,216,255,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(toX(ship.x), toY(ship.y), 1, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(ship.x), toY(ship.y));
    ctx.lineTo(sx, sy);
    ctx.stroke();
    text(ctx, 'SCANNING ' + Math.round(state.scanProgress * 100) + '%', sx, sy - world.radius - 34, 13, '#bfe9ff', 'center', 800);
  }
  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawShip(ctx, state, toX(ship.x), toY(ship.y));
  // Off-screen markers for the goal
  const goal = state.charted >= CHART_GOAL ? beacon : null;
  if (goal && state.mode === 'playing') {
    const sx = toX(goal.x); const sy = toY(goal.y);
    if (sx < 30 || sy < 30 || sx > chartWidth - 30 || sy > height - 30) {
      const cx = Math.max(36, Math.min(chartWidth - 36, sx));
      const cy = Math.max(36, Math.min(height - 36, sy));
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 6.29); ctx.fill();
      text(ctx, 'HOME', cx, cy + 20, 10.5, '#ffe9b8', 'center', 800);
    }
  }
  ctx.restore();

  if (width > 980) drawSidePanel(ctx, state, view);
  drawBanner(ctx, state, view);
  drawPrompt(ctx, state, view);
  if (state.mode === 'title') drawTitle(ctx, state, view);
  if (state.mode === 'won' || state.mode === 'lost') drawEnd(ctx, state, view);
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(3,6,16,0.55)';
    ctx.fillRect(0, 0, chartWidth, height);
    text(ctx, 'PAUSED', chartWidth / 2, height / 2, 40, '#ffffff', 'center', 800);
    text(ctx, 'Press P to resume', chartWidth / 2, height / 2 + 42, 16, '#cfe0ff', 'center', 600);
  }
}
