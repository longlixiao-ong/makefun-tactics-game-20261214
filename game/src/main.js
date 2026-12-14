// Embercrest Tactics — game state, turn flow, input and combat resolution.
// Heroes act in any order each player phase; then every foe plans and
// strikes through ai.js. Clear three battles to win the campaign.

import { CLASSES, LEVELS, DIFFICULTIES, HERO_ORDER, HERO_NAMES } from './config.js';
import { key, manhattan, reachableTiles, rangeTiles, effectiveRange, forecast, unitAt } from './board.js';
import { planFoeTurn } from './ai.js';
import { drawGame, buttonRects, tileCenter, BOARD_X, BOARD_Y, TILE, VIEW_W, VIEW_H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let nextId = 1;
function makeUnit(kind, side, x, y, difficulty) {
  const cls = CLASSES[kind];
  const hpScale = side === 'foe' ? DIFFICULTIES[difficulty].enemyHp : 1;
  const maxHp = Math.round(cls.hp * hpScale);
  return {
    id: nextId++, kind, side, x, y,
    label: side === 'hero' ? HERO_NAMES[kind] : cls.name,
    hp: maxHp, maxHp, move: cls.move, range: cls.range, damage: cls.damage,
    skill: cls.skill, skillUsed: false, moved: false, acted: false,
    alive: true, flash: 0, animX: 0, animY: 0,
  };
}

const state = {
  screen: 'title', difficulty: 'normal', difficultyLabel: 'Normal',
  levelIndex: 0, level: LEVELS[0], units: [], turn: 1, totalTurns: 0,
  phase: 'player', selected: null, inspect: null, hover: null, mode: 'move',
  moveTiles: null, attackTiles: null, skillTiles: null, healTiles: null,
  aoeTiles: null, pathPreview: null, forecastText: '',
  floaters: [], projectiles: [], rings: [], banner: null, log: [],
  score: 0, kills: 0, battlesWon: 0, result: null, busy: false, frozen: false,
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 8) state.log.shift();
}

function showBanner(title, sub, color, dur = 1300) {
  state.banner = { title, sub, color, age: 0, dur };
}

function floater(x, y, str, color) {
  const [cx, cy] = tileCenter(x, y);
  state.floaters.push({ x: cx + 18, y: cy - 38, str, color, age: 0, dur: 1300 });
}

function ring(x, y, color, radius = 70) {
  const [cx, cy] = tileCenter(x, y);
  state.rings.push({ x: cx, y: cy, color, radius, age: 0, dur: 550 });
}

function setupBattle(index, carryHp) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.inspect = null;
  state.mode = 'move';
  state.floaters = [];
  state.projectiles = [];
  state.rings = [];
  const heroes = HERO_ORDER.map((kind, i) => {
    const [x, y] = state.level.heroes[i];
    const unit = makeUnit(kind, 'hero', x, y, state.difficulty);
    if (carryHp && carryHp[kind] !== undefined) {
      unit.hp = Math.min(unit.maxHp, carryHp[kind] + Math.ceil(unit.maxHp * 0.4));
      unit.alive = unit.hp > 0;
    }
    return unit;
  });
  const foes = state.level.foes.map(([kind, x, y]) => makeUnit(kind, 'foe', x, y, state.difficulty));
  state.units = [...heroes, ...foes];
  clearHighlights();
}

function startCampaign(difficulty) {
  state.difficulty = difficulty;
  state.difficultyLabel = DIFFICULTIES[difficulty].label;
  state.score = 0;
  state.kills = 0;
  state.battlesWon = 0;
  state.totalTurns = 0;
  state.result = null;
  state.screen = 'battle';
  state.log = [];
  setupBattle(0, null);
  log('Battle 1: ' + state.level.objective + '.');
  showBanner('YOUR TURN', state.level.title + ' — select a hero', 'rgba(29,78,121,0.94)');
  sfx.banner();
  selectHero(state.units.find((u) => u.side === 'hero' && u.alive));
}

function clearHighlights() {
  state.moveTiles = null;
  state.attackTiles = null;
  state.skillTiles = null;
  state.healTiles = null;
  state.aoeTiles = null;
  state.pathPreview = null;
  state.forecastText = '';
}

function attackableFoes(unit, range, ignoreCover = false) {
  const reach = effectiveRange(state.level, unit, range);
  return state.units.filter((u) => u.side !== unit.side && u.alive &&
    manhattan(unit.x, unit.y, u.x, u.y) >= 1 &&
    manhattan(unit.x, unit.y, u.x, u.y) <= reach)
    .map((u) => ({ foe: u, ignoreCover }));
}

function refreshHighlights() {
  clearHighlights();
  const unit = state.selected;
  if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (state.mode === 'skill' && !unit.skillUsed) {
    if (unit.kind === 'mage') {
      state.skillTiles = rangeTiles(unit.x, unit.y, 3);
    } else if (unit.kind === 'cleric') {
      state.healTiles = state.units
        .filter((u) => u.side === 'hero' && u.alive && u.hp < u.maxHp &&
          manhattan(unit.x, unit.y, u.x, u.y) <= 3)
        .map((u) => ({ x: u.x, y: u.y }));
      if (!state.healTiles.length) state.forecastText = 'No wounded ally in range 3';
    } else if (unit.kind === 'archer') {
      state.skillTiles = attackableFoes(unit, 4, true).map(({ foe }) => ({ x: foe.x, y: foe.y }));
    } else {
      state.skillTiles = attackableFoes(unit, 1).map(({ foe }) => ({ x: foe.x, y: foe.y }));
    }
    return;
  }
  if (!unit.moved) state.moveTiles = reachableTiles(state.level, state.units, unit);
  state.attackTiles = attackableFoes(unit, unit.range).map(({ foe }) => ({ x: foe.x, y: foe.y }));
  if (!state.attackTiles.length) state.attackTiles = null;
}

function selectHero(unit) {
  if (!unit) return;
  state.selected = unit;
  state.inspect = unit;
  state.mode = 'move';
  refreshHighlights();
  sfx.select();
}

function nextHero() {
  const ready = state.units.filter((u) => u.side === 'hero' && u.alive && !u.acted);
  if (ready.length) selectHero(ready[0]);
  else {
    state.selected = null;
    clearHighlights();
    log('All heroes acted — End Turn when ready.');
  }
}

async function animatePath(unit, path) {
  for (const [x, y] of path) {
    const [x1, y1] = tileCenter(unit.x, unit.y);
    const [x2, y2] = tileCenter(x, y);
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      unit.animX = (x2 - x1) * (i / steps);
      unit.animY = (y2 - y1) * (i / steps);
      await wait(16);
    }
    unit.x = x;
    unit.y = y;
    unit.animX = 0;
    unit.animY = 0;
  }
}

async function fireProjectile(from, to, kind) {
  const [x1, y1] = tileCenter(from.x, from.y);
  const [x2, y2] = tileCenter(to.x, to.y);
  const p = { x1, y1: y1 - 18, x2, y2: y2 - 18, kind, age: 0, dur: 340, arc: kind === 'fire' ? 90 : 36 };
  state.projectiles.push(p);
  await wait(350);
  state.projectiles = state.projectiles.filter((q) => q !== p);
}

function applyDamage(target, dmg, sourceLabel) {
  target.hp = Math.max(0, target.hp - dmg);
  target.flash = 220;
  floater(target.x, target.y, '-' + dmg, target.side === 'hero' ? '#ffb199' : '#ffe27a');
  ring(target.x, target.y, target.side === 'hero' ? '#ff8a70' : '#ffd27a', 52);
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    floater(target.x, target.y, 'DOWN!', '#ffffff');
    sfx.death();
    log(target.label + ' is down!');
    if (target.side === 'foe') {
      state.kills++;
      state.score += 50 * DIFFICULTIES[state.difficulty].score;
    }
  } else {
    sfx.hurt();
    log(sourceLabel + ' hits ' + target.label + ' for ' + dmg + '.');
  }
}

