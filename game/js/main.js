// Ember Strikers — game loop: phases, human control, goals, penalties.
// Everything mutable lives in the match state (state.js); this file drives it.
import { VIEW, PITCH, SPEED, STAMINA, MATCH, DIFFICULTY } from './config.js';
import { makeMatch, resetKickoff, advanceClock, clockText, gradeMatch, makePenalties } from './state.js';
import { stepBall, bouncePosts, keepOnPitch, separate, outOfBounds, dist, clamp } from './physics.js';
import { runTeamAi, aiPenaltyKeeper, aiPenaltyKick, releaseBall } from './ai.js';
import { drawGame } from './render.js';
import { updateCamera, screenToWorld } from './camera.js';
import { makeInput, bindInput, moveVector, drainPressed, switchActive, clickSelect } from './input.js';
import { ensureAudio, sfxWhistle, sfxKick, sfxPost, sfxCheer, sfxSave, sfxPass, sfxClick } from './audio.js';
import { stageShot } from './shots.js';
import { range, bell } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const shotNum = parseInt(params.get('shot') || '0', 10) || 0;

let m = makeMatch('PRO');
let input = makeInput();
let selectedDiff = 'PRO';
let t = 0;
let last = performance.now();

bindInput(input, canvas);

// Exposed for headless playtests: read state, force a goal, fast-forward time.
window.__ember = {
  get state() { return m; },
  get phase() { return m.phase; },
  start(diff) { startMatch(diff || selectedDiff); },
  forceGoal(side) { onGoal(side === 'away' ? m.away[4] : m.home[4], side); },
  setClock(min, sec) { m.clockMinutes = min; m.clockSeconds = sec; },
  press(action) { input.pressed.push(action); },
  keys: input.keys,
};

if (shotNum >= 1 && shotNum <= 4) {
  stageShot(m, shotNum);
  m.paused = false;
} else {
  m.phase = 'menu';
}

function startMatch(diffKey) {
  selectedDiff = diffKey;
  m = makeMatch(diffKey);
  m.difficultyKey = diffKey;
  resetKickoff(m, true);
  m.phase = 'kickoff'; m.phaseT = 0;
  m.banner = 'KICK OFF'; m.bannerSub = 'EMBER STRIKERS vs ASH ROVERS';
  m.bannerColor = '#ffb703'; m.bannerT = 0;
  ensureAudio(m.muted);
  sfxWhistle(false);
}

// Human pass: to the teammate best lined up with the movement direction.
function humanPass() {
  const p = m.active;
  if (m.ball.owner !== p) return;
  const mv = moveVector(input);
  const mates = m.home.filter((q) => q !== p && q.role !== 'keeper');
  if (mates.length === 0) return;
  let best = null; let bestScore = -Infinity;
  for (const q of mates) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx * mv.x + dy * mv.y) / d;
    const open = dist(q.x, q.y, m.away[4].x, m.away[4].y);
    const score = align * 2 + (d < 320 ? 1 : 0) + open / 400;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  const target = best;
  const d = dist(p.x, p.y, target.x, target.y);
  const err = bell(m.rng) * (d / 22);
  // Arrive at the target at a trappable pace: the ball loses ~0.3/s of speed
  // to friction, so start at 200 + 0.3 * distance and stop near their feet.
  const power = clamp(200 + d * 0.3, 240, 400);
  releaseBall(m, p, target.x + err, target.y + err, power, 0);
  m.stats.passesHome++;
  p.stamina = Math.max(0, p.stamina - STAMINA.passCost);
  sfxPass();
  // A pass counts as good when a teammate reaches it first — checked on catch.
  m.pendingPass = { target, ok: true };
}

// Human shot: power by distance and stamina, aimed at the far goal.
function humanShoot() {
  const p = m.active;
  if (m.ball.owner !== p) return;
  const goalX = PITCH.x + PITCH.w;
  const gy = PITCH.y + PITCH.h / 2;
  const mv = moveVector(input);
  const aimY = gy + (mv.y * 70) + bell(m.rng) * 26;
  const d = dist(p.x, p.y, goalX, aimY);
  const staminaFactor = 0.7 + (p.stamina / 100) * 0.5;
  const power = Math.min(SPEED.shotMax, (SPEED.shot + (280 - d) * 0.6) * staminaFactor);
  const rise = m.rng() < 0.45 ? SPEED.shotRise * 0.8 : 0;
  m.lastShooter = p;
  releaseBall(m, p, goalX, aimY, power, rise);
  m.stats.shotsHome++;
  p.stamina = Math.max(0, p.stamina - STAMINA.shotCost);
  sfxKick(power / SPEED.shotMax);
}

