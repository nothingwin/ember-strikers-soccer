// Screenshot staging: ?shot=N builds a frozen peak moment on top of the real
// match state, so every screenshot is a render of the actual game code.
import { PITCH, VIEW } from './config.js';
import { makeRng, GAME_SEED } from './rng.js';
import { pitchX, pitchY } from './state.js';
import { snapCamera } from './camera.js';
import { range } from './rng.js';

function place(p, fx, fy) {
  p.x = pitchX(fx); p.y = pitchY(fy);
  p.vx = 0; p.vy = 0; p.hasBall = false; p.dive = 0; p.down = 0; p.celebrate = 0;
  p.stamina = 55 + ((p.num * 37) % 40);
}

// Confetti pieces frozen in a seeded burst above the goal.
function burstConfetti(m, cx, cy) {
  const rng = makeRng(GAME_SEED + 99);
  m.confetti = [];
  for (let i = 0; i < 90; i++) {
    m.confetti.push({
      x: cx + range(rng, -260, 260), y: cy + range(rng, -150, 90),
      vx: range(rng, -30, 30), vy: range(rng, 10, 60),
      rot: range(rng, 0, Math.PI * 2), i,
    });
  }
}

// Shot 1 — cover: midfield battle, both goals in frame, ball at the active
// player's feet, scoreboard reading 1-0 at 67:24. The attack is clustered
// on the right so the frame reads as a move building, not an empty field:
// a long pass trail runs from Senja to the carrier Kito.
export function stageCover(m) {
  m.phase = 'play'; m.phaseT = 0;
  m.scoreHome = 1; m.scoreAway = 0;
  m.clockMinutes = 67; m.clockSeconds = 24;
  place(m.home[0], 0.05, 0.50);
  place(m.home[1], 0.46, 0.74);
  place(m.home[2], 0.58, 0.30);
  place(m.home[3], 0.62, 0.66);
  place(m.home[4], 0.68, 0.50);
  place(m.away[0], 0.95, 0.50);
  place(m.away[1], 0.74, 0.26);
  place(m.away[2], 0.60, 0.52);
  place(m.away[3], 0.76, 0.62);
  place(m.away[4], 0.72, 0.38);
  m.active = m.home[4];
  m.active.stamina = 68;
  m.ball.owner = m.active;
  m.active.hasBall = true;
  m.ball.x = m.active.x; m.ball.y = m.active.y - 6; m.ball.z = 0;
  // The pass that just arrived: a dotted line from Senja to Kito.
  const from = m.home[2];
  m.ball.trail = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    m.ball.trail.push({
      x: from.x + (m.active.x - from.x) * f,
      y: from.y + (m.active.y - from.y) * f + Math.sin(f * Math.PI) * -14,
      z: 0,
    });
  }
  m.crowdExcite = 0.6;
  m.confetti = [];
  snapCamera(m, VIEW.w / 2, VIEW.h / 2, 1.0);
}

// Shot 2 — the goal moment: ball crossing the right goal line, GOOOL! banner,
// confetti, the away keeper on the ground, the scorer celebrating.
export function stageGoal(m) {
  m.phase = 'goal'; m.phaseT = 0;
  m.scoreHome = 2; m.scoreAway = 1;
  m.clockMinutes = 78; m.clockSeconds = 41;
  place(m.home[0], 0.05, 0.50);
  place(m.home[1], 0.30, 0.70);
  place(m.home[2], 0.55, 0.30);
  place(m.home[3], 0.72, 0.60);
  place(m.home[4], 0.86, 0.50);
  place(m.away[0], 0.95, 0.50);
  place(m.away[1], 0.74, 0.26);
  place(m.away[2], 0.62, 0.66);
  place(m.away[3], 0.80, 0.34);
  place(m.away[4], 0.70, 0.52);
  const keeper = m.away[0];
  keeper.down = 99; // stays down for the frozen frame
  const scorer = m.home[4];
  scorer.celebrate = 99;
  m.active = scorer;
  m.ball.owner = null;
  m.ball.x = PITCH.x + PITCH.w + 10; m.ball.y = PITCH.y + PITCH.h / 2 - 8; m.ball.z = 0;
  m.ball.vx = 300; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.trail = [];
  for (let i = 1; i <= 10; i++) {
    m.ball.trail.push({ x: m.ball.x - i * 14, y: m.ball.y + i * 0.5, z: 0 });
  }
  m.banner = 'GOOOL!'; m.bannerSub = 'KITO #9 — EMBER STRIKERS LEAD 2-1';
  m.bannerColor = '#ffb703'; m.bannerT = 1;
  m.scorer = scorer;
  burstConfetti(m, PITCH.x + PITCH.w - 120, PITCH.y + 120);
  m.crowdExcite = 1;
  m.shake = 0.4;
  // Tight on the goalmouth: ball in the net, keeper down, scorer big.
  // Camera centre sits above the goal line so the ball lands below the
  // GOOOL! band instead of dimming behind it.
  snapCamera(m, PITCH.x + PITCH.w - 100, PITCH.y + PITCH.h / 2 - 60, 1.55);
}

