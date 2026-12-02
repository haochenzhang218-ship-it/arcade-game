// The screenshot scenes behind ?shot=cover|play|wave|gameover. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by an autopilot
// (chase the nearest shard, shy away from mines, fire the beam only when no mine
// is close), so the frame is what a real game looks like and the same seed always
// gives the same frame. The reckless pilot for the game-over scene chases shards
// and holds the beam down, so it is caught out once the mines speed up.

import { FIELD, POD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = 1 / 30;

/** Steer toward the nearest shard, pushed away from close mines. */
function steer(world, reckless) {
  const state = world.state;
  const pod = state.pod;
  let shard = null;
  let shardDist = Infinity;
  for (const item of state.shards) {
    if (!item.active) continue;
    const dist = Math.hypot(item.x - pod.x, item.y - pod.y);
    if (dist < shardDist) {
      shardDist = dist;
      shard = item;
    }
  }
  let dx = 0;
  let dy = 0;
  if (shard !== null) {
    dx = (shard.x - pod.x) / Math.max(1, shardDist);
    dy = (shard.y - pod.y) / Math.max(1, shardDist);
  } else {
    dx = (FIELD.width / 2 - pod.x) / FIELD.width;
    dy = (FIELD.height / 2 - pod.y) / FIELD.height;
  }
  let beam = false;
  if (!reckless) {
    for (const mine of state.mines) {
      if (!mine.active) continue;
      const dist = Math.hypot(mine.x - pod.x, mine.y - pod.y);
      if (dist < 170) {
        const push = ((170 - dist) / 170) * 2.4;
        dx += ((pod.x - mine.x) / Math.max(1, dist)) * push;
        dy += ((pod.y - mine.y) / Math.max(1, dist)) * push;
      }
    }
    const nearShard = shard !== null && shardDist < POD.beamRange - 20;
    let mineClose = false;
    for (const mine of state.mines) {
      if (!mine.active) continue;
      if (Math.hypot(mine.x - pod.x, mine.y - pod.y) < 150) {
        mineClose = true;
        break;
      }
    }
    beam = nearShard && !mineClose;
  } else {
    beam = true;
  }
  const length = Math.hypot(dx, dy);
  if (length > 1) {
    dx /= length;
    dy /= length;
  }
  return { x: dx, y: dy, beam };
}

/** Run the world forward for `seconds` with the autopilot; returns its last beam state. */
function runFor(world, seconds, reckless) {
  const steps = Math.floor(seconds / STEP);
  let beam = false;
  for (let i = 0; i < steps; i += 1) {
    const move = steer(world, reckless);
    beam = move.beam;
    if (world.step(STEP, move.x, move.y, move.beam) & EVENT_OVER) break;
  }
  return beam;
}

/**
 * Step until the wave banner has faded (a frame frozen mid-banner hides the
 * action behind it), at most 3 seconds; returns the last beam state.
 */
function settleBanner(world) {
  let beam = false;
  for (let i = 0; i < 3 / STEP && world.state.banner !== null; i += 1) {
    const move = steer(world, false);
    beam = move.beam;
    if (world.step(STEP, move.x, move.y, move.beam) & EVENT_OVER) break;
  }
  return beam;
}

/**
 * Step until the autopilot has the tractor beam on (a shard close, no mine
 * close), at most 2 seconds, so the frozen frame shows the beam at work.
 */
function waitBeam(world) {
  let beam = false;
  for (let i = 0; i < 2 / STEP; i += 1) {
    const move = steer(world, false);
    beam = move.beam;
    if (beam) break;
    if (world.step(STEP, move.x, move.y, move.beam) & EVENT_OVER) break;
  }
  return beam;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name stages the cover.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'gameover') {
    // The reckless pilot dies once the mines speed up; that is the scene.
    let beam = true;
    for (let i = 0; i < 120 / STEP; i += 1) {
      const move = steer(world, true);
      beam = move.beam;
      if (world.step(STEP, move.x, move.y, move.beam) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score, beam };
  }
  if (name === 'wave') {
    // Play well until wave 4, then hold the frame in the thick of it.
    let beam = false;
    for (let i = 0; i < 150 / STEP; i += 1) {
      const move = steer(world, false);
      beam = move.beam;
      world.step(STEP, move.x, move.y, move.beam);
      if (world.state.wave >= 4) break;
      if (world.state.over) break;
    }
    runFor(world, 3, false);
    beam = settleBanner(world);
    beam = waitBeam(world) || beam;
    return { screen: SCREEN_PLAY, best: world.state.score, beam };
  }
  if (name === 'play') {
    runFor(world, 26, false);
    settleBanner(world);
    const beam = waitBeam(world);
    return { screen: SCREEN_PLAY, best: world.state.score, beam };
  }
  runFor(world, 14, false);
  settleBanner(world);
  const beam = waitBeam(world);
  return { screen: SCREEN_PLAY, best: world.state.score, beam };
}

export { SAMPLE };