// A goal happened: score it, celebrate, then reset for the next kickoff.
function onGoal(scorer, side) {
  if (side === 'home') {
    m.scoreHome++;
    m.stats.goalsHome.push(scorer.name);
  } else {
    m.scoreAway++;
    m.stats.goalsAway.push(scorer.name);
  }
  m.scorer = scorer;
  scorer.celebrate = 99;
  m.kickoffSide = side === 'home' ? 'away' : 'home'; // conceding side restarts
  m.phase = 'goal'; m.phaseT = 0;
  m.banner = 'GOOOL!';
  m.bannerSub = `${scorer.name.toUpperCase()} #${scorer.num} — ${m.scoreHome} - ${m.scoreAway}`;
  m.bannerColor = '#ffb703'; m.bannerT = 0;
  m.shake = 1;
  m.crowdExcite = 1;
  spawnConfetti();
  sfxCheer();
  // The conceding keeper drops to the turf.
  const keeper = side === 'home' ? m.away[0] : m.home[0];
  keeper.down = 2.5;
}

function spawnConfetti() {
  const gx = m.scoreHome > m.scoreAway ? PITCH.x + PITCH.w - 100 : PITCH.x + 100;
  for (let i = 0; i < 110; i++) {
    m.confetti.push({
      x: gx + range(m.rng, -240, 240), y: PITCH.y + range(m.rng, -40, 120),
      vx: range(m.rng, -40, 40), vy: range(m.rng, 20, 90),
      rot: range(m.rng, 0, Math.PI * 2), i,
    });
  }
}

// Ball out of play: a simple restart — the other side takes it from the spot.
function handleOut() {
  const b = m.ball;
  const last = b.lastTouch;
  b.x = clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  b.y = clamp(b.y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  const taker = last === 'home' ? m.away[2] : m.home[2];
  taker.x = b.x; taker.y = b.y + 24;
  b.owner = taker; taker.hasBall = true;
  b.lastTouch = taker.team;
  m.outText = 'BALL OUT — RESTART'; m.outT = 1.4;
}

// The loose ball can be picked up by whoever reaches it first.
function checkPickup() {
  const b = m.ball;
  if (b.owner || b.z > 26) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 420) return; // too hot to trap
  for (const p of [...m.home, ...m.away]) {
    if (p.down > 0 || p.dive > 0) continue;
    if (dist(p.x, p.y, b.x, b.y) < 20) {
      b.owner = p; p.hasBall = true;
      b.lastTouch = p.team;
      b.vx = 0; b.vy = 0; b.vz = 0;
      // The human side auto-switches to whoever receives the ball.
      if (p.team === 'home') m.active = p;
      if (m.pendingPass && p.team === 'home') {
        m.stats.passOkHome++;
        m.pendingPass = null;
      }
      break;
    }
  }
}

// Keeper save: a diving keeper who meets a fast ball knocks it away.
function checkKeeperSave() {
  const b = m.ball;
  if (b.owner) return;
  for (const keeper of [m.home[0], m.away[0]]) {
    if (keeper.dive <= 0) continue;
    if (dist(keeper.x, keeper.y, b.x, b.y) < 30 && b.z < 40) {
      const away = keeper.team === 'home' ? 1 : -1;
      b.vx = away * 260; b.vy = range(m.rng, -160, 160); b.vz = 120;
      if (keeper.team === 'home') m.stats.savesHome++;
      else m.stats.savesAway++;
      m.outText = 'GREAT SAVE!'; m.outT = 1.2;
      sfxSave();
      keeper.dive = 0;
      return;
    }
  }
}

