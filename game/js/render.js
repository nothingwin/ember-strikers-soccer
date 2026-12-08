// All drawing: pitch, stands, players, ball, HUD, banners and screens.
// One canvas, no images — every pixel is drawn from the state each frame.
import { VIEW, PITCH, PALETTE, CROWD, STAMINA, HOME_TEAM, AWAY_TEAM } from './config.js';
import { clockText, possessionPct, manOfMatch } from './state.js';
import { applyCamera } from './camera.js';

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
export function drawMenu(ctx, m, selectedDiff, selectedMode) {
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('EMBER STRIKERS', VIEW.w / 2, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer under the floodlights', VIEW.w / 2, 150);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  const lines = [
    'WASD / arrows — move the circled player',
    'SPACE — pass to a teammate   ·   X — shoot at the far goal',
    'SHIFT — sprint (drains stamina)   ·   Q / E — switch player',
    'P — pause   ·   M — mute   ·   R — restart the match',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, 210 + i * 26));
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PICK A DIFFICULTY — press 1, 2 or 3', VIEW.w / 2, 350);
  const keys = ['AMATEUR', 'PRO', 'LEGEND'];
  keys.forEach((k, i) => {
    const x = VIEW.w / 2 - 210 + i * 210;
    const sel = selectedDiff === k;
    ctx.fillStyle = sel ? PALETTE.accent : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 90, 380, 180, 54, 10);
    ctx.fill();
    ctx.fillStyle = sel ? '#10182b' : '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${k}`, x, 408);
  });
  const modes = [
    ['FULL', "FULL 90'"], ['BLITZ', "BLITZ 30'"], ['GOLDEN', 'GOLDEN GOAL'],
  ];
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d2e0';
  ctx.fillText('MATCH MODE — press 4, 5 or 6', VIEW.w / 2, 458);
  modes.forEach(([key, label], i) => {
    const x = VIEW.w / 2 - 210 + i * 210;
    const sel = (selectedMode || 'FULL') === key;
    ctx.fillStyle = sel ? PALETTE.accent : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 90, 470, 180, 34, 8);
    ctx.fill();
    ctx.fillStyle = sel ? '#10182b' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${i + 4} · ${label}`, x, 488);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW.w / 2, 540);
  ctx.fillStyle = '#8b98ad';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('90 minutes, about three real minutes · level at full-time goes to penalties', VIEW.w / 2, 572);
}

// Full-time screen: big final score, stats table, grade, play-again prompt.
export function drawFullTime(ctx, m) {
  ctx.fillStyle = 'rgba(10,14,24,0.9)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 92);
  const result = m.scoreHome > m.scoreAway ? 'EMBER STRIKERS WIN!'
    : m.scoreHome < m.scoreAway ? 'ASH ROVERS TAKE IT' : 'DEAD LEVEL — PENALTIES!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(result, VIEW.w / 2, 132);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${HOME_TEAM.short} ${m.scoreHome} — ${m.scoreAway} ${AWAY_TEAM.short}`, VIEW.w / 2, 200);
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
  const x0 = VIEW.w / 2 - 260, y0 = 238;
  ctx.fillStyle = '#8b98ad';
  ctx.fillText('EMBER', x0 + 60, y0);
  ctx.fillText('ASH', x0 + 460, y0);
  rows.forEach((r, i) => {
    const y = y0 + 34 + i * 28;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x0, y - 14, 520, 26);
    ctx.fillStyle = '#c8d2e0';
    ctx.fillText(r[0], VIEW.w / 2, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(r[1]), x0 + 60, y);
    ctx.fillText(String(r[2]), x0 + 460, y);
  });
  // Possession bar under the table: home share in ember, away in blue.
  const barY = y0 + 34 + rows.length * 28 + 8;
  const homeW = Math.round(520 * (possessionPct(m) / 100));
  ctx.fillStyle = '#e8491d';
  ctx.fillRect(x0, barY, homeW, 9);
  ctx.fillStyle = '#5b7db4';
  ctx.fillRect(x0 + homeW, barY, 520 - homeW, 9);
  const mom = manOfMatch(m);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Player of the match: ${mom.name} (#${mom.num})`, VIEW.w / 2, barY + 40);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`GRADE ${m.grade || '—'}`, VIEW.w / 2, barY + 84);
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
export function drawGame(ctx, m, t, selectedDiff, selectedMode) {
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
  drawNotice(ctx, m);
  drawBanner(ctx, m);
  if (m.phase === 'menu') drawMenu(ctx, m, selectedDiff, selectedMode);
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
