# Starlight Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/haochenzhang218-ship-it/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/haochenzhang218-ship-it/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original arcade game for make.fun's "Make the best arcade game" bounty.

Pilot a salvage pod through a drifting field of starlight. Collect shards for
points, graze void mines for a bonus — but one touch costs a hull, and your
tractor beam pulls mines toward you just as fast as it pulls shards in. Clear
each wave's shard quota to advance; the mines get faster and more frequent
every wave. Three hulls. How deep can you go?

## Controls

- **Arrows / WASD / mouse** — fly the pod
- **Hold Space or mouse button** — tractor beam (pulls shards in fast, mines in slowly)
- **P** — pause, **M** — mute, **R** — restart after a run ends, **Enter / click** — start

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests: plain
JavaScript and canvas 2D, all art drawn in code, all sound synthesised with
WebAudio.

## Screenshots

The game stages its own screenshot scenes with `?shot=cover|play|wave|gameover`
(see `shots.json`); each one plays the real rules forward with a seeded
autopilot, so the same seed always gives the same frame.

## License

MIT. See LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ezvq5wgd&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
