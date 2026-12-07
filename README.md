# Backyard Cup — 5v5 Street Soccer

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Backyard Cup](https://img.shields.io/badge/game-Backyard%20Cup-green)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![5v5](https://img.shields.io/badge/players-5v5-orange)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 3-minute 5v5 street soccer game. You play the striker: pass, dribble and
shoot your way to 3 goals before the clock runs out — or win it in golden
goal overtime. No libraries, no assets: plain ES modules on one canvas, with
WebAudio-synthesised sound.

## Play

Serve it locally with `node serve.ts`, then open http://localhost:8080.

- **WASD / arrows** — move (hold **Shift** to sprint, drains stamina)
- **Mouse** — aim
- **Left click / Space** — pass to the marked teammate (yellow triangle)
- **Right click (hold)** — shoot; hold longer for more power
- **X** — tackle (a missed tackle staggers you for 0.8s)
- **Tab** — switch to another outfield player
- **P** — pause · **R** — restart · **M** — mute

First to 3 goals wins. Level at full time? Golden goal — next goal wins.

## Structure

- `game/index.html` — canvas + loader
- `game/src/config.js` — every tuning number
- `game/src/random.js` — seeded RNG (`?seed=`)
- `game/src/input.js` — keyboard + mouse
- `game/src/pitch.js` — field geometry, goals, walls
- `game/src/team.js` — formation + teammate/opponent AI
- `game/src/ball.js` — ball physics, pass, shoot
- `game/src/player.js` — movement, dribble, tackle, stamina
- `game/src/keeper.js` — keeper positioning + diving saves
- `game/src/score.js` — score, clock, golden goal
- `game/src/audio.js` — WebAudio sound effects (no files)
- `game/src/render.js` — pitch, players, crowd, HUD
- `game/src/shots.js` — `?shot=` screenshot scenes
- `game/src/main.js` — game loop + state machine
