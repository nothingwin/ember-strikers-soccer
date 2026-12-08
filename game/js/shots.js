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
  // The live stats panel (T) is open: the cover shows the match data
  // alongside the play — shots, accuracy, corners, fouls, possession.
  m.statsOpen = true;
  m.stats.shotsHome = 5; m.stats.shotsAway = 3;
  m.stats.passesHome = 34; m.stats.passesAway = 22;
  m.stats.passOkHome = 28; m.stats.passOkAway = 15;
  m.stats.cornersHome = 2; m.stats.cornersAway = 1;
  m.stats.foulsHome = 3; m.stats.foulsAway = 4;
  m.possession.home = 58; m.possession.away = 42;
  snapCamera(m, VIEW.w / 2, VIEW.h / 2, 1.0);
}

// Shot 2 — the instant replay: the same goal moment as before, but framed
// the way the game now shows it back — letterbox bars, the REPLAY tag and
// the scorer's name in the lower bar, the ball a frame from the net.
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
  m.ball.x = PITCH.x + PITCH.w - 4; m.ball.y = PITCH.y + PITCH.h / 2 - 8; m.ball.z = 0;
  m.ball.vx = 300; m.ball.vy = 0; m.ball.vz = 0;
  m.ball.trail = [];
  for (let i = 1; i <= 10; i++) {
    m.ball.trail.push({ x: m.ball.x - i * 14, y: m.ball.y + i * 0.5, z: 0 });
  }
  m.banner = null;
  m.replay = { frames: [], dur: 1.9, side: 'home', scorer: 'KITO #9', score: '2 - 1' };
  m.replayActive = true;
  m.netFx = { side: 'right', t: 0.3 };
  m.scorer = scorer;
  burstConfetti(m, PITCH.x + PITCH.w - 120, PITCH.y + 120);
  m.crowdExcite = 1;
  m.shake = 0.4;
  // Tight on the goalmouth: ball about to ripple the net, keeper down,
  // scorer big — all inside the replay letterbox.
  snapCamera(m, PITCH.x + PITCH.w - 100, PITCH.y + PITCH.h / 2 - 60, 1.55);
}

// Shot 3 — the corner kick: an inswinger from the bottom-right corner is
// dropping into a packed six-yard box at head height, the keeper coming
// out through traffic, the striker (active, gold ring) about to meet it.
export function stageCorner(m) {
  m.phase = 'play'; m.phaseT = 0;
  m.weather = 'RAIN'; // the corner comes in through the rain: streaks,
  // splashes and a darker wet pitch on top of the set piece
  m.scoreHome = 1; m.scoreAway = 1;
  m.clockMinutes = 83; m.clockSeconds = 17;
  m.stats.cornersHome = 5; m.stats.cornersAway = 2;
  place(m.home[0], 0.05, 0.50);
  place(m.home[1], 0.55, 0.50);
  place(m.home[2], 0.90, 0.62); // attacking the cross
  place(m.home[3], 0.995, 0.97); // the taker, still in the corner arc
  place(m.home[4], 0.93, 0.46); // striker at the near post
  place(m.away[0], 0.955, 0.53); // keeper coming out to claim
  place(m.away[1], 0.915, 0.43); // marking the striker
  place(m.away[2], 0.885, 0.65);
  place(m.away[3], 0.80, 0.33);
  place(m.away[4], 0.78, 0.70);
  const striker = m.home[4];
  m.active = striker;
  striker.stamina = 57;
  m.ball.owner = null;
  m.ball.x = pitchX(0.905); m.ball.y = pitchY(0.55); m.ball.z = 62;
  m.ball.vx = 300; m.ball.vy = -30; m.ball.vz = -40;
  // The inswinger's path: a quadratic arc back to the corner flag, the
  // ball climbing off the taker's boot then dipping toward the box.
  const cx = pitchX(0.995), cy = pitchY(0.97);
  const qx = pitchX(0.99), qy = pitchY(0.60);
  m.ball.trail = [];
  for (let i = 1; i <= 14; i++) {
    const f = i / 14;
    const x = (1 - f) * (1 - f) * m.ball.x + 2 * (1 - f) * f * qx + f * f * cx;
    const y = (1 - f) * (1 - f) * m.ball.y + 2 * (1 - f) * f * qy + f * f * cy;
    m.ball.trail.push({ x, y, z: Math.max(0, 62 * (1 - f) - 10 * Math.sin(f * Math.PI)) });
  }
  m.outText = 'CORNER KICK'; m.outT = 1.4;
  m.crowdExcite = 0.8;
  m.confetti = [];
  // Tight on the box: the corner arc bottom-right, the cross mid-flight,
  // the pack and the keeper all in frame.
  snapCamera(m, pitchX(0.90), pitchY(0.57), 1.6);
}

// Shot 4 — full-time: the CUP RUN final, won 3-2 — gold trophy beside
// the header, the champions line, scorers with minutes, the stats table,
// a grade, play again.
export function stageFullTime(m) {
  m.phase = 'fulltime'; m.phaseT = 0;
  m.cup = 'FINAL'; m.cupNote = 'champion';
  m.scoreHome = 3; m.scoreAway = 2;
  m.clockMinutes = 90; m.clockSeconds = 0;
  m.stats.shotsHome = 14; m.stats.shotsAway = 9;
  m.stats.passesHome = 87; m.stats.passesAway = 64;
  m.stats.passOkHome = 71; m.stats.passOkAway = 45;
  m.stats.savesHome = 4; m.stats.savesAway = 6;
  m.stats.cornersHome = 6; m.stats.cornersAway = 3;
  m.stats.foulsHome = 8; m.stats.foulsAway = 11;
  m.stats.goalsHome = [
    { name: 'Kito', min: 23 }, { name: 'Kito', min: 67 }, { name: 'Senja', min: 81 },
  ];
  m.stats.goalsAway = [{ name: 'Jaka', min: 12 }, { name: 'Tio', min: 74 }];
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
  if (n === 3) { stageCorner(m); return true; }
  if (n === 4) { stageFullTime(m); return true; }
  return false;
}
