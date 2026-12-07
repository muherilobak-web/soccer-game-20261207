# Senja Derby — 5-a-side Sunset Soccer

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/muherilobak-web/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/muherilobak-web/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 5v5 village-pitch soccer game played at sunset, just as the floodlights
come on and the sky turns from orange to deep blue. Senja United (sunset
orange) host Rimba Rovers (dark forest green) in a friendly that feels like
a final: two 90-second halves, three minutes on the clock, most goals win.

## How to play

You control one player, marked with a bright ring and an arrow. Control
passes automatically to the teammate closest to the ball when possession
changes, or switch manually.

- **Move:** Arrow keys or WASD
- **Pass:** X — passes to the teammate most in line with your facing
  direction
- **Shoot:** C — shoots at the opponent's goal; the goalkeeper dives
- **Sprint:** Shift — faster, but drains the stamina bar under your player;
  empty stamina means you slow down until it recovers
- **Switch player:** Space — control the teammate nearest the ball
- **Mouse:** click the pitch to pass toward that spot; click a teammate to
  control them
- **Pause:** P — **Restart:** R — **Mute:** M

The opponents press the ball carrier, close passing lanes, and tackle;
their goalkeeper guards the angles, comes out when the ball gets close, and
dives at shots. The ball rolls with friction, bounces off the posts, and
going out of play produces a throw-in, a corner, or a goal kick. Goals
trigger a celebration: the net shakes, the crowd jumps, confetti falls, and
the scoreboard flashes. At full time the whistle blows and the final screen
shows the score, the winner, and a play-again button.

## Run locally

```sh
node serve.ts          # serves the game at http://localhost:8901/
```

Then open http://localhost:8901/ in Chrome. No build step, no external
libraries, no network requests: every picture is drawn in code on canvas
and every sound is synthesized with the Web Audio API.

## Build the submission bundle

```sh
MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

`main.ts` clears the output folder, copies `game/` and `screenshots/`
into it, calls the vendor `buildDossier` helper, and writes
`dossier.json`. All output files are written with mode 0644.

## Screenshots

The four screenshots are real renders of the game code, taken from
deterministic posed scenes (`?shot=kickoff|buildup|shot|final` in
`shots.json`). Each pose uses the same renderer and match state machine
as the live game.

## Bounty

Built for the make.fun bounty **"Make the best soccer game"**:
https://make.fun/bounty/best-soccer-game-20261207-1600
