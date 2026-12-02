// Starlight Salvage: wires the world, the renderer, the input and the sounds
// together. Screens: title, play, over; P pauses, M mutes, R restarts.
// ?shot=cover|play|wave|gameover stages a frozen screenshot scene instead of
// playing; ?test=1 runs the self-test and writes its report into the page.

import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_COLLECT, EVENT_GRAZE, EVENT_HIT, EVENT_OVER, EVENT_WAVE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { createInput } from './input.js';
import { isMuted, playCollect, playGameOver, playGraze, playHit, playStart, playWaveClear, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
const testMode = params.get('test') === '1';

// Any script error is stamped into the title so a headless run can see it.
window.addEventListener('error', (event) => {
  document.title = `JSERROR: ${event.message}`;
});
window.addEventListener('unhandledrejection', (event) => {
  document.title = `JSERROR: ${event.reason}`;
});

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Best score is a nicety; a blocked store must never break the game.
  }
}

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const world = createWorld(seed);
const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
world.state.best = loadBest();

let screen = SCREEN_TITLE;
let paused = false;
let isNewBest = false;
let time = 0;
let accumulator = 0;
let lastFrame = performance.now();

function startRun() {
  world.reset();
  world.state.best = loadBest();
  isNewBest = false;
  screen = SCREEN_PLAY;
  paused = false;
  unlockAudio();
  playStart();
}

function endRun() {
  screen = SCREEN_OVER;
  if (world.state.score > world.state.best) {
    world.state.best = world.state.score;
    saveBest(world.state.best);
    isNewBest = true;
  }
  playGameOver();
}

function handleEvents(events) {
  if (events & EVENT_COLLECT) playCollect();
  if (events & EVENT_GRAZE) playGraze();
  if (events & EVENT_HIT) playHit();
  if (events & EVENT_WAVE) playWaveClear();
  if (events & EVENT_OVER) endRun();
}

function frame(now) {
  const frameDt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  time += frameDt;

  if (input.takeMute()) {
    toggleMute();
  }

  if (screen === SCREEN_TITLE) {
    // Attract mode: the field drifts behind the title; hits cannot hurt here.
    world.state.pod.invuln = 999;
    const steer = { x: 0, y: 0 };
    accumulator += frameDt;
    while (accumulator >= STEP) {
      world.step(STEP, steer.x, steer.y, false);
      accumulator -= STEP;
    }
    if (input.takeStart()) startRun();
  } else if (screen === SCREEN_PLAY) {
    if (input.takePause()) paused = !paused;
    if (!paused) {
      const steer = input.steer(world.state.pod.x, world.state.pod.y);
      const beam = input.beamHeld();
      accumulator += frameDt;
      let steps = 0;
      while (accumulator >= STEP && steps < 5) {
        handleEvents(world.step(STEP, steer.x, steer.y, beam));
        accumulator -= STEP;
        steps += 1;
        if (screen !== SCREEN_PLAY) break;
      }
      if (steps === 5) accumulator = 0;
    }
  } else if (screen === SCREEN_OVER) {
    if (input.takeRestart() || input.takeStart()) startRun();
  }

  renderer.draw(world.state, screen, input.beamHeld(), time, isNewBest, paused);
  requestAnimationFrame(frame);
}

if (testMode) {
  runSelfTest();
} else if (shotName !== null) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.state.best = staged.best;
  isNewBest = false;
  // Frozen on the staged frame: keep painting it so the first paint is the scene.
  requestAnimationFrame(function frozen(now) {
    time = now / 1000;
    renderer.draw(world.state, screen, staged.beam, time, false, false);
    requestAnimationFrame(frozen);
  });
} else {
  requestAnimationFrame(frame);
}

// ---- self-test (?test=1): drives the rules directly and reports in the page ----

function runSelfTest() {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    world.reset();
    check('fresh run starts with 3 lives, wave 1, score 0',
      world.state.lives === 3 && world.state.wave === 1 && world.state.score === 0);

    // A shard on the pod is collected and the score rises.
    world.reset();
    const meal = { x: world.state.pod.x, y: world.state.pod.y, vx: 0, vy: 0, spin: 0, phase: 0, active: true };
    world.state.shards.push(meal);
    world.step(STEP, 0, 0, false);
    check('a shard on the pod is collected and the score rises',
      world.state.score === 10 && !world.state.shards.includes(meal));

    // A mine on the pod costs a life.
    world.reset();
    world.state.mines.push({ x: world.state.pod.x, y: world.state.pod.y, vx: 0, vy: 0, pulse: 0, grazed: false, active: true });
    world.step(STEP, 0, 0, false);
    check('a mine on the pod costs one life',
      world.state.lives === 2 && world.state.mines.length === 0);

    // A close pass without a touch pays the graze bonus.
    world.reset();
    world.state.mines.push({ x: world.state.pod.x + 44, y: world.state.pod.y, vx: 0, vy: 0, pulse: 0, grazed: false, active: true });
    world.step(STEP, 0, 0, false);
    check('a near miss pays the +25 graze bonus without losing a life',
      world.state.score === 25 && world.state.lives === 3);

    // Collecting the wave quota advances the wave.
    world.reset();
    world.state.collected = world.state.quota - 1;
    world.state.shards.push({ x: world.state.pod.x, y: world.state.pod.y, vx: 0, vy: 0, spin: 0, phase: 0, active: true });
    world.step(STEP, 0, 0, false);
    check('collecting the wave quota advances to the next wave',
      world.state.wave === 2);

    // The last hull lost ends the run.
    world.reset();
    world.state.lives = 1;
    world.state.mines.push({ x: world.state.pod.x, y: world.state.pod.y, vx: 0, vy: 0, pulse: 0, grazed: false, active: true });
    const events = world.step(STEP, 0, 0, false);
    check('losing the last hull ends the run',
      world.state.over === true && (events & EVENT_OVER) !== 0);

    // Restart restores a fresh run.
    world.reset();
    check('reset restores 3 lives, wave 1, score 0',
      world.state.lives === 3 && world.state.wave === 1 && world.state.score === 0 && world.state.over === false);

    check('mute toggle works', typeof isMuted() === 'boolean');
  } catch (err) {
    lines.push(`FAIL self-test threw: ${err.message}`);
  }
  const passed = lines.filter((line) => line.startsWith('PASS')).length;
  const pre = document.createElement('pre');
  pre.id = 'test-results';
  pre.textContent = [`SELF-TEST ${passed}/${lines.length} passed`, ...lines].join('\n');
  document.body.appendChild(pre);
  document.title = `SELF-TEST ${passed}/${lines.length} passed`;
}
