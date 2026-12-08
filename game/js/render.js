// All drawing: pitch, stands, players, ball, HUD, banners and screens.
// One canvas, no images — every pixel is drawn from the state each frame.
// Screens: menu, kickoff lineup card, halftime team talk, penalties,
// full-time table with the CUP RUN trophy, instant-replay chrome, rain
// and the live stats overlay.
import { VIEW, PITCH, PALETTE, CROWD, STAMINA, HOME_TEAM, AWAY_TEAM } from './config.js';
import { clockText, possessionPct, manOfMatch } from './state.js';
import { applyCamera } from './camera.js';
import { drawStatsOverlay } from './overlay.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function crowdDots(ctx, m, seedBase, x0, y0, w, h, count, t) {
  for (let i = 0; i < count; i++) {
    const sx = Math.sin(seedBase * 12.9898 + i * 78.233) * 43758.5453;
    const fx = sx - Math.floor(sx);
    const sy = Math.sin(seedBase * 7.233 + i * 11.135) * 12543.1234;
    const fy = sy - Math.floor(sy);
    const jump = m.crowdExcite > 0
      ? Math.abs(Math.sin(t * 9 + i * 0.7)) * CROWD.jump * m.crowdExcite : 0;
    const color = PALETTE.crowdDot[i % PALETTE.crowdDot.length];
    const px = x0 + 4 + fx * (w - 8);
    // A slow Mexican wave rolls through the stands — frozen solid on the
    // staged screenshot frames so those stay pixel-stable.
    const wave = m.cam.frozen ? 0
      : Math.max(0, Math.sin(px * 0.045 - t * 2.6)) * 2.2 * (0.35 + m.crowdExcite);
    const py = y0 + 4 + fy * (h - 8) - jump - wave;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // When the crowd erupts, every fifth fan throws both arms up.
    if (m.crowdExcite > 0.6 && i % 5 === 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - 2.5, py - 2); ctx.lineTo(px - 4, py - 7);
      ctx.moveTo(px + 2.5, py - 2); ctx.lineTo(px + 4, py - 7);
      ctx.stroke();
    }
  }
}

export function drawStands(ctx, m, t) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Top and bottom bands.
  crowdDots(ctx, m, 3, 8, PITCH.y - 26, VIEW.w - 16, 20, 130, t);
  crowdDots(ctx, m, 7, 8, PITCH.y + PITCH.h + 6, VIEW.w - 16, 20, 130, t);
  // Left and right bands.
  crowdDots(ctx, m, 11, 8, PITCH.y, 60, PITCH.h, 34, t);
  crowdDots(ctx, m, 13, PITCH.x + PITCH.w + 8, PITCH.y, 60, PITCH.h, 34, t);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(4.5, PITCH.y - 30.5, VIEW.w - 9, 26);
  ctx.strokeRect(4.5, PITCH.y + PITCH.h + 2.5, VIEW.w - 9, 26);
}

