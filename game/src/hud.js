// hud.js — everything around the board: header, turn-order bar, side panel
// (objective, unit card, combat preview, buttons, legend) and the big
// title / victory / defeat overlays. One job: explain the game at a glance.

import { BX, BW, roundRect, drawUnit } from './render.js';

export const PANEL_X = 808;
export const PANEL_W = 448;

export const BUTTONS = [
  { id: 'endTurn', label: '⏭  End Turn  (Space)', x: PANEL_X, y: 504, w: 292, h: 46 },
  { id: 'wait', label: 'Wait', x: PANEL_X + 304, y: 504, w: 144, h: 46 },
  { id: 'help', label: '? Help', x: PANEL_X, y: 558, w: 144, h: 38 },
  { id: 'sound', label: '♪ Sound', x: PANEL_X + 152, y: 558, w: 144, h: 38 },
  { id: 'restart', label: '↺ Restart map', x: PANEL_X + 304, y: 558, w: 144, h: 38 },
];
export const buttonAt = (x, y) =>
  BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;

function panel(ctx, x, y, w, h, fill = 'rgba(28,36,66,.92)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.35)'; ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}
function text(ctx, str, x, y, size, color, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lh = size + 5) {
  ctx.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color); line = w; yy += lh;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy;
}

export function drawHeader(ctx, state) {
  // lantern logo
  ctx.fillStyle = '#3d2b16'; roundRect(ctx, 22, 12, 30, 38, 5); ctx.fill();
  ctx.fillStyle = `rgba(255,205,100,${0.8 + 0.2 * Math.sin(state.time * 5)})`;
  roundRect(ctx, 27, 17, 20, 28, 3); ctx.fill();
  ctx.fillStyle = '#e08a2e'; ctx.beginPath(); ctx.arc(37, 31, 5.5, 0, 7); ctx.fill();
  text(ctx, 'LANTERN WARDENS', 64, 34, 27, '#ffe9b0', 'left', true);
  text(ctx, 'a turn-based tactics tale', 65, 54, 14.5, '#aebbe8');
  text(ctx, state.map.name, 640, 34, 21, '#fff', 'center', true);
  const foes = state.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
  const friends = state.units.filter((u) => u.side === 'player' && u.hp > 0).length;
  text(ctx, `Round ${state.round}   ·   Wardens ${friends}/5   ·   Raiders left ${foes}`, 640, 56, 15.5, '#cdd8ff', 'center');
  const phaseLabel = state.phase === 'enemy' ? '☠  ENEMY TURN' : state.phase === 'player' ? '🏮  YOUR TURN' : '';
  if (phaseLabel) {
    ctx.fillStyle = state.phase === 'enemy' ? 'rgba(150,40,40,.9)' : 'rgba(38,96,180,.9)';
    roundRect(ctx, 1064, 14, 192, 40, 10); ctx.fill();
    text(ctx, phaseLabel, 1160, 40, 18, '#fff', 'center', true);
  }
}

// Initiative strip: every living unit in speed order, acted ones dimmed,
// the unit currently moving/selected ringed in gold.
export function drawTurnOrder(ctx, state) {
  panel(ctx, BX - 6, 64, BW + 12, 46, 'rgba(24,32,60,.92)');
  text(ctx, 'TURN', BX + 3, 84, 11, '#ffd75e', 'left', true);
  text(ctx, 'ORDER', BX + 3, 99, 11, '#ffd75e', 'left', true);
  const order = [...state.units].filter((u) => u.hp > 0)
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
  const chipW = Math.min(56, (BW - 52) / Math.max(1, order.length));
  order.forEach((u, i) => {
    const x = BX + 50 + i * chipW, y = 69;
    const isCurrent = state.selected === u || state.activeUnit === u;
    ctx.fillStyle = u.side === 'player' ? 'rgba(59,111,212,.85)' : 'rgba(160,52,52,.85)';
    if (u.acted && u.side === 'player') ctx.fillStyle = 'rgba(70,80,110,.7)';
    roundRect(ctx, x, y, chipW - 5, 36, 8); ctx.fill();
    if (isCurrent) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.6; roundRect(ctx, x, y, chipW - 5, 36, 8); ctx.stroke(); }
    text(ctx, u.name.split(' ').pop().slice(0, 7), x + (chipW - 5) / 2, y + 16, 11.5, '#fff', 'center', true);
    text(ctx, `⚡${u.speed}  ♥${u.hp}`, x + (chipW - 5) / 2, y + 30, 10.5, '#ffe9b0', 'center');
    if (i < order.length - 1) text(ctx, '›', x + chipW - 6, y + 23, 15, '#8fa3d8', 'center', true);
  });
}

