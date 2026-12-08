# ember-strikers-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nothingwin/ember-strikers-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nothingwin/ember-strikers-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

EMBER STRIKERS — 5v5 street soccer under the floodlights: passing, pressing, shooting, stamina, penalties. A complete soccer game in static files: striped pitch, two goals with nets, two numbered teams, ball physics with rising shots and swerve, a scoreboard and a running 90-minute clock, a match that ends at full-time (level games go to a penalty shootout), synth crowd and whistle audio, and three difficulties. No network requests, no downloaded assets — every pixel and sound is drawn or synthesised by the game's own code.

The matchday package around the game: a live attract match plays itself behind the menu; a broadcast commentary ticker calls goals, saves, fouls and near-misses; every goal gets a slow-motion instant replay in a letterbox frame; rain is a playable weather choice (the ball skids on a wet pitch); the half-time team talk lets you pick the second-half shape; and CUP RUN strings two matches into a ladder — a PRO semi-final, then a LEGEND final for the trophy, lifted on the full-time screen. Four match modes (FULL 90', BLITZ 30', GOLDEN GOAL, CUP RUN), set pieces (corners, throw-ins, goal kicks, free kicks after fouls), a lineup card and camera push-in over the opening kickoff, a live match-stats panel (T: shots, pass accuracy, corners, fouls, possession), and a full-time screen with the scorers and their minutes.

## Run it

```sh
node serve.ts
```

Then open http://127.0.0.1:8080 — WASD moves the circled player, SPACE passes, X shoots, SHIFT sprints, Q/E switches player, T opens the live stats panel, P pauses. On the menu: 1–3 difficulty, 4–7 match mode, 8–9 weather. At half-time: 1–3 picks the team-talk tactic.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nothingwin&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