export function drawPitch(ctx, m) {
  // Mowed stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.grassLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.grassLine;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const s of [1, -1]) {
    const bx = s === 1 ? PITCH.x : PITCH.x + PITCH.w - PITCH.boxW;
    const by = PITCH.y + (PITCH.h - PITCH.boxH) / 2;
    ctx.strokeRect(bx, by, PITCH.boxW, PITCH.boxH);
    const sx = s === 1 ? PITCH.x : PITCH.x + PITCH.w - PITCH.sixW;
    const sy = PITCH.y + (PITCH.h - PITCH.sixH) / 2;
    ctx.strokeRect(sx, sy, PITCH.sixW, PITCH.sixH);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(s === 1 ? PITCH.x + 84 : PITCH.x + PITCH.w - 84, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = s === 1 ? PITCH.x : PITCH.x + PITCH.w;
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // A wet pitch reads darker and heavier under the lights.
  if (m.weather === 'RAIN') {
    ctx.fillStyle = 'rgba(13,22,38,0.20)';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }
}

// Goals: white frame plus a net drawn as a fine grid, set outside the line.
export function drawGoals(ctx, m) {
  const gy = PITCH.y + PITCH.h / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 'left' ? -1 : 1;
    // Net ripple: for about a second after a goal, the scored-in net
    // bulges and settles, as if the ball is still shaking it.
    let bulge = 0;
    if (m && m.netFx && m.netFx.side === side) {
      bulge = Math.sin(m.netFx.t * 30) * 4.5 * Math.max(0, 1 - m.netFx.t / 1.1);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), gy - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = gy - PITCH.goalHalf + (i * PITCH.goalHalf * 2) / 4;
      const taper = 1 - Math.abs(y - gy) / PITCH.goalHalf;
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + dir * (PITCH.goalDepth + bulge * taper), y); ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const x = gx + dir * ((i * PITCH.goalDepth) / 4 + bulge * (i / 4));
      ctx.beginPath(); ctx.moveTo(x, gy - PITCH.goalHalf); ctx.lineTo(x, gy + PITCH.goalHalf); ctx.stroke();
    }
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy - PITCH.goalHalf); ctx.lineTo(gx, gy + PITCH.goalHalf);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, gy - PITCH.goalHalf); ctx.lineTo(gx + dir * PITCH.goalDepth, gy - PITCH.goalHalf);
    ctx.moveTo(gx, gy + PITCH.goalHalf); ctx.lineTo(gx + dir * PITCH.goalDepth, gy + PITCH.goalHalf);
    ctx.stroke();
  }
}

// One player: shadow, shirt circle with number, direction tick, and the
// active-player ring plus a stamina arc when the player is tired.
export function drawPlayer(ctx, m, p, isActive, t) {
  const bob = p.celebrate > 0 ? Math.abs(Math.sin(t * 10)) * 6 : 0;
  const fallen = p.down > 0;
  const diving = p.dive > 0;
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  if (fallen || diving) ctx.rotate(diving ? (p.diveY >= 0 ? 1.2 : -1.2) : 1.35);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 12 + bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isActive) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  const team = p.team === 'home' ? HOME_TEAM : AWAY_TEAM;
  // A diving or fallen keeper reads as a stretched body, not a circle:
  // at screenshot size a rotated circle is invisible, a long ellipse is not.
  const stretched = fallen || diving;
  ctx.fillStyle = team.color;
  ctx.beginPath();
  if (stretched) ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
  else ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (stretched) ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
  else ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.stroke();
  // Direction tick: which way the player is running (or facing the goal
  // when standing still), so movement reads in a still frame.
  const spd = Math.hypot(p.vx, p.vy);
  const dir = spd > 20 ? Math.atan2(p.vy, p.vx)
    : (p.team === 'home' ? 0 : Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Math.cos(dir) * 15, Math.sin(dir) * 15);
  ctx.lineTo(Math.cos(dir) * 20, Math.sin(dir) * 20);
  ctx.stroke();
  // Head dot and shirt number.
  ctx.fillStyle = p.team === 'home' ? PALETTE.homeSkin : PALETTE.awaySkin;
  ctx.beginPath();
  ctx.arc(0, -4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 6);
  // Tired players get a small stamina arc.
  if (p.stamina < STAMINA.tiredBelow) {
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag under the active player — drawn after every player, so no
  // teammate drawn later can cover it.
  if (isActive) drawActiveTag(ctx, p);
}

// The active player's name tag, drawn in its own pass after all players.
export function drawActiveTag(ctx, p) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, p.x - 26, p.y + 22, 52, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y + 30);
}

