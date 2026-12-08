// Team AI: pressing, zonal cover, keeper dives, and the carrier's decisions.
// The human side's four teammates use the same brain as the away side.
import { PITCH, SPEED, DIFFICULTY, STAMINA } from './config.js';
import { dist, chase, clamp } from './physics.js';
import { range, bell } from './rng.js';

function teamOf(m, side) { return side === 'home' ? m.home : m.away; }
function otherSide(side) { return side === 'home' ? 'away' : 'home'; }

function speedOf(p, diff, sprinting) {
  let s = sprinting ? SPEED.sprint : SPEED.walk;
  if (p.stamina < STAMINA.tiredBelow) s = SPEED.tired;
  return s * diff.aiSpeed;
}

// The two nearest opponents press the carrier; the rest hold their zone
// shifted toward the ball. Keepers stay on their line.
export function runTeamAi(m, side, dt) {
  const diff = DIFFICULTY[m.difficultyKey];
  const mine = teamOf(m, side);
  const foe = teamOf(m, otherSide(side));
  const ball = m.ball;
  const carrier = ball.owner;
  const carrierSide = carrier ? carrier.team : null;
  const defending = carrierSide !== side;

  // Desperation: a side trailing in the last ten minutes sends one extra
  // presser at the carrier.
  const myScore = side === 'home' ? m.scoreHome : m.scoreAway;
  const foeScore = side === 'home' ? m.scoreAway : m.scoreHome;
  const pressN = diff.press + (myScore < foeScore && m.clockMinutes >= 80 ? 1 : 0);
  const pressers = [];
  if (defending && carrier) {
    const outfield = mine.filter((p) => p.role !== 'keeper');
    outfield.sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    pressers.push(...outfield.slice(0, pressN));
  }
  // Support runner: when this side carries into the attacking half, ONE
  // of the wing/striker — the more advanced — makes a run ahead of the
  // ball. (Both running at once tore defences apart in soak testing:
  // 40+ shots against a passive side. One runner, attacking half only.)
  let supportRunner = null;
  if (carrier && carrierSide === side && carrier.role !== 'keeper') {
    const midX = PITCH.x + PITCH.w / 2;
    const attacking = side === 'home' ? ball.x > midX : ball.x < midX;
    if (attacking) {
      const runners = mine.filter((q) => (q.role === 'wing' || q.role === 'striker') && q !== carrier);
      runners.sort((a, b) => (side === 'home' ? b.x - a.x : a.x - b.x));
      supportRunner = runners[0] || null;
    }
  }
  // Marking: the attacking side's support runner is picked up by this
  // side's nearest spare defender, who stays goal-side of him. Without
  // this, soak testing showed the free runner quadrupling shot volume.
  let markTarget = null;
  let marker = null;
  if (carrier && carrierSide === otherSide(side) && carrier.role !== 'keeper') {
    const midX = PITCH.x + PITCH.w / 2;
    const foeAttacking = carrierSide === 'home' ? ball.x > midX : ball.x < midX;
    if (foeAttacking) {
      const runners = foe.filter((q) => (q.role === 'wing' || q.role === 'striker') && q !== carrier);
      runners.sort((a, b) => (carrierSide === 'home' ? b.x - a.x : a.x - b.x));
      markTarget = runners[0] || null;
      if (markTarget) {
        const spare = mine.filter((p) => p.role !== 'keeper' && !pressers.includes(p));
        spare.sort((a, b) => dist(a.x, a.y, markTarget.x, markTarget.y) - dist(b.x, b.y, markTarget.x, markTarget.y));
        marker = spare[0] || null;
      }
    }
  }
  // Loose ball: the nearest outfield player of each side runs to win it.
  // (The human side leaves its active player alone — the human drives them.)
  let looseChaser = null;
  if (!carrier && ball.z < 30) {
    const outfield = mine.filter((p) => p.role !== 'keeper' && !(side === 'home' && p === m.active));
    outfield.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    looseChaser = outfield[0] || null;
  }

  for (const p of mine) {
    if (p === m.active && side === 'home' && !m.demo) continue; // human drives this one (not in the menu demo)
    if (p.down > 0) { p.down -= dt; continue; }
    if (p.role === 'keeper') { keeperMove(m, p, side, diff, dt); continue; }
    if (carrier === p) { carrierMove(m, p, side, diff, dt); continue; }
    if (p === looseChaser) {
      chase(p, ball.x, ball.y, speedOf(p, diff, true) * 0.95, dt);
      continue;
    }
    if (pressers.includes(p)) {
      chase(p, carrier.x, carrier.y, speedOf(p, diff, true) * 0.92, dt);
      trySteal(m, p, carrier, dt);
      continue;
    }
    // Support run: the designated runner sprints ahead of the ball
    // toward the far goal, offering a through-ball lane — but he holds
    // his run at the defensive line, offside-style, instead of camping
    // behind it (an unmarked camper quadrupled soak shot volume).
    if (p === supportRunner) {
      const dir = side === 'home' ? 1 : -1;
      const gy = PITCH.y + PITCH.h / 2;
      let runX = clamp(ball.x + dir * 120, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const foeOut = foe.filter((q) => q.role !== 'keeper');
      if (side === 'home') {
        const lineX = Math.max(...foeOut.map((q) => q.x));
        runX = Math.min(runX, lineX + 6);
      } else {
        const lineX = Math.min(...foeOut.map((q) => q.x));
        runX = Math.max(runX, lineX - 6);
      }
      const runY = clamp(p.homeY + (gy - p.homeY) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      chase(p, runX, runY, speedOf(p, diff, true) * 0.78, dt);
      continue;
    }
    // Marking: stay goal-side of the support runner so the through ball
    // has a body in its way.
    if (p === marker && markTarget) {
      const goalX = side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
      const gy = PITCH.y + PITCH.h / 2;
      const dx = goalX - markTarget.x, dy = gy - markTarget.y;
      const len = Math.hypot(dx, dy) || 1;
      chase(p, markTarget.x + (dx / len) * 16, markTarget.y + (dy / len) * 16,
        speedOf(p, diff, true) * 0.85, dt);
      continue;
    }
    // Zonal cover: home spot pulled toward the ball, with the whole shape
    // shifted by the scoreline late on — a trailing side pushes its line
    // up, a leading side drops it back.
    const pull = 0.34;
    const anchorX = p.homeX + shapeShift(m, side, p) * PITCH.w;
    const tx = anchorX + (ball.x - anchorX) * pull;
    const ty = p.homeY + (ball.y - p.homeY) * pull;
    chase(p, tx, ty, speedOf(p, diff, false) * 0.8, dt);
  }
}

// Keeper: shuffle along the line tracking the ball, dive when a fast ball
// comes at the goal. Returns true when a dive saves the shot.
export function keeperMove(m, keeper, side, diff, dt) {
  const ball = m.ball;
  const goalX = side === 'home' ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
  const gy = PITCH.y + PITCH.h / 2;
  // Holding the ball (goal kick, or a catch): a short pause, then a punt
  // upfield toward the midfielder — long and high, away from danger.
  if (ball.owner === keeper) {
    keeper.holdT = (keeper.holdT ?? 0.6) - dt;
    if (keeper.holdT <= 0) {
      const target = teamOf(m, side)[2];
      releaseBall(m, keeper, target.x, target.y, 430, 150);
      keeper.holdT = 0;
    }
    return;
  }
  if (keeper.dive > 0) {
    keeper.dive -= dt;
    keeper.x += keeper.diveX * dt;
    keeper.y += keeper.diveY * dt;
    return;
  }
  // Claim: a slow loose ball inside his own six-yard box is his — rush out
  // and gather it before a striker pokes it in.
  const inBox = side === 'home'
    ? ball.x < PITCH.x + PITCH.sixW + 26 && Math.abs(ball.y - gy) < PITCH.sixH / 2 + 18
    : ball.x > PITCH.x + PITCH.w - PITCH.sixW - 26 && Math.abs(ball.y - gy) < PITCH.sixH / 2 + 18;
  if (!ball.owner && ball.z < 20 && Math.hypot(ball.vx, ball.vy) < 130 && inBox) {
    chase(keeper, ball.x, ball.y, SPEED.sprint * diff.aiSpeed, dt);
    return;
  }
  // Positioning: step off the line toward the ball as it closes in, which
  // narrows the angle; track its line harder the nearer it gets.
  const threat = clamp(1 - dist(ball.x, ball.y, goalX, gy) / 340, 0, 1);
  const outX = goalX + (side === 'home' ? 1 : -1) * threat * 26;
  const targetY = gy + (ball.y - gy) * (0.55 + 0.25 * threat);
  chase(keeper, outX, targetY, SPEED.walk * 0.9, dt);
  // A shot flying at this goal: commit to a dive toward its line. The
  // keeper reads the shot earlier on higher difficulties' faster attacks.
  if (!ball.owner && ball.z < 30) {
    const toward = side === 'home' ? ball.vx < -260 : ball.vx > 260;
    const near = side === 'home'
      ? ball.x < PITCH.x + 320 : ball.x > PITCH.x + PITCH.w - 320;
    if (toward && near) {
      const aimY = ball.y + (ball.vy / Math.max(1, Math.abs(ball.vx))) * Math.abs(ball.x - goalX);
      const err = bell(m.rng) * 90 * (1 - diff.keeper * 0.6);
      keeper.dive = 0.55;
      keeper.diveX = (side === 'home' ? -1 : 1) * 60;
      keeper.diveY = clamp((aimY + err - keeper.y) * 4, -380, 380);
    }
  }
}

// Formation shift for one player, as a fraction of the pitch width toward
// the goal his side attacks. Zero early; from 60' a trailing side pushes
// up (+0.10), from 70' a leading side drops off (−0.08). Backs move half
// as far as the line in front of them.
export function shapeShift(m, side, p) {
  if (p.role === 'keeper') return 0;
  const mine = side === 'home' ? m.scoreHome : m.scoreAway;
  const theirs = side === 'home' ? m.scoreAway : m.scoreHome;
  let shift = 0;
  if (mine < theirs && m.clockMinutes >= 60) shift = 0.10;
  else if (mine > theirs && m.clockMinutes >= 70) shift = -0.08;
  // Half-time team talk (R28): the human's chosen shape for the home
  // side, on top of whatever the score is already doing to it.
  if (side === 'home') {
    if (m.tactic === 'ATTACK') shift += 0.06;
    else if (m.tactic === 'DEFEND') shift -= 0.06;
  }
  if (shift === 0) return 0;
  const dir = side === 'home' ? 1 : -1;
  const roleFactor = p.role === 'back' ? 0.5 : 1;
  return dir * shift * roleFactor;
}

// The carrier dribbles at the far goal, passes when crowded, shoots in range.
export function carrierMove(m, p, side, diff, dt) {
  const goalX = side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const gy = PITCH.y + PITCH.h / 2;
  const foes = teamOf(m, otherSide(side));
  const nearestFoe = foes.reduce((best, f) =>
    dist(f.x, f.y, p.x, p.y) < dist(best.x, best.y, p.x, p.y) ? f : best, foes[0]);
  const foeDist = dist(nearestFoe.x, nearestFoe.y, p.x, p.y);
  const goalDist = dist(p.x, p.y, goalX, gy);
  if (goalDist < 200 && m.rng() < 0.35) {
    aiShoot(m, p, side, diff);
    return;
  }
  if (foeDist < 46 && m.rng() < 0.5) {
    aiPass(m, p, side);
    return;
  }
  const dirY = gy + range(m.rng, -70, 70) - p.y;
  const len = Math.hypot(goalX - p.x, dirY) || 1;
  const sp = speedOf(p, diff, false) * 0.85;
  p.vx += ((goalX - p.x) / len) * sp * dt * 5;
  p.vy += (dirY / len) * sp * dt * 5;
  const s = Math.hypot(p.vx, p.vy);
  if (s > sp) { p.vx = (p.vx / s) * sp; p.vy = (p.vy / s) * sp; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.stamina = Math.max(0, p.stamina - 2 * dt);
}

// A defender close enough to the carrier can win the ball — but about one
// challenge in eight is late: a foul, the carrier keeps the ball, and the
// defender needs a moment to get up.
export function trySteal(m, defender, carrier, dt) {
  if (!carrier || m.ball.owner !== carrier) return;
  if (dist(defender.x, defender.y, carrier.x, carrier.y) < 26) {
    if (m.rng() < 0.55 * dt * 10) {
      if (m.rng() < 0.12) {
        if (defender.team === 'home') m.stats.foulsHome++;
        else m.stats.foulsAway++;
        defender.down = 0.6;
        carrier.vx = 0; carrier.vy = 0;
        m.outText = 'FOUL!'; m.outT = 0.9;
        m.whistleFx = true;
        m.sayFx = 'foul';
        return;
      }
      carrier.hasBall = false;
      m.ball.owner = defender;
      defender.hasBall = true;
      m.ball.lastTouch = defender.team;
      m.outText = 'TACKLE!'; m.outT = 0.8;
      m.sayFx = 'tackle';
    }
  }
}

// AI pass: to the teammate most open toward the far goal.
export function aiPass(m, p, side) {
  const mates = teamOf(m, side).filter((q) => q !== p && q.role !== 'keeper');
  if (mates.length === 0) return;
  const goalX = side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  mates.sort((a, b) => {
    const openA = a.x * (side === 'home' ? 1 : -1);
    const openB = b.x * (side === 'home' ? 1 : -1);
    return openB - openA;
  });
  // Offside, passively: a mate camped beyond the deepest outfielder in
  // the attacking half is not a legal target — pick the next one onside.
  const foeOut = teamOf(m, otherSide(side)).filter((q) => q.role !== 'keeper');
  const midX = PITCH.x + PITCH.w / 2;
  const offside = (q) => {
    if (side === 'home') return q.x > midX && q.x > Math.max(...foeOut.map((f) => f.x)) + 4;
    return q.x < midX && q.x < Math.min(...foeOut.map((f) => f.x)) - 4;
  };
  const target = mates.find((q) => !offside(q)) || mates[0];
  // Through ball: a target on the move gets the pass played into the space
  // ahead of him, not at his feet — he runs onto it.
  const running = Math.hypot(target.vx, target.vy) > 60;
  const tx = target.x + (running ? target.vx * 0.22 + (side === 'home' ? 12 : -12) : 0);
  const ty = target.y + (running ? target.vy * 0.22 : 0);
  const d = dist(p.x, p.y, tx, ty);
  // Same arrival pacing as the human pass: trappable at the target's feet.
  const power = clamp(200 + d * 0.3, 240, 400);
  releaseBall(m, p, tx, ty, power, 0);
  m.stats[side === 'home' ? 'passesHome' : 'passesAway']++;
  m.pendingPass = { side, target };
}

// AI shot: power by distance, error by difficulty; may rise off the ground.
export function aiShoot(m, p, side, diff) {
  const goalX = side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const gy = PITCH.y + PITCH.h / 2;
  const err = bell(m.rng) * diff.shotErr;
  const aimY = gy + err + range(m.rng, -PITCH.goalHalf * 0.7, PITCH.goalHalf * 0.7);
  const d = dist(p.x, p.y, goalX, aimY);
  const power = Math.min(SPEED.shotMax, SPEED.shot + (260 - d) * 0.5);
  m.lastShooter = p;
  const rise = m.rng() < 0.4 ? SPEED.shotRise * 0.7 : 0;
  releaseBall(m, p, goalX, aimY, power, rise, rise > 0 ? bell(m.rng) * 55 : 0);
  m.stats[side === 'home' ? 'shotsHome' : 'shotsAway']++;
  p.stamina = Math.max(0, p.stamina - STAMINA.shotCost);
}

// Shared release: the ball leaves the owner's feet toward a point.
// `spin` (px/s of sideways bend) only acts while the ball is airborne.
export function releaseBall(m, p, tx, ty, power, rise, spin = 0) {
  const d = dist(p.x, p.y, tx, ty) || 1;
  const b = m.ball;
  b.owner = null;
  p.hasBall = false;
  b.vx = ((tx - p.x) / d) * power;
  b.vy = ((ty - p.y) / d) * power;
  b.vz = rise;
  b.spin = spin;
  b.lastTouch = p.team;
  b.trail = [{ x: b.x, y: b.y, z: 0 }];
}

// Penalty shootout: the AI keeper picks a dive side; the AI kicker picks a corner.
export function aiPenaltyKeeper(m) {
  const r = m.rng();
  return r < 0.36 ? -1 : r < 0.68 ? 0 : 1;
}

export function aiPenaltyKick(m) {
  const r = m.rng();
  return r < 0.38 ? -1 : r < 0.7 ? 0 : 1;
}
