// Sunset Sprint GP — everything on screen: the track, the karts, the particles,
// the HUD (lap, position, item, minimap, standings tower) and the title,
// countdown and results screens. Canvas 2D only, no images, no network.

import { VIEW, RACE, ITEM_LABELS, ITEM_COLORS, TRACK } from './config.js';
import { PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_FINISH } from './race.js';

export const START_BUTTON = { x: 440, y: 520, w: 400, h: 64 };
export const AGAIN_BUTTON = { x: 440, y: 600, w: 400, h: 56 };

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** Deterministic decoration: trees and flowers scattered off the track. */
function makeDecor(track) {
  let seed = 99;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const trees = [];
  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    const x = track.bounds.minX + rnd() * (track.bounds.maxX - track.bounds.minX);
    const y = track.bounds.minY + rnd() * (track.bounds.maxY - track.bounds.minY);
    const near = track.nearest(x, y);
    if (near.dist < TRACK.halfWidth + 60) continue;
    const cut = track.shortcutInfo(x, y);
    if (cut.dist < TRACK.shortcutHalfWidth + 50) continue;
    if (rnd() < 0.55) trees.push({ x, y, r: 16 + rnd() * 14 });
    else flowers.push({ x, y, c: ['#ff70a6', '#ffd166', '#ffffff', '#ff9f1c'][Math.floor(rnd() * 4)] });
  }
  return { trees, flowers };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(track) {
    this.track = track;
    this.decor = makeDecor(track);
    this.camX = 0;
    this.camY = 0;
    this.zoom = 0.62;
  }

  /** Camera follows the player with a little lookahead, clamped to the world. */
  updateCamera(player) {
    const lookX = Math.cos(player.angle) * 120;
    const lookY = Math.sin(player.angle) * 120;
    const tx = player.x + lookX - VIEW.width / 2 / this.zoom;
    const ty = player.y + lookY - VIEW.height / 2 / this.zoom;
    this.camX += (tx - this.camX) * 0.12;
    this.camY += (ty - this.camY) * 0.12;
    const b = this.track.bounds;
    this.camX = Math.max(b.minX, Math.min(b.maxX - VIEW.width / this.zoom, this.camX));
    this.camY = Math.max(b.minY, Math.min(b.maxY - VIEW.height / this.zoom, this.camY));
  }

  draw(ctx, race) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    const player = race.player;
    this.updateCamera(player);
    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);
    this.drawWorld(ctx, race);
    ctx.restore();
    this.drawHud(ctx, race);
    if (race.phase === PHASE_TITLE) this.drawTitle(ctx, race);
    if (race.phase === PHASE_COUNTDOWN) this.drawCountdown(ctx, race);
    if (race.phase === PHASE_FINISH) this.drawFinish(ctx, race);
  }

  drawWorld(ctx, race) {
    const t = this.track;
    const b = t.bounds;
    // Grass.
    ctx.fillStyle = '#57a047';
    ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let x = b.minX; x < b.maxX; x += 90) {
      for (let y = b.minY; y < b.maxY; y += 90) {
        if (((x + y) / 90) % 2 === 0) ctx.fillRect(x, y, 90, 90);
      }
    }
    for (const f of this.decor.flowers) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dirt shortcut across the infield.
    ctx.strokeStyle = '#b08954';
    ctx.lineWidth = TRACK.shortcutHalfWidth * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.shortcutP0[0], t.shortcutP0[1]);
    ctx.lineTo(t.shortcutP1[0], t.shortcutP1[1]);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.moveTo(t.shortcutP0[0], t.shortcutP0[1]);
    ctx.lineTo(t.shortcutP1[0], t.shortcutP1[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Track: pale edge, asphalt, centre dashes.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(t.points[0][0], t.points[0][1]);
      for (let i = 1; i < t.count; i += 1) ctx.lineTo(t.points[i][0], t.points[i][1]);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = TRACK.halfWidth * 2 + 10;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#3d434f';
    ctx.lineWidth = TRACK.halfWidth * 2;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#565e6d';
    ctx.lineWidth = TRACK.halfWidth * 2 - 46;
    path();
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 30]);
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    // Start/finish chequered line at sample 0.
    const [sx, sy] = t.pointAt(0);
    const h = t.headingAt(0);
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const cell = 15;
    for (let r = -6; r < 6; r += 1) {
      for (let c = 0; c < 2; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        const px = sx + nx * r * cell + Math.cos(h) * c * cell;
        const py = sy + ny * r * cell + Math.sin(h) * c * cell;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(h);
        ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
        ctx.restore();
      }
    }
    // Trees.
    for (const tr of this.decor.trees) {
      ctx.fillStyle = '#2f7d32';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.arc(tr.x - tr.r * 0.25, tr.y - tr.r * 0.25, tr.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // Item boxes: floating, spinning, glowing.
    for (const box of race.boxes.boxes) {
      if (!box.active) continue;
      const bob = Math.sin(box.phase * 3) * 5;
      ctx.save();
      ctx.translate(box.x, box.y + bob);
      ctx.rotate(Math.sin(box.phase * 2) * 0.25);
      ctx.shadowColor = '#4cc9f0';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#4361ee';
      roundRect(ctx, -17, -17, 34, 34, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#bde0fe';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    }
    // Oil slicks.
    for (const s of race.slicks.slicks) {
      ctx.fillStyle = 'rgba(20,16,24,0.85)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 30, 20, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,90,200,0.5)';
      ctx.beginPath();
      ctx.ellipse(s.x - 6, s.y - 4, 12, 7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Particles (smoke, boost flames).
    for (const p of race.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Karts, slowest first so the leaders draw on top.
    const ordered = [...race.karts].sort((a, b) => a.totalProgress - b.totalProgress);
    for (const kart of ordered) this.drawKart(ctx, kart, kart === race.player);
  }

  drawKart(ctx, kart, isPlayer) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(kart.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#141414';
    ctx.fillRect(-20, -24, 14, 9);
    ctx.fillRect(8, -24, 14, 9);
    ctx.fillRect(-20, 15, 14, 9);
    ctx.fillRect(8, 15, 14, 9);
    // Body.
    ctx.fillStyle = kart.driver.color;
    roundRect(ctx, -26, -17, 52, 34, 9);
    ctx.fill();
    ctx.strokeStyle = kart.driver.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(16, -6, 10, 12);
    // Driver helmet.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.driver.dark;
    ctx.beginPath();
    ctx.arc(2, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kart.driver.number), -2, 0);
    // Shield ring.
    if (kart.shield) {
      ctx.strokeStyle = 'rgba(128,237,153,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // Player marker + name tag (unrotated, readable).
    ctx.save();
    ctx.translate(kart.x, kart.y - 40);
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = kart.driver.name;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = isPlayer ? 'rgba(230,57,70,0.92)' : 'rgba(0,0,0,0.55)';
    roundRect(ctx, -w / 2, -10, w, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 0, 1);
    ctx.restore();
    if (isPlayer) {
      ctx.save();
      ctx.translate(kart.x, kart.y - 58);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-8, -6);
      ctx.lineTo(8, -6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawHud(ctx, race) {
    const player = race.player;
    const pos = race.positionOf(player);
    // Top-left: lap + time.
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, 16, 14, 250, 74, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 46);
    ctx.font = '20px Arial';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(race.formatTime(race.raceTime), 30, 74);
    // Top-right: position, big.
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, VIEW.width - 216, 14, 200, 74, 12);
    ctx.fill();
    ctx.fillStyle = pos === 1 ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 40px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(ORDINALS[pos - 1], VIEW.width - 30, 56);
    ctx.font = '18px Arial';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText(`/ ${RACE.karts} karts`, VIEW.width - 30, 78);
    // Position tower, left edge.
    const tower = race.standings();
    ctx.fillStyle = 'rgba(10,14,24,0.6)';
    roundRect(ctx, 16, 104, 168, 34 + RACE.karts * 26, 12);
    ctx.fill();
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'left';
    tower.forEach((kart, i) => {
      const y = 132 + i * 26;
      ctx.fillStyle = kart.driver.color;
      ctx.fillRect(26, y - 11, 14, 14);
      ctx.fillStyle = kart === player ? '#ffd166' : '#ffffff';
      ctx.fillText(`${i + 1}. ${kart.driver.name}`, 48, y + 2);
      if (kart.finished) {
        ctx.fillStyle = '#80ed99';
        ctx.fillText('FIN', 150, y + 2);
      }
    });
    // Item slot, bottom-left.
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, 16, VIEW.height - 96, 210, 80, 12);
    ctx.fill();
    if (player.item) {
      ctx.fillStyle = ITEM_COLORS[player.item];
      roundRect(ctx, 28, VIEW.height - 84, 56, 56, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px Arial';
      ctx.fillText(ITEM_LABELS[player.item], 96, VIEW.height - 62);
      ctx.font = '13px Arial';
      ctx.fillStyle = '#cfd4dc';
      ctx.fillText('SPACE / click to use', 96, VIEW.height - 40);
    } else {
      ctx.fillStyle = '#8a93a6';
      ctx.font = 'bold 15px Arial';
      ctx.fillText('NO ITEM', 30, VIEW.height - 62);
      ctx.font = '13px Arial';
      ctx.fillText('Drive through a ? box', 30, VIEW.height - 40);
    }
    // Speed, bottom-centre-right.
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, VIEW.width - 420, VIEW.height - 96, 150, 80, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(player.speed * 0.36)), VIEW.width - 300, VIEW.height - 40);
    ctx.font = '14px Arial';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText('km/h', VIEW.width - 300, VIEW.height - 22);
    // Drift charge bar.
    if (player.driftCharge > 0) {
      ctx.fillStyle = 'rgba(10,14,24,0.72)';
      roundRect(ctx, VIEW.width - 420, VIEW.height - 116, 150, 14, 7);
      ctx.fill();
      ctx.fillStyle = player.driftCharge >= 1 ? '#80ed99' : '#ff9f1c';
      roundRect(ctx, VIEW.width - 418, VIEW.height - 114, 146 * player.driftCharge, 10, 5);
      ctx.fill();
    }
    // Event feed, bottom centre.
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px Arial';
    race.events.slice(-3).forEach((ev, i) => {
      ctx.fillStyle = `rgba(10,14,24,${0.75 - i * 0.18})`;
      const w = ctx.measureText(ev.text).width + 24;
      const y = VIEW.height - 130 - (2 - i) * 26;
      roundRect(ctx, VIEW.width / 2 - w / 2, y - 18, w, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ev.text, VIEW.width / 2, y - 2);
    });
    this.drawMinimap(ctx, race);
    // Off-track warning.
    if (!player.onTrack && race.phase === PHASE_RACE) {
      ctx.fillStyle = '#ff9f1c';
      ctx.font = 'bold 20px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', VIEW.width / 2, 120);
    }
  }

  drawMinimap(ctx, race) {
    const w = 200;
    const h = 132;
    const x0 = VIEW.width - w - 16;
    const y0 = VIEW.height - h - 16;
    const b = this.track.bounds;
    const sx = w / (b.maxX - b.minX);
    const sy = h / (b.maxY - b.minY);
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, x0, y0, w, h, 12);
    ctx.fill();
    const px = (x) => x0 + (x - b.minX) * sx;
    const py = (y) => y0 + (y - b.minY) * sy;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.track.points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(px(x), py(y));
      else ctx.lineTo(px(x), py(y));
    });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#b08954';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px(this.track.shortcutP0[0]), py(this.track.shortcutP0[1]));
    ctx.lineTo(px(this.track.shortcutP1[0]), py(this.track.shortcutP1[1]));
    ctx.stroke();
    for (const kart of race.karts) {
      ctx.fillStyle = kart.driver.color;
      ctx.beginPath();
      ctx.arc(px(kart.x), py(kart.y), kart === race.player ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (kart === race.player) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  drawTitle(ctx, race) {
    ctx.fillStyle = 'rgba(8,10,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px Arial';
    ctx.fillText('SUNSET SPRINT GP', VIEW.width / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial';
    ctx.fillText('Ember Coast Circuit  •  3 laps  •  8 karts  •  first across the line wins', VIEW.width / 2, 195);
    ctx.font = '18px Arial';
    ctx.fillStyle = '#cfd4dc';
    ctx.fillText('Arrow keys / WASD to drive  •  SHIFT to drift  •  SPACE to use your item', VIEW.width / 2, 240);
    ctx.fillText('Grab the ? boxes, dodge the oil, and cut the dirt shortcut across the infield!', VIEW.width / 2, 268);
    ctx.fillText('Mouse: click START, or click the item slot mid-race to fire it.', VIEW.width / 2, 296);
    // Start button.
    ctx.fillStyle = '#e63946';
    roundRect(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial';
    ctx.fillText('START RACE', VIEW.width / 2, START_BUTTON.y + 42);
    ctx.font = '15px Arial';
    ctx.fillStyle = '#8a93a6';
    ctx.fillText('or press ENTER', VIEW.width / 2, START_BUTTON.y + 92);
    // Grid preview, bottom.
    ctx.font = 'bold 17px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ON THE GRID', VIEW.width / 2, 660);
    race.karts.forEach((kart, i) => {
      const x = VIEW.width / 2 - 190 + i * 54;
      ctx.fillStyle = kart.driver.color;
      roundRect(ctx, x - 20, 672, 40, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Arial';
      ctx.fillText(kart.driver.name, x, 668 - 2 + 44);
    });
  }

  drawCountdown(ctx, race) {
    const n = Math.ceil(race.countdown);
    const label = n > 0 ? String(n) : 'GO!';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,10,20,0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = n > 0 ? '#ffffff' : '#80ed99';
    ctx.font = 'bold 150px Arial';
    ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 + 50);
    ctx.font = 'bold 24px Arial';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Get ready…', VIEW.width / 2, VIEW.height / 2 + 110);
  }

  drawFinish(ctx, race) {
    ctx.fillStyle = 'rgba(8,10,20,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const player = race.player;
    const pos = race.positionOf(player);
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 56px Arial';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `YOU FINISHED ${ORDINALS[pos - 1].toUpperCase()}!`, VIEW.width / 2, 110);
    ctx.fillStyle = '#cfd4dc';
    ctx.font = '20px Arial';
    ctx.fillText(`Your time: ${race.formatTime(player.finishTime ?? race.raceTime)}  •  Ember Coast Circuit`, VIEW.width / 2, 148);
    // Results table.
    const rows = race.standings();
    const tableW = 520;
    const tableX = VIEW.width / 2 - tableW / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, tableX, 175, tableW, 40 + rows.length * 36, 12);
    ctx.fill();
    ctx.textAlign = 'left';
    rows.forEach((kart, i) => {
      const y = 215 + i * 36;
      ctx.fillStyle = kart.driver.color;
      ctx.fillRect(tableX + 16, y - 13, 16, 16);
      ctx.fillStyle = kart === player ? '#ffd166' : '#ffffff';
      ctx.font = 'bold 19px Arial';
      ctx.fillText(`${i + 1}.  ${kart.driver.name}`, tableX + 44, y + 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cfd4dc';
      ctx.font = '18px Arial';
      ctx.fillText(kart.finished ? race.formatTime(kart.finishTime) : `LAP ${kart.lap}/3`, tableX + tableW - 18, y + 2);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#e63946';
    roundRect(ctx, AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.w, AGAIN_BUTTON.h, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('RACE AGAIN  (R)', VIEW.width / 2, AGAIN_BUTTON.y + 37);
  }
}