async function strike(attacker, defender, raw, ignoreCover, hits = 1, skillName = null) {
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  for (let i = 0; i < hits && defender.alive; i++) {
    if (ranged) {
      const kind = attacker.kind === 'mage' ? 'fire'
        : (attacker.kind === 'hexer' ? 'hex' : 'arrow');
      if (kind === 'fire') sfx.fire(); else sfx.bow();
      await fireProjectile(attacker, defender, kind);
    } else {
      sfx.sword();
      const dx = Math.sign(defender.x - attacker.x) * 20;
      const dy = Math.sign(defender.y - attacker.y) * 20;
      attacker.animX = dx;
      attacker.animY = dy;
      await wait(130);
      attacker.animX = 0;
      attacker.animY = 0;
    }
    let dmg = forecast(state.level, attacker, defender, raw, ignoreCover).dmg;
    if (attacker.side === 'foe') {
      dmg = Math.max(1, Math.round(dmg * DIFFICULTIES[state.difficulty].enemyDmg));
    }
    applyDamage(defender, dmg, skillName || attacker.label);
    await wait(240);
  }
}

function heroesAlive() { return state.units.some((u) => u.side === 'hero' && u.alive); }
function foesAlive() { return state.units.some((u) => u.side === 'foe' && u.alive); }

async function checkBattleEnd() {
  if (!foesAlive()) {
    state.battlesWon++;
    const bonus = Math.max(0, 300 - state.turn * 25) * DIFFICULTIES[state.difficulty].score;
    state.score += 200 * DIFFICULTIES[state.difficulty].score + bonus;
    sfx.victory();
    if (state.levelIndex >= LEVELS.length - 1) {
      state.result = 'victory';
      state.screen = 'over';
      log('Campaign won! Final score ' + state.score + '.');
    } else {
      showBanner('BATTLE WON!', 'Heroes recover 40% HP — next battle…', 'rgba(146,96,20,0.95)', 1700);
      log('Battle won! Score ' + state.score + '.');
      const carry = {};
      for (const u of state.units) if (u.side === 'hero') carry[u.kind] = u.hp;
      await wait(1750);
      setupBattle(state.levelIndex + 1, carry);
      log(state.level.title + ': ' + state.level.objective + '.');
      showBanner('YOUR TURN', state.level.title, 'rgba(29,78,121,0.94)');
      selectHero(state.units.find((u) => u.side === 'hero' && u.alive));
    }
    return true;
  }
  if (!heroesAlive()) {
    state.result = 'defeat';
    state.screen = 'over';
    sfx.defeat();
    log('The squad has fallen.');
    return true;
  }
  return false;
}

async function heroAttack(foe, skill = false) {
  const unit = state.selected;
  if (!unit || state.busy) return;
  state.busy = true;
  clearHighlights();
  let raw = unit.damage;
  let ignoreCover = false;
  let skillName = null;
  if (skill) {
    unit.skillUsed = true;
    skillName = unit.label + ' · ' + unit.skill;
    if (unit.kind === 'knight') raw += 6;
    if (unit.kind === 'archer') { raw += 3; ignoreCover = true; }
  }
  await strike(unit, foe, raw, ignoreCover, 1, skillName);
  if (skill && unit.kind === 'knight' && foe.alive) {
    const dx = Math.sign(foe.x - unit.x);
    const dy = Math.sign(foe.y - unit.y);
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (nx >= 0 && ny >= 0 && nx < 10 && ny < 7 && !unitAt(state.units, nx, ny) &&
        state.level.map[ny][nx] !== '#' && state.level.map[ny][nx] !== '~') {
      await animatePath(foe, [[nx, ny]]);
      log(foe.label + ' is shoved back!');
    }
  }
  unit.acted = true;
  state.busy = false;
  if (!(await checkBattleEnd())) nextHero();
}

