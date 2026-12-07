// ?shot= scene setups: each arranges a fixed, readable moment and then sets
// window.__shotReady so the screenshot tool knows the frame is final.
// Shots: cover | shot | goal | fulltime
import { CFG } from './config.js';

export function setupShot(game, name) {
  const s = game.score;
  const rng = game.rng;
  game.paused = false;
  switch (name) {
    case 'cover': {
      // Kickoff scrum: everyone near the centre circle, 0-0, 2:47 on the clock.
      s.phase = 'play';
      s.home = 0; s.away = 0;
      s.clock = 167;
      game.resetPositions();
      game.ball.owner = game.home.byRole('FW');
      game.ball.stickTo(game.ball.owner);
      game.ball.owner.hasBall = true;
      // Pull both teams toward midfield for a busy frame.
      for (const team of [game.home, game.away]) {
        for (const p of team.players) {
          if (p.role === 'GK') continue;
          p.x += (640 - p.x) * 0.35;
          p.y += (360 - p.y) * 0.25;
        }
      }
      game.controlled = game.home.byRole('FW');
      game.controlled.controlled = true;
      break;
    }
    case 'shot': {
      // Shooting moment: home striker about to hit it, keeper mid-dive.
      s.phase = 'play';
      s.home = 0; s.away = 0;
      s.clock = 132;
      game.resetPositions();
      const fw = game.home.byRole('FW');
      fw.x = 1000; fw.y = 330;
      fw.face = { x: 1, y: 0.1 };
      game.ball.owner = fw;
      game.ball.stickTo(fw);
      fw.hasBall = true;
      game.controlled = fw;
      fw.controlled = true;
      const mf = game.home.byRole('MF1');
      mf.x = 880; mf.y = 250;
      const df = game.away.byRole('DF');
      df.x = 1080; df.y = 420;
      // Keeper already diving toward the far post.
      const gk = game.away.keeperPlayer;
      gk.x = 1190; gk.y = 330;
      game.away.keeper.diving = 0.4;
      game.away.keeper.diveTarget = { x: 1204, y: 300 };
      // Ball already struck, mid-flight toward goal, lifted.
      game.ball.loose();
      game.ball.x = 1060; game.ball.y = 330;
      game.ball.vx = 500; game.ball.vy = -60;
      game.ball.z = 26; game.ball.vz = 60;
      game.ball.shotBy = 'home';
      // Seed the motion trail by hand (shot scenes don't run the update loop).
      game.ball.trail = [];
      for (let i = 9; i >= 1; i--) {
        game.ball.trail.push({ x: 1060 - i * 14, y: 330 + i * 1.7 });
      }
      game.floatText = '';
      break;
    }
    case 'goal': {
      // Goal celebration: GOAL! 1-0, crowd on its feet, teammates closing in.
      s.phase = 'goal';
      s.home = 1; s.away = 0;
      s.clock = 118;
      s.banner = 'GOAL!';
      s.bannerSub = `${CFG.home.name} 1 - 0 ${CFG.away.name}`;
      s.bannerTimer = 99; // hold the frame for the screenshot
      game.resetPositions();
      const fw = game.home.byRole('FW');
      fw.x = 1060; fw.y = 330;
      // Ball in the back of the net, visible.
      game.ball.loose();
      game.ball.x = 1216; game.ball.y = 340;
      game.ball.vx = 0; game.ball.vy = 0;
      // Teammates pile in around the scorer, by the goal.
      for (const p of game.home.players) {
        if (p.role === 'GK') continue;
        p.x += (1060 - p.x) * 0.7;
        p.y += (330 - p.y) * 0.7;
      }
      // Beaten keeper on the ground near the goal.
      const gk = game.away.keeperPlayer;
      gk.x = 1196; gk.y = 400;
      game.away.keeper.diving = 0.4;
      game.controlled = fw;
      fw.controlled = true;
      game.renderer.crowdExcite = 1;
      break;
    }
    case 'fulltime': {
      // Final whistle: FULL TIME 3-1, winners named, restart hint.
      s.phase = 'over';
      s.home = 3; s.away = 1;
      s.clock = 0;
      s.winner = 'home';
      s.banner = 'FULL TIME';
      s.bannerSub = `${CFG.home.full} win 3 - 1!`;
      game.resetPositions();
      game.ball.x = 640; game.ball.y = 360;
      break;
    }
    default:
      return false;
  }
  // Two settle frames so positions/particles land, then signal readiness.
  game.renderer.draw(game);
  game.renderer.draw(game);
  window.__shotReady = true;
  return true;
}

export function shotNames() { return ['cover', 'shot', 'goal', 'fulltime']; }
