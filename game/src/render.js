// Ember Orbit — everything the eye sees. Canvas 2D, drawn from the world and
// the state: the starfield, the ships, the HUD (score on top, lives in the
// corner, wave number) and the title, pause and game-over screens.

import { ARENA, COLORS, PLAYER } from './config.js';
import { MODES } from './state.js';

export function makeStars(rng, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * ARENA.width,
      y: rng() * ARENA.height,
      r: 0.6 + rng() * 1.8,
      tw: rng() * Math.PI * 2,
      speed: 0.3 + rng() * 1.2,
    });
  }
  return stars;
}

function drawBackground(ctx, stars, time) {
  const g = ctx.createRadialGradient(640, 300, 60, 640, 360, 900);
  g.addColorStop(0, COLORS.nebulaA);
  g.addColorStop(0.55, COLORS.nebulaB);
  g.addColorStop(1, COLORS.background);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let x = 80; x < ARENA.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ARENA.height); ctx.stroke();
  }
  for (let y = 80; y < ARENA.height; y += 80) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ARENA.width, y); ctx.stroke();
  }
  for (const s of stars) {
    const a = 0.35 + 0.45 * Math.abs(Math.sin(time * s.speed + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame, brighter while thrusting.
  const flame = 10 + p.thrust * 14 + Math.sin(time * 30) * 3;
  const fg = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
  fg.addColorStop(0, '#ffd166');
  fg.addColorStop(1, 'rgba(255, 93, 115, 0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-12, -5);
  ctx.lineTo(-14 - flame, 0);
  ctx.lineTo(-12, 5);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept ember dart with a bright core.
  const hg = ctx.createLinearGradient(-16, 0, 20, 0);
  hg.addColorStop(0, '#ff7b54');
  hg.addColorStop(0.6, '#ffb703');
  hg.addColorStop(1, '#fff3c4');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eaf2ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const blink = e.born < 0 ? 0.45 + 0.45 * Math.sin(time * 24) : 1;
  ctx.globalAlpha = blink;
  if (e.flash > 0) ctx.globalAlpha = 1;
  if (e.kind === 'mote') {
    ctx.rotate(e.angle);
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b0a12';
    ctx.beginPath();
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'spinner') {
    ctx.rotate(e.angle);
    ctx.strokeStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(0, 0, 15, -0.5, 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1140';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // splitter: a heavy hex plate with a glowing core.
    ctx.rotate(e.angle);
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 26;
      const py = Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2503';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe8a3';
    ctx.beginPath();
    ctx.arc(0, 0, 5 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w, 5);
    ctx.fillStyle = '#7CFFB2';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 12, w * (e.hp / e.maxHp), 5);
  }
}

function drawHud(ctx, state) {
  // Score, dead centre on top.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SCORE', ARENA.width / 2, 26);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), ARENA.width / 2, 60);
  if (state.combo > 1) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, ARENA.width / 2, 84);
  }
  // Lives in the top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', 24, 26);
  for (let i = 0; i < PLAYER.startLives; i++) {
    const x = 34 + i * 30;
    const y = 46;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = i < state.lives ? '#ffb703' : 'rgba(143,163,200,0.25)';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Wave number, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WAVE', ARENA.width - 24, 26);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(state.wave), ARENA.width - 24, 60);
  ctx.textAlign = 'left';
  if (state.best > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST ${state.best}`, ARENA.width - 24, 84);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(5, 6, 15, 0.62)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = '800 84px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBER ORBIT', ARENA.width / 2, 240);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Hold the line. Harvest the embers. Mind the void.', ARENA.width / 2, 286);
  const pulse = 0.65 + 0.35 * Math.sin(time * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7CFFB2';
  ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', ARENA.width / 2, 380);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire', ARENA.width / 2, 448);
  ctx.fillText('Kill close for BRAVE bonuses. Grab ember cores before they fade.', ARENA.width / 2, 478);
  ctx.fillText('P — pause      R — restart      M — mute', ARENA.width / 2, 508);
  if (state.best > 0) {
    ctx.fillStyle = '#ffb703';
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST RUN  ${state.best}`, ARENA.width / 2, 556);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5, 6, 15, 0.66)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', ARENA.width / 2, 350);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume', ARENA.width / 2, 392);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d73';
  ctx.font = '800 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GAME OVER', ARENA.width / 2, 232);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('THE ORBIT GOES DARK', ARENA.width / 2, 266);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 330);
  ctx.fillStyle = '#ffb703';
  ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(state.score), ARENA.width / 2, 400);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Waves cleared: ${Math.max(0, state.wave - 1)}    Kills: ${state.kills}    Cores: ${state.coresCollected}`, ARENA.width / 2, 448);
  ctx.fillText(`Best: ${state.best}`, ARENA.width / 2, 478);
  if (state.overReason) {
    ctx.fillStyle = '#ff8fa3';
    ctx.font = '500 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(state.overReason, ARENA.width / 2, 516);
  }
  ctx.fillStyle = '#7CFFB2';
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', ARENA.width / 2, 572);
}

export function drawFrame(ctx, world, state, stars, time) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, stars, time);
  // Ember cores.
  for (const c of world.cores) {
    const pulse = 0.75 + 0.25 * Math.sin(c.bob);
    const blink = c.life < 1.5 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = pulse * blink;
    ctx.fillStyle = '#7CFFB2';
    ctx.shadowColor = '#7CFFB2';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#062b16';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Bullets.
  for (const b of world.bullets) {
    ctx.strokeStyle = '#ffe8a3';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Enemy orbs.
  for (const o of world.orbs) {
    ctx.fillStyle = '#c77dff';
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const e of world.enemies) drawEnemy(ctx, e, time);
  // The ship flies while playing or paused; on the title screen it has not
  // launched yet, and on game over it is wreckage, not a ship.
  if (state.mode === MODES.playing || state.mode === MODES.paused) drawShip(ctx, world.player, time);
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating score text.
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (state.mode !== MODES.title) drawHud(ctx, state);
  if (state.waveBanner > 0 && state.mode === MODES.playing) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.waveBanner);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb703';
    ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(state.waveBannerText, ARENA.width / 2, ARENA.height / 2 - 40);
    ctx.restore();
  }
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 93, 115, ${state.flash * 0.35})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }
  if (state.mode === MODES.title) drawTitle(ctx, state, time);
  else if (state.mode === MODES.paused) drawPaused(ctx);
  else if (state.mode === MODES.over) drawGameOver(ctx, state);
}