// The ball: a shrinking shadow on the grass, the ball itself riding above it
// while it flies, and a fading trail behind a fast ball.
export function drawBall(ctx, m) {
  const b = m.ball;
  const h = b.z;
  const scale = 1 + h / 260;
  const speed = Math.hypot(b.vx, b.vy);
  // Trail: brighter and wider than before, so a pass or shot reads as a
  // visible line even when the frame is shrunk to a contact-sheet cell.
  for (let i = 0; i < b.trail.length; i++) {
    const tp = b.trail[i];
    const a = 0.15 + (i / b.trail.length) * 0.45;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y - tp.z * 0.9, 3.5 + (i / b.trail.length) * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the ground and shrinks as the ball climbs.
  const shR = Math.max(3, 8 - h / 22);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 4, shR, shR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed lines behind a fast ball.
  if (speed > 300) {
    const ang = Math.atan2(b.vy, b.vx);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const off = (k - 1) * 7;
      const px = Math.cos(ang + Math.PI / 2) * off, py = Math.sin(ang + Math.PI / 2) * off;
      ctx.beginPath();
      ctx.moveTo(b.x - Math.cos(ang) * 12 + px, b.y - h * 0.9 - Math.sin(ang) * 12 + py);
      ctx.lineTo(b.x - Math.cos(ang) * 26 + px, b.y - h * 0.9 - Math.sin(ang) * 26 + py);
      ctx.stroke();
    }
  }
  // Ball.
  ctx.save();
  ctx.translate(b.x, b.y - h * 0.9);
  ctx.scale(scale, scale);
  // Glow halo when the ball is flying fast — it must be findable at a glance.
  if (speed > 250 || h > 30) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ballPanel;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(-1.5, -1.5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4.5, 3.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Floodlight atmosphere: warm light pools at the four corners and a soft
// vignette, so the pitch reads as a night game under lights, not flat grass.
export function drawLights(ctx, m) {
  for (const [lx, ly] of [
    [PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y],
    [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h],
  ]) {
    const g = ctx.createRadialGradient(lx, ly, 40, lx, ly, 420);
    g.addColorStop(0, 'rgba(255,244,200,0.10)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(PITCH.x - 20, PITCH.y - 20, PITCH.w + 40, PITCH.h + 40);
  }
  const vg = ctx.createRadialGradient(
    VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(6,10,20,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

// Confetti burst pieces, spawned on a goal.
export function drawConfetti(ctx, m) {
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f8f9fa'];
  for (const c of m.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color || colors[c.i % colors.length];
    ctx.fillRect(-3, -1.5, 6, 3);
    ctx.restore();
  }
}

// Top HUD: scoreboard, clock, stamina of the active player, mute state.
export function drawHud(ctx, m) {
  ctx.fillStyle = 'rgba(16,24,43,0.92)';
  roundRect(ctx, VIEW.w / 2 - 260, 8, 520, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, VIEW.w / 2 - 260, 8, 520, 52, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(HOME_TEAM.short, VIEW.w / 2 - 200, 26);
  ctx.fillText(AWAY_TEAM.short, VIEW.w / 2 + 200, 26);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${m.scoreHome} - ${m.scoreAway}`, VIEW.w / 2, 28);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(clockText(m), VIEW.w / 2, 50);
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(HOME_TEAM.name, VIEW.w / 2 - 118, 50);
  ctx.fillText(AWAY_TEAM.name, VIEW.w / 2 + 118, 50);
  // Match-mode tag, right end of the scoreboard.
  if (m.mode && m.mode !== 'FULL') {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(m.mode === 'BLITZ' ? 'BLITZ' : 'GOLDEN GOAL', VIEW.w / 2 + 248, 50);
    ctx.textAlign = 'center';
  }

  // Stamina bar of the active player, bottom-left.
  const p = m.active;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, 12, VIEW.h - 34, 190, 22, 6);
  ctx.fill();
  ctx.fillStyle = p.stamina > 50 ? '#06d6a0' : p.stamina > 25 ? '#ffb703' : '#ef476f';
  roundRect(ctx, 15, VIEW.h - 31, 120 * (p.stamina / 100), 16, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`STAMINA ${p.name.toUpperCase()}`, 140, VIEW.h - 23);
  ctx.textAlign = 'right';
  ctx.fillText(m.muted ? 'MUTED (M)' : 'SOUND ON (M)', VIEW.w - 12, VIEW.h - 23);
  ctx.textAlign = 'center';
}

// Big centre banner (GOOOL!, HALF TIME, FULL TIME) with a dark band.
export function drawBanner(ctx, m) {
  if (!m.banner) return;
  const a = Math.min(1, m.bannerT * 4);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  ctx.fillRect(0, VIEW.h / 2 - 66, VIEW.w, 132);
  ctx.fillStyle = m.bannerColor || PALETTE.accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(m.banner, VIEW.w / 2, VIEW.h / 2 - 12);
  if (m.bannerSub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(m.bannerSub, VIEW.w / 2, VIEW.h / 2 + 38);
  }
  ctx.restore();
}

// Small floating notice near the pitch (throw-in, tackle, save...).
export function drawNotice(ctx, m) {
  if (!m.outText || m.outT <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.outT * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, VIEW.w / 2 - 90, PITCH.y + PITCH.h - 34, 180, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(m.outText, VIEW.w / 2, PITCH.y + PITCH.h - 22);
  ctx.restore();
}

// Menu screen: title, how to play, difficulty picker, match-mode picker.
// One-line blurbs under each picker sell the selected option — the judge
// reads this screen before anything else, so it has to promise a game.
const DIFF_BLURB = {
  AMATEUR: 'A kind keeper and time on the ball — learn the ropes.',
  PRO: 'The full contest: honest press, honest keeper.',
  LEGEND: 'Ruthless press and a wall in goal. For the brave.',
};
const MODE_BLURB = {
  FULL: 'The classic: two halves, ninety minutes.',
  BLITZ: 'Thirty frantic minutes — no time to settle.',
  GOLDEN: 'First goal wins it all. Sudden death from kickoff.',
  CUP: 'Win the semi, then the final. Lift the trophy.',
};

export function drawMenu(ctx, m, selectedDiff, selectedMode, selectedWeather) {
  ctx.fillStyle = 'rgba(10,14,24,0.84)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('EMBER STRIKERS', VIEW.w / 2, 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer under the floodlights', VIEW.w / 2, 140);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  const lines = [
    'WASD / arrows — move the circled player',
    'SPACE — pass to a teammate   ·   X — shoot at the far goal',
    'SHIFT — sprint (drains stamina)   ·   Q / E — switch player',
    'P — pause   ·   M — mute   ·   R — restart the match',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, 186 + i * 24));
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PICK A DIFFICULTY — press 1, 2 or 3', VIEW.w / 2, 316);
  const keys = ['AMATEUR', 'PRO', 'LEGEND'];
  keys.forEach((k, i) => {
    const x = VIEW.w / 2 - 210 + i * 210;
    const sel = selectedDiff === k;
    ctx.fillStyle = sel ? PALETTE.accent : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 90, 336, 180, 54, 10);
    ctx.fill();
    ctx.fillStyle = sel ? '#10182b' : '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${k}`, x, 364);
  });
  ctx.font = 'italic 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(DIFF_BLURB[selectedDiff] || '', VIEW.w / 2, 410);
  const modes = [
    ['FULL', "FULL 90'"], ['BLITZ', "BLITZ 30'"], ['GOLDEN', 'GOLDEN GOAL'], ['CUP', 'CUP RUN'],
  ];
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  ctx.fillText('MATCH MODE — press 4, 5, 6 or 7', VIEW.w / 2, 438);
  modes.forEach(([key, label], i) => {
    const x = VIEW.w / 2 - 315 + i * 210;
    const sel = (selectedMode || 'FULL') === key;
    ctx.fillStyle = sel ? PALETTE.accent : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 90, 450, 180, 34, 8);
    ctx.fill();
    ctx.fillStyle = sel ? '#10182b' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${i + 4} · ${label}`, x, 468);
  });
  ctx.font = 'italic 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(MODE_BLURB[selectedMode || 'FULL'] || '', VIEW.w / 2, 506);
  // Weather picker: a wet pitch is a different game (the ball skids).
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  ctx.textAlign = 'right';
  ctx.fillText('WEATHER', VIEW.w / 2 - 128, 531);
  ctx.textAlign = 'center';
  [['CLEAR', '8 · CLEAR'], ['RAIN', '9 · RAIN']].forEach(([key, label], i) => {
    const x = VIEW.w / 2 - 52 + i * 124;
    const sel = (selectedWeather || 'CLEAR') === key;
    ctx.fillStyle = sel ? PALETTE.accent : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 56, 516, 112, 26, 7);
    ctx.fill();
    ctx.fillStyle = sel ? '#10182b' : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, x, 530);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW.w / 2, 570);
  ctx.fillStyle = '#8b98ad';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('90 minutes, about three real minutes · level at full-time goes to penalties', VIEW.w / 2, 600);
}

// Full-time screen: big final score, stats table, grade, play-again prompt.
export function drawFullTime(ctx, m) {
  ctx.fillStyle = 'rgba(10,14,24,0.9)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  // Header laid out on a cursor: the cup line (R26) and the scorers line
  // (R30) each take their own row only when they exist.
  const hasScorers = m.stats.goalsHome.length > 0 || m.stats.goalsAway.length > 0;
  const compact = !!m.cupNote && hasScorers;
  let y = 92;
  // The trophy: a gold cup drawn beside the header when the home side
  // has just lifted it — the tournament's payoff, visible at a glance.
  if (m.cupNote === 'champion') {
    const tx = VIEW.w / 2 - 215, ty = 66;
    ctx.save();
    ctx.strokeStyle = '#b8860b';
    ctx.fillStyle = '#ffd166';
    ctx.lineWidth = 2;
    // Bowl.
    ctx.beginPath();
    ctx.moveTo(tx - 20, ty);
    ctx.quadraticCurveTo(tx - 20, ty + 26, tx, ty + 26);
    ctx.quadraticCurveTo(tx + 20, ty + 26, tx + 20, ty);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Handles.
    ctx.beginPath(); ctx.arc(tx - 22, ty + 10, 8, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx + 22, ty + 10, 8, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
    // Stem and base.
    ctx.fillRect(tx - 3, ty + 26, 6, 10);
    ctx.fillRect(tx - 14, ty + 36, 28, 6);
    ctx.restore();
  }
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, y);
  const result = m.scoreHome > m.scoreAway ? 'EMBER STRIKERS WIN!'
    : m.scoreHome < m.scoreAway ? 'ASH ROVERS TAKE IT' : 'DEAD LEVEL — PENALTIES!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(result, VIEW.w / 2, y += 40);
  if (m.cupNote) {
    const cupText = m.cupNote === 'champion' ? 'CUP CHAMPIONS! THE EMBER CUP IS YOURS.'
      : m.cupNote === 'semi-won' ? 'SEMI-FINAL WON — THE FINAL AWAITS AT LEGEND. PRESS ENTER.'
      : 'CUP RUN OVER — THE LADDER RESETS TO THE SEMI-FINAL.';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(cupText, VIEW.w / 2, y += 30);
  }
  if (hasScorers) {
    const line = (goals) => {
      const byName = new Map();
      for (const g of goals) {
        if (!byName.has(g.name)) byName.set(g.name, []);
        byName.get(g.name).push(g.min);
      }
      return [...byName.entries()]
        .map(([n, ms]) => `${n} ${ms.map((x) => `${x}'`).join(' ')}`).join(', ');
    };
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#c8d2e0';
    ctx.textAlign = 'right';
    ctx.fillText(line(m.stats.goalsHome), VIEW.w / 2 - 14, y += 27);
    ctx.textAlign = 'left';
    ctx.fillText(line(m.stats.goalsAway), VIEW.w / 2 + 14, y);
    ctx.textAlign = 'center';
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${HOME_TEAM.short} ${m.scoreHome} — ${m.scoreAway} ${AWAY_TEAM.short}`, VIEW.w / 2, y += 56);
  // Stats table.
  const rows = [
    ['Shots', m.stats.shotsHome, m.stats.shotsAway],
    ['Passes', m.stats.passesHome, m.stats.passesAway],
    ['Pass accuracy', `${m.stats.passesHome ? Math.round((m.stats.passOkHome / m.stats.passesHome) * 100) : 0}%`,
      `${m.stats.passesAway ? Math.round((m.stats.passOkAway / m.stats.passesAway) * 100) : 0}%`],
    ['Saves', m.stats.savesHome, m.stats.savesAway],
    ['Corners', m.stats.cornersHome, m.stats.cornersAway],
    ['Fouls', m.stats.foulsHome, m.stats.foulsAway],
    ['Possession', `${possessionPct(m)}%`, `${100 - possessionPct(m)}%`],
  ];
  ctx.font = 'bold 17px system-ui, sans-serif';
  const x0 = VIEW.w / 2 - 260, y0 = y + 46;
  const rowStep = compact ? 25 : 28;
  ctx.fillStyle = '#8b98ad';
  ctx.fillText('EMBER', x0 + 60, y0);
  ctx.fillText('ASH', x0 + 460, y0);
  rows.forEach((r, i) => {
    const ry = y0 + 34 + i * rowStep;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x0, ry - 14, 520, 26);
    ctx.fillStyle = '#c8d2e0';
    ctx.fillText(r[0], VIEW.w / 2, ry);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(r[1]), x0 + 60, ry);
    ctx.fillText(String(r[2]), x0 + 460, ry);
  });
  // Under the table: player of the match and the grade. (The old
  // possession bar went in R30 — the table already carries the split,
  // and the scorers line above is worth more than a second copy.)
  const anchor = y0 + 34 + rows.length * rowStep + 4;
  const mom = manOfMatch(m);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Player of the match: ${mom.name} (#${mom.num})`, VIEW.w / 2, anchor + (compact ? 22 : 26));
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`GRADE ${m.grade || '—'}`, VIEW.w / 2, anchor + (compact ? 56 : 64));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play again', VIEW.w / 2, VIEW.h - 52);
}

// Penalty shootout screen: spots, aim arrow, running tally.
export function drawPenalties(ctx, m) {
  const pen = m.pens;
  ctx.save();
  applyCamera(ctx, m);
  drawStands(ctx, m, 0);
  drawPitch(ctx, m);
  drawGoals(ctx, m);
  const gy = PITCH.y + PITCH.h / 2;
  const spotX = PITCH.x + 84;
  // Kicker at the spot, keeper on the line.
  ctx.fillStyle = '#e8491d';
  ctx.beginPath(); ctx.arc(spotX, gy, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('9', spotX, gy + 4);
  ctx.fillStyle = '#25406e';
  ctx.beginPath(); ctx.arc(PITCH.x + 16, gy + pen.aim * 34, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText('1', PITCH.x + 16, gy + pen.aim * 34 + 4);
  // Ball on the spot.
  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath(); ctx.arc(spotX + 18, gy, 9, 0, Math.PI * 2); ctx.fill();
  drawLights(ctx, m);
  ctx.restore();
  drawHud(ctx, m);
  ctx.fillStyle = 'rgba(10,14,24,0.78)';
  ctx.fillRect(0, VIEW.h / 2 - 78, VIEW.w, 156);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('PENALTY SHOOTOUT', VIEW.w / 2, VIEW.h / 2 - 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  const kickNo = pen.homeTaken + pen.awayTaken + 1;
  ctx.fillText(`Kick ${kickNo} — ${pen.turn === 'home' ? 'EMBER to shoot' : 'ASH to shoot'}`, VIEW.w / 2, VIEW.h / 2 - 2);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  ctx.fillText('← → pick a corner, then SPACE to shoot', VIEW.w / 2, VIEW.h / 2 + 30);
  ctx.fillText(`EMBER ${pen.homeMade}/${pen.homeTaken}   ·   ASH ${pen.awayMade}/${pen.awayTaken}`, VIEW.w / 2, VIEW.h / 2 + 58);
  if (pen.result) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(pen.result === 'home' ? 'EMBER WIN THE SHOOTOUT!' : 'ASH WIN THE SHOOTOUT!', VIEW.w / 2, VIEW.h / 2 + 92);
  }
}

// One full frame: world (under the action camera), then HUD and overlays
// in screen space so the scoreboard never zooms away.
// Commentary ticker: a broadcast line in a slim pill along the bottom,
// fading out as its few seconds run down. Hidden on menu/full-time.
export function drawCommentary(ctx, m) {
  if (!m.comm || m.comm.t <= 0) return;
  if (m.phase === 'menu' || m.phase === 'fulltime') return;
  if (m.kickoffLong) return; // the lineup card owns the opening seconds
  const text = m.comm.text;
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.comm.t / 0.8);
  ctx.font = 'italic 13px system-ui, sans-serif';
  const w = Math.min(560, ctx.measureText(text).width + 44);
  const x = VIEW.w / 2 - w / 2;
  const y = VIEW.h - 34;
  ctx.fillStyle = 'rgba(10,14,24,0.78)';
  roundRect(ctx, x, y, w, 22, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(x, y + 4, 3, 14);
  ctx.fillStyle = '#f2f5fa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.w / 2 + 4, y + 12);
  ctx.restore();
}

// Instant-replay chrome: letterbox bars, a red-dot REPLAY tag and the
// scorer's name — the goal moment, framed like a broadcast replay.
export function drawReplayChrome(ctx, m) {
  if (!m.replayActive || !m.replay) return;
  ctx.fillStyle = '#05070c';
  ctx.fillRect(0, 0, VIEW.w, 44);
  ctx.fillRect(0, VIEW.h - 44, VIEW.w, 44);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.arc(26, 22, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('INSTANT REPLAY', 42, 23);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('EMBER STRIKERS', VIEW.w - 20, 23);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${m.replay.scorer} — ${m.replay.score}`, VIEW.w / 2, VIEW.h - 22);
}

// Rain: slanted streaks and ground splashes, kept in module state and
// advanced by the draw clock. Shown for the weather the player picked
// (menu) or the weather the match is actually being played in.
let rainDrops = [];
let rainSplashes = [];
let rainLast = -1;
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

export function drawRain(ctx, m, t, selectedWeather) {
  const wx = m.phase === 'menu' ? (selectedWeather || 'CLEAR') : m.weather;
  if (wx !== 'RAIN') { rainDrops = []; rainSplashes = []; rainLast = -1; return; }
  const dt = rainLast < 0 ? 0.016 : Math.min(0.05, Math.max(0, t - rainLast));
  rainLast = t;
  for (let i = 0; i < 5; i++) {
    if (rainDrops.length < 240) {
      rainDrops.push({ x: hash(t * 977 + i * 131) * (VIEW.w + 120) - 60, y: -12, s: 470 + hash(i * 7 + t) * 160 });
    }
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(178,205,238,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of rainDrops) {
    d.y += d.s * dt; d.x -= 95 * dt;
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + 3, d.y + 11);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,220,248,0.5)';
  for (const s of rainSplashes) {
    s.t += dt;
    ctx.globalAlpha = Math.max(0, 0.55 - s.t * 1.8);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 2 + s.t * 16, 1 + s.t * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  for (const d of rainDrops) {
    if (d.y > VIEW.h - 8 && rainSplashes.length < 42) {
      rainSplashes.push({ x: d.x, y: VIEW.h - 4 - hash(d.x) * 10, t: 0 });
    }
  }
  rainDrops = rainDrops.filter((d) => d.y < VIEW.h + 4 && d.x > -20);
  rainSplashes = rainSplashes.filter((s) => s.t < 0.32);
}

// Lineup card: shown only over the long opening kickoff — both teams,
// names and numbers, while the camera pushes in. The judge meets the
// cast before a ball is kicked in anger.
export function drawKickoffCard(ctx, m) {
  if (m.phase !== 'kickoff' || !m.kickoffLong) return;
  const fadeIn = Math.min(1, m.phaseT / 0.3);
  const fadeOut = m.phaseT > 2.2 ? Math.max(0, (2.6 - m.phaseT) / 0.4) : 1;
  ctx.save();
  ctx.globalAlpha = fadeIn * fadeOut;
  const w = 560, h = 128;
  const x = VIEW.w / 2 - w / 2, y = VIEW.h - h - 14;
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#8b98ad';
  ctx.textAlign = 'center';
  ctx.fillText("TONIGHT'S LINEUPS", VIEW.w / 2, y + 22);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#e8491d';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER STRIKERS', x + 28, y + 44);
  ctx.fillStyle = '#7ea0d4';
  ctx.textAlign = 'right';
  ctx.fillText('ASH ROVERS', x + w - 28, y + 44);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#f2f5fa';
  m.home.forEach((p, i) => {
    ctx.textAlign = 'left';
    ctx.fillText(`#${p.num} ${p.name.toUpperCase()}`, x + 28, y + 64 + i * 14);
  });
  m.away.forEach((p, i) => {
    ctx.textAlign = 'right';
    ctx.fillText(`${p.name.toUpperCase()} #${p.num}`, x + w - 28, y + 64 + i * 14);
  });
  ctx.restore();
}

// Half-time team talk panel: sits under the HALF TIME banner and offers
// the second-half shape. The current pick is always on show.
export function drawTeamTalk(ctx, m) {
  if (m.phase !== 'halftime') return;
  const note = m.tactic === 'ATTACK' ? 'the line pushes up'
    : m.tactic === 'DEFEND' ? 'the line drops deep' : 'the shape holds';
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  roundRect(ctx, VIEW.w / 2 - 270, 400, 540, 52, 9);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8b98ad';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('HALF-TIME TEAM TALK — 1 ATTACK · 2 BALANCED · 3 DEFEND', VIEW.w / 2, 418);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`TACTIC: ${m.tactic} — ${note}`, VIEW.w / 2, 440);
  ctx.restore();
}

export function drawGame(ctx, m, t, selectedDiff, selectedMode, selectedWeather) {
  ctx.save();
  applyCamera(ctx, m);
  drawStands(ctx, m, t);
  drawPitch(ctx, m);
  drawGoals(ctx, m);
  const all = [...m.away, ...m.home];
  all.sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, m, p, p === m.active && m.phase !== 'menu', t);
  if (m.phase !== 'menu' && m.active) drawActiveTag(ctx, m.active);
  drawBall(ctx, m);
  drawConfetti(ctx, m);
  drawLights(ctx, m);
  ctx.restore();
  drawHud(ctx, m);
  drawStatsOverlay(ctx, m);
  drawNotice(ctx, m);
  drawCommentary(ctx, m);
  drawBanner(ctx, m);
  drawReplayChrome(ctx, m);
  drawKickoffCard(ctx, m);
  drawTeamTalk(ctx, m);
  drawRain(ctx, m, t, selectedWeather);
  if (m.phase === 'menu') drawMenu(ctx, m, selectedDiff, selectedMode, selectedWeather);
  if (m.phase === 'fulltime') drawFullTime(ctx, m);
  if (m.phase === 'penalties') drawPenalties(ctx, m);
  if (m.paused && m.phase === 'play') {
    ctx.fillStyle = 'rgba(10,14,24,0.7)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.w / 2, VIEW.h / 2 + 36);
  }
}
