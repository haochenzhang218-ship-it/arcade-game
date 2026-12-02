// The simulation: a salvage pod, drifting starlight shards, void mines, waves.
// Pure fixed-step logic — no drawing, no sound, no input — so the screenshot
// autopilot can run it forward as fast as it likes.

import { FIELD, LIVES, MINE, POD, SHARD, STEP, WAVE } from './config.js';
import { makeRandom, pick, range } from './random.js';

export const EVENT_COLLECT = 1;
export const EVENT_GRAZE = 2;
export const EVENT_HIT = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;

function quotaFor(wave) {
  return WAVE.quotaBase + WAVE.quotaPerWave * wave;
}

function mineIntervalFor(wave) {
  return Math.max(MINE.minInterval, MINE.baseInterval * Math.pow(MINE.intervalScale, wave - 1));
}

function mineSpeedFor(wave, random) {
  return MINE.baseSpeed + MINE.speedPerWave * (wave - 1) + range(random, -MINE.speedJitter, MINE.speedJitter);
}

export function createWorld(seed) {
  const random = makeRandom(seed);
  const state = {
    pod: { x: FIELD.width / 2, y: FIELD.height - 120, vx: 0, vy: 0, invuln: 0 },
    shards: [],
    mines: [],
    particles: [],
    score: 0,
    lives: LIVES,
    wave: 1,
    collected: 0,
    quota: quotaFor(1),
    best: 0,
    time: 0,
    banner: null,
    shake: 0,
    shardTimer: 0.4,
    mineTimer: 1.2,
    over: false,
  };

  function spawnShard() {
    const fromTop = random() < 0.7;
    const shard = {
      x: fromTop ? range(random, 30, FIELD.width - 30) : pick(random, [-20, FIELD.width + 20]),
      y: fromTop ? -20 : range(random, 60, FIELD.height - 120),
      vx: fromTop ? range(random, -18, 18) : pick(random, [1, -1]) * range(random, 24, 60),
      vy: SHARD.drift + range(random, -SHARD.driftJitter, SHARD.driftJitter),
      spin: range(random, -2.4, 2.4),
      phase: range(random, 0, Math.PI * 2),
      active: true,
    };
    if (!fromTop) shard.vy = range(random, 6, 30);
    state.shards.push(shard);
  }

  function spawnMine() {
    const edge = Math.floor(random() * 4);
    const mine = { x: 0, y: 0, vx: 0, vy: 0, pulse: range(random, 0, Math.PI * 2), grazed: false, active: true };
    if (edge === 0) {
      mine.x = range(random, 30, FIELD.width - 30);
      mine.y = -24;
    } else if (edge === 1) {
      mine.x = range(random, 30, FIELD.width - 30);
      mine.y = FIELD.height + 24;
    } else if (edge === 2) {
      mine.x = -24;
      mine.y = range(random, 60, FIELD.height - 60);
    } else {
      mine.x = FIELD.width + 24;
      mine.y = range(random, 60, FIELD.height - 60);
    }
    const targetX = range(random, FIELD.width * 0.2, FIELD.width * 0.8);
    const targetY = range(random, FIELD.height * 0.2, FIELD.height * 0.8);
    const angle = Math.atan2(targetY - mine.y, targetX - mine.x);
    const speed = mineSpeedFor(state.wave, random);
    mine.vx = Math.cos(angle) * speed;
    mine.vy = Math.sin(angle) * speed;
    state.mines.push(mine);
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = range(random, 0, Math.PI * 2);
      const power = range(random, speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: range(random, 0.3, 0.6),
        maxLife: 0.6,
        text: null,
        color,
        size: range(random, 2, 4),
      });
    }
  }

  function floatText(x, y, text, color) {
    state.particles.push({ x, y, vx: 0, vy: -46, life: 0.9, maxLife: 0.9, text, color, size: 15 });
  }

  function startWave() {
    state.quota = quotaFor(state.wave);
    state.collected = 0;
    state.banner = {
      text: `WAVE ${state.wave}`,
      sub: `Collect ${state.quota} shards — the beam pulls mines too`,
      t: WAVE.bannerSeconds,
    };
    for (let i = 0; i < 3; i += 1) spawnShard();
  }

  function reset() {
    state.pod.x = FIELD.width / 2;
    state.pod.y = FIELD.height - 120;
    state.pod.vx = 0;
    state.pod.vy = 0;
    state.pod.invuln = 0;
    state.shards = [];
    state.mines = [];
    state.particles = [];
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.time = 0;
    state.shake = 0;
    state.shardTimer = 0.4;
    state.mineTimer = 1.2;
    state.over = false;
    startWave();
  }

  /** Advance the world one fixed step. Returns a bitmask of what happened. */
  function step(dt, steerX, steerY, beamHeld) {
    let events = 0;
    const pod = state.pod;
    state.time += dt;
    if (state.banner !== null) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    if (state.shake > 0) state.shake -= dt;
    if (pod.invuln > 0) pod.invuln -= dt;

    // The pod accelerates toward the steering and drags to a stop without it.
    pod.vx += steerX * POD.accel * dt;
    pod.vy += steerY * POD.accel * dt;
    const drag = Math.max(0, 1 - POD.drag * dt);
    pod.vx *= drag;
    pod.vy *= drag;
    const speed = Math.hypot(pod.vx, pod.vy);
    if (speed > POD.maxSpeed) {
      pod.vx = (pod.vx / speed) * POD.maxSpeed;
      pod.vy = (pod.vy / speed) * POD.maxSpeed;
    }
    pod.x = Math.min(FIELD.width - POD.radius, Math.max(POD.radius, pod.x + pod.vx * dt));
    pod.y = Math.min(FIELD.height - POD.radius, Math.max(POD.radius, pod.y + pod.vy * dt));

    // The tractor beam pulls shards in fast and mines in slowly: the risk.
    if (beamHeld) {
      for (const shard of state.shards) {
        if (!shard.active) continue;
        const dx = pod.x - shard.x;
        const dy = pod.y - shard.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && dist < POD.beamRange) {
          const pull = POD.beamShardPull * (1 - dist / (POD.beamRange * 1.6)) * dt;
          shard.vx += (dx / dist) * pull;
          shard.vy += (dy / dist) * pull;
        }
      }
      for (const mine of state.mines) {
        if (!mine.active) continue;
        const dx = pod.x - mine.x;
        const dy = pod.y - mine.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && dist < POD.beamRange) {
          const pull = POD.beamMinePull * (1 - dist / (POD.beamRange * 1.6)) * dt;
          mine.vx += (dx / dist) * pull;
          mine.vy += (dy / dist) * pull;
        }
      }
    }

    for (const shard of state.shards) {
      if (!shard.active) continue;
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      shard.phase += shard.spin * dt;
      if (shard.y > FIELD.height + 30 || shard.x < -40 || shard.x > FIELD.width + 40) shard.active = false;
    }
    for (const mine of state.mines) {
      if (!mine.active) continue;
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      mine.pulse += dt * 3;
      if (mine.y > FIELD.height + 40 || mine.y < -40 || mine.x < -40 || mine.x > FIELD.width + 40) mine.active = false;
    }

    // Collecting shards, grazing mines, hitting mines.
    for (const shard of state.shards) {
      if (!shard.active) continue;
      const dist = Math.hypot(shard.x - pod.x, shard.y - pod.y);
      if (dist < POD.radius + SHARD.radius) {
        shard.active = false;
        state.score += SHARD.points;
        state.collected += 1;
        burst(shard.x, shard.y, '#ffd94d', 8, 140);
        floatText(shard.x, shard.y - 14, `+${SHARD.points}`, '#ffd94d');
        events |= EVENT_COLLECT;
        if (state.collected >= state.quota) {
          const bonus = WAVE.clearBonusPerWave * state.wave;
          state.score += bonus;
          state.wave += 1;
          events |= EVENT_WAVE;
          startWave();
        }
      }
    }
    for (const mine of state.mines) {
      if (!mine.active) continue;
      const dist = Math.hypot(mine.x - pod.x, mine.y - pod.y);
      const hitDist = POD.radius + MINE.radius - 3;
      if (dist < hitDist) {
        if (pod.invuln > 0) continue;
        mine.active = false;
        state.lives -= 1;
        pod.invuln = POD.invulnerable;
        state.shake = 0.35;
        burst(mine.x, mine.y, '#ff4d6d', 18, 260);
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          state.over = true;
          events |= EVENT_OVER;
        }
      } else if (!mine.grazed && dist < hitDist + MINE.grazeBand) {
        mine.grazed = true;
        state.score += MINE.grazePoints;
        floatText(pod.x, pod.y - 30, `+${MINE.grazePoints} GRAZE`, '#8ff5ff');
        events |= EVENT_GRAZE;
      }
    }

    state.shards = state.shards.filter((s) => s.active);
    state.mines = state.mines.filter((m) => m.active);

    // Spawning keeps the field busy; mines get faster and more frequent each wave.
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      state.shardTimer = SHARD.spawnInterval * range(random, 0.75, 1.25);
      if (state.shards.length < SHARD.maxAlive) spawnShard();
    }
    state.mineTimer -= dt;
    if (state.mineTimer <= 0) {
      state.mineTimer = mineIntervalFor(state.wave) * range(random, 0.8, 1.2);
      if (state.mines.length < MINE.maxAlive) spawnMine();
    }

    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    return events;
  }

  reset();
  return { state, reset, step };
}

export { STEP };