// One update step while the match is live.
function updatePlay(dt) {
  advanceClock(m, dt);
  const p = m.active;
  // Human movement.
  const mv = moveVector(input);
  const sprinting = input.keys.has('sprint') && p.stamina > 0;
  let speed = sprinting ? SPEED.sprint : SPEED.walk;
  if (p.stamina < STAMINA.tiredBelow) speed = SPEED.tired;
  if (mv.x !== 0 || mv.y !== 0) {
    p.vx += mv.x * SPEED.accel * dt;
    p.vy += mv.y * SPEED.accel * dt;
    const s = Math.hypot(p.vx, p.vy);
    if (s > speed) { p.vx = (p.vx / s) * speed; p.vy = (p.vy / s) * speed; }
  } else {
    p.vx *= 0.8; p.vy *= 0.8;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  keepOnPitch(p);
  // Stamina: sprint drains, walking recovers.
  if (sprinting && (mv.x !== 0 || mv.y !== 0)) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else if (mv.x === 0 && mv.y === 0) {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.recoverIdle * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.recoverWalk * dt);
  }
  // AI for both sides (human side skips the active player).
  runTeamAi(m, 'home', dt);
  runTeamAi(m, 'away', dt);
  for (const q of [...m.home, ...m.away]) {
    keepOnPitch(q);
    if (q !== m.active) {
      q.stamina = Math.min(STAMINA.max, q.stamina + STAMINA.recoverWalk * dt * 0.5);
    }
  }
  separate([...m.home, ...m.away]);
  // Ball.
  const goal = stepBall(m, dt);
  if (bouncePosts(m)) sfxPost();
  checkKeeperSave();
  checkPickup();
  if (goal === 'goal-home') onGoal(scorerOf(m, 'home'), 'home');
  else if (goal === 'goal-away') onGoal(scorerOf(m, 'away'), 'away');
  else if (outOfBounds(m)) handleOut();
  // Possession tracking.
  if (m.ball.owner) {
    if (m.ball.owner.team === 'home') m.possession.home += dt;
    else m.possession.away += dt;
  }
  // Clock ends: half-time at 45, full-time at 90.
  if (m.clockMinutes >= MATCH.halfMinutes && m.clockMinutes < MATCH.halfMinutes + 1
      && m.phase === 'play' && !m.halfDone) {
    m.halfDone = true;
    m.phase = 'halftime'; m.phaseT = 0;
    m.banner = 'HALF TIME'; m.bannerSub = `${m.scoreHome} - ${m.scoreAway}`;
    m.bannerColor = '#ffffff'; m.bannerT = 0;
    sfxWhistle(true);
  }
  if (m.clockMinutes >= MATCH.fullMinutes) {
    endMatch();
  }
}

function scorerOf(m, side) {
  // The shooter who last struck it, when they play for the scoring side;
  // otherwise the scoring side's striker (an own goal by the other side).
  if (m.lastShooter && m.lastShooter.team === side) return m.lastShooter;
  const team = side === 'home' ? m.home : m.away;
  return team[4];
}

// The whistle at 90:00 — full-time, or penalties when level.
function endMatch() {
  m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
  m.grade = gradeMatch(m);
  sfxWhistle(true);
  if (m.scoreHome === m.scoreAway) {
    m.pens = makePenalties();
    m.phase = 'penalties'; m.phaseT = 0;
    m.banner = null;
  } else {
    m.phase = 'fulltime'; m.phaseT = 0;
    m.banner = 'FULL TIME';
    m.bannerSub = `${m.scoreHome} - ${m.scoreAway}`;
    m.bannerColor = '#ffffff'; m.bannerT = 0;
  }
}

// Penalty shootout: aim with arrows, SPACE to shoot; the keeper dives.
function updatePenalties(dt, actions) {
  const pen = m.pens;
  pen.stateT += dt;
  for (const a of actions) {
    if (a === 'left') pen.aim = Math.max(-1, pen.aim - 1);
    if (a === 'right') pen.aim = Math.min(1, pen.aim + 1);
    if (a === 'pass' && pen.state === 'aim') takePenalty();
  }
  if (pen.state === 'flying' && pen.stateT > 0.9) {
    pen.state = 'aim';
    pen.stateT = 0;
    if (pen.result) {
      m.phase = 'fulltime'; m.phaseT = 0;
      m.banner = null;
      return;
    }
    // Next kick, alternating sides.
    pen.turn = pen.turn === 'home' ? 'away' : 'home';
    if (pen.turn === 'away' && pen.state === 'aim') {
      // The away side kicks at once: pick a corner, keeper guesses.
      takeAiPenalty();
    }
  }
}

function takePenalty() {
  const pen = m.pens;
  const keeperGuess = aiPenaltyKeeper(m);
  const scored = keeperGuess !== pen.aim && m.rng() > 0.08;
  pen.homeMade += scored ? 1 : 0;
  pen.homeTaken += 1;
  pen.log.push(`EMBER ${scored ? 'scores' : 'misses'} (${pen.aim})`);
  pen.state = 'flying'; pen.stateT = 0;
  if (scored) { sfxCheer(); m.crowdExcite = 1; }
  else sfxSave();
  decideShootout();
}

