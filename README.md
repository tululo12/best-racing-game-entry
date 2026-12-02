# best-racing-game-entry

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tululo12/best-racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tululo12/best-racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**SLIPSTREAM SERENADE — Draft. Boost. Fly.** A pseudo-3D slipstream racer for the desktop browser: three laps against seven named rivals on a seeded circuit with a hairpin that rewards braking early, esses, and a blind crest. Tuck in behind a rival and the DRAFT meter charges — dashed wind ribbons stream from their tail to your nose — then spend a full meter on a 2.3-second BOOST past flat-out pace. Sit too close and turbulence shakes the car; touch a rival and contact cuts your speed; run wide and the grass scrubs it away. On the final lap the rain arrives: your grip falls, spray flies, and every rival finds more pace. Position, lap counter, speed readout, gap to the car ahead, and a chequered finish line under a gantry keep the race readable at a glance. Steering is ←/→ or A/D, ↓ brakes, Space boosts, R restarts instantly; on-screen pads cover touch play, and all sound is synthesised in the browser — no files, no network, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

To hand the game in the way the grader reads it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json
```

The game lives in `game/` as plain static files (`game/index.html` plus eleven ES modules under `game/src/`, one job each: config, seeded random, input, track, rivals, race simulation, renderer, HUD, audio, screenshot staging, boot). `main.ts` at the root copies `game/` and `screenshots/` to `/output` and writes the dossier with the vendored make.fun library in `vendor/makefun-game.ts`. Screenshots are real renders of the game's own code, staged deterministically with `?shot=cover|draft|storm|finish&seed=1` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
