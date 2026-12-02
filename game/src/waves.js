// Ember Orbit — the wave director. Each wave is a shuffled queue of enemies
// trickled in from the edges; the mix and the count grow with the wave number,
// and the wave ends only when the queue and the arena are both empty.

import { WAVES } from './config.js';
import { edgeSpawn, makeEnemy } from './entities.js';
import { chance } from './random.js';

export function buildWaveQueue(rng, wave) {
  const count = WAVES.baseCount + wave * WAVES.perWave;
  const queue = [];
  for (let i = 0; i < count; i++) {
    let kind = 'mote';
    if (wave >= 2 && chance(rng, 0.3)) kind = 'spinner';
    if (wave >= 3 && chance(rng, 0.18)) kind = 'splitter';
    queue.push(kind);
  }
  // Shuffle so the player never learns a fixed order.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

export function startWave(world, state) {
  world.spawnQueue = buildWaveQueue(world.rng, state.wave);
  world.spawnTimer = 0.4;
}

export function updateSpawning(world, dt) {
  if (world.spawnQueue.length === 0) return;
  world.spawnTimer -= dt;
  if (world.spawnTimer > 0) return;
  world.spawnTimer = Math.max(0.22, WAVES.spawnInterval - world.spawnQueue.length * 0.01);
  const kind = world.spawnQueue.shift();
  const at = edgeSpawn(world.rng);
  const e = makeEnemy(world.rng, kind, at.x, at.y);
  e.born = -0.4; // brief spawn-in shimmer before it can hurt
  world.enemies.push(e);
}

export function waveCleared(world) {
  return world.spawnQueue.length === 0 && world.enemies.length === 0 && world.orbs.length === 0;
}
