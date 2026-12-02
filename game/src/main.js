// Ember Orbit — bootstrap and the game loop. Wires input, audio, state and
// rendering together, runs the wave director, and handles pause, restart and
// the screenshot scenes. The canvas keeps its logical 1280x720 size and is
// scaled by CSS to fit the window.

import { ARENA, WAVES } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { GameState, MODES } from './state.js';
import { createWorld, updatePlayer, updateWorld } from './entities.js';
import { startWave, updateSpawning, waveCleared } from './waves.js';
import { drawFrame, makeStars } from './render.js';
import { applyShotMode } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input(canvas);
const state = new GameState();
let world = createWorld(makeRng((Date.now() % 2147483647) | 1));
const stars = makeStars(makeRng(1337), 130);

const params = new URLSearchParams(window.location.search);
const shot = applyShotMode(params, state, world, sounds);
let interWaveTimer = 0;
let lastTime = performance.now();
let elapsed = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / ARENA.width, window.innerHeight / ARENA.height);
  canvas.style.width = `${Math.floor(ARENA.width * scale)}px`;
  canvas.style.height = `${Math.floor(ARENA.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function beginRun() {
  world = createWorld(makeRng((Date.now() % 2147483647) | 1));
  state.startRun();
  state.waveBanner = 2.0;
  state.waveBannerText = 'WAVE 1';
  startWave(world, state);
  sounds.waveStart();
}

function onPlayerHit(reason) {
  const died = state.loseLife(reason);
  sounds.hurt();
  world.player.invulnerable = 2.0;
  if (died) {
    sounds.gameOver();
    burstOnDeath();
  }
}

function burstOnDeath() {
  const p = world.player;
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 280;
    world.particles.push({
      x: p.x, y: p.y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.7, maxLife: 1.2,
      size: 2 + Math.random() * 4,
      color: i % 2 ? '#ffb703' : '#ff5d73',
    });
  }
}

function update(dt) {
  state.tickFx(dt);
  if (state.mode === MODES.title) {
    if (input.pressed('Enter', 'Space') || input.mouseDown) {
      sounds.unlock();
      beginRun();
    }
    return;
  }
  if (state.mode === MODES.over) {
    if (input.pressed('KeyR', 'Enter', 'Space')) {
      sounds.unlock();
      beginRun();
    }
    return;
  }
  if (state.mode === MODES.paused) {
    if (input.pressed('KeyP', 'Escape')) state.mode = MODES.playing;
    return;
  }
  // Playing.
  if (input.pressed('KeyP', 'Escape')) {
    state.mode = MODES.paused;
    return;
  }
  if (input.pressed('KeyM')) sounds.enabled = !sounds.enabled;
  if (input.pressed('KeyR')) {
    beginRun();
    return;
  }
  state.timePlayed += dt;
  state.tickCombo(dt);
  updatePlayer(world, input, dt, () => sounds.shoot());
  updateWorld(world, dt, state, sounds, onPlayerHit);
  if (state.mode !== MODES.playing) return; // a hit may have ended the run
  updateSpawning(world, dt);
  if (waveCleared(world)) {
    interWaveTimer += dt;
    if (interWaveTimer > WAVES.betweenSeconds) {
      interWaveTimer = 0;
      state.nextWave();
      startWave(world, state);
      sounds.waveStart();
    }
  } else {
    interWaveTimer = 0;
  }
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;
  // A screenshot scene is a frozen moment of the real game: the scene is
  // built once by applyShotMode and never simulated, so the frame a
  // screenshot catches is exactly the one the scene describes.
  if (!shot) update(dt);
  drawFrame(ctx, world, state, stars, elapsed);
  input.endFrame();
  requestAnimationFrame(frame);
}

// A tiny handle for automated play-testing: read-only state plus the hooks a
// test needs to drive the game. It changes nothing about normal play.
window.__ember = {
  state,
  get world() { return world; },
  get shot() { return shot; },
  beginRun,
  input,
};

requestAnimationFrame(frame);