async function heroBlast(tx, ty) {
  const unit = state.selected;
  if (!unit || state.busy) return;
  state.busy = true;
  unit.skillUsed = true;
  clearHighlights();
  sfx.fire();
  await fireProjectile(unit, { x: tx, y: ty }, 'fire');
  ring(tx, ty, '#ff9a3d', 150);
  const victims = state.units.filter((u) => u.alive && u.side === 'foe' &&
    Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
  if (!victims.length) log('Ember Blast scorches empty ground.');
  for (const victim of victims) applyDamage(victim, 8, 'Ember Blast');
  await wait(420);
  unit.acted = true;
  state.busy = false;
  if (!(await checkBattleEnd())) nextHero();
}

async function heroHeal(ally) {
  const unit = state.selected;
  if (!unit || state.busy) return;
  state.busy = true;
  unit.skillUsed = true;
  clearHighlights();
  sfx.heal();
  await fireProjectile(unit, ally, 'heal');
  const healed = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += healed;
  floater(ally.x, ally.y, '+' + healed, '#8dffb0');
  ring(ally.x, ally.y, '#8dffb0', 58);
  log(unit.label + ' mends ' + ally.label + ' for ' + healed + '.');
  await wait(320);
  unit.acted = true;
  state.busy = false;
  nextHero();
}

async function heroMove(tile) {
  const unit = state.selected;
  if (!unit || state.busy) return;
  state.busy = true;
  clearHighlights();
  sfx.move();
  await animatePath(unit, tile.path);
  unit.moved = true;
  state.busy = false;
  state.mode = 'move';
  refreshHighlights();
  if (!state.attackTiles && unit.skillUsed) {
    // Nothing left to do from here: finish the hero automatically.
    unit.acted = true;
    log(unit.label + ' moves and holds position.');
    nextHero();
  } else {
    log(unit.label + ' moves. Attack, use a skill, or Wait.');
  }
}

async function endPlayerTurn() {
  if (state.phase !== 'player' || state.busy || state.screen !== 'battle') return;
  state.busy = true;
  state.selected = null;
  clearHighlights();
  state.phase = 'enemy';
  showBanner('ENEMY TURN', 'The raiders strike back…', 'rgba(124,36,24,0.95)');
  sfx.enemyBanner();
  await wait(950);
  const foes = state.units.filter((u) => u.side === 'foe' && u.alive);
  for (const foe of foes) {
    if (!foe.alive || !heroesAlive()) break;
    state.inspect = foe;
    const plan = planFoeTurn(state.level, state.units, foe,
      DIFFICULTIES[state.difficulty].enemyDmg);
    if (plan.path.length) {
      sfx.move();
      await animatePath(foe, plan.path);
    }
    if (plan.action && plan.action.target.alive) {
      if (plan.action.type === 'skill') foe.skillUsed = true;
      await strike(foe, plan.action.target, plan.action.raw,
        plan.action.ignoreCover, plan.action.hits,
        plan.action.type === 'skill' ? foe.label + ' · ' + foe.skill : null);
    } else {
      log(foe.label + ' advances.');
      await wait(200);
    }
    if (await checkBattleEnd()) { state.busy = false; return; }
  }
  state.turn++;
  state.totalTurns++;
  state.phase = 'player';
  for (const u of state.units) {
    if (u.side === 'hero') { u.moved = false; u.acted = false; }
  }
  state.busy = false;
  showBanner('YOUR TURN', 'Turn ' + state.turn + ' — ' + state.level.objective, 'rgba(29,78,121,0.94)');
  sfx.banner();
  selectHero(state.units.find((u) => u.side === 'hero' && u.alive && !u.acted));
}

function boardTileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const py = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return { px, py, x, y, onBoard: x >= 0 && y >= 0 && x < 10 && y < 7 };
}

