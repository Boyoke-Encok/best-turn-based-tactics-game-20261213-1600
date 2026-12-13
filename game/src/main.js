// main.js — Lantern Wardens game state and turn flow.
// Click a warden, move on blue tiles, strike foes on red tiles, end the
// turn, and survive the Ashen raiders across three maps. Board maths lives
// in board.js, stats/forecasts in units.js, the raider brain in ai.js,
// drawing in render.js + hud.js, and sound in audio.js.

import { MAPS, reachableTiles, attackTilesFrom, canStrike, terrainAt, key, manhattan } from './board.js';
import { spawnArmies, forecast } from './units.js';
import { planEnemyMove } from './ai.js';
import { TILE, BX, BY, BW, BH, tileCenter, drawBackdrop, drawBoard } from './render.js';
import { drawHeader, drawTurnOrder, drawPanel, drawBanner, drawOverlay, buttonAt } from './hud.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// Deterministic dice when a seed is asked for (screenshots), lively otherwise.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = params.has('seed') ? mulberry(Number(params.get('seed')) || 1) : Math.random;

const state = {
  phase: 'title', // title | player | enemy | mapclear | victory | defeat
  mapIndex: 0, map: MAPS[0], units: [], round: 1,
  selected: null, activeUnit: null, reachable: null,
  attackTiles: null, healTiles: null, preview: null,
  hover: null, hoverUnit: null, pathPreview: null,
  floaters: [], particles: [], projectiles: [],
  banner: null, log: [], hint: '', showHelp: false,
  endText: '', time: 0, muted: false, busy: false,
};

function log(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); }
function banner(title, sub, color = 'rgba(38,96,180,.94)') {
  state.banner = { title, sub, color, t: 0 };
}
const timers = [];
const wait = (ms) => new Promise((r) => timers.push({ at: performance.now() + ms, r }));

function loadMap(index, keepHp = false) {
  const oldHp = keepHp
    ? Object.fromEntries(state.units.filter((u) => u.side === 'player').map((u) => [u.kind, Math.max(6, u.hp)]))
    : {};
  state.mapIndex = index;
  state.map = MAPS[index];
  const { players, enemies } = spawnArmies(state.map, index);
  for (const p of players) if (oldHp[p.kind]) p.hp = Math.min(p.maxHp, oldHp[p.kind] + 8);
  state.units = [...players, ...enemies];
  state.round = 1;
  clearSelection();
  state.floaters = []; state.particles = []; state.projectiles = [];
  state.log = [];
  log(`🏮 ${state.map.name}`);
  log('Click a warden, move on blue, strike on red.');
  state.hint = 'Your move, Warden. The raiders are coming over the bridge.';
}
function clearSelection() {
  state.selected = null; state.reachable = null;
  state.attackTiles = null; state.healTiles = null;
  state.preview = null; state.pathPreview = null;
}
const unitAt = (x, y) => state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) ?? null;
const alive = (side) => state.units.filter((u) => u.side === side && u.hp > 0);

// ---- selection & previews -------------------------------------------------
function select(unit) {
  state.selected = unit;
  state.preview = null;
  refreshRanges();
  sfx('select');
}
function refreshRanges() {
  const u = state.selected;
  state.reachable = null; state.attackTiles = null; state.healTiles = null; state.pathPreview = null;
  if (!u || u.acted) return;
  if (!u.moved) state.reachable = reachableTiles(state.map, u, state.units);
  // Strike tiles are shown once the warden has moved (or cannot move);
  // before moving, foes already in range can still be clicked directly.
  if (u.moved) {
    state.attackTiles = attackTilesFrom(u, u);
    if (u.heal) {
      state.healTiles = alive('player')
        .filter((v) => manhattan(u, v) <= 2)
        .map((v) => ({ x: v.x, y: v.y }));
    }
  }
}
function updatePreview() {
  state.preview = null;
  const u = state.selected, v = state.hoverUnit;
  if (!u || u.acted || !v || state.phase !== 'player') return;
  if (v.side === 'enemy' && canStrike(u, u, v)) {
    state.preview = { attacker: u, defender: v, ...forecast(state.map, u, u, v) };
    if (u.splash) state.preview.reasons = [...state.preview.reasons, 'ember splash: half dmg to adjacent foes'];
  } else if (u.heal && v.side === 'player' && manhattan(u, v) <= 2) {
    state.preview = { attacker: u, defender: v, heal: u.heal, reasons: [], counter: null };
  }
}

