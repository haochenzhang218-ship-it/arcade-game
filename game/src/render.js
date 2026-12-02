// Everything on screen: the starfield, the pod, shards, mines, the tractor beam,
// the HUD (score on top, hull in a corner, wave number), the wave banner, and the
// title, pause and game-over screens. All art is drawn in code; no image files.

import { FIELD, FONT, LIVES, MINE, PALETTE, POD, SHARD } from './config.js';
import { makeRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function padScore(value) {
  return String(Math.max(0, Math.floor(value))).padStart(6, '0');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, offsetX: 0, offsetY: 0, width: 0, height: 0 };

  // The starfield is fixed (seed 99) so every load paints the same sky.
  const starRandom = makeRandom(99);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: range(starRandom, 0, FIELD.width),
      y: range(starRandom, 0, FIELD.height),
      size: range(starRandom, 0.8, 2.6),
      phase: range(starRandom, 0, Math.PI * 2),
    });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    canvas.width = Math.floor(view.width * dpr);
    canvas.height = Math.floor(view.height * dpr);
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
    view.scale = Math.min(view.width / FIELD.width, view.height / FIELD.height) * dpr;
    view.offsetX = (canvas.width - FIELD.width * view.scale) / 2;
    view.offsetY = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const x = (clientX - rect.left) * dpr;
    const y = (clientY - rect.top) * dpr;
    return {
      x: (x - view.offsetX) / view.scale,
      y: (y - view.offsetY) / view.scale,
    };
  }

  window.addEventListener('resize', resize);
  resize();

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, '#0a1030');
    gradient.addColorStop(0.6, PALETTE.backdrop);
    gradient.addColorStop(1, '#0b0620');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Two slow nebula blobs, painted once per frame from radial gradients.
    const nebula = (x, y, radius, color) => {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    nebula(240, 150, 420, 'rgba(38, 64, 160, 0.35)');
    nebula(1060, 560, 460, 'rgba(92, 32, 110, 0.32)');

    for (const star of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.6 + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShard(shard, time) {
    const pulse = 1 + 0.12 * Math.sin(time * 4 + shard.phase);
    const size = SHARD.radius * pulse;
    ctx.save();
    ctx.translate(shard.x, shard.y);
    ctx.rotate(shard.phase * 0.6);
    ctx.shadowColor = PALETTE.shard;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.72, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.shardCore;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.45);
    ctx.lineTo(size * 0.32, 0);
    ctx.lineTo(0, size * 0.45);
    ctx.lineTo(-size * 0.32, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMine(mine) {
    const glow = 1 + 0.18 * Math.sin(mine.pulse);
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.shadowColor = PALETTE.mine;
    ctx.shadowBlur = 16 * glow;
    ctx.fillStyle = PALETTE.mine;
    // Eight spikes around a dark core: the nearest threat reads at a glance.
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2 + mine.pulse * 0.2;
      const tipX = Math.cos(angle) * (MINE.radius + 9);
      const tipY = Math.sin(angle) * (MINE.radius + 9);
      const baseAngle = angle + Math.PI / 8;
      const baseX = Math.cos(baseAngle) * (MINE.radius - 2);
      const baseY = Math.sin(baseAngle) * (MINE.radius - 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(baseX, baseY);
      ctx.closePath();
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.mineCore;
    ctx.beginPath();
    ctx.arc(0, 0, MINE.radius - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.mine;
    ctx.beginPath();
    ctx.arc(-4, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(5, 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPod(pod, beamHeld, time) {
    const angle = Math.hypot(pod.vx, pod.vy) > 40 ? Math.atan2(pod.vy, pod.vx) : -Math.PI / 2;
    const blink = pod.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(pod.x, pod.y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Engine flame, flickering with time.
    const flame = 10 + 5 * Math.sin(time * 34);
    ctx.fillStyle = '#ff9d45';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
    // Hull: a sleek salvage arrow in bright cyan.
    ctx.shadowColor = PALETTE.pod;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.pod;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.podCore;
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBeam(pod, shards, beamHeld, time) {
    if (!beamHeld) return;
    const pulse = 0.10 + 0.05 * Math.sin(time * 8);
    ctx.save();
    ctx.strokeStyle = `rgba(143, 245, 255, ${pulse + 0.12})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pod.x, pod.y, POD.beamRange, 0, Math.PI * 2);
    ctx.stroke();
    // A bright tether to every shard the beam is dragging in.
    ctx.strokeStyle = 'rgba(143, 245, 255, 0.75)';
    ctx.lineWidth = 2;
    for (const shard of shards) {
      if (!shard.active) continue;
      const dist = Math.hypot(shard.x - pod.x, shard.y - pod.y);
      if (dist < POD.beamRange) {
        ctx.beginPath();
        ctx.moveTo(pod.x, pod.y);
        ctx.lineTo(shard.x, shard.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.text !== null) {
        ctx.font = `bold ${p.size}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawHullIcon(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = filled ? PALETTE.pod : 'rgba(87, 230, 255, 0.18)';
    ctx.strokeStyle = PALETTE.pod;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.8, size);
    ctx.lineTo(0, size * 0.45);
    ctx.lineTo(-size * 0.8, size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state) {
    ctx.textBaseline = 'alphabetic';
    // Top bar: wave on the left, score in the middle, hull and best on the right.
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`WAVE ${state.wave}`, 28, 44);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`SHARDS ${state.collected}/${state.quota}`, 28, 72);

    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`SCORE ${padScore(state.score)}`, FIELD.width / 2, 46);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('STARLIGHT SALVAGE', FIELD.width / 2, 72);

    ctx.textAlign = 'right';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`BEST ${padScore(state.best)}`, FIELD.width - 28, 44);
    for (let i = 0; i < LIVES; i += 1) {
      drawHullIcon(FIELD.width - 40 - i * 34, 62, 10, i < state.lives);
    }
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('HULL', FIELD.width - 28, 96);

    ctx.textAlign = 'center';
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(154, 165, 200, 0.85)';
    ctx.fillText('HOLD SPACE / CLICK — TRACTOR BEAM   ·   P PAUSE   ·   M MUTE', FIELD.width / 2, FIELD.height - 16);
  }

  function drawBanner(banner) {
    if (!banner) return;
    const alpha = Math.min(1, banner.t / 0.5, (WAVE_BANNER_TOTAL - banner.t) / 0.25 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.pod;
    ctx.shadowBlur = 24;
    ctx.fillText(banner.text, FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.shadowBlur = 0;
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(banner.sub, FIELD.width / 2, FIELD.height / 2 + 30);
    ctx.restore();
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.shard;
    ctx.shadowBlur = 28;
    ctx.fillText('STARLIGHT', FIELD.width / 2, 218);
    ctx.fillText('SALVAGE', FIELD.width / 2, 296);
    ctx.shadowBlur = 0;
    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = PALETTE.shard;
    ctx.fillText('Salvage the starlight. Dodge the void mines.', FIELD.width / 2, 344);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('ARROWS / WASD / MOUSE — FLY THE POD', FIELD.width / 2, 408);
    ctx.fillText('HOLD SPACE / CLICK — TRACTOR BEAM: PULLS SHARDS IN… AND MINES TOO', FIELD.width / 2, 440);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('GRAZE A MINE FOR +25 — BUT ONE TOUCH COSTS A HULL', FIELD.width / 2, 472);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.pod;
    ctx.fillText('PRESS ENTER OR CLICK TO START', FIELD.width / 2, 540);
    if (state.best > 0) {
      ctx.font = `20px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`BEST ${padScore(state.best)}`, FIELD.width / 2, 580);
    }
  }

  function drawGameOver(state, isNewBest) {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 68px ${FONT}`;
    ctx.fillStyle = PALETTE.danger;
    ctx.shadowColor = PALETTE.mine;
    ctx.shadowBlur = 26;
    ctx.fillText('RUN OVER', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`FINAL SCORE ${padScore(state.score)}`, FIELD.width / 2, 330);
    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = isNewBest ? PALETTE.shard : PALETTE.muted;
    ctx.fillText(isNewBest ? 'NEW BEST!' : `BEST ${padScore(state.best)}`, FIELD.width / 2, 380);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`YOU REACHED WAVE ${state.wave}`, FIELD.width / 2, 420);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.pod;
    ctx.fillText('PRESS R OR CLICK TO SALVAGE AGAIN', FIELD.width / 2, 496);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7, 11, 29, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('PRESS P TO KEEP FLYING', FIELD.width / 2, FIELD.height / 2 + 44);
  }

  /** Draw one frame. `screen` is title, play or over; `paused` adds the pause veil. */
  function draw(state, screen, beamHeld, time, isNewBest, paused) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? Math.sin(time * 91) * 7 * state.shake : 0;
    const shakeY = state.shake > 0 ? Math.cos(time * 113) * 7 * state.shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.offsetX + shakeX * view.scale, view.offsetY + shakeY * view.scale);
    drawBackground(time);
    for (const shard of state.shards) drawShard(shard, time);
    for (const mine of state.mines) drawMine(mine);
    drawBeam(state.pod, state.shards, beamHeld && screen === SCREEN_PLAY, time);
    drawPod(state.pod, beamHeld, time);
    drawParticles(state.particles);
    if (screen === SCREEN_PLAY) {
      drawHud(state);
      drawBanner(state.banner);
      if (paused) drawPaused();
    } else if (screen === SCREEN_TITLE) {
      drawHud(state);
      drawTitle(state);
    } else if (screen === SCREEN_OVER) {
      drawHud(state);
      drawGameOver(state, isNewBest);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, toLogical, resize };
}

// Kept beside the banner draw: the banner's total lifetime, for its fade-in.
const WAVE_BANNER_TOTAL = 1.7;