function updateHover(tile) {
  state.hover = tile.onBoard ? { x: tile.x, y: tile.y } : null;
  state.pathPreview = null;
  state.aoeTiles = null;
  if (state.screen !== 'battle' || !tile.onBoard) return;
  const body = unitAt(state.units, tile.x, tile.y);
  if (body) state.inspect = body;
  else if (state.selected) state.inspect = state.selected;
  const unit = state.selected;
  if (!unit || state.busy || state.phase !== 'player') return;
  if (state.mode === 'skill' && unit.kind === 'mage' && state.skillTiles &&
      state.skillTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
    state.aoeTiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = tile.x + dx;
        const y = tile.y + dy;
        if (x >= 0 && y >= 0 && x < 10 && y < 7) state.aoeTiles.push({ x, y });
      }
    }
    const caught = state.units.filter((u) => u.alive && u.side === 'foe' &&
      Math.abs(u.x - tile.x) <= 1 && Math.abs(u.y - tile.y) <= 1).length;
    state.forecastText = 'Ember Blast: 8 dmg to ' + caught + ' foe' + (caught === 1 ? '' : 's') + ' in the blast';
    return;
  }
  if (body && body.side === 'foe') {
    const skillShot = state.mode === 'skill' && unit.kind === 'archer';
    const range = skillShot ? 4 : unit.range;
    if (manhattan(unit.x, unit.y, body.x, body.y) <= effectiveRange(state.level, unit, range)) {
      const raw = unit.damage + (skillShot ? 3 : state.mode === 'skill' && unit.kind === 'knight' ? 6 : 0);
      const fc = forecast(state.level, unit, body, raw, skillShot);
      state.forecastText = unit.label + ' → ' + body.label + ': ' + fc.dmg + ' dmg' +
        (fc.notes.length ? ' (' + fc.notes.join(', ') + ')' : '') +
        (fc.lethal ? ' — LETHAL!' : '');
      return;
    }
  }
  if (state.moveTiles && state.moveTiles.has(key(tile.x, tile.y))) {
    state.pathPreview = state.moveTiles.get(key(tile.x, tile.y)).path;
  }
  if (state.mode !== 'skill') state.forecastText = '';
}

canvas.addEventListener('mousemove', (event) => updateHover(boardTileFromEvent(event)));

canvas.addEventListener('click', async (event) => {
  const tile = boardTileFromEvent(event);
  for (const btn of buttonRects(state)) {
    if (tile.px >= btn.x && tile.px <= btn.x + btn.w &&
        tile.py >= btn.y && tile.py <= btn.y + btn.h) {
      if (!btn.enabled) { sfx.denied(); return; }
      handleButton(btn.id);
      return;
    }
  }
  if (state.screen !== 'battle' || state.busy || state.phase !== 'player' || !tile.onBoard) return;
  const body = unitAt(state.units, tile.x, tile.y);
  const unit = state.selected;
  if (body && body.side === 'hero') {
    if (state.mode === 'skill' && unit && unit.kind === 'cleric' && body.hp < body.maxHp &&
        manhattan(unit.x, unit.y, body.x, body.y) <= 3) {
      await heroHeal(body);
    } else if (!body.acted) {
      selectHero(body);
    } else {
      state.inspect = body;
      sfx.denied();
    }
    return;
  }
  if (!unit || unit.acted) return;
  if (body && body.side === 'foe') {
    if (state.mode === 'skill' && !unit.skillUsed && unit.kind !== 'mage' && unit.kind !== 'cleric') {
      const range = unit.kind === 'archer' ? 4 : 1;
      if (manhattan(unit.x, unit.y, body.x, body.y) <= effectiveRange(state.level, unit, range)) {
        await heroAttack(body, true);
      } else sfx.denied();
    } else if (manhattan(unit.x, unit.y, body.x, body.y) <= effectiveRange(state.level, unit, unit.range)) {
      await heroAttack(body, false);
    } else {
      state.inspect = body;
      sfx.denied();
      log(body.label + ' is out of ' + unit.label + '’s range.');
    }
    return;
  }
  if (state.mode === 'skill' && unit.kind === 'mage' && state.skillTiles &&
      state.skillTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
    await heroBlast(tile.x, tile.y);
    return;
  }
  if (state.moveTiles && state.moveTiles.has(key(tile.x, tile.y))) {
    await heroMove(state.moveTiles.get(key(tile.x, tile.y)));
  }
});