// ---- movement & combat ----------------------------------------------------
async function walkAlong(unit, path) {
  if (!path?.length) return;
  sfx('move');
  for (const step of path) {
    const x0 = unit.px, y0 = unit.py, t0 = performance.now(), dur = 170;
    await new Promise((resolve) => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - t0) / dur);
        unit.px = x0 + (step.x - x0) * t;
        unit.py = y0 + (step.y - y0) * t;
        if (t < 1) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    unit.x = step.x; unit.y = step.y;
  }
  unit.px = unit.x; unit.py = unit.y;
}

function burst(x, y, color, n = 16, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, sp = (0.4 + rng()) * 90 * power;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 2.5 + rng() * 3.5, color, t: 0, life: 0.55 + rng() * 0.4,
    });
  }
}
function floater(unit, text, color, big = false) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: cx, y: cy - 34, text, color, big, t: 0 });
}

async function strike(attacker, defender) {
  const f = forecast(state.map, attacker, attacker, defender);
  const a = tileCenter(attacker.x, attacker.y), d = tileCenter(defender.x, defender.y);
  const ranged = manhattan(attacker, defender) > 1 || attacker.maxRange > 1;
  if (ranged) {
    state.projectiles.push({
      kind: attacker.splash ? 'magic' : 'arrow',
      x0: a.cx, y0: a.cy - 18, x1: d.cx, y1: d.cy - 14, t: 0,
    });
    sfx(attacker.splash ? 'magic' : 'bow');
    await wait(420);
  } else {
    sfx(attacker.kind === 'wolf' ? 'hurt' : 'sword');
    await wait(180);
  }
  if (rng() * 100 < f.hit) {
    defender.hp = Math.max(0, defender.hp - f.dmg);
    defender.flash = 1;
    floater(defender, `-${f.dmg}`, defender.side === 'player' ? '#ff9d8a' : '#ffd75e', f.lethal);
    burst(d.cx, d.cy - 10, attacker.splash ? '#ff9a3d' : '#ffe9b0', attacker.splash ? 26 : 14);
    sfx('hurt');
    log(`${attacker.name} hits ${defender.name} for ${f.dmg}${defender.hp === 0 ? ' ☠' : ''}`);
    if (attacker.splash) { // half damage to foes beside the target
      for (const v of alive(defender.side)) {
        if (v !== defender && manhattan(v, defender) === 1) {
          const splashDmg = Math.max(1, Math.floor(f.dmg / 2));
          v.hp = Math.max(0, v.hp - splashDmg); v.flash = 1;
          floater(v, `-${splashDmg} splash`, '#ffb347');
          log(`  splash singes ${v.name} for ${splashDmg}`);
        }
      }
    }
  } else {
    floater(defender, 'MISS', '#cdd8ff');
    sfx('miss');
    log(`${attacker.name} misses ${defender.name} (${f.hit}% hit)`);
  }
  if (defender.hp === 0) { sfx('death'); burst(d.cx, d.cy, '#9aa7c8', 22, 1.3); }
  await wait(520);
  // counter-attack
  if (defender.hp > 0 && f.counter && attacker.hp > 0) {
    await strikeBack(defender, attacker, f.counter);
  }
}
async function strikeBack(defender, attacker, counter) {
  const a = tileCenter(defender.x, defender.y), d = tileCenter(attacker.x, attacker.y);
  if (manhattan(defender, attacker) > 1) {
    state.projectiles.push({ kind: defender.splash ? 'magic' : 'arrow', x0: a.cx, y0: a.cy - 18, x1: d.cx, y1: d.cy - 14, t: 0 });
    sfx(defender.splash ? 'magic' : 'bow');
    await wait(420);
  } else { sfx('sword'); await wait(180); }
  if (rng() * 100 < counter.hit) {
    attacker.hp = Math.max(0, attacker.hp - counter.dmg);
    attacker.flash = 1;
    floater(attacker, `-${counter.dmg} counter`, '#ff9d8a');
    burst(d.cx, d.cy - 10, '#ffe9b0', 12);
    sfx('hurt');
    log(`${defender.name} counters ${attacker.name} for ${counter.dmg}`);
    if (attacker.hp === 0) { sfx('death'); burst(d.cx, d.cy, '#9aa7c8', 22, 1.3); }
  } else {
    floater(attacker, 'MISS', '#cdd8ff'); sfx('miss');
    log(`${defender.name}'s counter misses`);
  }
  await wait(520);
}

