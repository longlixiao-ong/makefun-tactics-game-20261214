// Enemy brain: each foe weighs every tile it can reach, scores the best
// attack (or skill) from there, and picks the move that hurts most —
// kills first, then damage, with a small taste for cover and high ground.

import { reachableTiles, manhattan, terrainAt, damageAfterTerrain, effectiveRange } from './board.js';

function attackOptions(level, foe, heroes, dmgMult) {
  const options = [{
    type: 'attack', range: foe.range, raw: foe.damage, ignoreCover: false, hits: 1,
  }];
  if (!foe.skillUsed) {
    if (foe.kind === 'brute' || foe.kind === 'warlord') {
      options.push({ type: 'skill', range: 1, raw: foe.damage + 5, ignoreCover: false, hits: 1 });
    } else if (foe.kind === 'stalker') {
      options.push({ type: 'skill', range: 1, raw: foe.damage, ignoreCover: false, hits: 2 });
    } else if (foe.kind === 'hexer') {
      options.push({ type: 'skill', range: 4, raw: foe.damage + 2, ignoreCover: true, hits: 1 });
    }
  }
  const scored = [];
  for (const opt of options) {
    const range = effectiveRange(level, foe, opt.range);
    for (const hero of heroes) {
      if (manhattan(foe.x, foe.y, hero.x, hero.y) > range) continue;
      if (manhattan(foe.x, foe.y, hero.x, hero.y) < 1) continue;
      const perHit = Math.max(1, Math.round(
        damageAfterTerrain(level, foe, hero, opt.raw, opt.ignoreCover) * dmgMult));
      const total = perHit * opt.hits;
      let score = total * 10;
      if (total >= hero.hp) score += 500;            // finish a hero
      score += (hero.maxHp - hero.hp) * 0.6;         // focus the wounded
      if (hero.kind === 'cleric') score += 25;       // silence the healer
      if (hero.kind === 'mage') score += 15;
      if (opt.type === 'skill') score += 6;          // spend skills freely
      scored.push({ ...opt, target: hero, perHit, score });
    }
  }
  return scored.sort((a, b) => b.score - a.score);
}

export function planFoeTurn(level, units, foe, dmgMult) {
  const heroes = units.filter((u) => u.side === 'hero' && u.alive);
  if (!heroes.length) return { path: [], action: null };
  const spots = [{ x: foe.x, y: foe.y, path: [] },
    ...[...reachableTiles(level, units, foe).values()].map((t) => ({ x: t.x, y: t.y, path: t.path }))];
  const homeX = foe.x;
  const homeY = foe.y;
  let best = null;
  for (const spot of spots) {
    foe.x = spot.x;
    foe.y = spot.y;
    const attacks = attackOptions(level, foe, heroes, dmgMult);
    const terrain = terrainAt(level, spot.x, spot.y);
    let score = terrain.cover * 4 + (terrain.high ? 9 : 0) - spot.path.length * 0.4;
    let action = null;
    if (attacks.length) {
      action = attacks[0];
      score += action.score;
    } else {
      // No shot from here: close the distance to the nearest hero.
      const nearest = Math.min(...heroes.map((h) => manhattan(spot.x, spot.y, h.x, h.y)));
      score -= nearest * 14;
      if (foe.range > 1) score -= Math.max(0, foe.range - nearest) * 6;
    }
    if (!best || score > best.score) best = { score, path: spot.path, action, x: spot.x, y: spot.y };
  }
  foe.x = homeX;
  foe.y = homeY;
  return best;
}
