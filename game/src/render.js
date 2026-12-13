// render.js — all board drawing: terrain, overlays, unit sprites, effects.
// One job: turn game state into a picture. It never changes the state.

import { COLS, ROWS, tileHash } from './board.js';

export const TILE = 64;
export const BX = 24;          // board left edge
export const BY = 118;         // board top edge (below header + turn bar)
export const BW = COLS * TILE; // 768
export const BH = ROWS * TILE; // 576
export const tileCenter = (x, y) => ({ cx: BX + x * TILE + TILE / 2, cy: BY + y * TILE + TILE / 2 });

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#232c52'); g.addColorStop(0.45, '#1b2342'); g.addColorStop(1, '#121830');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  // drifting lantern motes / stars
  for (let i = 0; i < 70; i++) {
    const x = tileHash(i, 3, 9) * 1280;
    const y = tileHash(i, 7, 4) * 720;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(255,214,130,${0.16 * tw})`;
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // wooden frame around the board
  ctx.fillStyle = '#4a3421';
  roundRect(ctx, BX - 10, BY - 10, BW + 20, BH + 20, 14); ctx.fill();
  ctx.fillStyle = '#5d422a';
  roundRect(ctx, BX - 6, BY - 6, BW + 12, BH + 12, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, BX - 6, BY - 6, BW + 12, BH + 12, 11); ctx.stroke();
}

const MEADOW = ['#7fae56', '#86b75c', '#79a652', '#8cb964'];
function drawTile(ctx, map, x, y, time) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const ch = map.rows[y][x];
  const h1 = tileHash(x, y), h2 = tileHash(x, y, 5), h3 = tileHash(x, y, 11);
  // base meadow with checker + speckle
  ctx.fillStyle = MEADOW[Math.floor(h1 * 4)];
  if ((x + y) % 2) ctx.fillStyle = MEADOW[(Math.floor(h1 * 4) + 1) % 4];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(255,255,220,.14)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(px + 6 + tileHash(x, y, i + 20) * 50, py + 6 + tileHash(x, y, i + 40) * 50, 3, 2);
  }
  if (h3 > 0.82 && ch === '.') { // wildflowers
    ctx.fillStyle = h3 > 0.92 ? '#ffd75e' : '#f2a7c3';
    ctx.beginPath(); ctx.arc(px + 14 + h1 * 36, py + 16 + h2 * 34, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px + 14 + h1 * 36, py + 16 + h2 * 34, 1.3, 0, Math.PI * 2); ctx.fill();
  }

  if (ch === 'w' || ch === 'b') { // river, maybe with bridge planks over it
    const wg = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    wg.addColorStop(0, '#2e7fc2'); wg.addColorStop(1, '#1d5f9e');
    ctx.fillStyle = wg; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,230,255,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time * 2 + x * 1.3 + i * 2) * 2.5;
      ctx.beginPath();
      ctx.moveTo(px + 8 + (i % 2) * 14, wy);
      ctx.quadraticCurveTo(px + 26 + (i % 2) * 14, wy - 5, px + 42 + (i % 2) * 10, wy);
      ctx.stroke();
    }
    if (ch === 'b') {
      ctx.fillStyle = '#8a6238'; ctx.fillRect(px, py + 10, TILE, TILE - 20);
      ctx.fillStyle = '#a1763f';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 13, py + 12, 10, TILE - 24);
      ctx.fillStyle = '#6e4e2a';
      ctx.fillRect(px, py + 8, TILE, 5); ctx.fillRect(px, py + TILE - 13, TILE, 5);
      ctx.fillStyle = '#3d2b16';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(px + 8 + i * 13, py + 18, 1.8, 0, 7); ctx.fill(); }
    }
  }
  if (ch === 'r') { // lantern road
    ctx.fillStyle = '#c9a86a'; ctx.fillRect(px, py + 18, TILE, 28);
    ctx.fillStyle = '#b8945a';
    for (let i = 0; i < 4; i++) ctx.beginPath(), ctx.arc(px + 10 + i * 16, py + 26 + (i % 2) * 12, 4, 0, 7), ctx.fill();
  }
  if (ch === 'h') { // high hill
    ctx.fillStyle = '#8fa354';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 42, 30, 20, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a3b468';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 22, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b7c47e';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 28, 13, 8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,110,50,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 22, 15, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.fillStyle = '#6f9e4e'; // summit tuft
    ctx.beginPath(); ctx.arc(px + 32, py + 24, 4.5, 0, 7); ctx.fill();
  }
  if (ch === 'R') { // broken ruin: cover
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(px + 10, py + 30, 16, 26); ctx.fillRect(px + 40, py + 22, 14, 34);
    ctx.fillStyle = '#7d838d';
    ctx.fillRect(px + 10, py + 30, 16, 6); ctx.fillRect(px + 40, py + 22, 14, 6);
    ctx.fillRect(px + 24, py + 46, 20, 10);
    ctx.strokeStyle = 'rgba(60,64,72,.6)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 10, py + 30, 16, 26); ctx.strokeRect(px + 40, py + 22, 14, 34);
    ctx.fillStyle = '#6f9e4e'; ctx.fillRect(px + 12, py + 26, 12, 5); ctx.fillRect(px + 42, py + 18, 10, 5);
  }
  if (ch === 'F') { // warden fort with banner
    ctx.fillStyle = '#b9b0a0'; ctx.fillRect(px + 6, py + 26, 52, 32);
    ctx.fillStyle = '#9d9484';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 6 + i * 11, py + 18, 8, 10);
    ctx.fillStyle = '#5d422a'; ctx.fillRect(px + 27, py + 38, 11, 20);
    ctx.fillStyle = '#3b6fd4'; ctx.fillRect(px + 30, py + 2, 3, 22);
    ctx.beginPath(); ctx.moveTo(px + 33, py + 3); ctx.lineTo(px + 50, py + 8); ctx.lineTo(px + 33, py + 14); ctx.closePath();
    ctx.fillStyle = '#ffd75e'; ctx.fill();
    ctx.fillStyle = '#3b6fd4'; ctx.beginPath(); ctx.arc(px + 39, py + 8.5, 2.6, 0, 7); ctx.fill();
  }
  if (ch === 'f') { // pinewood: two layered pines (cover)
    drawPine(ctx, px + 20 + h1 * 8, py + 52, 1.05);
    drawPine(ctx, px + 44 - h2 * 6, py + 56, 0.8);
  }
  ctx.strokeStyle = 'rgba(38,58,28,.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawPine(ctx, cx, baseY, s) {
  ctx.fillStyle = '#5d422a'; ctx.fillRect(cx - 2.5 * s, baseY - 8 * s, 5 * s, 9 * s);
  const layers = [['#2e6b3e', 17, 0], ['#35804a', 13.5, 13], ['#3f9455', 9.5, 25]];
  for (const [color, w, lift] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - w * s, baseY - 6 * s - lift * s);
    ctx.lineTo(cx + w * s, baseY - 6 * s - lift * s);
    ctx.lineTo(cx, baseY - 26 * s - lift * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,140,.85)';
  ctx.beginPath(); ctx.arc(cx, baseY - 52 * s, 2.2 * s, 0, 7); ctx.fill();
}

// Blue move tiles, red attack tiles, path preview, hover cursor.
export function drawOverlays(ctx, state) {
  const { reachable, attackTiles, healTiles, hover, selected, pathPreview, time } = state;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  if (reachable) for (const t of reachable.values()) {
    const px = BX + t.x * TILE, py = BY + t.y * TILE;
    ctx.fillStyle = `rgba(64,140,255,${0.20 + pulse * 0.08})`;
    roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(170,215,255,.9)'; ctx.lineWidth = 1.6;
    roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 2.4, 0, 7); ctx.fill();
  }
  const paint = (tiles, fill, stroke) => {
    if (!tiles) return;
    for (const t of tiles) {
      const px = BX + t.x * TILE, py = BY + t.y * TILE;
      ctx.fillStyle = fill; roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.8;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
    }
  };
  if (attackTiles) for (const t of attackTiles) {
    const px = BX + t.x * TILE, py = BY + t.y * TILE;
    const hasFoe = state.units.some((v) => v.hp > 0 && v.side === 'enemy' && v.x === t.x && v.y === t.y);
    ctx.fillStyle = hasFoe ? `rgba(255,64,64,${0.38 + pulse * 0.16})` : 'rgba(255,80,80,.13)';
    roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
    ctx.strokeStyle = hasFoe ? 'rgba(255,190,190,.98)' : 'rgba(255,150,150,.45)';
    ctx.lineWidth = hasFoe ? 2.4 : 1.2;
    roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
  }
  paint(healTiles, `rgba(80,230,150,${0.3 + pulse * 0.14})`, 'rgba(190,255,215,.95)');
  if (pathPreview?.length) { // dotted route to the hovered tile
    ctx.fillStyle = '#fff7d6';
    let prev = selected;
    for (const step of [...pathPreview]) {
      const a = tileCenter(prev.x, prev.y), b = tileCenter(step.x, step.y);
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(a.cx + (b.cx - a.cx) * i / 5, a.cy + (b.cy - a.cy) * i / 5, 2.6, 0, 7); ctx.fill();
      }
      prev = step;
    }
  }
  if (hover && state.phase !== 'title') {
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.6;
    roundRect(ctx, BX + hover.x * TILE + 1.5, BY + hover.y * TILE + 1.5, TILE - 3, TILE - 3, 9); ctx.stroke();
  }
}

// One chibi sprite per class: cloak, head, headgear and weapon all differ.
export function drawUnit(ctx, u, time, opts = {}) {
  const { cx, cy } = tileCenter(u.px, u.py);
  const bob = u.hp > 0 ? Math.sin(time * 2.4 + u.bobSeed) * 1.6 : 0;
  const baseY = cy + 22;
  const dim = u.acted && u.side === 'player';
  ctx.save();
  if (u.hp <= 0) ctx.globalAlpha = 0.25;
  // side ring + shadow
  ctx.fillStyle = 'rgba(20,30,20,.35)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 3, 19, 6.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#57b6ff' : '#ff5a4d';
  ctx.lineWidth = opts.active ? 3.6 : 2.4;
  ctx.beginPath(); ctx.ellipse(cx, baseY + 3, 20, 7.5, 0, 0, 7); ctx.stroke();
  if (opts.selected) {
    ctx.strokeStyle = `rgba(255,215,94,${0.65 + 0.35 * Math.sin(time * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, baseY + 3, 25, 10, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd75e'; // bouncing marker
    const my = cy - 46 + Math.sin(time * 5) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 7, my); ctx.lineTo(cx + 7, my); ctx.lineTo(cx, my + 10); ctx.closePath(); ctx.fill();
  }
  ctx.translate(cx, cy + bob);
  if (dim) ctx.globalAlpha *= 0.55;
  if (u.flash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 18 * u.flash; }

  if (u.kind === 'wolf') {
    ctx.fillStyle = u.cloak;
    ctx.beginPath(); ctx.ellipse(0, 8, 19, 10, 0, 0, 7); ctx.fill();      // body
    ctx.beginPath(); ctx.arc(16, 0, 9, 0, 7); ctx.fill();                 // head
    ctx.beginPath(); ctx.moveTo(10, -7); ctx.lineTo(13, -15); ctx.lineTo(17, -7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -7); ctx.lineTo(22, -14); ctx.lineTo(24, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = u.cloak; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-17, 4); ctx.quadraticCurveTo(-27, -4, -24, -12); ctx.stroke(); // tail
    ctx.fillStyle = '#45454f';
    for (const lx of [-12, -5, 8, 14]) ctx.fillRect(lx, 14, 4.5, 10);     // legs
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(19, -2, 2.2, 0, 7); ctx.fill(); // ember eye
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(22, 4); ctx.lineTo(25, 4); ctx.lineTo(23.5, 9); ctx.closePath(); ctx.fill();
  } else {
    // cloak / robe body
    ctx.fillStyle = u.cloak;
    ctx.beginPath();
    ctx.moveTo(-13, 24); ctx.quadraticCurveTo(-15, -2, -8, -12);
    ctx.lineTo(8, -12); ctx.quadraticCurveTo(15, -2, 13, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, -12); ctx.quadraticCurveTo(15, -2, 13, 24); ctx.lineTo(0, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = u.trim; ctx.fillRect(-13, 19, 26, 4);                 // hem trim
    ctx.fillRect(-2, -12, 4, 31);                                          // front stripe
    // head
    ctx.fillStyle = u.side === 'player' ? '#f2c79b' : '#d9a37e';
    ctx.beginPath(); ctx.arc(0, -19, 9.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(-3.4, -19, 1.5, 0, 7); ctx.arc(3.4, -19, 1.5, 0, 7); ctx.fill();
    if (u.side === 'enemy') { // angry brows
      ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(-1.5, -22); ctx.moveTo(6, -24); ctx.lineTo(1.5, -22); ctx.stroke();
    }
    drawHeadgear(ctx, u);
    drawWeapon(ctx, u, time);
  }
  ctx.restore();

  if (u.hp > 0 && !opts.noHp) { // HP bar + name pip
    const w = 42, x = cx - w / 2, y = cy - 42;
    ctx.fillStyle = 'rgba(10,14,24,.72)'; roundRect(ctx, x - 1.5, y - 1.5, w + 3, 9, 4); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#5ad66a' : frac > 0.25 ? '#ffb347' : '#ff5a4d';
    if (frac > 0) { roundRect(ctx, x, y, w * frac, 6, 3); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(`${u.hp}`, cx, y + 5.6);
    if (dim) { ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = '#cfd8ff'; ctx.fillText('✓', cx + 24, cy - 30); }
  }
}

function drawHeadgear(ctx, u) {
  ctx.fillStyle = u.trim;
  switch (u.kind) {
    case 'knight': // steel helm + plume
      ctx.fillStyle = '#c8d2de'; ctx.beginPath(); ctx.arc(0, -21, 10.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-10.5, -21, 21, 4);
      ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.ellipse(0, -33, 4, 7, 0, 0, 7); ctx.fill();
      break;
    case 'archer': case 'bowman': // hood
      ctx.fillStyle = u.cloak; ctx.beginPath(); ctx.arc(0, -20, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(0, -36); ctx.lineTo(11, -20); ctx.closePath(); ctx.fill();
      break;
    case 'mage': case 'hexer': // pointed hat
      ctx.fillStyle = u.cloak;
      ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(12, -24); ctx.lineTo(3, -46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = u.trim; ctx.fillRect(-12, -26, 24, 4);
      ctx.beginPath(); ctx.arc(3, -46, 3.4, 0, 7); ctx.fill();
      break;
    case 'healer': // white coif + red cross band
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -21, 10.8, Math.PI, 0); ctx.fill();
      ctx.fillRect(-10.8, -23, 21.6, 5);
      ctx.fillStyle = '#e2543e'; ctx.fillRect(-1.6, -27.5, 3.2, 8); ctx.fillRect(-4, -25.2, 8, 3.2);
      break;
    case 'scout': // orange cap + scarf
      ctx.fillStyle = '#c96a1e'; ctx.beginPath(); ctx.arc(0, -22, 10.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(2, -23, 13, 3.6);
      ctx.fillStyle = '#ffd75e'; ctx.fillRect(-9, -11, 18, 5);
      break;
    case 'brute': // horned helm
      ctx.fillStyle = '#6a6a72'; ctx.beginPath(); ctx.arc(0, -21, 10.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-9, -25); ctx.quadraticCurveTo(-18, -28, -17, -36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -25); ctx.quadraticCurveTo(18, -28, 17, -36); ctx.stroke();
      break;
    case 'captain': // black crown helm
      ctx.fillStyle = '#23232e'; ctx.beginPath(); ctx.arc(0, -21, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffcf4d';
      for (const dx of [-8, -3, 3, 8]) { ctx.beginPath(); ctx.moveTo(dx - 2.4, -28); ctx.lineTo(dx, -38); ctx.lineTo(dx + 2.4, -28); ctx.closePath(); ctx.fill(); }
      break;
    default: // raider bandana
      ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.arc(0, -22, 10.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-10.5, -24, 21, 4.5);
  }
}

function drawWeapon(ctx, u, time) {
  ctx.lineCap = 'round';
  const sway = Math.sin(time * 2.4 + u.bobSeed) * 1.5;
  switch (u.kind) {
    case 'knight': { // shield with lantern crest + sword
      ctx.fillStyle = '#2c56a8'; roundRect(ctx, -24, -6, 17, 24, 5); ctx.fill();
      ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.4; roundRect(ctx, -24, -6, 17, 24, 5); ctx.stroke();
      ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(-15.5, 4, 4.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(-15.5, 4, 2.2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(13, 6 + sway); ctx.lineTo(24, -14 + sway); ctx.stroke();
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, 10 + sway); ctx.lineTo(14, 4 + sway); ctx.stroke();
      break;
    }
    case 'archer': case 'bowman': { // bow + quiver
      ctx.strokeStyle = '#7a4e24'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.arc(14, -2 + sway, 16, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
      const bx = 14 + Math.cos(1.25) * 16, by = Math.sin(1.25) * 16;
      ctx.beginPath(); ctx.moveTo(bx, -2 + sway - by); ctx.lineTo(bx, -2 + sway + by); ctx.stroke();
      ctx.fillStyle = '#5d422a'; ctx.fillRect(-19, -14, 6, 18);
      ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-17, -14); ctx.lineTo(-19, -21); ctx.moveTo(-14, -14); ctx.lineTo(-13, -21); ctx.stroke();
      break;
    }
    case 'mage': case 'hexer': { // staff with glowing orb
      ctx.strokeStyle = '#6e4e2a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(18, -26 + sway); ctx.stroke();
      const glow = 0.6 + 0.4 * Math.sin(time * 4 + u.bobSeed);
      ctx.fillStyle = u.kind === 'mage' ? `rgba(255,150,60,${glow})` : `rgba(255,90,60,${glow})`;
      ctx.beginPath(); ctx.arc(18, -30 + sway, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(18, -30 + sway, 3, 0, 7); ctx.fill();
      break;
    }
    case 'healer': { // lantern staff
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(16, -24 + sway); ctx.stroke();
      ctx.fillStyle = '#3d2b16'; roundRect(ctx, 9, -36 + sway, 14, 16, 3); ctx.fill();
      ctx.fillStyle = `rgba(255,205,100,${0.75 + 0.25 * Math.sin(time * 5)})`;
      roundRect(ctx, 11.5, -33.5 + sway, 9, 11, 2); ctx.fill();
      break;
    }
    case 'scout': { // twin daggers
      ctx.strokeStyle = '#e8eef6'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-13, 8 + sway); ctx.lineTo(-22, -4 + sway); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 8 - sway); ctx.lineTo(22, -4 - sway); ctx.stroke();
      break;
    }
    case 'brute': { // maul
      ctx.strokeStyle = '#6e4e2a'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(12, 14 + sway); ctx.lineTo(24, -12 + sway); ctx.stroke();
      ctx.fillStyle = '#55555f'; roundRect(ctx, 15, -24 + sway, 17, 14, 3); ctx.fill();
      ctx.fillStyle = '#77777f'; ctx.fillRect(15, -24 + sway, 17, 4);
      break;
    }
    case 'captain': { // black greatsword
      ctx.strokeStyle = '#23232e'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(13, 10 + sway); ctx.lineTo(27, -22 + sway); ctx.stroke();
      ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(9, 2 + sway); ctx.lineTo(17, 8 + sway); ctx.stroke();
      break;
    }
    default: { // raider axe
      ctx.strokeStyle = '#6e4e2a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(13, 12 + sway); ctx.lineTo(22, -12 + sway); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(22, -16 + sway); ctx.quadraticCurveTo(33, -10 + sway, 27, 0 + sway);
      ctx.lineTo(20, -4 + sway); ctx.closePath(); ctx.fill();
    }
  }
}

export function drawBoard(ctx, state) {
  const { map, units, time } = state;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, map, x, y, time);
  drawOverlays(ctx, state);
  // y-sorted so lower units overlap upper ones naturally
  const sorted = [...units].filter((u) => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    drawUnit(ctx, u, time, {
      selected: state.selected === u,
      active: state.activeUnit === u,
    });
  }
  // projectiles (arrows / ember bolts)
  for (const p of state.projectiles) {
    const t = p.t;
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * 46;
    if (p.kind === 'magic') {
      ctx.fillStyle = 'rgba(255,140,50,.9)';
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
    } else if (p.kind === 'heal') {
      ctx.fillStyle = 'rgba(120,255,170,.95)';
      ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('✚', x, y);
    } else {
      const ang = Math.atan2(p.y1 - p.y0 - Math.cos(t * Math.PI) * 46, p.x1 - p.x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#f2e2b8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(15, 0); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // particles (hit sparks, heal motes, death puffs)
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - p.t * 0.5), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating combat numbers
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const rise = f.t * 44;
    ctx.globalAlpha = Math.max(0, 1 - f.t * f.t);
    ctx.font = `bold ${f.big ? 30 : 23}px Georgia, serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(12,16,30,.85)';
    ctx.strokeText(f.text, f.x, f.y - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - rise);
  }
  ctx.globalAlpha = 1;
}