async function mend(healer, ally) {
  const a = tileCenter(healer.x, healer.y), d = tileCenter(ally.x, ally.y);
  state.projectiles.push({ kind: 'heal', x0: a.cx, y0: a.cy - 26, x1: d.cx, y1: d.cy - 20, t: 0 });
  sfx('heal');
  await wait(460);
  const healed = Math.min(healer.heal, ally.maxHp - ally.hp);
  ally.hp += healed;
  floater(ally, `+${healed} HP`, '#7df0a0', true);
  burst(d.cx, d.cy - 8, '#7df0a0', 18, 0.8);
  log(`✚ Mira mends ${ally.name} for ${healed} HP`);
  await wait(480);
}

function checkEnd() {
  if (!alive('enemy').length) {
    if (state.mapIndex >= MAPS.length - 1) {
      state.phase = 'victory';
      state.endText = 'Captain Varg is broken and the last lantern flares back to life. Every road in the valley is safe again — thanks to five stubborn wardens.';
      sfx('win');
    } else {
      state.phase = 'mapclear';
      state.endText = `The raiders scatter into the dark. The wardens catch their breath (+8 HP) and press on to ${MAPS[state.mapIndex + 1].name.split('·')[1].trim()}.`;
      sfx('win');
    }
    return true;
  }
  if (!alive('player').length) {
    state.phase = 'defeat';
    state.endText = 'The last lantern gutters out over the river. But dawn always comes — rally the wardens and try the crossing again.';
    sfx('lose');
    return true;
  }
  return false;
}

async function finishUnit(unit) {
  unit.acted = true;
  clearSelection();
  if (checkEnd()) return;
  // auto-select the next ready warden so play keeps flowing
  const next = alive('player').find((u) => !u.acted);
  if (next) select(next);
  else log('All wardens have acted — End Turn (Space).');
}

async function enemyPhase() {
  if (state.phase !== 'player' || state.busy) return;
  clearSelection();
  state.phase = 'enemy';
  banner('☠ ENEMY TURN', 'The Ashen raiders advance…', 'rgba(140,36,36,.94)');
  sfx('enemyTurn');
  state.busy = true;
  await wait(950);
  const order = alive('enemy').sort((a, b) => b.speed - a.speed);
  for (const foe of order) {
    if (foe.hp <= 0 || !alive('player').length) continue;
    state.activeUnit = foe;
    const plan = planEnemyMove(state.map, foe, state.units);
    await walkAlong(foe, plan.dest.path);
    foe.x = plan.dest.x; foe.y = plan.dest.y; foe.px = foe.x; foe.py = foe.y;
    if (plan.target && plan.target.hp > 0 && canStrike(foe, foe, plan.target)) {
      await strike(foe, plan.target);
    } else {
      await wait(240);
    }
    foe.acted = true;
    if (checkEnd()) break;
  }
  state.activeUnit = null;
  state.busy = false;
  if (state.phase !== 'enemy') return;
  // new round: reset, fort healing
  state.round += 1;
  for (const u of state.units) {
    u.acted = false; u.moved = false;
    const ground = terrainAt(state.map, u.x, u.y);
    if (u.hp > 0 && ground.heal && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + ground.heal);
      floater(u, `+${ground.heal} fort`, '#7df0a0');
    }
  }
  state.phase = 'player';
  banner('🏮 YOUR TURN', `Round ${state.round} — ${alive('enemy').length} raiders remain`);
  sfx('turn');
  log(`— Round ${state.round} —`);
  const first = alive('player')[0];
  if (first) select(first);
}

// ---- input ----------------------------------------------------------------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (1280 / rect.width),
    y: (evt.clientY - rect.top) * (720 / rect.height),
  };
}
function tileAt(x, y) {
  const tx = Math.floor((x - BX) / TILE), ty = Math.floor((y - BY) / TILE);
  return tx >= 0 && ty >= 0 && tx < 12 && ty < 9 ? { x: tx, y: ty } : null;
}

canvas.addEventListener('mousemove', (evt) => {
  const { x, y } = canvasPos(evt);
  state.hover = tileAt(x, y);
  state.hoverUnit = state.hover ? unitAt(state.hover.x, state.hover.y) : null;
  state.pathPreview = null;
  if (state.selected && state.reachable && state.hover) {
    const node = state.reachable.get(key(state.hover.x, state.hover.y));
    if (node?.path.length) state.pathPreview = node.path;
  }
  updatePreview();
});

