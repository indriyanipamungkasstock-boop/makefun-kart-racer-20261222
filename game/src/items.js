// Sunset Sprint GP — items: floating item boxes on the track, oil slicks left
// behind, and the four pickups (boost, oil, zap, shield). A kart behind gets
// better odds at a comeback item; a kart ahead gets a shield or a boost.

import { ITEM_BOX_FRACS, ITEM_BOX_RESPAWN_SECONDS } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll one item for a kart in `position` (1 = first) out of `total`. */
export function rollItem(rng, position, total) {
  const behind = (position - 1) / Math.max(1, total - 1); // 0 first .. 1 last
  const table = [
    ['boost', 0.34 - 0.12 * behind],
    ['oil', 0.26],
    ['zap', 0.1 + 0.3 * behind],
    ['shield', 0.3 - 0.16 * behind],
  ];
  let r = rng();
  for (const [kind, weight] of table) {
    r -= Math.max(0.05, weight);
    if (r <= 0) return kind;
  }
  return 'boost';
}

export class ItemBoxes {
  constructor(track) {
    this.track = track;
    this.boxes = ITEM_BOX_FRACS.map((frac, i) => {
      const index = Math.floor(frac * track.count);
      const [cx, cy] = track.pointAt(index);
      const heading = track.headingAt(index);
      const side = i % 2 === 0 ? -42 : 42;
      const nx = Math.cos(heading + Math.PI / 2);
      const ny = Math.sin(heading + Math.PI / 2);
      return {
        x: cx + nx * side,
        y: cy + ny * side,
        active: true,
        respawn: 0,
        phase: i * 0.7,
      };
    });
  }

  step(dt) {
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
      }
      box.phase += dt;
    }
  }

  /** A kart driving through an active box collects it. Returns true on pickup. */
  tryPickup(kart) {
    for (const box of this.boxes) {
      if (!box.active) continue;
      const dx = kart.x - box.x;
      const dy = kart.y - box.y;
      if (dx * dx + dy * dy < 46 * 46) {
        box.active = false;
        box.respawn = ITEM_BOX_RESPAWN_SECONDS;
        return true;
      }
    }
    return false;
  }
}

export class OilSlicks {
  constructor() {
    this.slicks = [];
  }

  drop(x, y) {
    this.slicks.push({ x, y, life: 12 });
  }

  step(dt) {
    for (const s of this.slicks) s.life -= dt;
    this.slicks = this.slicks.filter((s) => s.life > 0);
  }

  /** A kart sliding over a slick spins once. Returns true when it hit. */
  tryHit(kart) {
    for (const s of this.slicks) {
      const dx = kart.x - s.x;
      const dy = kart.y - s.y;
      if (dx * dx + dy * dy < 34 * 34) {
        this.slicks.splice(this.slicks.indexOf(s), 1);
        return kart.spin();
      }
    }
    return false;
  }
}

/**
 * Apply `kind` for `kart` inside `race`: boost, oil (drop behind), zap (spin
 * the kart directly ahead), shield. Returns a short event string for the HUD.
 */
export function useItem(kind, kart, race) {
  if (kind === 'boost') {
    kart.giveBoost(2.0);
    return `${kart.driver.name} fires a ROCKET BOOST!`;
  }
  if (kind === 'oil') {
    const bx = kart.x - Math.cos(kart.angle) * 40;
    const by = kart.y - Math.sin(kart.angle) * 40;
    race.slicks.drop(bx, by);
    return `${kart.driver.name} drops an OIL SLICK!`;
  }
  if (kind === 'zap') {
    const ahead = race.kartAheadOf(kart);
    if (ahead) {
      ahead.spin();
      return `${kart.driver.name} ZAPS ${ahead.driver.name}!`;
    }
    return null;
  }
  if (kind === 'shield') {
    kart.shield = true;
    return `${kart.driver.name} raises a SHIELD!`;
  }
  return null;
}

export { mulberry32 };
