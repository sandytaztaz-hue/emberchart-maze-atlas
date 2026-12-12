# emberchart-maze-atlas

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/sandytaztaz-hue/emberchart-maze-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/sandytaztaz-hue/emberchart-maze-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

EMBERCHART is a lantern-lit maze campaign: your light charts the maze, inking every corridor it touches onto a parchment atlas that fills as you explore. Descend through 8 named depths (Mossgate Crypt to Dawnspire Crown) with 6 companions, 12 relics, 9 lantern upgrades, 5 shifting events and 18 feats. Gather each depth's Sun Keys, dodge the robed wardens, light braziers for checkpoints, and open the Dawn Gate before the bell timer runs out. Every run is timed and counted — timer, steps, keys, relics, chart percentage and score are always in the HUD. Keyboard and mouse: WASD/arrows move, Shift dashes, Space flares the lantern, clicking the floor charts a route you then walk, and the mouse aims the lantern cone. Fully offline static files, synthesised WebAudio music and effects, three save slots.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Or serve the `game/` folder with any static HTTP server and open `index.html`. The hand-in entrypoint is `main.ts`: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards
