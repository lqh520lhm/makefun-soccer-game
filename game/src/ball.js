// The ball: position, velocity, a little height (z) so shots visibly lift,
// possession, and the kick / pass / shoot verbs. No rendering here.
import { CFG } from './config.js';
import { bounceBall, crossedGoalLine } from './pitch.js';

export class Ball {
  constructor() {
    this.trail = []; // last few positions, for the shot-motion trail
    this.reset();
  }

  reset() {
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.z = 0; this.vz = 0; // height above the grass, for the shot arc
    this.owner = null; // Player holding it, or null when loose
    this.lastTouch = null;
    this.shotBy = null; // side that last shot, for the keeper dive
    this.noTrap = null; // player who just kicked it (can't re-trap instantly)
    this.noTrapUntil = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }

  // Loose-ball physics: friction, gravity on the lift, wall bounce, goal check.
  // Returns 'home' | 'away' | null when a goal is scored (the side that scored).
  update(dt) {
    if (this.owner) return null;
    const damp = Math.pow(CFG.ballFriction, dt * 60);
    this.vx *= damp; this.vy *= damp;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Record the trail only while the ball is flying fast (a shot or a pass).
    if (this.speed > 240) {
      this.trail.push({ x: this.x, y: this.y - this.z * 0.35 });
      if (this.trail.length > 9) this.trail.shift();
    } else if (this.trail.length > 0) {
      this.trail.shift();
    }
    // Lift arc: rises, then falls back to the grass.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= 520 * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; }
    }
    bounceBall(this);
    const crossed = crossedGoalLine(this.x, this.y);
    if (crossed === 1) return 'home'; // crossed right line: home attacks right
    if (crossed === -1) return 'away';
    return null;
  }

  // Glue the ball to its carrier, a step ahead of them.
  stickTo(owner) {
    this.owner = owner;
    this.lastTouch = owner;
    this.trail.length = 0;
    const fx = owner.face.x, fy = owner.face.y;
    this.x = owner.x + fx * CFG.dribbleOffset;
    this.y = owner.y + fy * CFG.dribbleOffset;
    this.vx = 0; this.vy = 0; this.z = 0; this.vz = 0;
  }

  loose() { this.owner = null; }

  kick(tx, ty, speed, lift = 0) {
    this.loose();
    const dx = tx - this.x, dy = ty - this.y;
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.z = 0;
    this.vz = lift;
  }

  // Pass to a teammate with a lead on their run.
  pass(from, target) {
    const lead = CFG.passLead;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    this.shotBy = null;
    this.kick(tx, ty, CFG.passSpeed);
    this.lastTouch = from;
    this.noTrap = from;
    this.noTrapUntil = performance.now() + 300;
  }

  // Shoot at a point (usually the goal, aimed by the mouse) with hold power.
  shoot(from, tx, ty, power) {
    const speed = CFG.shootSpeed * (0.55 + 0.45 * power);
    this.shotBy = from.side;
    this.kick(tx, ty, speed, 130 * power);
    this.lastTouch = from;
    this.noTrap = from;
    this.noTrapUntil = performance.now() + 300;
  }
}