function takeAiPenalty() {
  const pen = m.pens;
  const aim = aiPenaltyKick(m);
  const keeperGuess = m.rng() < 0.55 ? aiPenaltyKeeper(m) : aim; // home keeper reads it sometimes
  const scored = keeperGuess !== aim && m.rng() > 0.08;
  pen.awayMade += scored ? 1 : 0;
  pen.awayTaken += 1;
  pen.log.push(`ASH ${scored ? 'scores' : 'misses'} (${aim})`);
  pen.state = 'flying'; pen.stateT = 0;
  if (scored) sfxCheer();
  else sfxSave();
  decideShootout();
}

function decideShootout() {
  const pen = m.pens;
  if (pen.homeTaken < 3 || pen.awayTaken < 3) return;
  if (pen.homeMade !== pen.awayMade) {
    pen.result = pen.homeMade > pen.awayMade ? 'home' : 'away';
    if (pen.result === 'home') { m.scoreHome += 1; }
    else { m.scoreAway += 1; }
  } else {
    // Sudden death: one more round each.
    pen.round += 1;
  }
}

// One-shot actions from the keyboard queue, per phase.
function handleActions(actions) {
  for (const a of actions) {
    if (a === 'mute') {
      m.muted = !m.muted;
      ensureAudio(m.muted);
      continue;
    }
    if (m.phase === 'menu') {
      if (a === 'diff1') selectedDiff = 'AMATEUR';
      if (a === 'diff2') selectedDiff = 'PRO';
      if (a === 'diff3') selectedDiff = 'LEGEND';
      if (a === 'confirm') { sfxClick(); startMatch(selectedDiff); }
      continue;
    }
    if (m.phase === 'fulltime') {
      if (a === 'confirm' || a === 'restart') startMatch(selectedDiff);
      continue;
    }
    if (m.phase === 'penalties') {
      // Aim and shoot are handled inside updatePenalties.
      continue;
    }
    if (a === 'pause') {
      if (m.phase === 'play' || m.phase === 'kickoff') {
        m.paused = !m.paused;
        sfxClick();
      }
      continue;
    }
    if (a === 'restart') { startMatch(selectedDiff); continue; }
    if (m.paused) continue;
    if (m.phase === 'play') {
      if (a === 'pass') humanPass();
      if (a === 'shoot') humanShoot();
      if (a === 'switchPrev') switchActive(m, -1);
      if (a === 'switchNext') switchActive(m, 1);
    }
  }
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    if (m.phase === 'play' && !m.paused) {
      const w = screenToWorld(m.cam, input.mouse.x, input.mouse.y);
      clickSelect(m, w.x, w.y);
    }
  }
}

// Confetti drift and crowd excitement decay, every frame.
function updateEffects(dt) {
  for (const c of m.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += dt * 3;
    c.vy += 30 * dt;
  }
  m.confetti = m.confetti.filter((c) => c.y < VIEW.h + 20);
  if (m.crowdExcite > 0) m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.25);
  if (m.shake > 0) m.shake = Math.max(0, m.shake - dt * 1.6);
  if (m.banner) m.bannerT += dt;
  if (m.outT > 0) m.outT -= dt;
  for (const p of [...m.home, ...m.away]) {
    if (p.celebrate > 0) p.celebrate -= dt;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  const actions = drainPressed(input);
  handleActions(actions);
  if (shotNum >= 1 && shotNum <= 4) {
    // Frozen staged frame: only effects drift, so the shot is stable.
    updateEffects(dt);
    updateCamera(m, dt);
    drawGame(ctx, m, t, selectedDiff);
    requestAnimationFrame(frame);
    return;
  }
  if (!m.paused) {
    if (m.phase === 'kickoff') {
      m.phaseT += dt;
      if (m.phaseT > MATCH.kickoffSeconds) {
        m.phase = 'play'; m.phaseT = 0;
        m.banner = null;
      }
    } else if (m.phase === 'play') {
      updatePlay(dt);
    } else if (m.phase === 'goal') {
      m.phaseT += dt;
      advanceClock(m, dt * 0.2);
      if (m.phaseT > MATCH.goalCelebrateSeconds) {
        resetKickoff(m, m.kickoffSide === 'home');
        m.banner = null;
      }
    } else if (m.phase === 'halftime') {
      m.phaseT += dt;
      if (m.phaseT > MATCH.halftimeSeconds) {
        resetKickoff(m, false);
        m.banner = null;
      }
    } else if (m.phase === 'penalties') {
      updatePenalties(dt, actions);
    }
    updateEffects(dt);
  }
  updateCamera(m, dt);
  drawGame(ctx, m, t, selectedDiff);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
