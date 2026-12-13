// ai.js — the Ashen raiders' brain. One job: for one enemy unit, choose
// where to move and whom to strike, using the same reachable-tiles and
// forecast maths the player sees. It plays fair: no hidden bonuses.

import { reachableTiles, canStrike, manhattan, terrainAt } from './board.js';
import { forecast } from './units.js';

// Score every (destination, target) pair the raider could manage this turn
// and pick the best: expected damage dealt, a fat bonus for a kill, a
// penalty for expected counter damage, a small pull toward cover and high
// ground, and a preference for finishing wounded wardens.
export function planEnemyMove(map, unit, units) {
  const foes = units.filter((u) => u.side === 'player' && u.hp > 0);
  if (!foes.length) return { dest: { x: unit.x, y: unit.y, path: [] }, target: null };
  const spots = [...reachableTiles(map, unit, units).values()];
  let best = null;

  for (const spot of spots) {
    const ground = terrainAt(map, spot.x, spot.y);
    const shelter = ground.cover * 0.04 + ground.height * 1.2;
    for (const foe of foes) {
      if (!canStrike(unit, spot, foe)) continue;
      const f = forecast(map, unit, spot, foe);
      let score = (f.dmg * f.hit) / 100 + shelter;
      if (f.lethal) score += 14;                       // secure the kill
      score += (1 - foe.hp / foe.maxHp) * 4;           // focus the wounded
      if (foe.kind === 'healer') score += 2.5;         // hunt the healer
      if (f.counter) score -= (f.counter.dmg * f.counter.hit) / 100 * 0.7;
      if (!best || score > best.score) best = { score, dest: spot, target: foe };
    }
  }
  if (best) return best;

  // Nobody in reach: advance toward the nearest warden, preferring cover,
  // and stop at a sensible striking distance for ranged units.
  let bestAdvance = null;
  for (const spot of spots) {
    const nearest = Math.min(...foes.map((f) => manhattan(spot, f)));
    const ground = terrainAt(map, spot.x, spot.y);
    const ideal = unit.maxRange >= 2 ? unit.maxRange : 1;
    const score = -Math.abs(nearest - ideal) * 3 - nearest * 0.4
      + ground.cover * 0.05 + ground.height * 1.2;
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { score, dest: spot, target: null };
    }
  }
  return bestAdvance ?? { dest: { x: unit.x, y: unit.y, path: [] }, target: null };
}
