// Ember Orbit — tuning constants. One place for every number that shapes how
// the game feels, so balancing a wave never means hunting through logic.

export const ARENA = { width: 1280, height: 720 };

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86,
  fireInterval: 0.13,
  bulletSpeed: 720,
  invulnerableSeconds: 2.0,
  startLives: 3,
};

export const BULLET = { radius: 4, life: 0.9 };

export const ENEMY = {
  mote:    { radius: 13, hp: 1, speed: 150, score: 50,  color: '#ff5d73' },
  spinner: { radius: 17, hp: 2, speed: 95,  score: 100, color: '#c77dff' },
  splitter:{ radius: 26, hp: 3, speed: 55,  score: 150, color: '#ffb703' },
};

export const ORB = { radius: 6, speed: 190, life: 4.0 };

export const CORE = { radius: 9, score: 25, lifeSeconds: 6, dropChance: 0.6 };

export const COMBO = { windowSeconds: 3.0, braveRange: 150, braveBonus: 2 };

export const WAVES = {
  baseCount: 5,
  perWave: 3,
  spawnInterval: 0.55,
  betweenSeconds: 2.4,
};

export const COLORS = {
  background: '#05060f',
  nebulaA: '#141b3d',
  nebulaB: '#1d1140',
  grid: 'rgba(120, 140, 255, 0.07)',
  hudText: '#eaf2ff',
  hudDim: '#8fa3c8',
  accent: '#ffb703',
  danger: '#ff5d73',
};
