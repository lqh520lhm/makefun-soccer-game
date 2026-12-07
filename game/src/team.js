// A team: five players on formation anchors, plus the AI that moves the
// ones nobody controls. Teammates run into space; opponents press the ball.
import { CFG } from './config.js';
import { range } from './random.js';
import { Player } from './player.js';
import { Keeper } from './keeper.js';
import { formationAnchor, ownGoalX, opponentGoalX } from './pitch.js';

const ROLES = ['GK', 'DF', 'MF1', 'MF2', 'FW'];

export class Team {
  constructor(name, colorSet, side, isHome) {
    this.name = name;
    this.side = side;
    this.isHome = isHome;
    this.colors = colorSet;
    this.players = ROLES.map((role) => {
      const a = formationAnchor(role, side);
      return new Player(name, role, a.x, a.y);
    });
    this.keeper = new Keeper(this.byRole('GK'));
  }

  byRole(role) { return this.players.find((p) => p.role === role); }

  get keeperPlayer() { return this.byRole('GK'); }

  resetToAnchors() {
    for (const p of this.players) {
      const a = formationAnchor(p.role, this.side);
      p.x = a.x; p.y = a.y;
      p.vx = 0; p.vy = 0;
      p.stamina = CFG.staminaMax;
      p.stagger = 0;
      p.hasBall = false;
    }
  }

  // AI for every non-controlled, non-keeper player on this team.
  // ballCarrier: the player with the ball (either team) or null.
  updateAI(ball, ballCarrier, dt, rng) {
    for (const p of this.players) {
      if (p.controlled || p.role === 'GK') continue;
      const anchor = formationAnchor(p.role, this.side);
      // Shift the whole shape toward the ball so the team stays compact.
      const shiftX = (ball.x - (anchor.x)) * 0.18;
      const shiftY = (ball.y - anchor.y) * 0.22;
      let tx = anchor.x + shiftX;
      let ty = anchor.y + shiftY;
      const myBall = ballCarrier && ballCarrier.team === this.name;
      if (myBall) {
        if (ballCarrier === p) {
          // Carrier is driven elsewhere (human or their own AI below).
        } else if (p.role.startsWith('MF')) {
          // Run into space ahead of the carrier for a pass.
          tx = ball.x + p.side * 150 + (rng() - 0.5) * 40;
          ty = anchor.y + (ball.y - anchor.y) * 0.4;
        }
      } else if (ballCarrier) {
        // Defending: the nearest outfielder presses the carrier, the rest
        // hold their shape. The presser stops a step off the carrier instead
        // of running through them (or the separation pass shoves the
        // carrier around the pitch).
        const nearest = this.nearestOutfielder(ball.x, ball.y);
        if (p === nearest) {
          const d = Math.hypot(ballCarrier.x - p.x, ballCarrier.y - p.y);
          if (d > 34) { tx = ballCarrier.x; ty = ballCarrier.y; }
          else { tx = p.x; ty = p.y; }
        }
      } else {
        // Loose ball: nearest outfielder goes and gets it.
        const nearest = this.nearestOutfielder(ball.x, ball.y);
        if (p === nearest) { tx = ball.x; ty = ball.y; }
      }
      const speedMul = (ballCarrier && ballCarrier.team !== this.name && p === this.nearestOutfielder(ball.x, ball.y)) ? 1.05 : 0.9;
      p.steer(tx, ty, dt, speedMul);
      // AI carrier (away team): dribble upfield, pass sideways sometimes, shoot close in.
      if (ballCarrier === p) this.aiWithBall(p, ball, dt, rng);
    }
  }

  nearestOutfielder(x, y) {
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // Simple attacking brain for an AI carrier: push toward goal, pass to a
  // better-placed mate now and then, shoot when close.
  aiWithBall(p, ball, dt, rng) {
    const goalX = opponentGoalX(p.side);
    const distGoal = Math.abs(goalX - p.x);
    const dirToGoal = { x: Math.sign(goalX - p.x), y: (360 - p.y) / 400 };
    // Dribble toward goal, slightly central.
    p.steer(p.x + dirToGoal.x * 120, p.y + dirToGoal.y * 120, dt, 1);
    if (distGoal < 260 && rng() < dt * 2.2) {
      // Shoot at the far corner.
      const gy = 360 + (rng() < 0.5 ? -1 : 1) * 55;
      ball.shoot(p, goalX, gy, range(rng, 0.6, 0.9));
      p.hasBall = false;
      return;
    }
    if (rng() < dt * 0.5) {
      const mates = this.players.filter((m) => m !== p && m.role !== 'GK');
      const t = mates[Math.floor(rng() * mates.length)];
      if (t) {
        ball.pass(p, t);
        p.hasBall = false;
      }
    }
  }
}

// The keeper's goal-line x for a side, used by the AI shooter above.
export function goalLineX(side) {
  return ownGoalX(side);
}