function statRow(ctx, label, value, x, y) {
  text(ctx, label, x, y, 14, '#9fb2e0');
  text(ctx, value, x + 82, y, 14.5, '#fff', 'left', true);
}

export function drawPanel(ctx, state) {
  const x = PANEL_X;
  // objective
  panel(ctx, x, 118, PANEL_W, 62);
  text(ctx, '🎯 OBJECTIVE', x + 16, 141, 14, '#ffd75e', 'left', true);
  wrap(ctx, state.map.objective, x + 16, 163, PANEL_W - 32, 15, '#eef2ff');

  // unit card: selected warden, else hovered unit, else guidance
  panel(ctx, x, 188, PANEL_W, 158);
  const u = state.selected ?? state.hoverUnit;
  if (u) {
    drawPortrait(ctx, u, x + 54, 262, state.time);
    text(ctx, u.name, x + 104, 222, 23, '#fff', 'left', true);
    text(ctx, u.title, x + 104, 243, 15, u.side === 'player' ? '#8fd0ff' : '#ffb0a0');
    // HP bar
    ctx.fillStyle = 'rgba(10,14,24,.8)'; roundRect(ctx, x + 104, 254, 300, 15, 6); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5ad66a' : frac > 0.25 ? '#ffb347' : '#ff5a4d';
    if (frac > 0) { roundRect(ctx, x + 104, 254, 300 * frac, 15, 6); ctx.fill(); }
    text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + 254, 266, 12.5, '#fff', 'center', true);
    statRow(ctx, 'Move', `${u.move} tiles`, x + 104, 292);
    statRow(ctx, 'Range', u.minRange === u.maxRange ? `${u.maxRange}` : `${u.minRange}–${u.maxRange}`, x + 272, 292);
    statRow(ctx, 'Attack', `${u.atk}`, x + 104, 314);
    statRow(ctx, 'Defence', `${u.def}`, x + 272, 314);
    text(ctx, u.weapon, x + 104, 336, 14, '#ffd75e');
    if (u.side === 'player') {
      text(ctx, u.acted ? '✓ acted' : u.moved ? '● strike or Wait' : '● ready',
        x + PANEL_W - 16, 222, 13.5, u.acted ? '#8fa3d8' : '#aef0b8', 'right', true);
    }
  } else {
    text(ctx, 'Choose a warden', x + 16, 222, 21, '#fff', 'left', true);
    wrap(ctx, 'Click a blue-ringed warden (or press Tab). Blue tiles = where they can move. Then red tiles = foes they can strike. Forest and ruins give cover, hills give +hit and +damage, the river blocks — cross at the bridge.',
      x + 16, 250, PANEL_W - 32, 15, '#cdd8ff', 21);
  }

  // combat preview / message card
  panel(ctx, x, 354, PANEL_W, 140, state.preview ? 'rgba(74,36,36,.94)' : 'rgba(28,36,66,.92)');
  if (state.preview) {
    const p = state.preview;
    text(ctx, p.heal ? '✚ MEND PREVIEW' : '⚔ COMBAT PREVIEW', x + 16, 380, 15, '#ffd75e', 'left', true);
    text(ctx, `${p.attacker.name}  →  ${p.defender.name}`, x + 16, 406, 19, '#fff', 'left', true);
    if (p.heal) {
      text(ctx, `Restores ${p.heal} HP  (→ ${Math.min(p.defender.maxHp, p.defender.hp + p.heal)} / ${p.defender.maxHp})`, x + 16, 434, 16.5, '#aef0b8');
      text(ctx, 'Click the ally again to mend.', x + 16, 462, 14.5, '#cdd8ff');
    } else {
      text(ctx, `Hit ${p.hit}%    Damage ${p.dmg}${p.lethal ? '  ☠ LETHAL' : ''}`, x + 16, 434, 19, p.lethal ? '#ff9d8a' : '#ffe9b0', 'left', true);
      let yy = 458;
      for (const r of p.reasons) { text(ctx, `• ${r}`, x + 16, yy, 13.5, '#cdd8ff'); yy += 18; }
      if (p.counter) text(ctx, `Counter: ${p.counter.dmg} dmg at ${p.counter.hit}% if they survive`, x + 16, yy, 13.5, '#ffb0a0');
      else text(ctx, 'No counter-attack (out of their range)', x + 16, yy, 13.5, '#aef0b8');
      text(ctx, 'Click the foe to strike!', x + 300, 406, 14, '#ffd75e', 'left', true);
    }
  } else {
    text(ctx, '📜 BATTLE LOG', x + 16, 380, 15, '#ffd75e', 'left', true);
    const lines = state.log.slice(-5);
    lines.forEach((line, i) => text(ctx, line, x + 16, 406 + i * 20, 14.5, i === lines.length - 1 ? '#fff' : '#aebbe8'));
    if (!lines.length) wrap(ctx, state.hint, x + 16, 410, PANEL_W - 32, 15, '#cdd8ff', 21);
  }

  // buttons
  for (const b of BUTTONS) {
    const disabled = (b.id === 'endTurn' || b.id === 'wait') && state.phase !== 'player';
    const primary = b.id === 'endTurn';
    ctx.fillStyle = disabled ? 'rgba(60,68,96,.8)' : primary ? '#2f7d4f' : 'rgba(44,56,96,.95)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = primary && !disabled ? '#aef0b8' : 'rgba(255,205,120,.4)';
    ctx.lineWidth = 1.6; roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    const label = b.id === 'sound' ? (state.muted ? '♪ Sound: off' : '♪ Sound: on') : b.label;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 6, primary ? 17.5 : 15, disabled ? '#8fa3d8' : '#fff', 'center', primary);
  }

  // legend
  panel(ctx, x, 604, PANEL_W, 90);
  text(ctx, 'Terrain:  🌲 pinewood cover −25% hit · ⛰ hill +12% hit, +2 dmg', x + 16, 628, 13.5, '#cdd8ff');
  text(ctx, '🏚 ruin −20% · 🏰 fort −30% & heals 4 · 🌊 river blocks · bridge crosses', x + 16, 650, 13.5, '#cdd8ff');
  text(ctx, 'Keys: Tab next warden · Space end turn · Esc cancel · H help · M mute', x + 16, 674, 13.5, '#9fb2e0');
}