function handleButton(id) {
  if (id.startsWith('diff-')) { startCampaign(id.slice(5)); return; }
  if (id === 'restart') { state.screen = 'title'; setupBattle(0, null); return; }
  const unit = state.selected;
  if (id === 'end') { endPlayerTurn(); return; }
  if (!unit) return;
  if (id === 'attack') {
    state.mode = 'move';
    refreshHighlights();
    log(state.attackTiles ? 'Click a red-ringed foe to attack.' : 'No foe in range — move closer first.');
  } else if (id === 'skill') {
    state.mode = state.mode === 'skill' ? 'move' : 'skill';
    refreshHighlights();
    log(state.mode === 'skill' ? unit.skill + ': ' + CLASSES[unit.kind].skillText + '.'
      : 'Skill cancelled.');
  } else if (id === 'wait') {
    unit.acted = true;
    log(unit.label + ' waits.');
    nextHero();
  }
}

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (state.screen === 'title') {
    if (k === '1') startCampaign('easy');
    if (k === '2') startCampaign('normal');
    if (k === '3') startCampaign('hard');
    return;
  }
  if (k === 'r') {
    if (state.screen === 'over') { state.screen = 'title'; setupBattle(0, null); }
    else startCampaign(state.difficulty);
    return;
  }
  if (k === 'm') { setMuted(!isMuted()); log(isMuted() ? 'Sound off.' : 'Sound on.'); return; }
  if (state.screen !== 'battle' || state.busy) return;
  if (k === 'tab') {
    event.preventDefault();
    const ready = state.units.filter((u) => u.side === 'hero' && u.alive && !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(state.selected);
      selectHero(ready[(idx + 1) % ready.length]);
    }
  } else if (k === ' ' || k === 'enter') {
    event.preventDefault();
    endPlayerTurn();
  } else if (k === 'a') handleButton('attack');
  else if (k === 'q') handleButton('skill');
  else if (k === 'w') handleButton('wait');
  else if (k === 'escape') {
    state.mode = 'move';
    refreshHighlights();
  }
});

