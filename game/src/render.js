// All drawing: pitch, goals, players, ball, crowd stands, HUD and overlays.
// Flat vector style, drawn fresh every frame on one canvas — no image assets.
import { CFG } from './config.js';
import { P, goalMouthY, GOAL } from './pitch.js';

const C = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  stand: '#2b2f36',
  crowdShirt: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff'],
  home: CFG.home.shirt,
  away: CFG.away.shirt,
  hud: 'rgba(10,14,18,0.82)',
};

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = []; // spectator dots along both stands
    this.crowdExcite = 0; // 0 calm .. 1 roaring (goal wave)
    this.time = 0;
  }

  seedCrowd(rng) {
    this.crowd = [];
    const mkRow = (y) => {
      for (let x = 40; x < CFG.W - 40; x += 26) {
        this.crowd.push({
          x: x + rng() * 14, y: y + rng() * 6,
          color: C.crowdShirt[Math.floor(rng() * C.crowdShirt.length)],
          phase: rng() * Math.PI * 2,
          jump: 0,
        });
      }
    };
    mkRow(26); mkRow(56); // top stand, two rows
    mkRow(CFG.H - 52); mkRow(CFG.H - 22); // bottom stand, two rows
  }

  draw(game) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    this.drawStands(ctx);
    this.drawPitch(ctx);
    this.drawCrowd(ctx);
    this.drawPlayers(ctx, game);
    this.drawBall(ctx, game.ball);
    this.drawHUD(ctx, game);
    this.drawOverlays(ctx, game);
  }

  drawStands(ctx) {
    ctx.fillStyle = C.stand;
    ctx.fillRect(0, 0, CFG.W, 84);
    ctx.fillRect(0, CFG.H - 76, CFG.W, 76);
    ctx.fillStyle = '#454b54';
    ctx.fillRect(0, 84, CFG.W, 4);
    ctx.fillRect(0, CFG.H - 80, CFG.W, 4);
  }

  drawPitch(ctx) {
    const { x, y, w, h } = P;
    // Mow stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? C.grassA : C.grassB;
      ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
    }
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Halfway line + centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.line;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(x, y + h / 2 - 130, 130, 260);
    ctx.strokeRect(x + w - 130, y + h / 2 - 130, 130, 260);
    // Goals (nets stick out past the line).
    const { top, bottom } = goalMouthY();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x - GOAL.depth, top, GOAL.depth, bottom - top);
    ctx.fillRect(x + w, top, GOAL.depth, bottom - top);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - GOAL.depth, top, GOAL.depth, bottom - top);
    ctx.strokeRect(x + w, top, GOAL.depth, bottom - top);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gy = top + 12; gy < bottom; gy += 12) {
      ctx.beginPath(); ctx.moveTo(x - GOAL.depth, gy); ctx.lineTo(x, gy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w, gy); ctx.lineTo(x + w + GOAL.depth, gy); ctx.stroke();
    }
  }

  drawCrowd(ctx) {
    const excited = this.crowdExcite > 0.25;
    for (const s of this.crowd) {
      const wave = excited ? Math.sin(this.time * 9 + s.x / 60) * 7 * this.crowdExcite : 0;
      const bob = Math.sin(this.time * 2 + s.phase) * 1.2;
      const yy = s.y - Math.max(0, wave) + bob * 0.4;
      // Head + body.
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, yy - 7, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(s.x - 6, yy - 2, 12, 9);
    }
    this.crowdExcite = Math.max(0, this.crowdExcite - 0.008);
  }

  drawPlayers(ctx, game) {
    for (const team of [game.home, game.away]) {
      const diving = team.keeper.diving > 0;
      for (const p of team.players) {
        this.drawPlayer(ctx, p, team.colors, p.role === 'GK' && diving);
      }
    }
    // Pass-target marker: a small triangle over the teammate the pass goes to.
    const target = game.passTarget;
    if (target && game.phase === 'play') {
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 30);
      ctx.lineTo(target.x - 7, target.y - 40);
      ctx.lineTo(target.x + 7, target.y - 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawPlayer(ctx, p, colors, diving = false) {
    const r = CFG.playerRadius;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.75, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    // Body: shirt circle, shorts, head. A diving keeper stretches out flat.
    ctx.fillStyle = p.controlled ? '#ffe14d' : colors.shirt;
    ctx.beginPath();
    if (diving) ctx.ellipse(p.x, p.y, r + 8, r - 3, 0, 0, Math.PI * 2);
    else ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.face.x * (r + 5), p.y + p.face.y * (r + 5));
    ctx.stroke();
    // Role letter, readable at contact-sheet size.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.role === 'GK' ? 'G' : p.role[0], p.x, p.y + 0.5);
    // Controlled ring.
    if (p.controlled) {
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2); ctx.stroke();
    }
    // Stagger stars after a missed tackle.
    if (p.stagger > 0) {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('✦', p.x, p.y - r - 12);
    }
    // Tackle lunge flash.
    if (p.tackleAnim > 0) {
      ctx.strokeStyle = 'rgba(255,225,77,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 9, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawBall(ctx, ball) {
    const r = CFG.ballRadius;
    const lift = ball.z * 0.35;
    // Motion trail so a shot reads as a shot, even at contact-sheet size.
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.12 + (i / ball.trail.length) * 0.25})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow stays on the grass; the ball rises with z.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(ball.x, ball.y + r * 0.6, r * (1 - ball.z / 400), r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    const by = ball.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ball.x, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Pentagon dot so the ball reads at small sizes.
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath(); ctx.arc(ball.x, by, 3, 0, Math.PI * 2); ctx.fill();
  }

  drawHUD(ctx, game) {
    const s = game.score;
    // Scoreboard: centred pill at the top.
    ctx.fillStyle = C.hud;
    this.roundRect(ctx, CFG.W / 2 - 190, 6, 380, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${CFG.home.name}  ${s.home} - ${s.away}  ${CFG.away.name}`, CFG.W / 2, 26);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = s.goldenGoal ? '#ffe14d' : '#ffffff';
    ctx.fillText(s.timeText, CFG.W / 2, 50);
    // Left: stamina bar + controlled player.
    const cp = game.controlled;
    ctx.fillStyle = C.hud;
    this.roundRect(ctx, 12, 8, 220, 54, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cp ? `YOU: ${cp.role}  (Tab to switch)` : '', 24, 24);
    ctx.fillStyle = '#333';
    ctx.fillRect(24, 34, 150, 12);
    ctx.fillStyle = cp && cp.stamina > 30 ? '#37d67a' : '#ff5a4d';
    ctx.fillRect(24, 34, 150 * (cp ? cp.stamina / CFG.staminaMax : 0), 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('STAMINA', 180, 41);
    // Right: first-to-3 reminder.
    ctx.fillStyle = C.hud;
    this.roundRect(ctx, CFG.W - 232, 8, 220, 54, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.goldenGoal ? 'GOLDEN GOAL — next goal wins' : `FIRST TO ${CFG.winGoals} WINS`, CFG.W - 122, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('P pause · R restart · M mute', CFG.W - 122, 46);
    // Floating event text (GOAL! / TACKLE! / SAVE!).
    if (game.floatText && game.floatTimer > 0) {
      const a = Math.min(1, game.floatTimer);
      ctx.globalAlpha = a;
      ctx.fillStyle = game.floatColor || '#ffe14d';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(game.floatText, CFG.W / 2, CFG.H / 2 - 120);
      ctx.globalAlpha = 1;
    }
  }

  drawOverlays(ctx, game) {
    const s = game.score;
    if (s.phase === 'title') {
      ctx.fillStyle = 'rgba(8,12,16,0.72)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BACKYARD CUP', CFG.W / 2, 190);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('5v5 street soccer · 3 minutes · first to 3 wins', CFG.W / 2, 240);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('WASD / arrows — move    Mouse — aim', CFG.W / 2, 320);
      ctx.fillText('Left click / Space — pass    Right click / hold Shift — shoot (hold = power)', CFG.W / 2, 352);
      ctx.fillText('X — tackle    Tab — switch player    P pause · R restart · M mute', CFG.W / 2, 384);
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('Click or press Enter to kick off', CFG.W / 2, 460);
    } else if (s.phase === 'goal') {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 72px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.banner, CFG.W / 2, CFG.H / 2 - 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(s.bannerSub, CFG.W / 2, CFG.H / 2 + 16);
    } else if (s.phase === 'over') {
      ctx.fillStyle = 'rgba(8,12,16,0.72)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.banner, CFG.W / 2, 250);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(s.bannerSub, CFG.W / 2, 310);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press R to play again', CFG.W / 2, 380);
    } else if (game.paused) {
      ctx.fillStyle = 'rgba(8,12,16,0.6)';
      ctx.fillRect(0, 0, CFG.W, CFG.H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CFG.W / 2, CFG.H / 2);
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
