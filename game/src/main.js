// Backyard Cup — game wiring: loop, state machine, controls, kickoffs.
// Everything gameplay lives in the modules; this file only connects them.
import { CFG } from './config.js';
import { mulberry32, hashSeed } from './random.js';
import { Input } from './input.js';
import { Ball } from './ball.js';
import { Team } from './team.js';
import { Score } from './score.js';
import { Sfx } from './audio.js';
import { Renderer } from './render.js';
import { setupShot } from './shots.js';
import { P } from './pitch.js';

class Game {
  constructor(canvas) {
    const params = new URLSearchParams(location.search);
    const seed = params.get('seed') ? hashSeed(params.get('seed')) : (Date.now() % 2147483647);
    this.rng = mulberry32(seed);
    this.speedMul = Math.max(1, Number(params.get('speed') || 1));
    this.canvas = canvas;
    this.input = new Input(canvas);
    this.ball = new Ball();
    this.home = new Team('home', CFG.home, 1, true);
    this.away = new Team('away', CFG.away, -1, false);
    this.score = new Score();
    this.sfx = new Sfx();
    this.renderer = new Renderer(canvas);
    this.renderer.seedCrowd(this.rng);
    this.paused = false;
    this.controlled = null;
    this.passTarget = null;
    this.floatText = '';
    this.floatColor = '#ffe14d';
    this.floatTimer = 0;
    this.shootCharge = 0;
    this.shootCharging = false;
    this.keeperHold = 0; // seconds the keeper has held the ball
    this.prevPhase = 'title';
    this.shotMode = params.get('shot') || null;
    this.input.onKey = (code) => this.onKey(code);
    this.resetPositions();
    this.ball.x = P.x + P.w / 2;
    this.ball.y = P.y + P.h / 2;
    if (this.shotMode) {
      setupShot(this, this.shotMode);
    }
  }

  get phase() { return this.score.phase; }

  resetPositions() {
    this.home.resetToAnchors();
    this.away.resetToAnchors();
    for (const t of [this.home, this.away]) {
      for (const p of t.players) p.controlled = false;
    }
    this.controlled = this.home.byRole('FW');
    this.controlled.controlled = true;
  }

  // Kickoff after a goal: the team that conceded gets the ball at centre.
  kickoff(teamName) {
    this.resetPositions();
    const fw = (teamName === 'home' ? this.home : this.away).byRole('FW');
    fw.x = P.x + P.w / 2;
    fw.y = P.y + P.h / 2 - 40;
    this.ball.reset();
    this.ball.x = P.x + P.w / 2;
    this.ball.y = P.y + P.h / 2;
    this.ball.owner = fw;
    fw.hasBall = true;
    this.ball.stickTo(fw);
    this.passTarget = null;
  }

