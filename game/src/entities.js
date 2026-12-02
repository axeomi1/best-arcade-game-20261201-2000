// Ember Orbit — everything that moves: the player ship, three enemy kinds,
// bullets, enemy orbs, ember cores and particles, plus the collisions that
// tie them together. No drawing here; render.js paints what this builds.

import { ARENA, BULLET, COMBO, CORE, ENEMY, ORB, PLAYER } from './config.js';
import { chance, range } from './random.js';

export function createPlayer() {
  return {
    x: ARENA.width / 2,
    y: ARENA.height / 2 + 80,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireCooldown: 0,
    invulnerable: 0,
    thrust: 0,
  };
}

export function createWorld(rng) {
  return {
    rng,
    player: createPlayer(),
    bullets: [],
    enemies: [],
    orbs: [],
    cores: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
  };
}

export function makeEnemy(rng, kind, x, y) {
  const def = ENEMY[kind];
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    speed: def.speed * range(rng, 0.9, 1.15),
    score: def.score,
    color: def.color,
    angle: range(rng, 0, Math.PI * 2),
    spin: range(rng, -1.6, 1.6),
    shootTimer: range(rng, 1.2, 2.4),
    orbitDir: rng() < 0.5 ? 1 : -1,
    born: 0,
    flash: 0,
  };
}

export function edgeSpawn(rng) {
  const side = Math.floor(rng() * 4);
  const m = 30;
  if (side === 0) return { x: range(rng, m, ARENA.width - m), y: -m };
  if (side === 1) return { x: range(rng, m, ARENA.width - m), y: ARENA.height + m };
  if (side === 2) return { x: -m, y: range(rng, m, ARENA.height - m) };
  return { x: ARENA.width + m, y: range(rng, m, ARENA.height - m) };
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(world.rng, 0.3, 0.8),
      maxLife: 0.8,
      size: range(world.rng, 2, 5),
      color,
    });
  }
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function dropCore(world, x, y) {
  if (!chance(world.rng, CORE.dropChance)) return;
  const a = world.rng() * Math.PI * 2;
  world.cores.push({
    x, y,
    vx: Math.cos(a) * 60,
    vy: Math.sin(a) * 60,
    radius: CORE.radius,
    life: CORE.lifeSeconds,
    bob: world.rng() * Math.PI * 2,
  });
}

export function updatePlayer(world, input, dt, onShoot) {
  const p = world.player;
  const ax = input.moveX;
  const ay = input.moveY;
  const len = Math.hypot(ax, ay) || 1;
  p.vx += (ax / len) * PLAYER.accel * dt * (ax !== 0 || ay !== 0 ? 1 : 0);
  p.vy += (ay / len) * PLAYER.accel * dt * (ax !== 0 || ay !== 0 ? 1 : 0);
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vy = (p.vy / speed) * PLAYER.maxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(p.radius, Math.min(ARENA.width - p.radius, p.x));
  p.y = Math.max(p.radius, Math.min(ARENA.height - p.radius, p.y));
  p.thrust = Math.min(1, speed / PLAYER.maxSpeed);
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  if (p.invulnerable > 0) p.invulnerable -= dt;
  p.fireCooldown -= dt;
  if (input.firing && p.fireCooldown <= 0) {
    p.fireCooldown = PLAYER.fireInterval;
    const bx = p.x + Math.cos(p.angle) * (p.radius + 6);
    const by = p.y + Math.sin(p.angle) * (p.radius + 6);
    world.bullets.push({
      x: bx, y: by,
      vx: Math.cos(p.angle) * PLAYER.bulletSpeed + p.vx * 0.4,
      vy: Math.sin(p.angle) * PLAYER.bulletSpeed + p.vy * 0.4,
      radius: BULLET.radius,
      life: BULLET.life,
    });
    onShoot();
  }
}

