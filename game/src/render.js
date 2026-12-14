// Canvas rendering: battlefield, terrain art, unit figures, highlights,
// HUD panel with action buttons, phase banners and end screens.
// Everything is drawn with paths — no images, no fonts beyond system sans.

import { COLS, ROWS, CLASSES, TERRAIN } from './config.js';
import { key } from './board.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 84;
export const BOARD_X = 28;
export const BOARD_Y = 96;
export const PANEL_X = 896;
export const PANEL_W = 356;

export const tileCenter = (x, y) => [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Action buttons live in the right panel; main.js hit-tests the same rects.
export function buttonRects(state) {
  const x = PANEL_X + 18;
  const w = PANEL_W - 36;
  if (state.screen === 'title') {
    return ['easy', 'normal', 'hard'].map((d, i) => ({
      id: 'diff-' + d, label: d[0].toUpperCase() + d.slice(1),
      x: 390 + i * 180, y: 470, w: 160, h: 56, enabled: true,
    }));
  }
  if (state.screen === 'over') {
    return [{ id: 'restart', label: 'Play again  (R)', x: 510, y: 500, w: 260, h: 58, enabled: true }];
  }
  const sel = state.selected;
  const canAct = state.phase === 'player' && sel && sel.alive && !sel.acted && !state.busy;
  return [
    { id: 'attack', label: 'Attack  (A)', x, y: 432, w: (w - 10) / 2, h: 46, enabled: !!canAct },
    { id: 'skill', label: sel ? sel.skill : 'Skill  (Q)', x: x + (w + 10) / 2, y: 432, w: (w - 10) / 2, h: 46, enabled: !!canAct && !sel.skillUsed },
    { id: 'wait', label: 'Wait  (W)', x, y: 488, w: (w - 10) / 2, h: 46, enabled: !!canAct },
    { id: 'end', label: 'End Turn  (Space)', x: x + (w + 10) / 2, y: 488, w: (w - 10) / 2, h: 46, enabled: state.phase === 'player' && !state.busy },
  ];
}

function drawTerrain(ctx, state, t) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = BOARD_X + x * TILE;
      const py = BOARD_Y + y * TILE;
      const code = state.level.map[y][x];
      const checker = (x + y) % 2 === 0;
      let fill = checker ? '#7fae5a' : '#74a352';
      if (code === 'r') fill = checker ? '#c9a86a' : '#bd9c5e';
      if (code === 'f') fill = checker ? '#5d8f4c' : '#548544';
      if (code === '^') fill = checker ? '#b8a06b' : '#ab945f';
      if (code === '~') fill = '#3f7fae';
      if (code === '#') fill = '#6d6a63';
      ctx.fillStyle = fill;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(30,45,20,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      const cx = px + TILE / 2;
      const cy = py + TILE / 2;
      if (code === 'f') {
        for (const [ox, oy, s] of [[-18, 8, 1], [14, 12, 0.85], [0, -14, 1.1]]) {
          ctx.fillStyle = '#5a4028';
          ctx.fillRect(cx + ox - 3, cy + oy + 8 * s, 6, 12 * s);
          ctx.fillStyle = '#2f6b35';
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy - 26 * s);
          ctx.lineTo(cx + ox - 17 * s, cy + oy + 12 * s);
          ctx.lineTo(cx + ox + 17 * s, cy + oy + 12 * s);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#3d8547';
          ctx.beginPath();
          ctx.moveTo(cx + ox, cy + oy - 26 * s);
          ctx.lineTo(cx + ox - 10 * s, cy + oy + 2 * s);
          ctx.lineTo(cx + ox + 10 * s, cy + oy + 2 * s);
          ctx.closePath();
          ctx.fill();
        }
      } else if (code === '#') {
        ctx.fillStyle = '#7d7a72';
        roundRect(ctx, px + 7, py + 10, TILE - 14, TILE - 20, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,38,34,0.55)';
        ctx.lineWidth = 2;
        for (let i = 1; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(px + 9, py + 10 + i * 21);
          ctx.lineTo(px + TILE - 9, py + 10 + i * 21);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx, py + 10); ctx.lineTo(cx, py + 31);
        ctx.moveTo(px + 26, py + 31); ctx.lineTo(px + 26, py + 52);
        ctx.moveTo(px + TILE - 26, py + 52); ctx.lineTo(px + TILE - 26, py + TILE - 10);
        ctx.stroke();
      } else if (code === '~') {
        ctx.strokeStyle = 'rgba(210,240,255,0.75)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const wy = py + 22 + i * 20;
          const shift = Math.sin(t / 500 + x + i) * 4;
          ctx.beginPath();
          ctx.moveTo(px + 14 + shift, wy);
          ctx.quadraticCurveTo(px + 30 + shift, wy - 7, px + 46 + shift, wy);
          ctx.quadraticCurveTo(px + 58 + shift, wy + 6, px + 70 + shift, wy);
          ctx.stroke();
        }
      } else if (code === '^') {
        ctx.strokeStyle = 'rgba(90,70,35,0.8)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) {
          const wy = py + 34 + i * 18;
          ctx.beginPath();
          ctx.moveTo(cx - 20, wy + 10);
          ctx.lineTo(cx, wy - 8);
          ctx.lineTo(cx + 20, wy + 10);
          ctx.stroke();
        }
        text(ctx, '+RNG', cx, py + 14, 13, '#5c4a22', 'center', 800);
      } else if (code === 'r') {
        ctx.fillStyle = 'rgba(120,90,45,0.35)';
        for (const [ox, oy] of [[-22, -16], [16, 4], [-8, 24], [24, -26]]) {
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawHighlights(ctx, state, t) {
  const pulse = 0.55 + Math.sin(t / 220) * 0.18;
  const paint = (tiles, fill, stroke) => {
    for (const tile of tiles) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = fill;
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  };
  if (state.moveTiles) paint([...state.moveTiles.values()], 'rgba(70,150,255,' + pulse * 0.5 + ')', 'rgba(160,205,255,0.9)');
  if (state.attackTiles) paint(state.attackTiles, 'rgba(255,70,50,' + pulse * 0.45 + ')', 'rgba(255,150,130,0.95)');
  if (state.skillTiles) paint(state.skillTiles, 'rgba(190,110,255,' + pulse * 0.45 + ')', 'rgba(225,190,255,0.95)');
  if (state.healTiles) paint(state.healTiles, 'rgba(70,230,140,' + pulse * 0.45 + ')', 'rgba(170,255,205,0.95)');
  if (state.aoeTiles) paint(state.aoeTiles, 'rgba(255,140,30,0.55)', '#ffd27a');
  if (state.hover && state.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X + state.hover.x * TILE + 2, BOARD_Y + state.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (state.pathPreview && state.pathPreview.length) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const sel = state.selected;
    let [sx, sy] = tileCenter(sel.x, sel.y);
    ctx.moveTo(sx, sy);
    for (const [x, y] of state.pathPreview) {
      [sx, sy] = tileCenter(x, y);
      ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWeapon(ctx, weapon, x, y, flip, trim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.lineCap = 'round';
  if (weapon === 'sword' || weapon === 'dagger') {
    const len = weapon === 'sword' ? 30 : 20;
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(10 + len * 0.7, 6 - len * 0.75); ctx.stroke();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, 12); ctx.lineTo(16, 0); ctx.stroke();
  } else if (weapon === 'axe') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(8, 14); ctx.lineTo(26, -18); ctx.stroke();
    ctx.fillStyle = '#cfd8e2';
    ctx.beginPath();
    ctx.moveTo(26, -24); ctx.quadraticCurveTo(44, -14, 38, 2);
    ctx.quadraticCurveTo(30, -6, 24, -4); ctx.closePath(); ctx.fill();
  } else if (weapon === 'bow') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(16, -4, 22, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    const bx = 16 + Math.cos(1.25) * 22;
    const by = Math.sin(1.25) * 22;
    ctx.beginPath(); ctx.moveTo(bx, -4 - by); ctx.lineTo(bx, -4 + by); ctx.stroke();
    ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(34, -4); ctx.stroke();
  } else if (weapon === 'staff' || weapon === 'wand') {
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(12, 18); ctx.lineTo(24, -24); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.arc(25, -27, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(23, -29, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (weapon === 'mace') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(8, 14); ctx.lineTo(24, -12); ctx.stroke();
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath(); ctx.arc(27, -16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(27, -16, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, t) {
  if (!unit.alive) return;
  const cls = CLASSES[unit.kind];
  const bob = state.selected === unit && state.phase === 'player' ? Math.sin(t / 180) * 2.5 : 0;
  const [cx, cyRaw] = tileCenter(unit.x, unit.y);
  const cy = cyRaw + (unit.animY || 0) + bob;
  const px = cx + (unit.animX || 0);
  const dim = unit.side === 'hero' && unit.acted && state.phase === 'player';
  ctx.save();
  if (dim) ctx.globalAlpha = 0.55;
  // shadow + side ring
  ctx.fillStyle = 'rgba(20,35,15,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cyRaw + 30, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#57b6ff' : '#ff6a55';
  ctx.lineWidth = state.selected === unit ? 5 : 3;
  ctx.beginPath(); ctx.ellipse(cx, cyRaw + 30, 30, 11, 0, 0, Math.PI * 2); ctx.stroke();
  if (state.selected === unit) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cyRaw + 30, 35, 14, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // robe / armour body
  const flash = unit.flash > 0;
  ctx.fillStyle = flash ? '#ffffff' : cls.color;
  ctx.beginPath();
  ctx.moveTo(px - 19, cy + 28);
  ctx.quadraticCurveTo(px - 16, cy - 8, px - 9, cy - 16);
  ctx.lineTo(px + 9, cy - 16);
  ctx.quadraticCurveTo(px + 16, cy - 8, px + 19, cy + 28);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(15,20,30,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  // belt + trim sash
  ctx.fillStyle = cls.trim;
  ctx.fillRect(px - 13, cy + 8, 26, 6);
  ctx.beginPath();
  ctx.moveTo(px - 9, cy - 14); ctx.lineTo(px + 9, cy - 14); ctx.lineTo(px, cy + 4);
  ctx.closePath(); ctx.fill();
  // head + helm/hood
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(px, cy - 24, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : cls.color;
  ctx.beginPath(); ctx.arc(px, cy - 27, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(px - 12, cy - 29, 24, 4);
  if (unit.kind === 'knight' || unit.kind === 'warlord') {
    ctx.fillStyle = cls.trim;
    ctx.fillRect(px - 2, cy - 44, 4, 10);
    ctx.beginPath();
    ctx.moveTo(px, cy - 44); ctx.lineTo(px + 14, cy - 40); ctx.lineTo(px, cy - 36);
    ctx.closePath(); ctx.fill();
  }
  if (unit.kind === 'mage' || unit.kind === 'hexer') {
    ctx.fillStyle = flash ? '#ffffff' : cls.color;
    ctx.beginPath();
    ctx.moveTo(px - 13, cy - 28); ctx.lineTo(px + 3, cy - 52); ctx.lineTo(px + 13, cy - 28);
    ctx.closePath(); ctx.fill();
  }
  drawWeapon(ctx, cls.weapon, px, cy, unit.side === 'hero' ? 1 : -1, cls.trim);
  ctx.restore();
  // class badge
  ctx.fillStyle = unit.side === 'hero' ? '#1d4e79' : '#7c2418';
  ctx.beginPath(); ctx.arc(cx - 28, cyRaw - 30, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, cls.glyph, cx - 28, cyRaw - 29, 14, '#ffffff', 'center', 800);
  if (dim) text(ctx, '✓', cx + 28, cyRaw - 30, 20, '#ffffff', 'center', 800);
  // HP bar with numbers
  const bw = 62;
  const bx = cx - bw / 2;
  const by = cyRaw + 34;
  ctx.fillStyle = 'rgba(12,18,12,0.78)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, 15, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffc94d' : '#ff5a4d';
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 11, 3); ctx.fill(); }
  text(ctx, unit.hp + '/' + unit.maxHp, cx, by + 6, 11, '#ffffff', 'center', 800);
}

function drawEffects(ctx, state, t) {
  for (const p of state.projectiles) {
    const k = Math.min(1, p.age / p.dur);
    const x = p.x1 + (p.x2 - p.x1) * k;
    const y = p.y1 + (p.y2 - p.y1) * k - Math.sin(k * Math.PI) * p.arc;
    if (p.kind === 'fire') {
      const grad = ctx.createRadialGradient(x, y, 2, x, y, 20);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.5, '#ff9a3d');
      grad.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'heal') {
      ctx.fillStyle = '#8dffb0';
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      text(ctx, '+', x, y, 18, '#eaffef', 'center', 800);
    } else {
      ctx.strokeStyle = p.kind === 'hex' ? '#c9a7ff' : '#ffffff';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(ang) * 16, y - Math.sin(ang) * 16);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  for (const ring of state.rings) {
    const k = ring.age / ring.dur;
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.lineWidth = 6 - k * 4;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, 14 + k * ring.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const f of state.floaters) {
    const k = f.age / f.dur;
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,15,10,0.85)';
    const y = f.y - k * 52;
    ctx.strokeText(f.str, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.str, f.x, y);
    ctx.globalAlpha = 1;
  }
  void t;
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(16,24,32,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 82);
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(0, 82, VIEW_W, 4);
  text(ctx, 'EMBERCREST TACTICS', 28, 30, 30, '#ffd98a', 'left', 800);
  text(ctx, state.level.title + '  ·  ' + state.level.objective, 28, 62, 17, '#cfe3f2', 'left', 600);
  const heroes = state.units.filter((u) => u.side === 'hero' && u.alive).length;
  const foes = state.units.filter((u) => u.side === 'foe' && u.alive).length;
  text(ctx, 'Turn ' + state.turn, 700, 30, 26, '#ffffff', 'center', 800);
  text(ctx, state.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN', 700, 62, 17,
    state.phase === 'player' ? '#7fd0ff' : '#ff9a86', 'center', 800);
  text(ctx, 'Heroes ' + heroes + '  vs  Foes ' + foes, 1010, 30, 24, '#ffffff', 'center', 800);
  text(ctx, 'Score ' + state.score + '   ·   ' + state.difficultyLabel, 1010, 62, 17, '#cfe3f2', 'center', 600);
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = 'rgba(16,24,32,0.92)';
  roundRect(ctx, x, BOARD_Y, PANEL_W, ROWS * TILE, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,163,61,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  const unit = state.inspect || state.selected;
  if (unit) {
    const cls = CLASSES[unit.kind];
    ctx.fillStyle = cls.color;
    roundRect(ctx, x + 18, BOARD_Y + 16, 64, 64, 12); ctx.fill();
    text(ctx, cls.glyph, x + 50, BOARD_Y + 49, 36, '#ffffff', 'center', 800);
    text(ctx, unit.label, x + 96, BOARD_Y + 34, 25, '#ffffff', 'left', 800);
    text(ctx, cls.name + (unit.side === 'hero' ? ' · Hero' : ' · Enemy'), x + 96, BOARD_Y + 62, 17, '#cfe3f2', 'left', 600);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x + 18, BOARD_Y + 92, PANEL_W - 36, 20, 6); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#57d977' : frac > 0.25 ? '#ffc94d' : '#ff5a4d';
    if (frac > 0) { roundRect(ctx, x + 18, BOARD_Y + 92, (PANEL_W - 36) * frac, 20, 6); ctx.fill(); }
    text(ctx, 'HP ' + unit.hp + ' / ' + unit.maxHp, x + PANEL_W / 2, BOARD_Y + 103, 15, '#ffffff', 'center', 800);
    const stats = [
      ['Move', unit.move], ['Range', unit.range], ['Damage', unit.damage],
      ['Skill', unit.skillUsed ? 'used' : 'ready'],
    ];
    stats.forEach(([label, value], i) => {
      const sx = x + 18 + (i % 2) * ((PANEL_W - 36) / 2);
      const sy = BOARD_Y + 140 + Math.floor(i / 2) * 44;
      text(ctx, label, sx, sy, 15, '#9fb8cc', 'left', 600);
      text(ctx, String(value), sx, sy + 20, 21, '#ffffff', 'left', 800);
    });
    text(ctx, cls.skill + ': ' + cls.skillText, x + 18, BOARD_Y + 246, 14, '#ffd98a', 'left', 600);
    const terrain = TERRAIN[state.level.map[unit.y][unit.x]];
    text(ctx, 'Standing on: ' + terrain.name +
      (terrain.cover ? ' (cover -' + terrain.cover + ')' : '') +
      (terrain.high ? ' (+2 dmg, +1 range)' : ''), x + 18, BOARD_Y + 270, 15, '#cfe3f2', 'left', 600);
  } else {
    text(ctx, 'Select a hero', x + 18, BOARD_Y + 40, 24, '#ffffff', 'left', 800);
    text(ctx, 'Blue tiles: move   Red: attack range', x + 18, BOARD_Y + 72, 16, '#cfe3f2', 'left', 600);
  }
  if (state.forecastText) {
    ctx.fillStyle = 'rgba(255,120,80,0.18)';
    roundRect(ctx, x + 18, BOARD_Y + 288, PANEL_W - 36, 34, 8); ctx.fill();
    text(ctx, state.forecastText, x + PANEL_W / 2, BOARD_Y + 306, 16, '#ffd9c9', 'center', 700);
  }
  for (const btn of buttonRects(state)) {
    if (state.screen !== 'battle') continue;
    ctx.fillStyle = btn.enabled ? (btn.id === 'end' ? '#b97a1e' : '#24507c') : 'rgba(255,255,255,0.10)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    ctx.strokeStyle = btn.enabled ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 16,
      btn.enabled ? '#ffffff' : '#7d8b98', 'center', 700);
  }
  // battle log
  const logY = BOARD_Y + 456;
  text(ctx, 'BATTLE LOG', x + 18, logY, 14, '#9fb8cc', 'left', 800);
  state.log.slice(-3).forEach((line, i) => {
    text(ctx, line, x + 18, logY + 24 + i * 22, 15, '#e6f0f8', 'left', 500);
  });
  text(ctx, 'Click hero → blue tile moves · red foe attacks', x + 18, BOARD_Y + ROWS * TILE - 42, 14, '#9fb8cc', 'left', 500);
  text(ctx, 'Tab next hero · Q skill · M mute · R restart', x + 18, BOARD_Y + ROWS * TILE - 18, 14, '#9fb8cc', 'left', 500);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const k = state.banner.age / state.banner.dur;
  const alpha = k < 0.15 ? k / 0.15 : k > 0.75 ? Math.max(0, (1 - k) / 0.25) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = state.banner.color;
  ctx.fillRect(0, 300, VIEW_W, 104);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, 300, VIEW_W, 4);
  ctx.fillRect(0, 400, VIEW_W, 4);
  text(ctx, state.banner.title, VIEW_W / 2, 340, 52, '#ffffff', 'center', 800);
  text(ctx, state.banner.sub, VIEW_W / 2, 380, 21, 'rgba(255,255,255,0.92)', 'center', 600);
  ctx.restore();
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(10,16,24,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'EMBERCREST', VIEW_W / 2, 150, 84, '#ffd98a', 'center', 800);
  text(ctx, 'T A C T I C S', VIEW_W / 2, 222, 54, '#ffffff', 'center', 800);
  text(ctx, 'Lead four heroes through three battles. Use forest cover, seize the high ground,', VIEW_W / 2, 292, 22, '#cfe3f2', 'center', 500);
  text(ctx, 'and spend each hero’s skill at the moment it turns the fight.', VIEW_W / 2, 324, 22, '#cfe3f2', 'center', 500);
  const cards = [
    ['knight', 'Ser Brann', 'Melee · Shield Slam'],
    ['archer', 'Wren', 'Range 3 · Piercing Shot'],
    ['mage', 'Odile', 'Ember Blast 3x3'],
    ['cleric', 'Pell', 'Heals · Mend'],
  ];
  cards.forEach(([kind, name, line], i) => {
    const x = 250 + i * 205;
    const cls = CLASSES[kind];
    ctx.fillStyle = 'rgba(22,34,48,0.95)';
    roundRect(ctx, x, 356, 185, 92, 14); ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(x + 34, 390, 20, 0, Math.PI * 2); ctx.fill();
    text(ctx, cls.glyph, x + 34, 391, 22, '#ffffff', 'center', 800);
    text(ctx, name, x + 64, 382, 20, '#ffffff', 'left', 800);
    text(ctx, cls.name, x + 64, 406, 15, '#9fb8cc', 'left', 600);
    text(ctx, line, x + 16, 432, 15, '#ffd98a', 'left', 600);
  });
  for (const btn of buttonRects(state)) {
    const active = state.difficulty === btn.id.slice(5);
    ctx.fillStyle = active ? '#b97a1e' : '#24507c';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
    ctx.strokeStyle = active ? '#ffd98a' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = active ? 3 : 1.5; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 22, '#ffffff', 'center', 800);
  }
  text(ctx, 'Pick a difficulty to begin  ·  keys 1 / 2 / 3', VIEW_W / 2, 566, 19, '#cfe3f2', 'center', 600);
  text(ctx, 'Mouse + keyboard · forest = cover · high ground = +damage & range', VIEW_W / 2, 600, 17, '#9fb8cc', 'center', 500);
  void t;
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,16,24,0.74)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const win = state.result === 'victory';
  text(ctx, win ? 'VICTORY!' : 'DEFEAT', VIEW_W / 2, 190, 88, win ? '#ffd98a' : '#ff8a76', 'center', 800);
  text(ctx, win ? 'The Warlord of Cinders has fallen. Embercrest is safe.'
    : 'The squad has fallen — but every banner can be raised again.',
  VIEW_W / 2, 262, 23, '#e6f0f8', 'center', 500);
  const rows = [
    ['Battles won', state.battlesWon + ' / 3'],
    ['Turns taken', String(state.totalTurns)],
    ['Foes defeated', String(state.kills)],
    ['Heroes standing', String(state.units.filter((u) => u.side === 'hero' && u.alive).length) + ' / 4'],
    ['Final score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 318 + i * 36;
    text(ctx, label, 610, y, 21, '#9fb8cc', 'right', 600);
    text(ctx, value, 645, y, 23, '#ffffff', 'left', 800);
  });
  for (const btn of buttonRects(state)) {
    ctx.fillStyle = '#b97a1e';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 22, '#ffffff', 'center', 800);
  }
}

export function drawGame(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#20303f');
  grad.addColorStop(1, '#141f2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, state);
  // board frame
  ctx.fillStyle = '#2c2118';
  roundRect(ctx, BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20, 14); ctx.fill();
  ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 2; ctx.stroke();
  drawTerrain(ctx, state, t);
  drawHighlights(ctx, state, t);
  const sorted = [...state.units].sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, t);
  drawEffects(ctx, state, t);
  drawPanel(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state, t);
  if (state.screen === 'over') drawOver(ctx, state);
  void key;
}
