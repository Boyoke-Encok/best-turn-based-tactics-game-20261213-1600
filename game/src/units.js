// units.js — who fights: the five Lantern Wardens and the Ashen raiders.
// One job: class stats, names, colours and combat maths (hit / damage /
// counter-attack), shared by the player UI and the enemy AI alike.

import { terrainAt, manhattan } from './board.js';

// kind drives the little canvas sprite in render.js; every class has its
// own silhouette, weapon and cloak colour so the board reads at a glance.
export const WARDENS = [
  { kind: 'knight', name: 'Bram', title: 'Lantern Knight', hp: 34, move: 4, atk: 12, def: 5, minRange: 1, maxRange: 1, speed: 6, cloak: '#3b6fd4', trim: '#ffd75e', weapon: 'sword & shield' },
  { kind: 'archer', name: 'Wren', title: 'Hill Archer', hp: 22, move: 5, atk: 9, def: 2, minRange: 2, maxRange: 3, speed: 9, cloak: '#3f9e57', trim: '#ffe9a8', weapon: 'longbow · range 2–3' },
  { kind: 'mage', name: 'Solace', title: 'Ember Mage', hp: 20, move: 4, atk: 13, def: 1, minRange: 1, maxRange: 2, speed: 5, cloak: '#8b4fd8', trim: '#ffb347', weapon: 'ember burst · splash', splash: true },
  { kind: 'healer', name: 'Mira', title: 'Dawn Healer', hp: 22, move: 5, atk: 6, def: 2, minRange: 1, maxRange: 2, speed: 8, cloak: '#e8e3d5', trim: '#e2543e', weapon: 'mend ally +12 HP', heal: 12 },
  { kind: 'scout', name: 'Pip', title: 'Swift Scout', hp: 24, move: 7, atk: 9, def: 3, minRange: 1, maxRange: 1, speed: 12, cloak: '#e08a2e', trim: '#fff3c4', weapon: 'twin daggers · fast' },
];

export const RAIDERS = [
  { kind: 'brute', name: 'Ash Brute', title: 'Raider brute', hp: 26, move: 4, atk: 9, def: 4, minRange: 1, maxRange: 1, speed: 4, cloak: '#7a2e35', trim: '#c9c9c9', weapon: 'maul' },
  { kind: 'hexer', name: 'Cinder Hexer', title: 'Raider hexer', hp: 16, move: 4, atk: 10, def: 1, minRange: 1, maxRange: 2, speed: 5, cloak: '#4a2b52', trim: '#ff7a4d', weapon: 'cinder hex · splash', splash: true },
  { kind: 'raider', name: 'Ash Raider', title: 'Raider blade', hp: 20, move: 5, atk: 8, def: 3, minRange: 1, maxRange: 1, speed: 7, cloak: '#8c3b2e', trim: '#d8d8d8', weapon: 'notched axe' },
  { kind: 'bowman', name: 'Ash Bowman', title: 'Raider bowman', hp: 17, move: 5, atk: 7, def: 2, minRange: 2, maxRange: 3, speed: 8, cloak: '#5c4a2e', trim: '#e8d8a8', weapon: 'short bow · range 2–3' },
  { kind: 'wolf', name: 'Ember Wolf', title: 'Raider beast', hp: 17, move: 7, atk: 7, def: 2, minRange: 1, maxRange: 1, speed: 11, cloak: '#5a5a66', trim: '#ffb347', weapon: 'fangs · very fast' },
  { kind: 'captain', name: 'Captain Varg', title: 'Ashen captain', hp: 34, move: 5, atk: 12, def: 5, minRange: 1, maxRange: 1, speed: 7, cloak: '#2e2e3a', trim: '#ffcf4d', weapon: 'black greatsword' },
];

// Which raider stands on each enemy spawn point, per map (last = captain
// on the final map only).
const ENEMY_CAST = [
  ['raider', 'bowman', 'raider', 'wolf', 'hexer', 'brute', 'raider'],
  ['brute', 'bowman', 'hexer', 'wolf', 'bowman', 'raider', 'wolf', 'raider'],
  ['captain', 'bowman', 'hexer', 'wolf', 'bowman', 'brute', 'raider', 'wolf'],
];

let nextId = 1;
export function makeUnit(template, side, x, y) {
  return {
    ...template, id: nextId++, side, x, y,
    maxHp: template.hp, acted: false, moved: false,
    px: x, py: y, // pixel-space position (tile units) for smooth walking
    flash: 0, bobSeed: Math.random() * Math.PI * 2,
  };
}

export function spawnArmies(map, mapIndex) {
  nextId = 1;
  const players = WARDENS.map((t, i) => makeUnit(t, 'player', map.player[i][0], map.player[i][1]));
  const cast = ENEMY_CAST[mapIndex] ?? ENEMY_CAST[0];
  const enemies = map.enemy.map(([x, y], i) => {
    const t = RAIDERS.find((r) => r.kind === cast[i % cast.length]);
    return makeUnit(t, 'enemy', x, y);
  });
  return { players, enemies };
}

// Combat forecast: exactly what the preview panel shows and what the dice
// then use, so the numbers never lie. Cover lowers hit chance, high ground
// raises it and adds damage; the defender counter-attacks if in range.
export function forecast(map, attacker, from, defender) {
  const atkGround = terrainAt(map, from.x, from.y);
  const defGround = terrainAt(map, defender.x, defender.y);
  const reasons = [];
  let hit = 88;
  if (defGround.cover) { hit -= defGround.cover; reasons.push(`${defGround.name} cover −${defGround.cover}%`); }
  let dmg = Math.max(1, attacker.atk - defender.def);
  if (atkGround.height > defGround.height) { hit += 12; dmg += 2; reasons.push('high ground +12% hit, +2 dmg'); }
  if (defGround.height > atkGround.height) { hit -= 12; reasons.push('shooting uphill −12%'); }
  hit = Math.max(35, Math.min(100, hit));
  const dist = manhattan(from, defender);
  const canCounter = defender.hp > 0 && dist >= defender.minRange && dist <= defender.maxRange;
  const counter = canCounter ? {
    dmg: Math.max(1, defender.atk - attacker.def),
    hit: Math.max(35, Math.min(100, 88 - atkGround.cover)),
  } : null;
  return { hit, dmg, reasons, counter, lethal: dmg >= defender.hp };
}
