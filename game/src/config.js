// Sunset Sprint GP — configuration: every tunable number of the game in one place.
// No imports: every other module reads these constants.

export const VIEW = { width: 1280, height: 720 };

export const RACE = {
  laps: 3,
  karts: 8,
  countdownSeconds: 3,
};

// Arcade physics, in world units (pixels) and seconds.
export const PHYSICS = {
  accel: 520,
  brake: 700,
  reverseMax: 220,
  maxSpeed: 640,
  boostMaxSpeed: 960,
  boostAccel: 820,
  offTrackMaxSpeed: 270,
  offTrackAccel: 240,
  grip: 8.0,
  driftGrip: 2.1,
  steerRate: 2.9,
  spinSeconds: 1.0,
  boostSeconds: 2.0,
  miniBoostSeconds: 0.9,
  kartRadius: 26,
};

// The track is a closed Catmull-Rom loop through these control points.
// The bottom straight is the start/finish straight; the big right-hand loop
// and the twin hairpins reward cutting the inside line.
export const TRACK_POINTS = [
  [0, 0], [1050, -90], [1920, 60], [2370, 495], [2205, 1170],
  [2520, 1680], [1935, 2040], [1050, 1860], [495, 2130],
  [-180, 1740], [-345, 1050], [-255, 390],
];
export const TRACK = {
  samplesPerSegment: 60,
  halfWidth: 100,
  // Dirt cut-through across the infield: shorter than the loop, slower grip.
  // Its ends sit on the spline at these sample fractions of the loop.
  shortcutStartFrac: 0.30,
  shortcutEndFrac: 0.62,
  shortcutHalfWidth: 58,
};

// Item boxes sit at these fractions around the loop, alternating sides.
export const ITEM_BOX_FRACS = [0.06, 0.17, 0.28, 0.40, 0.52, 0.64, 0.76, 0.88];
export const ITEM_BOX_RESPAWN_SECONDS = 4;

// Eight original drivers. The player is always slot 0 (ALVI, red).
export const DRIVERS = [
  { name: 'ALVI', color: '#e63946', dark: '#8f1d27', number: 7 },
  { name: 'MIRA', color: '#2ec4b6', dark: '#14706a', number: 12 },
  { name: 'BEX', color: '#ffb703', dark: '#9a6d00', number: 23 },
  { name: 'KODA', color: '#4361ee', dark: '#1f2f8a', number: 4 },
  { name: 'PIP', color: '#9b5de5', dark: '#5a2d94', number: 31 },
  { name: 'JUNO', color: '#fb8500', dark: '#964e00', number: 88 },
  { name: 'SABLE', color: '#80b918', dark: '#4a6b0a', number: 55 },
  { name: 'NOVA', color: '#ff70a6', dark: '#a83a68', number: 19 },
];

export const ITEM_KINDS = ['boost', 'oil', 'zap', 'shield'];
export const ITEM_LABELS = {
  boost: 'ROCKET BOOST',
  oil: 'OIL SLICK',
  zap: 'ZAP BOLT',
  shield: 'SHIELD',
};
export const ITEM_COLORS = {
  boost: '#ff9f1c',
  oil: '#3a2e39',
  zap: '#4cc9f0',
  shield: '#80ed99',
};