  onKey(code) {
    if (code === 'KeyM') {
      const muted = this.sfx.toggleMute();
      this.showFloat(muted ? 'MUTED' : 'SOUND ON', '#ffffff');
      return;
    }
    if (code === 'KeyP' && this.phase === 'play') {
      this.paused = !this.paused;
      return;
    }
    if (code === 'KeyR') {
      this.restart();
      return;
    }
    if (code === 'Tab' && this.phase === 'play') {
      this.switchControlled();
      return;
    }
    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startMatch();
      return;
    }
    if (this.phase === 'over' && code === 'Enter') {
      this.restart();
    }
  }

  startMatch() {
    this.score.reset();
    this.score.phase = 'play';
    this._goldenShown = false;
    this.input.clearPressed();
    this.kickoff('home');
    this.sfx.whistle(1);
  }

  restart() {
    this.paused = false;
    this.score.reset();
    this.score.phase = 'play';
    this._goldenShown = false;
    this.input.clearPressed();
    this.kickoff('home');
    this.sfx.whistle(1);
  }

  switchControlled() {
    const order = ['FW', 'MF1', 'MF2', 'DF'];
    const cur = order.indexOf(this.controlled.role);
    const next = this.home.byRole(order[(cur + 1) % order.length]);
    this.controlled.controlled = false;
    this.controlled = next;
    next.controlled = true;
    this.showFloat(`YOU: ${next.role}`, '#ffffff');
  }

  showFloat(text, color = '#ffe14d', dur = 1.2) {
    this.floatText = text;
    this.floatColor = color;
    this.floatTimer = dur;
  }

  update(dt) {
    if (this.shotMode) return; // static staged frame
    if (this.paused) return;
    const s = this.score;
    if (s.phase === 'title' || s.phase === 'over') {
      // Idle attract mode: keep the crowd alive, nothing else moves.
      return;
    }
    // Goal banner countdown; when it ends, kick off to the conceding team.
    s.updateBanner(dt);
    if (this.prevPhase === 'goal' && s.phase === 'play') {
      this.kickoff(s.lastScorer === 'home' ? 'away' : 'home');
    }
    this.prevPhase = s.phase;
    if (s.phase !== 'play') return;

    s.tick(dt, this.speedMul);
    if (s.phase === 'over') {
      this.sfx.whistle(3);
      return;
    }
    if (s.goldenGoal) this.showFloatOnceGolden();

    const ball = this.ball;
    const carrier = ball.owner;

    // A keeper who catches the ball must distribute it, not hold it forever.
    if (carrier && carrier.role === 'GK') {
      this.keeperHold += dt;
      if (this.keeperHold > 0.8) {
        this.keeperHold = 0;
        const team = carrier.team === 'home' ? this.home : this.away;
        const mates = team.players.filter((m) => m.role !== 'GK');
        const target = mates[Math.floor(this.rng() * mates.length)];
        ball.pass(carrier, target);
        carrier.hasBall = false;
        this.sfx.pass();
      }
    } else {
      this.keeperHold = 0;
    }

    // --- Human control ---
    const cp = this.controlled;
    const mv = this.input.moveVector();
    cp.drive(mv.x, mv.y, this.input.sprint, dt);
    if (this.input.consume('KeyX')) {
      const res = cp.tackle(ball, carrier);
      if (res === 'steal') { this.sfx.tackle(); this.showFloat('TACKLE!', '#7de3ff'); }
      else if (res === 'miss') this.sfx.tackle();
    }
    // Pass: left click or Space, toward the marked teammate.
    if ((this.input.mouse.left || this.input.consume('Space')) && carrier === cp) {
      this.doPass(cp);
    }
    // Shoot: hold right mouse (or Shift) to charge, release to strike.
    const charging = this.input.mouse.right || this.input.keys.has('ShiftLeft');
    if (charging && carrier === cp) {
      this.shootCharging = true;
      this.shootCharge = Math.min(CFG.shootChargeMax, this.shootCharge + dt);
    } else if (this.shootCharging) {
      this.shootCharging = false;
      if (carrier === cp) this.doShoot(cp);
      this.shootCharge = 0;
    }

    // --- AI ---
    this.home.updateAI(ball, ball.owner, dt, this.rng);
    this.away.updateAI(ball, ball.owner, dt, this.rng);
    this.home.keeper.update(ball, dt);
    this.away.keeper.update(ball, dt);

    // --- Players move ---
    for (const t of [this.home, this.away]) {
      for (const p of t.players) p.integrate(dt);
    }
    this.separatePlayers();

    // --- Ball ---
    if (ball.owner) ball.stickTo(ball.owner);
    const goalSide = ball.update(dt);
    if (goalSide) {
      this.onGoal(goalSide);
      return;
    }
    if (this.away.keeper.trySave(ball)) { this.sfx.save(); this.showFloat('SAVE!', '#7de3ff'); }
    if (this.home.keeper.trySave(ball)) { this.sfx.save(); this.showFloat('SAVE!', '#7de3ff'); }
    this.pickupLooseBall();

    // Pass-target marker for the HUD.
    this.passTarget = null;
    if (ball.owner === cp) {
      const aim = this.aimDir(cp);
      this.passTarget = cp.passTarget(this.home.players, aim.x, aim.y);
    }
    if (this.floatTimer > 0) this.floatTimer -= dt;
  }

  showFloatOnceGolden() {
    if (!this._goldenShown) {
      this._goldenShown = true;
      this.showFloat('GOLDEN GOAL!', '#ffe14d', 2);
      this.sfx.whistle(1);
    }
  }

  aimDir(from) {
    const dx = this.input.mouse.x - from.x;
    const dy = this.input.mouse.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  doPass(cp) {
    const aim = this.aimDir(cp);
    const target = cp.passTarget(this.home.players, aim.x, aim.y) || this.home.byRole('MF1');
    this.ball.pass(cp, target);
    cp.hasBall = false;
    this.sfx.pass();
    this.input.mouse.left = false;
  }

  doShoot(cp) {
    const power = 0.25 + 0.75 * (this.shootCharge / CFG.shootChargeMax);
    const gx = cp.side === 1 ? P.x + P.w : P.x;
    // Aim at the mouse, but clamp the target near the goal mouth so a wild
    // click still produces a shot on goal rather than a throw-in.
    const tx = gx;
    const ty = Math.max(P.y + P.h / 2 - 60, Math.min(P.y + P.h / 2 + 60, this.input.mouse.y));
    this.ball.shoot(cp, tx, ty, power);
    cp.hasBall = false;
    this.sfx.shoot();
  }

  pickupLooseBall() {
    const ball = this.ball;
    if (ball.owner || ball.speed > 500) return;
    // A live shot (fast, shotBy set) cannot be caught by a standing player —
    // only the keeper's dive can stop it. Once it slows down it is a loose
    // ball again and anyone can take it.
    if (ball.shotBy && ball.speed > 300) return;
    let best = null, bestD = Infinity;
    for (const t of [this.home, this.away]) {
      for (const p of t.players) {
        if (p === ball.noTrap && performance.now() < ball.noTrapUntil) continue;
        if (p.role === 'GK' && Math.abs(p.x - (p.side === 1 ? P.x : P.x + P.w)) > 60) continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < CFG.trapRadius && d < bestD) { bestD = d; best = p; }
      }
    }
    if (best) {
      if (ball.owner) ball.owner.hasBall = false;
      ball.owner = best;
      best.hasBall = true;
      ball.stickTo(best);
    }
  }

  // Gentle separation so players never stack on one spot.
  separatePlayers() {
    const all = [...this.home.players, ...this.away.players];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CFG.playerRadius * 2 - 2;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }

  onGoal(side) {
    const s = this.score;
    this.renderer.crowdExcite = 1;
    this.ball.vx = 0; this.ball.vy = 0;
    if (this.ball.owner) this.ball.owner.hasBall = false;
    this.ball.owner = null;
    const result = s.goal(side);
    this.sfx.goal();
    if (result === 'win') {
      this.sfx.whistle(3);
      this.showFloat(`${side === 'home' ? CFG.home.full : CFG.away.full} WIN!`, '#ffe14d', 3);
    } else {
      this.showFloat('GOAL!', '#ffe14d', 2);
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this._last || now)) / 1000 || 0.016);
    this._last = now;
    this.update(dt);
    this.renderer.draw(this);
    this.input.endFrame();
  }

  run() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__game = game; // playtest hook: headless tests drive the game through this
game.run();
// Title screen starts on click too (Enter also works).
canvas.addEventListener('mousedown', () => {
  if (game.phase === 'title') game.startMatch();
});
