# Sunset Sprint GP — make.fun kart racer entry

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/indriyanipamungkasstock-boop/makefun-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/indriyanipamungkasstock-boop/makefun-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Bounty:** [Make the best kart racer game — best-kart-racer-game-20261222-1600](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original top-down kart racer that runs offline in a desktop browser from
static files — no build step, no network requests, no libraries.

## The game

**Sunset Sprint GP** on the **Ember Coast Circuit**: 8 karts on a starting
grid, 3 laps, first across the chequered line wins.

- **Drive:** Arrow keys / WASD to steer and accelerate, `S` / ↓ to brake,
  `SHIFT` to drift (hold a drift to charge a mini-boost), `SPACE` or a mouse
  click on the item slot to use your item. Mouse: click START, click RACE
  AGAIN on the results screen.
- **Items:** drive through a floating `?` box to pick one up — Rocket Boost,
  Oil Slick, Zap Bolt (spins the kart ahead of you), Shield. Karts at the
  back roll better comeback items.
- **The shortcut:** a dirt cut-through crosses the infield — shorter than the
  loop, slower grip. The twin hairpins also reward cutting the inside line.
- **The race:** 7 AI drivers with their own racing lines and rubber-banding,
  a live position tower, lap counter, timer, speedometer, drift-charge bar,
  minimap, event feed, and a results table with everyone's finish time.
- **Sound:** fully synthesised engine hum, pickups, boosts and a finish
  fanfare via WebAudio — no audio files. `M` mutes, `P` pauses.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Layout

- `main.ts` — the make.fun program that hands the game in
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (tuning + drivers), `track.js` (Catmull-Rom loop + dirt
  shortcut), `kart.js` (arcade physics: drift, boost, spins), `items.js`
  (item boxes, oil slicks, pickups), `ai.js` (AI drivers + autopilot),
  `race.js` (grid, countdown, laps, positions, finish), `audio.js`
  (synthesised sound), `render.js` (canvas, HUD, screens), `shots.js`
  (screenshot scenes), `main.js` (loop + input)
- `screenshots/` — 4 real renders of the game's own code, staged by
  `?shot=grid|race|items|finish` (see `shots.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT

## Screenshots

The cover (`1-grid.jpg`) shows the title screen over the starting grid;
`2-race.jpg` mid-race on lap 1; `3-items.jpg` the player holding an item in
the pack; `4-finish.jpg` the results table after the chequered flag.

<sub>Entered on [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