canvas.addEventListener('click', async (evt) => {
  ensureAudio();
  const { x, y } = canvasPos(evt);
  if (state.showHelp) { state.showHelp = false; return; }
  if (state.phase === 'title') {
    if (x >= 490 && x <= 790 && y >= 500 && y <= 558) startGame();
    return;
  }
  if (state.phase === 'mapclear' || state.phase === 'victory' || state.phase === 'defeat') {
    if (x >= 480 && x <= 800 && y >= 472 && y <= 526) {
      if (state.phase === 'mapclear') { loadMap(state.mapIndex + 1, true); state.phase = 'player'; banner('🏮 YOUR TURN', state.map.name); select(alive('player')[0]); }
      else startGame();
    }
    return;
  }
  const btn = buttonAt(x, y);
  if (btn) { await pressButton(btn.id); return; }
  if (state.phase !== 'player' || state.busy) return;
  const tile = tileAt(x, y);
  if (!tile) return;
  const clicked = unitAt(tile.x, tile.y);
  const sel = state.selected;

  // strike / mend a target already in range
  if (sel && !sel.acted && clicked && clicked !== sel) {
    if (clicked.side === 'enemy' && canStrike(sel, sel, clicked)) {
      state.busy = true; state.preview = null;
      await strike(sel, clicked);
      state.busy = false;
      await finishUnit(sel);
      return;
    }
    if (sel.heal && clicked.side === 'player' && manhattan(sel, clicked) <= 2 && clicked.hp < clicked.maxHp) {
      state.busy = true; state.preview = null;
      await mend(sel, clicked);
      state.busy = false;
      await finishUnit(sel);
      return;
    }
  }
  // move to a blue tile
  if (sel && state.reachable?.has(key(tile.x, tile.y))) {
    const node = state.reachable.get(key(tile.x, tile.y));
    state.busy = true;
    await walkAlong(sel, node.path);
    sel.moved = true;
    state.busy = false;
    refreshRanges();
    log(`${sel.name} moves to ${terrainAt(state.map, sel.x, sel.y).name}. Strike a red foe or Wait.`);
    return;
  }
  // select a ready warden (clicking the selected one again = stay & aim)
  if (clicked?.side === 'player' && !clicked.acted) {
    if (clicked === sel && !sel.moved) { sel.moved = true; refreshRanges(); }
    else select(clicked);
    return;
  }
  if (clicked?.side === 'player' && clicked.acted) { state.selected = clicked; refreshRanges(); return; }
  clearSelection();
});

async function pressButton(id) {
  if (id === 'help') state.showHelp = true;
  if (id === 'sound') { state.muted = !state.muted; setMuted(state.muted); }
  if (id === 'restart' && (state.phase === 'player' || state.phase === 'enemy')) {
    if (!state.busy) { loadMap(state.mapIndex); state.phase = 'player'; select(alive('player')[0]); }
  }
  if (id === 'wait' && state.phase === 'player' && state.selected && !state.busy) {
    log(`${state.selected.name} waits, lantern raised.`);
    await finishUnit(state.selected);
  }
  if (id === 'endTurn') await enemyPhase();
}

