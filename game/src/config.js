// Embercrest Tactics — unit classes, terrain legend and the three battlefields.
// Terrain codes in level maps: '.' plain, 'f' forest cover, '^' high ground,
// '#' stone wall (blocked), '~' river (blocked), 'r' road (plain, drawn warm).

export const COLS = 10;
export const ROWS = 7;

export const CLASSES = {
  knight: {
    name: 'Knight', glyph: 'K', hp: 34, move: 4, range: 1, damage: 11,
    skill: 'Shield Slam', skillText: '+6 dmg, pushes foe back',
    color: '#3f7fbf', trim: '#dceeff', weapon: 'sword',
  },
  archer: {
    name: 'Archer', glyph: 'A', hp: 22, move: 4, range: 3, damage: 8,
    skill: 'Piercing Shot', skillText: 'range 4, ignores cover',
    color: '#4d9e57', trim: '#e4ffd9', weapon: 'bow',
  },
  mage: {
    name: 'Mage', glyph: 'M', hp: 20, move: 3, range: 2, damage: 9,
    skill: 'Ember Blast', skillText: 'Fireball: hits a 3x3 area for 8',
    color: '#8b5cc7', trim: '#f0e2ff', weapon: 'staff',
  },
  cleric: {
    name: 'Cleric', glyph: 'C', hp: 24, move: 4, range: 2, damage: 5,
    skill: 'Mend', skillText: 'Heal an ally in range 3 for 14',
    color: '#d9a441', trim: '#fff3d6', weapon: 'mace',
  },
  brute: {
    name: 'Brute', glyph: 'B', hp: 30, move: 3, range: 1, damage: 10,
    skill: 'Crush', skillText: 'Heavy blow: +5 dmg',
    color: '#b84a3a', trim: '#ffe0d6', weapon: 'axe',
  },
  stalker: {
    name: 'Stalker', glyph: 'S', hp: 20, move: 5, range: 1, damage: 8,
    skill: 'Backstab', skillText: 'Strikes twice when it can',
    color: '#7a3b5e', trim: '#ffd9ec', weapon: 'dagger',
  },
  hexer: {
    name: 'Hexer', glyph: 'H', hp: 19, move: 3, range: 3, damage: 7,
    skill: 'Hex Bolt', skillText: 'Long bolt that ignores cover',
    color: '#5e4a8a', trim: '#e2d9ff', weapon: 'wand',
  },
  warlord: {
    name: 'Warlord', glyph: 'W', hp: 46, move: 3, range: 1, damage: 13,
    skill: 'Crush', skillText: 'Heavy blow: +6 dmg',
    color: '#93302a', trim: '#ffd9c9', weapon: 'axe',
  },
};

export const TERRAIN = {
  '.': { name: 'Plain', cover: 0, high: false, blocked: false },
  r: { name: 'Road', cover: 0, high: false, blocked: false },
  f: { name: 'Forest', cover: 3, high: false, blocked: false },
  '^': { name: 'High ground', cover: 0, high: true, blocked: false },
  '#': { name: 'Stone wall', cover: 0, high: false, blocked: true },
  '~': { name: 'River', cover: 0, high: false, blocked: true },
};

export const DIFFICULTIES = {
  easy: { label: 'Easy', enemyHp: 0.8, enemyDmg: 0.75, score: 1 },
  normal: { label: 'Normal', enemyHp: 1, enemyDmg: 1, score: 2 },
  hard: { label: 'Hard', enemyHp: 1.25, enemyDmg: 1.3, score: 4 },
};

// Each level: map rows, hero start tiles (knight, archer, mage, cleric),
// enemy roster with tiles. Heroes heal a little between battles.
export const LEVELS = [
  {
    title: 'Battle 1 · Ember Ford',
    objective: 'Defeat every raider at the ford',
    map: [
      '..f....f..',
      '.r..##..r.',
      '.r.f..f.r.',
      '.rr.^^.rr.',
      '.r.f..f.r.',
      '.r..##..r.',
      '..f....f..',
    ],
    heroes: [[1, 3], [0, 2], [0, 4], [1, 5]],
    foes: [
      ['brute', 8, 3], ['stalker', 8, 1], ['hexer', 9, 4], ['stalker', 7, 5],
    ],
  },
  {
    title: 'Battle 2 · The Sunken Road',
    objective: 'Break the ambush on the sunken road',
    map: [
      '.f..~~..f.',
      '..#.~~.#..',
      '.f..~~..f.',
      '.rrr^^rrr.',
      '.f..~~..f.',
      '..#.~~.#..',
      '.f..~~..f.',
    ],
    heroes: [[1, 3], [0, 1], [0, 5], [1, 4]],
    foes: [
      ['brute', 8, 2], ['brute', 8, 4], ['hexer', 9, 3],
      ['stalker', 7, 0], ['stalker', 7, 6],
    ],
  },
  {
    title: 'Battle 3 · Warlord of Cinders',
    objective: 'Bring down the Warlord of Cinders',
    map: [
      'f...##...f',
      '..f....f..',
      '.#.^^^^.#.',
      '...^^^^...',
      '.#.^^^^.#.',
      '..f....f..',
      'f...##...f',
    ],
    heroes: [[1, 3], [0, 2], [0, 4], [1, 5]],
    foes: [
      ['warlord', 8, 3], ['hexer', 9, 1], ['hexer', 9, 5],
      ['stalker', 7, 2], ['stalker', 7, 4], ['brute', 8, 6],
    ],
  },
];

export const HERO_ORDER = ['knight', 'archer', 'mage', 'cleric'];
export const HERO_NAMES = { knight: 'Ser Brann', archer: 'Wren', mage: 'Odile', cleric: 'Pell' };
