// Sunset Sprint GP — the race itself: the grid, the countdown, laps, positions,
// the finish, and the event feed. Physics live in kart.js, driving in ai.js;
// this class only moves the race forward one fixed step at a time.

import { DRIVERS, RACE, TRACK } from './config.js';
import { Track, ringDelta } from './track.js';
import { Kart } from './kart.js';
import { ItemBoxes, OilSlicks, rollItem, mulberry32 } from './items.js';
import { AiDriver, autopilotPlayer } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';

const STEP = 1 / 60;

export class Race {
  constructor(seed = 20261222) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.track = new Track();
    this.boxes = new ItemBoxes(this.track);
    this.slicks = new OilSlicks();
    this.phase = PHASE_TITLE;
    this.phaseTime = 0;
    this.raceTime = 0;
    this.countdown = RACE.countdownSeconds;
    this.events = []; // { text, time } feed, newest last
    this.particles = [];
    this.playerDriver = new AiDriver(6); // autopilot for the human kart
    this.drivers = [];
    this.karts = [];
    this.setupGrid();
  }

  setupGrid() {
    const track = this.track;
    this.karts = DRIVERS.map((driver, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2; // 0 left, 1 right
      const back = 46 + row * 62;
      const index = track.count - back;
      const [cx, cy] = track.pointAt(index);
      const heading = track.headingAt(index);
      const nx = Math.cos(heading + Math.PI / 2);
      const ny = Math.sin(heading + Math.PI / 2);
      const side = col === 0 ? -46 : 46;
      const kart = new Kart(driver, cx + nx * side, cy + ny * side, heading);
      kart.splineIndex = index;
      kart.progress = index;
      kart.totalProgress = 0;
      return kart;
    });
    this.drivers = this.karts.map((kart, i) => (i === 0 ? null : new AiDriver(11 + i * 7)));
  }

  reset(seed = this.seed) {
    this.rng = mulberry32(seed);
    this.boxes = new ItemBoxes(this.track);
    this.slicks = new OilSlicks();
    this.phase = PHASE_TITLE;
    this.phaseTime = 0;
    this.raceTime = 0;
    this.countdown = RACE.countdownSeconds;
    this.events = [];
    this.particles = [];
    this.setupGrid();
  }

  get player() {
    return this.karts[0];
  }

  announce(text) {
    this.events.push({ text, time: this.raceTime });
    if (this.events.length > 5) this.events.shift();
  }

  startCountdown() {
    this.phase = PHASE_COUNTDOWN;
    this.phaseTime = 0;
    this.countdown = RACE.countdownSeconds;
    this.announce('Lights out in 3… 2… 1… GO!');
  }

  /** Rubber-band factor for an AI kart: up to ±5% top speed by gap to player. */
  rubberBand(kart) {
    const gap = (this.player.totalProgress - kart.totalProgress) / this.track.count;
    return Math.max(0.97, Math.min(1.03, 1 + gap * 0.04));
  }

  /** Rank of `kart`: 1 is first. Sorted by lap, then total progress. */
  positionOf(kart) {
    let pos = 1;
    for (const other of this.karts) {
      if (other === kart) continue;
      if (other.finished && !kart.finished) pos += 1;
      else if (other.finished && kart.finished) {
        if (other.finishTime < kart.finishTime) pos += 1;
      } else if (!other.finished && !kart.finished) {
        if (other.totalProgress > kart.totalProgress) pos += 1;
      }
    }
    return pos;
  }

  standings() {
    return [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  kartAheadOf(kart, maxGap = 700) {
    let best = null;
    let bestGap = Infinity;
    for (const other of this.karts) {
      if (other === kart || other.finished) continue;
      const gap = other.totalProgress - kart.totalProgress;
      if (gap > 0 && gap < bestGap && gap < maxGap) {
        bestGap = gap;
        best = other;
      }
    }
    return best;
  }

  kartBehindOf(kart, maxGap = 400) {
    for (const other of this.karts) {
      if (other === kart || other.finished) continue;
      const gap = kart.totalProgress - other.totalProgress;
      if (gap > 0 && gap < maxGap) return other;
    }
    return null;
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.4 + this.rng() * 0.6);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + this.rng() * 0.4,
        maxLife: 0.9,
        color,
        size: 3 + this.rng() * 4,
      });
    }
  }

  smoke(x, y) {
    this.particles.push({
      x, y,
      vx: (this.rng() - 0.5) * 40,
      vy: (this.rng() - 0.5) * 40 - 20,
      life: 0.7,
      maxLife: 0.7,
      color: '#cfd4dc',
      size: 6 + this.rng() * 5,
    });
  }

  /**
   * One fixed step. `input` drives the player kart: { up, down, left, right,
   * drift, useItem, autopilot }. During countdown and title the karts hold.
   */
  step(input, dt = STEP) {
    this.phaseTime += dt;
    if (this.phase === PHASE_COUNTDOWN) {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = PHASE_RACE;
        this.raceTime = 0;
        this.announce('GO! GO! GO!');
      }
      return;
    }
    if (this.phase !== PHASE_RACE) return;
    this.raceTime += dt;

    const player = this.player;
    if (input.autopilot) {
      autopilotPlayer(player, this, dt);
    } else {
      player.steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      player.throttle = input.up ? 1 : 0;
      player.braking = !!input.down;
      player.drifting = !!input.drift && Math.abs(player.steer) > 0.2 && player.speed > 280;
      if (input.useItem && player.item) {
        const msg = useItem(player.item, player, this);
        if (msg) this.announce(msg);
        player.item = null;
      }
    }

    for (let i = 1; i < this.karts.length; i += 1) {
      this.drivers[i].drive(this.karts[i], this, dt);
    }

    // Move every kart, update its place on the track, count laps.
    for (const kart of this.karts) {
      if (kart.finished) continue;
      const loc = this.track.locate(kart.x, kart.y, kart.splineIndex);
      kart.splineIndex = Math.floor(loc.progress) % this.track.count;
      kart.step(dt, { onTrack: loc.onTrack, onDirt: loc.onDirt });
      const after = this.track.locate(kart.x, kart.y, kart.splineIndex);
      const delta = ringDelta(kart.progress, after.progress, this.track.count);
      kart.progress = after.progress;
      kart.totalProgress += delta;
      kart.splineIndex = Math.floor(after.progress) % this.track.count;
      kart.lap = Math.min(RACE.laps, Math.floor(kart.totalProgress / this.track.count) + 1);
      if (kart.totalProgress >= this.track.count * RACE.laps) {
        kart.finished = true;
        kart.finishTime = this.raceTime;
        if (kart === player) this.announce(`ALVI crosses the line in ${this.formatTime(this.raceTime)}!`);
        else this.announce(`${kart.driver.name} finishes ${this.formatTime(this.raceTime)}`);
      }
      // Item boxes and oil slicks.
      if (this.boxes.tryPickup(kart) && !kart.item) {
        kart.item = rollItem(this.rng, this.positionOf(kart), this.karts.length);
      }
      if (kart.spinTimer <= 0) this.slicks.tryHit(kart);
      // Drift smoke.
      if (kart.drifting) {
        kart.smokeTimer -= dt;
        if (kart.smokeTimer <= 0) {
          kart.smokeTimer = 0.05;
          this.smoke(kart.x - Math.cos(kart.angle) * 24, kart.y - Math.sin(kart.angle) * 24);
        }
      }
      if (kart.boostTimer > 0) {
        this.burst(kart.x - Math.cos(kart.angle) * 30, kart.y - Math.sin(kart.angle) * 30, '#ffb703', 1, 120);
      }
    }

    // Kart-to-kart bumps.
    for (let i = 0; i < this.karts.length; i += 1) {
      for (let j = i + 1; j < this.karts.length; j += 1) {
        Kart.collide(this.karts[i], this.karts[j]);
      }
    }

    this.boxes.step(dt);
    this.slicks.step(dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (player.finished && this.phase === PHASE_RACE) {
      this.phase = PHASE_FINISH;
      this.phaseTime = 0;
    }
  }

  formatTime(t) {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  }
}
