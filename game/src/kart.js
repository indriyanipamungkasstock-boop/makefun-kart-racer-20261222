// Sunset Sprint GP — one kart: arcade physics with drift, boost, spins and
// kart-to-kart bumps. Position, heading and velocity are world-space; the
// track hands it a progress value each step.

import { PHYSICS } from './config.js';

export class Kart {
  constructor(driver, x, y, angle) {
    this.driver = driver;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.steer = 0; // -1..1, smoothed by the caller
    this.throttle = 0; // 0..1
    this.braking = false;
    this.drifting = false;
    this.driftCharge = 0; // 0..1, fills while drifting; full = mini-boost on release
    this.boostTimer = 0;
    this.spinTimer = 0;
    this.shield = false;
    this.item = null;
    this.splineIndex = 0; // nearest track sample, for lookups
    this.progress = 0; // continuous sample index along the loop
    this.totalProgress = 0; // progress accumulated since the start line
    this.lap = 1;
    this.finished = false;
    this.finishTime = null;
    this.onTrack = true;
    this.onDirt = false;
    this.offTrackTime = 0;
    this.smokeTimer = 0;
  }

  get radius() {
    return PHYSICS.kartRadius;
  }

  /** Spin the kart out once (shield blocks it). Returns true when it spun. */
  spin() {
    if (this.shield) {
      this.shield = false;
      return false;
    }
    if (this.spinTimer > 0) return false;
    this.spinTimer = PHYSICS.spinSeconds;
    this.boostTimer = 0;
    this.driftCharge = 0;
    this.drifting = false;
    return true;
  }

  giveBoost(seconds) {
    this.boostTimer = Math.max(this.boostTimer, seconds);
  }

  /**
   * One fixed step. `surface` is { onTrack, onDirt } from the track.
   * Steering and throttle are set by the driver (player input or AI) first.
   */
  step(dt, surface) {
    this.onTrack = surface.onTrack;
    this.onDirt = surface.onDirt;
    if (!this.onTrack) this.offTrackTime += dt;
    else this.offTrackTime = 0;

    if (this.spinTimer > 0) {
      this.spinTimer -= dt;
      this.angle += 11 * dt;
      this.vx *= Math.exp(-2.2 * dt);
      this.vy *= Math.exp(-2.2 * dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.speed = Math.hypot(this.vx, this.vy);
      return;
    }

    const boosting = this.boostTimer > 0;
    if (boosting) this.boostTimer -= dt;
    const maxSpeed = boosting
      ? PHYSICS.boostMaxSpeed
      : surface.onTrack
        ? PHYSICS.maxSpeed * (surface.onDirt ? 0.82 : 1)
        : PHYSICS.offTrackMaxSpeed;
    const accel = boosting
      ? PHYSICS.boostAccel
      : surface.onTrack
        ? PHYSICS.accel * (surface.onDirt ? 0.8 : 1)
        : PHYSICS.offTrackAccel;

    // Steering: sharper at low speed, and extra yaw while drifting.
    const speedRatio = Math.min(1, Math.abs(this.speed) / PHYSICS.maxSpeed);
    const steerAuthority = PHYSICS.steerRate * (1 - 0.45 * speedRatio) * (this.drifting ? 1.55 : 1);
    this.angle += this.steer * steerAuthority * dt * (this.speed >= 0 ? 1 : -1);

    // Drift: hold it while steering hard at speed; it charges a mini-boost.
    const wantDrift = this.drifting && Math.abs(this.steer) > 0.25 && this.speed > 280;
    if (wantDrift) {
      this.driftCharge = Math.min(1, this.driftCharge + dt / 1.1);
      this.smokeTimer -= dt;
    } else if (this.drifting && this.driftCharge >= 1) {
      this.giveBoost(PHYSICS.miniBoostSeconds);
      this.driftCharge = 0;
    } else {
      this.driftCharge = 0;
    }
    this.drifting = wantDrift;

    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    if (this.throttle > 0) {
      this.vx += fx * accel * this.throttle * dt;
      this.vy += fy * accel * this.throttle * dt;
    }
    if (this.braking) {
      const s = Math.hypot(this.vx, this.vy);
      if (s > 1) {
        const ns = Math.max(0, s - PHYSICS.brake * dt);
        this.vx *= ns / s;
        this.vy *= ns / s;
      }
    }

    // Grip: bleed lateral velocity, less of it while drifting (the slide).
    const forwardSpeed = this.vx * fx + this.vy * fy;
    const latX = this.vx - fx * forwardSpeed;
    const latY = this.vy - fy * forwardSpeed;
    const grip = this.drifting ? PHYSICS.driftGrip : PHYSICS.grip;
    const keep = Math.exp(-grip * dt);
    this.vx = fx * forwardSpeed + latX * keep;
    this.vy = fy * forwardSpeed + latY * keep;

    // Cap speed (reverse is capped lower).
    const sp = Math.hypot(this.vx, this.vy);
    const fwd = this.vx * fx + this.vy * fy;
    if (sp > maxSpeed && fwd > 0) {
      this.vx *= maxSpeed / sp;
      this.vy *= maxSpeed / sp;
    } else if (fwd < -PHYSICS.reverseMax) {
      const rev = -PHYSICS.reverseMax / fwd;
      this.vx *= rev;
      this.vy *= rev;
    }
    // Gentle rolling drag so a kart coasts to a stop.
    this.vx *= Math.exp(-0.25 * dt);
    this.vy *= Math.exp(-0.25 * dt);

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.speed = Math.hypot(this.vx, this.vy);
  }

  /** Push two overlapping karts apart and trade a little speed. */
  static collide(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = a.radius + b.radius - 4;
    if (d === 0 || d >= min) return;
    const nx = dx / d;
    const ny = dy / d;
    const push = (min - d) / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    const av = a.vx * nx + a.vy * ny;
    const bv = b.vx * nx + b.vy * ny;
    const exchange = (av - bv) * 0.4;
    a.vx -= nx * exchange;
    a.vy -= ny * exchange;
    b.vx += nx * exchange;
    b.vy += ny * exchange;
  }
}