function updateEnemy(world, e, dt, onEnemyShot) {
  const p = world.player;
  e.born += dt;
  if (e.flash > 0) e.flash -= dt;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (e.kind === 'mote') {
    e.vx += (dx / dist) * e.speed * 2.4 * dt;
    e.vy += (dy / dist) * e.speed * 2.4 * dt;
    const s = Math.hypot(e.vx, e.vy);
    const cap = e.speed * 1.6;
    if (s > cap) { e.vx = (e.vx / s) * cap; e.vy = (e.vy / s) * cap; }
    e.angle = Math.atan2(e.vy, e.vx);
  } else if (e.kind === 'spinner') {
    const want = 230;
    const radial = (dist - want) / want;
    const tx = (dx / dist) * radial + (-dy / dist) * 0.9 * e.orbitDir;
    const ty = (dy / dist) * radial + (dx / dist) * 0.9 * e.orbitDir;
    e.vx += tx * e.speed * 2.2 * dt;
    e.vy += ty * e.speed * 2.2 * dt;
    const s = Math.hypot(e.vx, e.vy);
    if (s > e.speed) { e.vx = (e.vx / s) * e.speed; e.vy = (e.vy / s) * e.speed; }
    e.angle += e.spin * dt;
    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && dist < 520) {
      e.shootTimer = range(world.rng, 1.6, 2.6);
      world.orbs.push({
        x: e.x, y: e.y,
        vx: (dx / dist) * ORB.speed,
        vy: (dy / dist) * ORB.speed,
        radius: ORB.radius,
        life: ORB.life,
      });
      onEnemyShot();
    }
  } else {
    // splitter: slow, stubborn, drifts at the player.
    e.vx += (dx / dist) * e.speed * 1.6 * dt;
    e.vy += (dy / dist) * e.speed * 1.6 * dt;
    const s = Math.hypot(e.vx, e.vy);
    if (s > e.speed) { e.vx = (e.vx / s) * e.speed; e.vy = (e.vy / s) * e.speed; }
    e.angle += e.spin * 0.4 * dt;
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.x = Math.max(-60, Math.min(ARENA.width + 60, e.x));
  e.y = Math.max(-60, Math.min(ARENA.height + 60, e.y));
}

export function killEnemy(world, index, state) {
  const e = world.enemies[index];
  const p = world.player;
  const dist = Math.hypot(p.x - e.x, p.y - e.y);
  const brave = dist < COMBO.braveRange;
  const { gained } = state.addKillScore(e.score, brave);
  addFloater(world, e.x, e.y - 14, `+${gained}${brave ? ' BRAVE!' : ''}`, brave ? '#ffb703' : '#eaf2ff');
  burst(world, e.x, e.y, e.color, e.kind === 'splitter' ? 26 : 14, 260);
  dropCore(world, e.x, e.y);
  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = makeEnemy(world.rng, 'mote', e.x + (i === 0 ? -18 : 18), e.y);
      m.vx = (i === 0 ? -1 : 1) * 140;
      world.enemies.push(m);
    }
  }
  world.enemies.splice(index, 1);
  return gained;
}

export function updateWorld(world, dt, state, sounds, onPlayerHit) {
  // Bullets fly and fade.
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
      world.bullets.splice(i, 1);
    }
  }
  // Enemy orbs drift.
  for (let i = world.orbs.length - 1; i >= 0; i--) {
    const o = world.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    if (o.life <= 0 || o.x < -20 || o.x > ARENA.width + 20 || o.y < -20 || o.y > ARENA.height + 20) {
      world.orbs.splice(i, 1);
    }
  }
  // Enemies steer.
  for (const e of world.enemies) updateEnemy(world, e, dt, () => sounds.tone(520, 300, 0.12, 'sine', 0.08));
  // Bullets meet enemies.
  for (let bi = world.bullets.length - 1; bi >= 0; bi--) {
    const b = world.bullets[bi];
    let spent = false;
    for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
      const e = world.enemies[ei];
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.radius + e.radius) {
        e.hp -= 1;
        e.flash = 0.12;
        burst(world, b.x, b.y, '#ffd166', 4, 140);
        world.bullets.splice(bi, 1);
        spent = true;
        if (e.hp <= 0) {
          killEnemy(world, ei, state);
          sounds.boom();
        } else {
          sounds.hit();
        }
        break;
      }
    }
    if (spent) continue;
  }
  // Cores drift, bob and expire.
  for (let i = world.cores.length - 1; i >= 0; i--) {
    const c = world.cores[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= 0.96;
    c.vy *= 0.96;
    c.life -= dt;
    c.bob += dt * 4;
    if (c.life <= 0) { world.cores.splice(i, 1); continue; }
    const p = world.player;
    if (Math.hypot(c.x - p.x, c.y - p.y) < c.radius + p.radius + 6) {
      const gained = state.addCoreScore();
      addFloater(world, c.x, c.y - 12, `+${gained}`, '#7CFFB2');
      burst(world, c.x, c.y, '#7CFFB2', 8, 160);
      sounds.pickup();
      world.cores.splice(i, 1);
    }
  }
  // Enemies and orbs meet the player.
  const p = world.player;
  if (p.invulnerable <= 0) {
    for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
      const e = world.enemies[ei];
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
        burst(world, p.x, p.y, '#ff5d73', 22, 300);
        world.enemies.splice(ei, 1);
        onPlayerHit('a void mote tore through your hull');
        break;
      }
    }
    if (p.invulnerable <= 0) {
      for (let oi = world.orbs.length - 1; oi >= 0; oi--) {
        const o = world.orbs[oi];
        if (Math.hypot(o.x - p.x, o.y - p.y) < o.radius + p.radius - 2) {
          burst(world, p.x, p.y, '#c77dff', 18, 280);
          world.orbs.splice(oi, 1);
          onPlayerHit('a spinner orb found your hull');
          break;
        }
      }
    }
  }
  // Particles and floaters age out.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i--) {
    const f = world.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}
