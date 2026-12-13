# Abandoned Station — Zero-G Maze

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://img.shields.io/badge/rank-unranked-lightgrey)](https://github.com/h663244-gif/space-station-makefun-v13)
[![reward](https://img.shields.io/badge/reward-%24100%20pool-green)](https://github.com/h663244-gif/space-station-makefun-v13)

A 2D canvas maze inside a derelict orbital station. You are a drifter
boarding six decks, from the Docking Bay to the Escape Pod Bay. Every deck
is a seeded maze: collect every power cell to power the airlock door, then
reach the green EXIT airlock. The deck map in the side panel fills in as
you explore, and every run is timed and counted (TIME, MOVES and MAP % in
the HUD).

## Play

- **Magnetic boots (M):** magnetised, one corridor step per press.
  Boots off, one push slides across the deck until a hull wall, a closed
  airlock door, a power cell, a gravity panel or the exit.
- **Gravity panels:** cyan chevron plates. A slide that crosses one flips
  and keeps sliding the other way.
- **Power cells:** yellow battery packs. The airlock door stays shut with
  hazard stripes until every cell on the deck is held.
- **Radiation zones:** orange glowing patches. They drain suit power while
  you are in them (shown as SUIT % and radiation exposure ticks). If the
  suit reaches 0% you are pulled back to the docking bay.
- **Wrong turns cost something:** a slide can carry you far past a turn,
  radiation costs suit power, and a failed suit costs five moves.
- Decks get bigger and carry more cells, panels and radiation as you go.
  Click any corridor tile to walk there with the game's own pathfinder.

## Controls

- Arrows / WASD — move (one step, or one slide push)
- M — toggle magnetic boots
- P / Esc — pause
- R — restart the current deck
- N — sound on/off
- Space / Enter / click — start, resume, next deck
- Mouse — click HUD buttons, or click a corridor tile to walk to it

## Features

- 6 seeded, deterministic decks (same `?seed=N`, same station)
- Zero-g slide movement with gravity-flip panels
- Power-cell airlock doors, radiation suit drain, filling deck map
- Timed, counted runs with a saved best run
- Synthesised WebAudio sounds only — no audio files, no network
- Keyboard and mouse play; original art, names and sounds

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code in headless Chrome, captured with a CDP script driving a local
static server (no edits, no compositing):

1. `1-cover.jpg` — start scene, `?shot=start&seed=13013`
2. `2-slide.jpg` — mid-run slide, power cell held, radiation exposure, `?shot=slide&seed=13013`
3. `3-map.jpg` — later deck with the map mostly filled, `?shot=map&seed=13013`
4. `4-win.jpg` — deck-clear overlay, `?shot=win&seed=13013`

## Run locally

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example from this directory with the kit's server pattern on
`http://localhost:8133`. The hand-in program is `main.ts` (Node 22,
standard library only): it copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR` outside the grader) and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
