// Ember Strikers — config: every number that shapes the pitch, the players
// and the match lives here, so tuning never touches game logic.
export const VIEW = { w: 1024, h: 640 };

// The pitch rectangle, with stands drawn around it on all four sides.
export const PITCH = {
  x: 76, y: 96, w: 872, h: 472,
  goalDepth: 20, goalHalf: 62, boxW: 118, boxH: 190, sixW: 52, sixH: 96,
};
export const GOAL = {
  left: { x: PITCH.x, y: PITCH.y + PITCH.h / 2 },
  right: { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 },
};

// Palette: floodlit night grass, warm home kits, cool away kits.
export const PALETTE = {
  grassA: '#2e8b3a', grassB: '#2a7f35', grassLine: 'rgba(255,255,255,0.85)',
  stand: '#1c2436', standSeat: '#31405e', crowdDot: ['#ffd166', '#ef476f', '#f8f9fa', '#06d6a0', '#118ab2'],
  home: '#e8491d', homeTrim: '#ffd166', homeSkin: '#e8b98a',
  away: '#25406e', awayTrim: '#9fc1ff', awaySkin: '#c98f5f',
  ball: '#f8f9fa', ballPanel: '#222222',
  hud: '#10182b', hudText: '#f8f9fa', accent: '#ffb703',
};

// Match pacing: a full 90 minutes runs in about three real minutes.
export const MATCH = {
  halfMinutes: 45, fullMinutes: 90,
  secondsPerMatchMinute: 2.0,
  goalCelebrateSeconds: 3.0,
  kickoffSeconds: 1.6,
  halftimeSeconds: 3.0,
  penaltyKicksEach: 3,
};

// Player movement and ball physics.
export const SPEED = {
  walk: 132, sprint: 208, tired: 96,
  accel: 900, dribble: 118,
  pass: 430, passMax: 560, shot: 640, shotMax: 820,
  ballFriction: 0.62, ballStop: 12, ballRoll: 0.995,
  shotRise: 300, gravity: 620,
};
export const STAMINA = {
  max: 100, sprintDrain: 26, recoverWalk: 7, recoverIdle: 12,
  tiredBelow: 25, passCost: 4, shotCost: 9,
};

// Difficulty shapes how quick and how aggressive the away side plays.
export const DIFFICULTY = {
  AMATEUR: { label: 'AMATEUR', aiSpeed: 0.86, press: 1, keeper: 0.42, shotErr: 34 },
  PRO: { label: 'PRO', aiSpeed: 1.0, press: 2, keeper: 0.58, shotErr: 22 },
  LEGEND: { label: 'LEGEND', aiSpeed: 1.12, press: 2, keeper: 0.74, shotErr: 13 },
};

// The two squads. Numbers and names are invented for this game.
export const HOME_TEAM = {
  name: 'EMBER STRIKERS', short: 'EMB', color: PALETTE.home, trim: PALETTE.homeTrim,
  players: [
    { name: 'Langit', num: 1, role: 'keeper' },
    { name: 'Bara', num: 4, role: 'back' },
    { name: 'Senja', num: 10, role: 'mid' },
    { name: 'Arka', num: 7, role: 'wing' },
    { name: 'Kito', num: 9, role: 'striker' },
  ],
};
export const AWAY_TEAM = {
  name: 'ASH ROVERS', short: 'ASH', color: PALETTE.away, trim: PALETTE.awayTrim,
  players: [
    { name: 'Wira', num: 1, role: 'keeper' },
    { name: 'Dodi', num: 4, role: 'back' },
    { name: 'Rian', num: 10, role: 'mid' },
    { name: 'Tio', num: 7, role: 'wing' },
    { name: 'Jaka', num: 9, role: 'striker' },
  ],
};

// Base formation spots, as fractions of the pitch (0..1 across, 0..1 down).
// Home attacks right, away attacks left; away spots are mirrored at setup.
export const FORMATION = [
  { x: 0.06, y: 0.50 }, // keeper
  { x: 0.26, y: 0.26 }, // back
  { x: 0.42, y: 0.62 }, // mid
  { x: 0.58, y: 0.24 }, // wing
  { x: 0.72, y: 0.52 }, // striker
];

// Where a kickoff resets the two sides (fractions, home side).
export const KICKOFF_SPOTS = [
  { x: 0.06, y: 0.50 },
  { x: 0.30, y: 0.22 },
  { x: 0.46, y: 0.55 },
  { x: 0.48, y: 0.42 },
  { x: 0.52, y: 0.50 },
];

// Crowd: how many dots per stand band, and how high they jump on a goal.
export const CROWD = { top: 150, bottom: 150, left: 34, right: 34, jump: 9 };

// Shot-mode staging: which scene each ?shot= number builds (see shots.js).
export const SHOT_SCENES = {
  1: 'cover-midfield-battle',
  2: 'goal-moment',
  3: 'corner-kick-cross',
  4: 'full-time-table',
};

// On-screen help shown on the menu, in my own wording.
export const HELP_LINES = [
  'WASD / arrows — move the circled player',
  'SPACE — pass to a teammate',
  'X — shoot at the far goal',
  'SHIFT — sprint (drains stamina)',
  'Q / E — switch player   P — pause   M — mute',
];