function drawPortrait(ctx, u, cx, cy, time) {
  ctx.fillStyle = u.side === 'player' ? 'rgba(59,111,212,.35)' : 'rgba(160,52,52,.35)';
  ctx.beginPath(); ctx.arc(cx, cy, 44, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 44, 0, 7); ctx.stroke();
  const ghost = { ...u, px: 0, py: 0, acted: false, flash: 0 };
  ctx.save();
  // drawUnit positions by tile coords; tile (0,0) centre is (56,150) — map it here
  ctx.translate(cx, cy + 8);
  ctx.scale(1.25, 1.25);
  ctx.translate(-56, -150);
  drawUnit(ctx, ghost, time, { noHp: true });
  ctx.restore();
}

export function drawBanner(ctx, state) {
  if (!state.banner) return;
  const a = Math.min(1, state.banner.t * 3, Math.max(0, (2.2 - state.banner.t) * 2));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = state.banner.color;
  roundRect(ctx, 168, 128, 480, 74, 16); ctx.fill();
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.6; roundRect(ctx, 168, 128, 480, 74, 16); ctx.stroke();
  text(ctx, state.banner.title, 408, 164, 32, '#fff', 'center', true);
  text(ctx, state.banner.sub, 408, 190, 15.5, '#ffe9b0', 'center');
  ctx.restore();
}

