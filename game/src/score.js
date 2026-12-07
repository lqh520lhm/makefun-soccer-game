// Score, clock, golden goal, and the match state machine.
// phases: 'title' -> 'play' -> 'goal' (banner) -> 'play' ... -> 'over'
import { CFG } from './config.js';

export class Score {
  constructor() {
    this.reset();
  }

  reset() {
    this.home = 0;
    this.away = 0;
    this.clock = CFG.matchSeconds;
    this.phase = 'title';
    this.goldenGoal = false;
    this.banner = ''; // big centre text, e.g. "GOAL!"
    this.bannerSub = '';
    this.bannerTimer = 0;
    this.winner = null; // 'home' | 'away' | null
    this.lastScorer = null;
  }

  get timeText() {
    if (this.goldenGoal && this.phase === 'play') return 'GOLDEN GOAL';
    const s = Math.max(0, Math.ceil(this.clock));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  get scoreText() { return `${this.home} - ${this.away}`; }

  tick(dt, speedMul = 1) {
    if (this.phase !== 'play') return;
    this.clock -= dt * speedMul;
    if (this.clock <= 0) {
      this.clock = 0;
      if (this.home !== this.away) {
        this.end(this.home > this.away ? 'home' : 'away');
      } else {
        // Level at full time: golden goal, first goal wins.
        this.goldenGoal = true;
      }
    }
  }

  goal(side) {
    if (side === 'home') this.home++;
    else this.away++;
    this.lastScorer = side;
    const lead = side === 'home' ? this.home : this.away;
    // Golden goal ends the match at once: no banner-and-kickoff dance, the
    // winner is decided the moment the ball crosses the line.
    if (this.goldenGoal || lead >= CFG.winGoals) {
      this.end(side);
      return 'win';
    }
    this.phase = 'goal';
    this.banner = 'GOAL!';
    this.bannerSub = `${CFG.home.name} ${this.home} - ${this.away} ${CFG.away.name}`;
    this.bannerTimer = 2.2;
    return 'goal';
  }

  end(winner) {
    this.phase = 'over';
    this.winner = winner;
    this.banner = 'FULL TIME';
    this.bannerSub = winner === 'home'
      ? `${CFG.home.full} win ${this.home} - ${this.away}!`
      : `${CFG.away.full} win ${this.away} - ${this.home}!`;
    this.bannerTimer = 0;
  }

  updateBanner(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0 && this.phase === 'goal') {
        this.phase = 'play';
        this.banner = '';
      }
    }
  }
}