// --- Screenshot staging: ?shot=cover|move|skill|win poses a real mid-game
// state (same code paths, frozen clock) so captures show true rendering.
function stageShot(name) {
  state.frozen = true;
  state.difficulty = 'normal';
  state.difficultyLabel = 'Normal';
  state.screen = 'battle';
  const place = (unit, x, y, hp) => { unit.x = x; unit.y = y; if (hp) unit.hp = hp; };
  const hero = (kind) => state.units.find((u) => u.kind === kind);
  if (name === 'cover') {
    setupBattle(0, null);
    state.turn = 3;
    state.score = 340;
    place(hero('knight'), 5, 3, 27);
    place(hero('archer'), 3, 1, 22);
    place(hero('mage'), 3, 5, 16);
    place(hero('cleric'), 2, 4, 24);
    const foes = state.units.filter((u) => u.side === 'foe');
    place(foes[0], 6, 3, 19);
    place(foes[1], 6, 1, 12);
    place(foes[2], 8, 4, 19);
    place(foes[3], 7, 5, 20);
    state.log = ['Ser Brann hits Brute for 11.', 'Wren hits Stalker for 8.', 'Your turn — finish the ford fight!'];
    selectHero(hero('knight'));
    state.forecastText = 'Brann → Brute: 13 dmg (high ground +2)';
    floater(6, 3, '-11', '#ffe27a');
  } else if (name === 'move') {
    setupBattle(1, null);
    state.turn = 2;
    state.score = 520;
    place(hero('knight'), 2, 3, 30);
    place(hero('archer'), 3, 2, 22);
    place(hero('mage'), 1, 5, 20);
    place(hero('cleric'), 2, 4, 19);
    const foes = state.units.filter((u) => u.side === 'foe');
    place(foes[0], 7, 2, 24);
    place(foes[1], 7, 4, 30);
    place(foes[2], 8, 3, 14);
    place(foes[3], 6, 0, 20);
    place(foes[4], 6, 6, 11);
    state.log = ['Battle 2: break the ambush.', 'Blue tiles show where Wren can move.'];
    selectHero(hero('archer'));
    const dest = state.moveTiles && state.moveTiles.get(key(5, 3));
    if (dest) state.pathPreview = dest.path;
    state.hover = { x: 5, y: 3 };
  } else if (name === 'skill') {
    setupBattle(2, null);
    state.turn = 4;
    state.score = 980;
    state.battlesWon = 2;
    place(hero('knight'), 5, 3, 21);
    place(hero('archer'), 4, 1, 15);
    place(hero('mage'), 5, 5, 18);
    place(hero('cleric'), 4, 4, 24);
    const foes = state.units.filter((u) => u.side === 'foe');
    place(foes[0], 7, 3, 28);
    place(foes[1], 8, 1, 19);
    place(foes[2], 8, 5, 10);
    place(foes[3], 6, 2, 12);
    place(foes[4], 6, 4, 20);
    place(foes[5], 8, 6, 30);
    state.log = ['Odile unleashes Ember Blast!', 'The Warlord is caught in the fire.'];
    selectHero(hero('mage'));
    state.mode = 'skill';
    refreshHighlights();
    state.aoeTiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) state.aoeTiles.push({ x: 7 + dx, y: 3 + dy });
    }
    state.forecastText = 'Ember Blast: 8 dmg to 3 foes in the blast';
    const [x1, y1] = tileCenter(5, 5);
    const [x2, y2] = tileCenter(7, 3);
    state.projectiles.push({ x1, y1: y1 - 18, x2, y2: y2 - 18, kind: 'fire', age: 300, dur: 340, arc: 90 });
    ring(7, 3, '#ff9a3d', 150);
    floater(7, 3, '-8', '#ffe27a');
    floater(6, 2, '-8', '#ffe27a');
    floater(6, 4, '-8', '#ffe27a');
  } else if (name === 'win') {
    setupBattle(2, null);
    state.turn = 6;
    state.totalTurns = 14;
    state.score = 1840;
    state.kills = 15;
    state.battlesWon = 3;
    place(hero('knight'), 6, 3, 18);
    place(hero('archer'), 5, 2, 15);
    place(hero('mage'), 5, 4, 12);
    place(hero('cleric'), 4, 3, 24);
    for (const foe of state.units.filter((u) => u.side === 'foe')) foe.alive = false;
    state.result = 'victory';
    state.screen = 'over';
    state.log = ['Campaign won! Final score 1840.'];
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else setupBattle(0, null);

let last = performance.now();
function frame(now) {
  const dt = state.frozen ? 0 : Math.min(100, now - last);
  last = now;
  for (const list of [state.floaters, state.projectiles, state.rings]) {
    for (const item of list) item.age += dt;
  }
  state.floaters = state.floaters.filter((f) => f.age < f.dur);
  state.rings = state.rings.filter((r) => r.age < r.dur);
  if (state.banner) {
    state.banner.age += dt;
    if (state.banner.age >= state.banner.dur) state.banner = null;
  }
  for (const unit of state.units) if (unit.flash > 0) unit.flash -= dt;
  drawGame(ctx, state, state.frozen ? 1200 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
