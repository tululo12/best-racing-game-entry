# SLIPSTREAM SERENADE — Draft. Boost. Fly.

[![best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tululo12/best-racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tululo12/best-racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A pseudo-3D slipstream racer: tail a rival to charge your DRAFT meter,
then unleash BOOST to fly past. Three laps, seven named rivals, and a
rain-soaked final lap — all inside 90 seconds.

## How it plays

- **Draft:** sit in a rival's slipstream (cyan ribbon) to fill the meter.
  Too close and turbulence shakes the car and slows the charge.
- **Boost:** at 100%, press SPACE for 2.3 s at 1.42× top speed —
  warm sky, speed lines, exhaust flames.
- **Risk:** contact cuts your speed; running off-road drags you down.
- **Final lap rain:** grip drops, spray flies, and every rival speeds up 4.5%.
- **Finish:** podium P1–P3 is VICTORY; P4–P8 is FINISHED; the 90 s clock
  can still beat you.

Controls: ◀ ▶ / A D to steer, ↓ to brake, SPACE to boost, R to restart,
Enter to start. Touch buttons are drawn on screen (◀ ▶ BOOST); the gas
is automatic.

## Structure

- `game/` — the racer: 11 small modules (config, rng, input, track,
  rivals, race, render, hud, audio, shots, main), plain canvas 2D.
- `main.ts` — grader entrypoint: copies `game/` + `screenshots/` to the
  output and writes `dossier.json` with the vendored kit helper.
- `screenshots/` — four deterministic shots (`?shot=cover|draft|storm|finish&seed=1`).
- `serve.ts` — local dev server on port 8092 for screenshots and playtests.

The track is 876 seeded segments of curves and hills; rivals are seven
named AI drivers with individual skill, curve slowdowns, and mild
rubber-banding so the field stays close.

<sub>Entered on [make.fun](https://make.fun/?ref=hka9nakh&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