// Shot 3 — the long-range strike: ball high in the air with a trail, the
// keeper diving, the shooter's stamina bar visible in the HUD.
export function stageStrike(m) {
  m.phase = 'play'; m.phaseT = 0;
  m.scoreHome = 1; m.scoreAway = 1;
  m.clockMinutes = 54; m.clockSeconds = 8;
  place(m.home[0], 0.05, 0.50);
  place(m.home[1], 0.32, 0.74);
  place(m.home[2], 0.58, 0.28);
  place(m.home[3], 0.64, 0.58);
  place(m.home[4], 0.66, 0.50);
  place(m.away[0], 0.94, 0.50);
  place(m.away[1], 0.72, 0.30);
  place(m.away[2], 0.60, 0.66);
  place(m.away[3], 0.76, 0.62);
  place(m.away[4], 0.58, 0.44);
  const shooter = m.home[4];
  m.active = shooter;
  shooter.stamina = 34; // tired after the sprint that set this up
  const keeper = m.away[0];
  keeper.dive = 99;
  keeper.diveX = 40; keeper.diveY = -260;
  keeper.x = PITCH.x + PITCH.w - 34; keeper.y = PITCH.y + PITCH.h / 2 - 44;
  m.ball.owner = null;
  m.ball.x = pitchX(0.85); m.ball.y = pitchY(0.44); m.ball.z = 78;
  m.ball.vx = 620; m.ball.vy = -40; m.ball.vz = 60;
  m.ball.trail = [];
  for (let i = 1; i <= 14; i++) {
    m.ball.trail.push({ x: m.ball.x - i * 16, y: m.ball.y + i * 3, z: Math.max(0, 78 - i * 6) });
  }
  m.crowdExcite = 0.5;
  m.confetti = [];
  // Tight on the shooter and the goal: ball big mid-flight, keeper diving.
  snapCamera(m, pitchX(0.78), pitchY(0.47), 1.45);
}

// Shot 4 — full-time: big final score, the stats table, a grade, play again.
export function stageFullTime(m) {
  m.phase = 'fulltime'; m.phaseT = 0;
  m.scoreHome = 3; m.scoreAway = 2;
  m.clockMinutes = 90; m.clockSeconds = 0;
  m.stats.shotsHome = 14; m.stats.shotsAway = 9;
  m.stats.passesHome = 87; m.stats.passesAway = 64;
  m.stats.passOkHome = 71; m.stats.passOkAway = 45;
  m.stats.savesHome = 4; m.stats.savesAway = 6;
  m.stats.goalsHome = ['Kito', 'Kito', 'Senja'];
  m.stats.goalsAway = ['Jaka', 'Tio'];
  m.possession.home = 58; m.possession.away = 42;
  m.grade = 'A';
  m.confetti = [];
  m.banner = null;
  snapCamera(m, VIEW.w / 2, VIEW.h / 2, 1.0);
}

// Dispatch: build the staged scene for ?shot=N, or null for normal play.
export function stageShot(m, n) {
  if (n === 1) { stageCover(m); return true; }
  if (n === 2) { stageGoal(m); return true; }
  if (n === 3) { stageStrike(m); return true; }
  if (n === 4) { stageFullTime(m); return true; }
  return false;
}
