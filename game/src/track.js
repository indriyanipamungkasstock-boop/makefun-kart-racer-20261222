// Sunset Sprint GP — the track: a closed Catmull-Rom loop sampled into a dense
// polyline, plus a dirt shortcut chord across the infield. Everything about
// "where am I on the track" lives here: nearest sample, lap progress, on/off
// track, and the racing line.

import { TRACK_POINTS, TRACK } from './config.js';

const TAU = Math.PI * 2;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Wrap an integer index into [0, n). */
function wrap(i, n) {
  return ((i % n) + n) % n;
}

/** Smallest signed step from `from` to `to` on a ring of `n` samples. */
export function ringDelta(from, to, n) {
  let d = to - from;
  while (d > n / 2) d -= n;
  while (d < -n / 2) d += n;
  return d;
}

export class Track {
  constructor() {
    const pts = TRACK_POINTS;
    const n = pts.length;
    const per = TRACK.samplesPerSegment;
    this.points = [];
    for (let i = 0; i < n; i += 1) {
      const p0 = pts[wrap(i - 1, n)];
      const p1 = pts[i];
      const p2 = pts[wrap(i + 1, n)];
      const p3 = pts[wrap(i + 2, n)];
      for (let s = 0; s < per; s += 1) {
        this.points.push(catmullRom(p0, p1, p2, p3, s / per));
      }
    }
    this.count = this.points.length;
    // Cumulative length and per-sample heading, for speed and lookahead use.
    this.lengths = new Array(this.count + 1).fill(0);
    this.headings = new Array(this.count).fill(0);
    for (let i = 0; i < this.count; i += 1) {
      const a = this.points[i];
      const b = this.points[wrap(i + 1, this.count)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      this.lengths[i + 1] = this.lengths[i] + Math.hypot(dx, dy);
      this.headings[i] = Math.atan2(dy, dx);
    }
    this.totalLength = this.lengths[this.count];
    // World bounds, for the camera and the minimap.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of this.points) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    this.bounds = { minX: minX - 160, minY: minY - 160, maxX: maxX + 160, maxY: maxY + 160 };

    // Dirt shortcut: a straight chord from one side of the loop to the other.
    this.shortcutA = Math.floor(TRACK.shortcutStartFrac * this.count);
    this.shortcutB = Math.floor(TRACK.shortcutEndFrac * this.count);
    this.shortcutP0 = this.points[this.shortcutA];
    this.shortcutP1 = this.points[this.shortcutB];
  }

  /** Point on the centreline at sample `index` (fractional indices interpolate). */
  pointAt(index) {
    const i = wrap(Math.floor(index), this.count);
    const j = wrap(i + 1, this.count);
    const f = index - Math.floor(index);
    const a = this.points[i];
    const b = this.points[j];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  headingAt(index) {
    return this.headings[wrap(Math.floor(index), this.count)];
  }

  /** Distance from `pos` to a segment, returning distance and projection fraction. */
  static segmentInfo(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    return { dist: Math.hypot(px - cx, py - cy), t };
  }

  /**
   * Nearest sample index to `pos`, searching a window around `hint` (a full
   * scan when no hint is given). Returns { index, dist }.
   */
  nearest(x, y, hint) {
    const n = this.count;
    let best = -1;
    let bestD = Infinity;
    const consider = (i) => {
      const p = this.points[wrap(i, n)];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) {
        bestD = d;
        best = wrap(i, n);
      }
    };
    if (hint === undefined || hint === null) {
      for (let i = 0; i < n; i += 1) consider(i);
    } else {
      const window = 48;
      for (let k = -window; k <= window; k += 1) consider(hint + k);
      // If the window found nothing close, the kart teleported: full scan.
      if (bestD > TRACK.halfWidth * TRACK.halfWidth * 4) {
        for (let i = 0; i < n; i += 1) consider(i);
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Shortcut info for `pos`: distance to the chord and projection fraction. */
  shortcutInfo(x, y) {
    return Track.segmentInfo(x, y, this.shortcutP0[0], this.shortcutP0[1], this.shortcutP1[0], this.shortcutP1[1]);
  }

  /**
   * Where a kart at `pos` sits on the race: the continuous sample index that
   * advances as it drives (the shortcut chord interpolates between its ends),
   * and whether it is on drivable surface.
   */
  locate(x, y, hintIndex) {
    const near = this.nearest(x, y, hintIndex);
    const cut = this.shortcutInfo(x, y);
    const onDirt = cut.dist <= TRACK.shortcutHalfWidth;
    if (onDirt && near.dist > TRACK.halfWidth * 0.55) {
      // On the chord, away from the main loop: progress interpolates along it.
      const progress = this.shortcutA + cut.t * (this.shortcutB - this.shortcutA);
      return { progress, dist: cut.dist, onTrack: true, onDirt: true };
    }
    return { progress: near.index, dist: near.dist, onTrack: near.dist <= TRACK.halfWidth, onDirt: false };
  }

  /** Curvature ahead of `index`: mean absolute heading change over the next samples. */
  curvatureAhead(index, samples) {
    const h0 = this.headingAt(index);
    const h1 = this.headingAt(index + samples);
    let d = h1 - h0;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return Math.abs(d);
  }
}
