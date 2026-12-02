// Ember Orbit — screenshot scenes. `?shot=start|play|wave|end&seed=N` builds a
// fixed, readable moment of the real game (same code path as live play) so a
// screenshot always shows the HUD, the action and the game-over screen.

import { ARENA } from './config.js';
import { addFloater, burst, makeEnemy } from './entities.js';
import { MODES } from './state.js';
import { makeRng, range } from './random.js';

function scatterEnemies(world, count, kinds) {
  const rng = world.rng;
  for (let i = 0; i < count; i++) {
    const kind = kinds[i % kinds.length];
    const e = makeEnemy(rng, kind, range(rng, 120, ARENA.width - 120), range(rng, 120, ARENA.height - 140));
    e.born = 1;
    world.enemies.push(e);
  }
}

function scatterBullets(world, count) {
  const p = world.player;
  const rng = world.rng;
  for (let i = 0; i < count; i++) {
    const a = range(rng, -0.9, 0.9) + p.angle;
    world.bullets.push({
      x: p.x + Math.cos(a) * range(rng, 40, 320),
      y: p.y + Math.sin(a) * range(rng, 40, 320),
      vx: Math.cos(a) * 720,
      vy: Math.sin(a) * 720,
      radius: 4,
      life: 0.9,
    });
  }
}

export function applyShotMode(params, state, world, sounds) {
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || 7);
  world.rng = makeRng(seed);
  sounds.enabled = false;
  if (shot === 'start') {
    state.mode = MODES.title;
    state.best = 9100;
    scatterEnemies(world, 5, ['mote', 'spinner']);
    return 'start';
  }
  if (shot === 'play') {
    state.startRun();
    state.score = 1250;
    state.combo = 3;
    state.comboTimer = 2.2;
    world.player.x = 560;
    world.player.y = 430;
    world.player.angle = -0.5;
    scatterEnemies(world, 6, ['mote', 'mote', 'spinner', 'splitter']);
    scatterBullets(world, 5);
    world.cores.push({ x: 700, y: 300, vx: 0, vy: 0, radius: 9, life: 5, bob: 0 });
    world.cores.push({ x: 420, y: 260, vx: 0, vy: 0, radius: 9, life: 5, bob: 1 });
    burst(world, 820, 240, '#ff5d73', 12, 220);
    addFloater(world, 820, 220, '+150 BRAVE!', '#ffb703');
    return 'play';
  }
  if (shot === 'wave') {
    state.startRun();
    state.wave = 3;
    state.score = 4820;
    state.lives = 2;
    state.combo = 5;
    state.comboTimer = 2.6;
    state.waveBanner = 1.6;
    state.waveBannerText = 'WAVE 3';
    world.player.x = 640;
    world.player.y = 480;
    world.player.angle = -1.2;
    scatterEnemies(world, 11, ['mote', 'spinner', 'splitter', 'mote', 'spinner']);
    scatterBullets(world, 7);
    world.orbs.push({ x: 500, y: 300, vx: 120, vy: 90, radius: 6, life: 3 });
    world.orbs.push({ x: 800, y: 340, vx: -100, vy: 110, radius: 6, life: 3 });
    world.cores.push({ x: 760, y: 560, vx: 0, vy: 0, radius: 9, life: 5, bob: 0 });
    burst(world, 380, 220, '#c77dff', 16, 240);
    addFloater(world, 380, 200, '+500', '#eaf2ff');
    return 'wave';
  }
  if (shot === 'end') {
    state.startRun();
    state.score = 7340;
    state.best = 9100;
    state.wave = 4;
    state.kills = 61;
    state.coresCollected = 18;
    state.lives = 0;
    state.mode = MODES.over;
    state.overReason = 'a void mote tore through your hull';
    scatterEnemies(world, 4, ['mote', 'spinner']);
    burst(world, world.player.x, world.player.y, '#ff5d73', 24, 300);
    return 'end';
  }
  return null;
}