export function drawOverlay(ctx, state) {
  if (state.phase === 'title') {
    ctx.fillStyle = 'rgba(10,14,30,.72)'; ctx.fillRect(0, 0, 1280, 720);
    panel(ctx, 290, 96, 700, 528, 'rgba(24,32,62,.97)');
    text(ctx, '🏮', 640, 176, 54, '#ffd75e', 'center');
    text(ctx, 'LANTERN WARDENS', 640, 232, 46, '#ffe9b0', 'center', true);
    text(ctx, 'Five wardens. Three maps. One river of trouble.', 640, 264, 18, '#cdd8ff', 'center');
    const lines = [
      '⚔  Click a warden → move on the blue tiles → strike a foe on red tiles.',
      '🎯  Hover a foe to preview hit %, damage, cover and counter-attacks.',
      '🌲  Forest & ruins give cover · hills boost hit and damage · forts heal.',
      '✚  Mira mends allies · Solace\'s ember burst splashes neighbours.',
      '🏆  Defeat every Ashen raider on all 3 maps to relight the valley.',
    ];
    lines.forEach((l, i) => text(ctx, l, 640, 312 + i * 34, 16.5, '#eef2ff', 'center'));
    ctx.fillStyle = '#2f7d4f'; roundRect(ctx, 490, 500, 300, 58, 12); ctx.fill();
    ctx.strokeStyle = '#aef0b8'; ctx.lineWidth = 2; roundRect(ctx, 490, 500, 300, 58, 12); ctx.stroke();
    text(ctx, '▶  Begin the defence', 640, 537, 21, '#fff', 'center', true);
    text(ctx, 'Mouse + keyboard · Tab cycle · Space end turn · Esc cancel', 640, 592, 14, '#9fb2e0', 'center');
  }
  if (state.phase === 'victory' || state.phase === 'defeat' || state.phase === 'mapclear') {
    ctx.fillStyle = 'rgba(10,14,30,.48)'; ctx.fillRect(0, 0, 1280, 720);
    panel(ctx, 340, 170, 600, 380, 'rgba(24,32,62,.97)');
    const win = state.phase !== 'defeat';
    text(ctx, win ? '🏮' : '🌑', 640, 252, 56, '#ffd75e', 'center');
    text(ctx, state.phase === 'victory' ? 'THE VALLEY IS LIT AGAIN!' : state.phase === 'mapclear' ? 'MAP CLEARED!' : 'THE LANTERNS FALL…',
      640, 312, 34, win ? '#ffe9b0' : '#ffb0a0', 'center', true);
    wrap(ctx, state.endText, 430, 352, 420, 16.5, '#eef2ff', 23);
    text(ctx, `Rounds fought: ${state.round}   ·   Wardens standing: ${state.units.filter((u) => u.side === 'player' && u.hp > 0).length}/5`,
      640, 446, 16, '#cdd8ff', 'center');
    ctx.fillStyle = '#2f7d4f'; roundRect(ctx, 480, 472, 320, 54, 12); ctx.fill();
    ctx.strokeStyle = '#aef0b8'; ctx.lineWidth = 2; roundRect(ctx, 480, 472, 320, 54, 12); ctx.stroke();
    text(ctx, state.phase === 'mapclear' ? '▶  Next map' : '↺  Play again', 640, 506, 20, '#fff', 'center', true);
  }
  if (state.showHelp) {
    ctx.fillStyle = 'rgba(10,14,30,.78)'; ctx.fillRect(0, 0, 1280, 720);
    panel(ctx, 300, 80, 680, 560, 'rgba(24,32,62,.98)');
    text(ctx, 'How to play', 640, 132, 32, '#ffe9b0', 'center', true);
    const lines = [
      ['Your turn', 'Each warden may move once and act once (strike, mend, or Wait), in any order you like. Press End Turn (Space) when done; then the raiders move.'],
      ['Moving', 'Blue tiles are reachable — forest and hills cost 2, the river is impassable except at the bridge, and you cannot pass through a foe.'],
      ['Fighting', 'Red tiles are strike range. Hover a foe for the exact forecast: hit %, damage, cover/height reasons, and the counter-attack you may take. Archers shoot 2–3 tiles and cannot fire point-blank.'],
      ['Special', 'Solace (mage) splashes half damage onto foes beside her target. Mira (healer) mends an ally for 12 HP instead of attacking. Standing on the fort heals 4 HP each round.'],
      ['Winning', 'Defeat every raider to clear the map — three maps in a row wins the campaign. If all five wardens fall, the lanterns go out.'],
      ['Keys', 'Tab next ready warden · Space end turn · Esc cancel selection · H help · M mute.'],
    ];
    let y = 172;
    for (const [head, body] of lines) {
      text(ctx, head, 348, y, 17, '#ffd75e', 'left', true);
      y = wrap(ctx, body, 348, y + 24, 584, 15, '#eef2ff', 20) + 34;
    }
    text(ctx, 'Click anywhere or press H / Esc to close', 640, 612, 14.5, '#9fb2e0', 'center');
  }
}
