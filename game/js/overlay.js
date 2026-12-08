// Live match stats: a compact panel the player opens with T, showing
// the running numbers (shots, pass accuracy, corners, fouls, possession)
// for both sides. Pure presentation — it reads the match state and
// never writes it, so it cannot change a game or a replay.
import { VIEW } from './config.js';
import { possessionPct } from './state.js';

export function drawStatsOverlay(ctx, m) {
  if (!m.statsOpen) return;
  if (m.phase !== 'play' && m.phase !== 'kickoff' && m.phase !== 'goal' && m.phase !== 'halftime') return;
  const x = VIEW.w - 246, y = 76, w = 230, h = 138;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  const acc = (ok, n) => (n ? `${Math.round((ok / n) * 100)}%` : '—');
  const rows = [
    ['Shots', String(m.stats.shotsHome), String(m.stats.shotsAway)],
    ['Pass accuracy', acc(m.stats.passOkHome, m.stats.passesHome), acc(m.stats.passOkAway, m.stats.passesAway)],
    ['Corners', String(m.stats.cornersHome), String(m.stats.cornersAway)],
    ['Fouls', String(m.stats.foulsHome), String(m.stats.foulsAway)],
    ['Possession', `${possessionPct(m)}%`, `${100 - possessionPct(m)}%`],
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('LIVE STATS', x + 12, y + 18);
  ctx.fillStyle = '#8b98ad';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMB', x + 152, y + 18);
  ctx.fillText('ASH', x + 202, y + 18);
  ctx.font = '12px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const ry = y + 42 + i * 20;
    ctx.fillStyle = '#c8d2e0';
    ctx.textAlign = 'left';
    ctx.fillText(r[0], x + 12, ry);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(r[1], x + 152, ry);
    ctx.fillText(r[2], x + 202, ry);
  });
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
