// Sunset Sprint GP — the AI drivers: each follows the racing line a little
// ahead of its kart, brakes for sharp corners, and fires its item when the
// moment is right. Rubber-banding keeps the pack close without deciding it.

import { useItem } from './items.js';

/** Smallest signed angle from `from` to `to`. */
export function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class AiDriver {
  constructor(seed) {
    this.lane = (seed % 5) - 2; // lateral offset slot, -2..2
    this.laneTimer = 4 + (seed % 3);
    this.useTimer = 1.5 + (seed % 4) * 0.7;
    this.skill = 0.94 + (seed % 7) * 0.01; // 0.94..1.00, tiny spread
  }

  /**
   * Drive `kart` for one step. `race` gives the track and the other karts.
   * `dt` is the fixed step.
   */
  drive(kart, race, dt) {
    const track = race.track;
    this.laneTimer -= dt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 3 + Math.random() * 4;
      this.lane = Math.floor(Math.random() * 5) - 2;
    }

    // Look ahead further the faster we go, and aim at the racing line there.
    // In a sharp corner ahead, shorten the lookahead so the kart follows the
    // curve instead of cutting across the grass.
    const speed = Math.max(0, kart.speed);
    const cornerAhead = track.curvatureAhead(kart.progress + 30, 46);
    const look = cornerAhead > 0.5 ? 16 + speed * 0.04 : 26 + speed * 0.075;
    const ahead = track.pointAt(kart.progress + look);
    const heading = track.headingAt(kart.progress + look);
    const nx = Math.cos(heading + Math.PI / 2);
    const ny = Math.sin(heading + Math.PI / 2);
    const tx = ahead[0] + nx * this.lane * 19;
    const ty = ahead[1] + ny * this.lane * 19;
    const want = Math.atan2(ty - kart.y, tx - kart.x);
    const diff = angleDiff(kart.angle, want);
    kart.steer = Math.max(-1, Math.min(1, diff * 2.4));

    // Brake when the corner ahead is sharp and we are carrying speed.
    const corner = cornerAhead;
    const cornerSpeed = corner > 0.85 ? 380 : corner > 0.5 ? 500 : 9999;
    const rubber = race.rubberBand(kart);
    kart.throttle = speed < cornerSpeed * this.skill * rubber ? 1 : 0.35;
    kart.braking = speed > cornerSpeed * 1.25;
    kart.drifting = false;

    // Items: boost on a straight, zap when someone is just ahead, oil when
    // someone is close behind, shield when spun at recently. A short delay
    // after pickup keeps it from looking instant.
    this.useTimer -= dt;
    if (kart.item && this.useTimer <= 0) {
      const kind = kart.item;
      let fire = false;
      if (kind === 'boost') fire = corner < 0.25 && speed > 300;
      if (kind === 'zap') fire = race.kartAheadOf(kart) !== null;
      if (kind === 'oil') fire = race.kartBehindOf(kart, 220) !== null;
      if (kind === 'shield') fire = Math.random() < 0.3;
      if (fire) {
        const msg = useItem(kind, kart, race);
        if (msg) race.announce(msg);
        kart.item = null;
        this.useTimer = 2 + Math.random() * 3;
      }
    }
  }
}

/**
 * Autopilot for the human kart (used by the screenshot scenes and the demo):
 * the same racing-line steering, but it also uses items eagerly.
 */
export function autopilotPlayer(kart, race, dt) {
  const driver = race.playerDriver;
  driver.drive(kart, race, dt);
  if (kart.item && kart.boostTimer <= 0 && !race.autopilotHoldItem) {
    const msg = useItem(kart.item, kart, race);
    if (msg) race.announce(msg);
    kart.item = null;
  }
}