window.addEventListener('keydown', async (evt) => {
  ensureAudio();
  const k = evt.key.toLowerCase();
  if (k === 'h') { state.showHelp = !state.showHelp; return; }
  if (k === 'm') { state.muted = !state.muted; setMuted(state.muted); return; }
  if (state.phase === 'title' && (k === ' ' || k === 'enter')) { evt.preventDefault(); startGame(); return; }
  if (state.phase !== 'player' || state.busy) return;
  if (k === ' ') { evt.preventDefault(); await enemyPhase(); }
  if (k === 'escape') { state.showHelp = false; clearSelection(); }
  if (k === 'tab') {
    evt.preventDefault();
    const ready = alive('player').filter((u) => !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(state.selected);
    select(ready[(i + 1) % ready.length]);
  }
  if (k === 'w' && state.selected) await pressButton('wait');
});

function startGame() {
  loadMap(0);
  state.phase = 'player';
  banner('🏮 YOUR TURN', 'Round 1 — hold the bridge!');
  sfx('turn');
  select(alive('player')[1]); // Wren the archer first: her range reads instantly
}

// ---- screenshot staging (?shot=cover|attack|enemy|victory) -----------------
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp) unit.hp = hp;
}
function stageShot(name) {
  loadMap(name === 'victory' ? 2 : 0);
  state.phase = 'player';
  const [bram, wren, solace, mira, pip] = alive('player');
  const foes = alive('enemy');
  if (name === 'cover') {
    state.round = 2;
    place(bram, 4, 4); place(wren, 3, 3); place(solace, 3, 5); place(mira, 2, 4, 16); place(pip, 4, 6);
    place(foes[0], 7, 4, 15); place(foes[1], 8, 3); place(foes[2], 8, 5, 18);
    place(foes[3], 9, 6); place(foes[4], 9, 2); place(foes[5], 8, 4, 24); place(foes[6], 10, 4);
    log('⚔ Bram holds the bridgehead.');
    log('Wren — blue tiles are your move range.');
    select(wren);
    state.hover = { x: 4, y: 2 };
    const node = state.reachable.get(key(4, 2));
    if (node) state.pathPreview = node.path;
  }
  if (name === 'attack') {
    state.round = 3;
    place(bram, 7, 4, 22); place(wren, 4, 2); place(solace, 7, 5); place(mira, 4, 6, 14); place(pip, 7, 6, 17);
    place(foes[0], 9, 4, 13); place(foes[1], 9, 3); place(foes[2], 8, 5, 18);
    place(foes[3], 8, 6); place(foes[4], 8, 2); place(foes[5], 8, 4, 24); place(foes[6], 10, 4);
    bram.acted = true; pip.acted = true;
    solace.moved = true;
    select(solace);
    state.hover = { x: 8, y: 4 };
    state.hoverUnit = foes[5];
    updatePreview();
    log('Solace lines up an ember burst…');
  }
  if (name === 'enemy') {
    state.round = 3;
    state.phase = 'enemy';
    place(bram, 6, 4, 19); place(wren, 4, 2); place(solace, 4, 5, 12); place(mira, 3, 6); place(pip, 7, 6, 15);
    place(foes[0], 9, 4, 13); place(foes[1], 8, 3); place(foes[2], 7, 5, 18);
    place(foes[3], 8, 6); place(foes[4], 8, 2); place(foes[5], 7, 4, 24); place(foes[6], 10, 4);
    for (const p of alive('player')) p.acted = true;
    state.activeUnit = foes[5];
    banner('☠ ENEMY TURN', 'The Ashen raiders advance…', 'rgba(140,36,36,.94)');
    state.banner.t = 0.6;
    const a = tileCenter(8, 3), d = tileCenter(6, 4);
    state.projectiles.push({ kind: 'arrow', x0: a.cx, y0: a.cy - 18, x1: d.cx, y1: d.cy - 14, t: 0.55 });
    const m = tileCenter(8, 2), s = tileCenter(4, 5);
    state.projectiles.push({ kind: 'magic', x0: m.cx, y0: m.cy - 18, x1: s.cx, y1: s.cy - 14, t: 0.4 });
    floater(bram, '-7', '#ff9d8a');
    floater(pip, '-5 counter', '#ffb347');
    burst(tileCenter(6, 4).cx, tileCenter(6, 4).cy - 10, '#ffe9b0', 14);
    log('☠ Ash Brute smashes Bram for 7');
    log('Ash Bowman shoots from the pines…');
  }
  if (name === 'victory') {
    state.round = 6;
    place(bram, 7, 4, 18); place(wren, 4, 3); place(solace, 7, 5, 11); place(mira, 5, 4); place(pip, 8, 5, 14);
    for (const f of foes) f.hp = 0;
    state.phase = 'victory';
    state.endText = 'Captain Varg is broken and the last lantern flares back to life. Every road in the valley is safe again — thanks to five stubborn wardens.';
    for (let i = 0; i < 5; i++) {
      const c = tileCenter(5 + i, 3 + (i % 3));
      burst(c.cx, c.cy - 20, ['#ffd75e', '#7df0a0', '#8fd0ff', '#f2a7c3', '#ffb347'][i], 18, 1.2);
    }
  }
}

// ---- frame loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  for (let i = timers.length - 1; i >= 0; i--) {
    if (now >= timers[i].at) { const t = timers.splice(i, 1)[0]; t.r(); }
  }
  if (!shot) { // staged screenshots freeze effects mid-flight
    for (const f of state.floaters) f.t += dt / 1.15;
    state.floaters = state.floaters.filter((f) => f.t < 1);
    for (const p of state.particles) {
      p.t += dt / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
    }
    state.particles = state.particles.filter((p) => p.t < 1);
    for (const p of state.projectiles) p.t += dt / 0.42;
    state.projectiles = state.projectiles.filter((p) => p.t < 1);
    if (state.banner) { state.banner.t += dt; if (state.banner.t > 2.2) state.banner = null; }
  }
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);

  drawBackdrop(ctx, state.time);
  drawBoard(ctx, state);
  drawHeader(ctx, state);
  drawTurnOrder(ctx, state);
  drawPanel(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
  requestAnimationFrame(frame);
}

loadMap(0);
if (shot) stageShot(shot);
requestAnimationFrame(frame);
