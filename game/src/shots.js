// Sunset Sprint GP — screenshot scenes behind ?shot=grid|race|items|finish.
// Each scene plays the real rules forward from a fresh race with the autopilot
// driving the player's kart, so the frame is what a short real game looks
// like and the same seed always gives the same frame.

import { PHASE_RACE, PHASE_FINISH } from './race.js';

const STEP = 1 / 60;
/** Drive the autopilot for `seconds`, or until `stop` says to stop. */
function simulate(race, seconds, stop) {
  const input = { up: false, down: false, left: false, right: false, drift: false, useItem: false, autopilot: true };
  const limit = Math.floor(seconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    if (race.phase === 'countdown') race.step(input, STEP);
    else race.step(input, STEP);
    if (stop && stop(race)) break;
  }
}

/**
 * Set `race` to the named scene and return the phase the renderer should draw.
 * Unknown names stage the starting grid.
 */
export function stageShot(name, race) {
  race.reset(20261222);
  if (name === 'grid') {
    return { phase: 'title' };
  }
  race.startCountdown();
  if (name === 'race') {
    // Mid-race, lap 1, pack still bunched, player mid-field with an item box ahead.
    simulate(race, 26);
    return { phase: PHASE_RACE };
  }
  if (name === 'items') {
    // Hold the item once picked up, and stop on the track (not the grass)
    // so the frame shows the item slot filled mid-race.
    race.autopilotHoldItem = true;
    simulate(race, 60, (r) => r.player.item !== null && r.player.onTrack && r.raceTime > 10);
    return { phase: PHASE_RACE };
  }
  if (name === 'finish') {
    // Autopilot the whole race; the player wins or lands on the podium.
    simulate(race, 400, (r) => r.phase === PHASE_FINISH);
    return { phase: PHASE_FINISH };
  }
  return { phase: 'title' };
}
