// Ember Orbit — the scoreboard of the run: mode, score, lives, wave, combo.
// Every rule that changes the numbers lives here, so the HUD and the game
// logic can never disagree about what the player has earned.

import { COMBO, PLAYER } from './config.js';

export const MODES = {
  title: 'title',
  playing: 'playing',
  paused: 'paused',
  over: 'over',
};

export class GameState {
  constructor() {
    this.reset();
    this.best = 0;
  }

  reset() {
    this.mode = MODES.title;
    this.score = 0;
    this.lives = PLAYER.startLives;
    this.wave = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.kills = 0;
    this.coresCollected = 0;
    this.timePlayed = 0;
    this.shake = 0;
    this.flash = 0;
    this.waveBanner = 0;
    this.waveBannerText = '';
    this.overReason = '';
  }

  startRun() {
    this.reset();
    this.mode = MODES.playing;
    this.wave = 1;
  }

  addKillScore(base, brave) {
    const gained = base * this.combo * (brave ? COMBO.braveBonus : 1);
    this.score += gained;
    this.kills += 1;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = COMBO.windowSeconds;
    return { gained, brave };
  }

  addCoreScore() {
    const gained = 25 * this.combo;
    this.score += gained;
    this.coresCollected += 1;
    return gained;
  }

  tickCombo(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }
  }

  loseLife(reason) {
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.shake = 14;
    this.flash = 0.55;
    if (this.lives <= 0) {
      this.mode = MODES.over;
      this.overReason = reason;
      if (this.score > this.best) this.best = this.score;
      return true;
    }
    return false;
  }

  nextWave() {
    this.wave += 1;
    this.waveBanner = 2.0;
    this.waveBannerText = `WAVE ${this.wave}`;
  }

  tickFx(dt) {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.6);
    if (this.waveBanner > 0) this.waveBanner = Math.max(0, this.waveBanner - dt);
  }
}
