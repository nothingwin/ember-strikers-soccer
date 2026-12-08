// Ball and player physics: friction, post bounces, rising shots, and the
// simple out-of-bounds rule (ball back in play from where it left).
import { PITCH, SPEED, GOAL } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// One physics step for the ball. Returns 'goal-home' | 'goal-away' | 'out'
// | null. Goals only count while the ball is low (z < 26) and inside the mouth.
export function stepBall(m, dt) {
  const b = m.ball;
  if (b.owner) {
    b.x = b.owner.x; b.y = b.owner.y - 6; b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0; b.spin = 0;
    b.trail.push({ x: b.x, y: b.y, z: 0 });
  } else {
    // Wet pitch: rain roughly halves the roll resistance, so passes skid
    // on and shots stay alive longer (R25 weather).
    const roll = m.weather === 'RAIN' ? 1 - (1 - SPEED.ballRoll) * 0.45 : SPEED.ballRoll;
    b.vx *= Math.pow(roll, dt * 60);
    b.vy *= Math.pow(roll, dt * 60);
    // Swerve: a spinning ball in the air bends sideways, banana-shot style.
    if (b.z > 0 && b.spin) {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      b.vx += (-b.vy / sp) * b.spin * dt;
      b.vy += (b.vx / sp) * b.spin * dt;
    }
    if (b.z > 0 || b.vz !== 0) {
      b.vz -= SPEED.gravity * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        // A hard landing bounces once, losing pace; a soft one settles.
        if (b.vz < -170) {
          b.vz = -b.vz * 0.42;
          b.vx *= 0.82; b.vy *= 0.82;
          if (b.vz < 90) b.vz = 0;
        } else b.vz = 0;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < SPEED.ballStop && b.z === 0) { b.vx = 0; b.vy = 0; }
    b.trail.push({ x: b.x, y: b.y, z: b.z });
  }
  if (b.trail.length > 14) b.trail.shift();

  const gy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - gy) < PITCH.goalHalf && b.z < 26;
  // Home defends the LEFT goal and attacks RIGHT: crossing the RIGHT line
  // is a home goal, crossing the LEFT line is an away goal.
  if (b.x < PITCH.x - 2 && inMouth) return 'goal-away';
  if (b.x > PITCH.x + PITCH.w + 2 && inMouth) return 'goal-home';
  return null;
}

// Post bounce: the two posts of each goal are small circles the ball pings off.
export function bouncePosts(m) {
  const b = m.ball;
  if (b.owner || b.z > 30) return false;
  const gy = PITCH.y + PITCH.h / 2;
  const posts = [
    { x: PITCH.x, y: gy - PITCH.goalHalf }, { x: PITCH.x, y: gy + PITCH.goalHalf },
    { x: PITCH.x + PITCH.w, y: gy - PITCH.goalHalf }, { x: PITCH.x + PITCH.w, y: gy + PITCH.goalHalf },
  ];
  for (const post of posts) {
    const d = dist(b.x, b.y, post.x, post.y);
    if (d < 13 && d > 0.01) {
      const nx = (b.x - post.x) / d, ny = (b.y - post.y) / d;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
        b.vx *= 0.82; b.vy *= 0.82;
        b.x = post.x + nx * 13; b.y = post.y + ny * 13;
        return true;
      }
    }
  }
  return false;
}

// Keep a player inside the pitch (plus a step into the goal mouths).
export function keepOnPitch(p) {
  p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
  p.y = clamp(p.y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
}

// Move a player toward a target at a capped speed, with acceleration feel.
export function chase(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) { p.vx *= 0.85; p.vy *= 0.85; return; }
  const want = speed;
  p.vx += ((tx - p.x) / d) * want * dt * 6;
  p.vy += ((ty - p.y) / d) * want * dt * 6;
  const s = Math.hypot(p.vx, p.vy);
  if (s > want) { p.vx = (p.vx / s) * want; p.vy = (p.vy / s) * want; }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// Soft separation so players never stack on one spot.
export function separate(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d < 24 && d > 0.01) {
        const push = (24 - d) / 2;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// Ball out of play: report HOW it left, so the restart can be a real set
// piece. 'end-left' / 'end-right' = crossed a goal line outside the mouth
// (or over the bar) — corner or goal kick by who touched it last.
// 'touchline' = crossed a side line — a throw-in.
export function outOfBounds(m) {
  const b = m.ball;
  if (b.owner) return null;
  if (b.x < PITCH.x - 4) return 'end-left';
  if (b.x > PITCH.x + PITCH.w + 4) return 'end-right';
  if (b.y < PITCH.y - 4 || b.y > PITCH.y + PITCH.h + 4) return 'touchline';
  return null;
}

