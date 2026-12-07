// The keeper: holds a line a few steps off the goal, shuffles with the
// ball's angle, and dives at shots. A dive is a burst toward the ball's
// predicted crossing point; a save knocks the ball loose.
import { CFG } from './config.js';
import { goalMouthY, ownGoalX } from './pitch.js';

export class Keeper {
  constructor(player) {
    this.p = player;
    this.diving = 0; // seconds left in the dive
    this.diveTarget = null;
    this.reactTimer = 0;
  }

  update(ball, dt) {
    const p = this.p;
    const gx = ownGoalX(p.side);
    const { top, bottom } = goalMouthY();
    const midY = (top + bottom) / 2;
    if (this.diving > 0) {
      this.diving -= dt;
      if (this.diveTarget) p.steer(this.diveTarget.x, this.diveTarget.y, dt, 2.2);
      return;
    }
    // A shot is coming at our goal: wait a beat, then commit to the dive.
    if (ball.shotBy && ball.shotBy !== p.side && !ball.owner) {
      this.reactTimer += dt;
      if (this.reactTimer >= CFG.keeperReact) {
        const t = this.predictCrossing(ball, gx);
        if (t) {
          this.diving = 0.55;
          // Keepers misread shots: the dive lands near, not on, the ball.
          const err = (Math.random() * 2 - 1) * CFG.keeperDiveError;
          this.diveTarget = { x: gx + p.side * 6, y: t + err };
        }
        this.reactTimer = 0;
      }
      return;
    }
    this.reactTimer = 0;
    // Idle: stand a few steps off the line, shaded toward the ball.
    const shade = Math.max(-1, Math.min(1, (ball.y - midY) / (GOAL_HALF())));
    const tx = gx + p.side * 34;
    const ty = midY + shade * (GOAL_HALF() * 0.55);
    p.steer(tx, ty, dt, 0.8);
  }

  // Where will the ball cross our goal line, if it keeps its velocity?
  predictCrossing(ball, gx) {
    if (Math.abs(ball.vx) < 50) return null;
    const t = (gx - ball.x) / ball.vx;
    if (t < 0 || t > 1.2) return null;
    const y = ball.y + ball.vy * t;
    const { top, bottom } = goalMouthY();
    if (y < top - 40 || y > bottom + 40) return null;
    return Math.max(top + 6, Math.min(bottom - 6, y));
  }

  // Did the keeper get a glove on the ball? Checked each frame while diving.
  trySave(ball) {
    const p = this.p;
    if (this.diving <= 0) return false;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < CFG.keeperSaveRadius) {
      ball.vx = -ball.vx * 0.45 + p.side * 160;
      ball.vy = (Math.random() - 0.5) * 320;
      ball.vz = 90;
      ball.shotBy = null;
      this.diving = 0;
      return true;
    }
    return false;
  }
}

function GOAL_HALF() { return CFG.goalWidth / 2; }
