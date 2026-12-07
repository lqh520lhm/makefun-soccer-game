// A footballer: movement, dribbling, passing, shooting, tackling, stamina.
// One class for both teams; `controlled` marks the human-driven player.
import { CFG } from './config.js';
import { clampPlayer } from './pitch.js';

let NEXT_ID = 1;

export class Player {
  constructor(team, role, x, y) {
    this.id = NEXT_ID++;
    this.team = team; // 'home' | 'away'
    this.side = team === 'home' ? 1 : -1; // home attacks right
    this.role = role; // GK | DF | MF1 | MF2 | FW
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.face = { x: this.side, y: 0 }; // direction the player faces / dribbles
    this.stamina = CFG.staminaMax;
    this.controlled = false;
    this.stagger = 0; // seconds unable to move after a missed tackle
    this.tackleAnim = 0; // tackle lunge animation timer
    this.hasBall = false;
  }

  get tired() { return this.stamina <= 0; }

  // Move toward a target point at a given speed fraction. Used by AI and by
  // the human controller (through moveVector). Returns nothing.
  steer(tx, ty, dt, speedMul = 1) {
    if (this.stagger > 0) return;
    const dx = tx - this.x, dy = ty - this.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) { this.vx = 0; this.vy = 0; return; }
    const want = Math.min(len / dt, this.topSpeed() * speedMul);
    this.vx = (dx / len) * want;
    this.vy = (dy / len) * want;
    this.face = { x: dx / len, y: dy / len };
  }

  topSpeed() {
    if (this.tired) return CFG.walkSpeed * 0.55;
    return CFG.walkSpeed;
  }

  sprinting() {
    return this._sprint && !this.tired && this.stamina > 0;
  }

  // Direct control: velocity from an input vector, sprint drains stamina.
  drive(mx, my, sprint, dt) {
    this._sprint = sprint;
    if (this.stagger > 0) {
      this.stagger -= dt;
      this.vx = 0; this.vy = 0;
      return;
    }
    const speed = this.topSpeed() * (this.sprinting() ? CFG.sprintSpeed / CFG.walkSpeed : 1);
    this.vx = mx * speed;
    this.vy = my * speed;
    if (mx !== 0 || my !== 0) this.face = { x: mx, y: my };
    if (this.sprinting() && (mx !== 0 || my !== 0)) {
      this.stamina = Math.max(0, this.stamina - CFG.sprintDrain * dt);
    } else {
      this.stamina = Math.min(CFG.staminaMax, this.stamina + CFG.staminaRegen * dt);
    }
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    clampPlayer(this, CFG.playerRadius);
    if (this.tackleAnim > 0) this.tackleAnim -= dt;
  }

  // Tackle lunge: if the ball carrier is close, steal it; otherwise stagger.
  // Returns 'steal' | 'miss' | null (on cooldown / no ball to win).
  tackle(ball, carrier) {
    if (this.stagger > 0 || this.tackleAnim > 0) return null;
    if (!carrier || carrier.team === this.team) return null;
    const d = Math.hypot(carrier.x - this.x, carrier.y - this.y);
    if (d > CFG.tackleRange) return null;
    this.tackleAnim = 0.25;
    this.stamina = Math.max(0, this.stamina - CFG.tackleCost);
    if (Math.random() < CFG.tackleStealChance) {
      ball.loose();
      ball.x = this.x + this.face.x * 10;
      ball.y = this.y + this.face.y * 10;
      ball.vx = this.face.x * 120; ball.vy = this.face.y * 120;
      return 'steal';
    }
    this.stagger = CFG.tackleCooldown;
    return 'miss';
  }

  // Nearest teammate in the aim direction (for a pass target).
  passTarget(teammates, aimX, aimY) {
    let best = null, bestScore = -Infinity;
    for (const t of teammates) {
      if (t === this) continue;
      const dx = t.x - this.x, dy = t.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) continue;
      const dot = (dx * aimX + dy * aimY) / (dist || 1);
      const score = dot * 2 - dist / 600;
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }
}
