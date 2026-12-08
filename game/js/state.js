// Match state: everything about a game that is not drawing or sound.
// One object per match, built fresh at kickoff so restarts are clean.
// Carries the CUP RUN stage, the weather, the replay buffer and the
// live-stats overlay flag alongside the score, clock and stats.
import { PITCH, FORMATION, KICKOFF_SPOTS, MATCH, STAMINA, HOME_TEAM, AWAY_TEAM } from './config.js';
import { makeRng, GAME_SEED, hashSeed } from './rng.js';
import { makeCamera } from './camera.js';

export function pitchX(frac) { return PITCH.x + frac * PITCH.w; }
export function pitchY(frac) { return PITCH.y + frac * PITCH.h; }

export function makePlayer(team, def, index, homeSide) {
  const spot = FORMATION[index];
  const fx = homeSide ? spot.x : 1 - spot.x;
  const fy = spot.y;
  return {
    team: homeSide ? 'home' : 'away', short: team.short, name: def.name, num: def.num, role: def.role,
    x: pitchX(fx), y: pitchY(fy), vx: 0, vy: 0,
    homeX: pitchX(fx), homeY: pitchY(fy),
    stamina: STAMINA.max, hasBall: false, dive: 0, diveX: 0, diveY: 0,
    celebrate: 0, down: 0, seed: hashSeed(team.short + def.name),
  };
}

export function makeMatch(difficultyKey) {
  const rng = makeRng(GAME_SEED);
  const home = HOME_TEAM.players.map((d, i) => makePlayer(HOME_TEAM, d, i, true));
  const away = AWAY_TEAM.players.map((d, i) => makePlayer(AWAY_TEAM, d, i, false));
  return {
    rng, difficultyKey,
    mode: 'FULL',
    cup: null, // CUP RUN stage for this match: 'SEMI' | 'FINAL' | null
    cupNote: null, // cup outcome to show at full time (set by resolveCup)
    weather: 'CLEAR', // or 'RAIN' — a wet pitch changes the ball (physics.js) // FULL | BLITZ | GOLDEN — picked on the menu (keys 4/5/6)
    demo: false, // true while the menu's attract match plays itself
    matchMinutes: MATCH.fullMinutes,
    phase: 'menu', // menu | kickoff | play | goal | halftime | fulltime | penalties | shootoutEnd
    phaseT: 0,
    clockMinutes: 0, clockSeconds: 0,
    scoreHome: 0, scoreAway: 0,
    home, away,
    active: home[4], // the human-controlled player
    ball: {
      x: pitchX(0.5), y: pitchY(0.5), z: 0,
      vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home',
      trail: [],
    },
    possession: { home: 0, away: 0 },
    stats: {
      shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0,
      passOkHome: 0, passOkAway: 0, savesHome: 0, savesAway: 0,
      cornersHome: 0, cornersAway: 0, foulsHome: 0, foulsAway: 0,
      goalsHome: [], goalsAway: [],
    },
    scorer: null, conceding: null,
    banner: null, bannerT: 0,
    shake: 0, crowdExcite: 0, confetti: [],
    cam: makeCamera(), // action camera: zoom follows the ball (render only)
    outText: null, outT: 0,
    comm: null, // commentary ticker line { text, t } — see commentary.js
    commLate: false, // the late-game line is said once per match
    statsOpen: false, // live stats overlay (T) — see overlay.js
    rec: [], // rolling snapshot buffer of open play, feeds the goal replay    replay: null, // { frames, dur, side, scorer } while a replay is queued
    replayActive: false,
    kickoffLong: false, // first kickoff only: longer, with the lineup card
    tactic: 'BALANCED', // home shape chosen at the half-time team talk
    paused: false, muted: false,
    pens: null, // penalty shootout state, built at full-time on a draw
    grade: null,
    message: null,
  };
}

// Put both teams on their kickoff spots; `homeKicks` picks who starts.
export function resetKickoff(m, homeKicks) {
  const spots = KICKOFF_SPOTS;
  m.home.forEach((p, i) => {
    const s = spots[i];
    p.x = pitchX(s.x); p.y = pitchY(s.y); p.vx = 0; p.vy = 0;
    p.hasBall = false; p.dive = 0; p.down = 0; p.celebrate = 0;
  });
  m.away.forEach((p, i) => {
    const s = spots[i];
    p.x = pitchX(1 - s.x); p.y = pitchY(1 - s.y); p.vx = 0; p.vy = 0;
    p.hasBall = false; p.dive = 0; p.down = 0; p.celebrate = 0;
  });
  const kickers = homeKicks ? m.home : m.away;
  const taker = kickers[4];
  m.ball.x = pitchX(0.5); m.ball.y = pitchY(0.5); m.ball.z = 0;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0; m.ball.trail = [];
  m.ball.owner = taker; m.ball.lastTouch = homeKicks ? 'home' : 'away';
  taker.hasBall = true;
  m.active = homeKicks ? m.home[4] : m.home[2];
  m.phase = 'kickoff'; m.phaseT = 0;
}

// Clock helpers: the match clock runs 90 minutes in about three real minutes.
export function clockText(m) {
  const mm = String(Math.floor(m.clockMinutes)).padStart(2, '0');
  const ss = String(Math.floor(m.clockSeconds)).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function advanceClock(m, dt) {
  const rate = 1 / MATCH.secondsPerMatchMinute; // match minutes per real second
  m.clockSeconds += dt * rate * 60;
  while (m.clockSeconds >= 60) {
    m.clockSeconds -= 60;
    m.clockMinutes += 1;
  }
}

export function possessionPct(m) {
  const total = m.possession.home + m.possession.away;
  if (total <= 0) return 50;
  return Math.round((m.possession.home / total) * 100);
}

// Grade the home side's night from shots, passing and the result.
export function gradeMatch(m) {
  const gd = m.scoreHome - m.scoreAway;
  const passRate = m.stats.passesHome > 0
    ? m.stats.passOkHome / m.stats.passesHome : 0;
  let points = 50 + gd * 14 + m.stats.shotsHome * 2 + passRate * 12;
  if (m.scoreHome >= 3) points += 6;
  if (m.scoreHome === 0) points -= 8;
  if (points >= 88) return 'S';
  if (points >= 76) return 'A';
  if (points >= 64) return 'B';
  if (points >= 50) return 'C';
  return 'D';
}

// Best home player by a simple contribution score.
export function manOfMatch(m) {
  let best = m.home[4]; let bestScore = -1;
  for (const p of m.home) {
    const goals = m.stats.goalsHome.filter((g) => g.name === p.name).length;
    const score = goals * 10 + (p.role === 'keeper' ? m.stats.savesHome * 3 : 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

// Penalty shootout state, built when full-time ends level.
export function makePenalties() {
  return {
    round: 0, // 0..2 kicks each
    turn: 'home', // who kicks now
    homeMade: 0, awayMade: 0,
    homeTaken: 0, awayTaken: 0,
    aim: 0, // -1 left, 0 centre, 1 right (chosen by the kicker)
    state: 'aim', // aim | flying | done
    stateT: 0,
    result: null, // 'home' | 'away' once decided
    log: [],
  };
}
