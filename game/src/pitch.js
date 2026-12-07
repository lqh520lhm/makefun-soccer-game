// Pitch geometry + boundary / goal rules. The ball bounces off the side
// walls (street rules: no throw-ins, the game never stops for a bounce),
// the goal mouths are the only openings.
import { CFG } from './config.js';

export const P = CFG.pitch;
export const GOAL = { depth: CFG.goalDepth, width: CFG.goalWidth };

export function goalMouthY() {
  return { top: P.y + P.h / 2 - GOAL.width / 2, bottom: P.y + P.h / 2 + GOAL.width / 2 };
}

// Which goal a point is inside, or null. dir: +1 means the ball crossed the
// right line (away goal), -1 the left line (home goal). The goal counts the
// moment the ball crosses the line — no stuck ball inside the net.
export function crossedGoalLine(x, y) {
  const { top, bottom } = goalMouthY();
  if (y < top || y > bottom) return null;
  if (x < P.x) return -1;
  if (x > P.x + P.w) return 1;
  return null;
}

export function clampToPitch(p, r) {
  p.x = Math.max(P.x + r, Math.min(P.x + P.w - r, p.x));
  p.y = Math.max(P.y + r, Math.min(P.y + P.h - r, p.y));
}

// Keep a player inside the field (players never enter the goal boxes).
export function clampPlayer(p, r) {
  clampToPitch(p, r);
}

// Bounce the ball off the walls; returns true if a bounce happened.
// The mouths stay open so a shot can go in.
export function bounceBall(ball) {
  const { top, bottom } = goalMouthY();
  const r = CFG.ballRadius;
  const inMouth = ball.y > top && ball.y < bottom;
  let bounced = false;
  if (ball.y < P.y + r) { ball.y = P.y + r; ball.vy = Math.abs(ball.vy); bounced = true; }
  if (ball.y > P.y + P.h - r) { ball.y = P.y + P.h - r; ball.vy = -Math.abs(ball.vy); bounced = true; }
  if (!inMouth) {
    if (ball.x < P.x + r) { ball.x = P.x + r; ball.vx = Math.abs(ball.vx); bounced = true; }
    if (ball.x > P.x + P.w - r) { ball.x = P.x + P.w - r; ball.vx = -Math.abs(ball.vx); bounced = true; }
  }
  return bounced;
}

// Formation anchors: fractions of the pitch from the team's own goal.
// side +1 attacks right, -1 attacks left.
export function formationAnchor(role, side) {
  const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
  const fx = (f) => side === 1 ? P.x + P.w * f : P.x + P.w * (1 - f);
  switch (role) {
    case 'GK': return { x: fx(0.04), y: cy };
    case 'DF': return { x: fx(0.24), y: cy };
    case 'MF1': return { x: fx(0.42), y: P.y + P.h * 0.3 };
    case 'MF2': return { x: fx(0.42), y: P.y + P.h * 0.7 };
    case 'FW': return { x: fx(0.62), y: cy };
    default: return { x: cx, y: cy };
  }
}

export function opponentGoalX(side) {
  return side === 1 ? P.x + P.w : P.x;
}

export function ownGoalX(side) {
  return side === 1 ? P.x : P.x + P.w;
}
