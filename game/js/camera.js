// Action camera: a smooth zoom that follows the ball, so the frame stays
// dense with players instead of showing an empty stretch of grass.
// The camera only changes what is drawn — never game state — so replays
// and staged screenshots stay deterministic.
import { VIEW } from './config.js';

export function makeCamera() {
  return { cx: VIEW.w / 2, cy: VIEW.h / 2, zoom: 1, frozen: false };
}

// Pin the camera for a staged screenshot (?shot=N): no drift, same frame
// every render.
export function snapCamera(m, cx, cy, zoom) {
  if (!m.cam) m.cam = makeCamera();
  m.cam.cx = cx; m.cam.cy = cy; m.cam.zoom = zoom; m.cam.frozen = true;
  clampCam(m.cam);
}

function clampCam(cam) {
  const vw = VIEW.w / cam.zoom;
  const vh = VIEW.h / cam.zoom;
  cam.cx = vw >= VIEW.w ? VIEW.w / 2 : Math.min(Math.max(cam.cx, vw / 2), VIEW.w - vw / 2);
  cam.cy = vh >= VIEW.h ? VIEW.h / 2 : Math.min(Math.max(cam.cy, vh / 2), VIEW.h - vh / 2);
}

// Live play: drift toward the ball, push in when the action reaches the
// final third or a goal goes in, pull wide for menus and full-time.
export function updateCamera(m, dt) {
  if (!m.cam || m.cam.frozen) return;
  const cam = m.cam;
  let tx = VIEW.w / 2, ty = VIEW.h / 2, tz = 1;
  if (m.phase === 'menu' && m.demo) {
    // Attract match: keep the whole pitch framed while the demo plays.
    tx = m.ball.x; ty = m.ball.y; tz = 1.0;
  } else if (m.phase === 'play' || m.phase === 'kickoff' || m.phase === 'goal') {
    tx = m.ball.x; ty = m.ball.y;
    const attacking = Math.abs(m.ball.x - VIEW.w / 2) > 220;
    tz = m.phase === 'goal' ? 1.5 : attacking ? 1.35 : 1.12;
  }
  const kc = 1 - Math.exp(-3 * dt);
  // The opening kickoff gets a slower, cinematic push-in from wide.
  const kz = 1 - Math.exp(-(m.kickoffLong ? 1.1 : 2) * dt);
  cam.cx += (tx - cam.cx) * kc;
  cam.cy += (ty - cam.cy) * kc;
  cam.zoom += (tz - cam.zoom) * kz;
  clampCam(cam);
}

// Apply the camera (plus the goal shake) to the canvas transform.
export function applyCamera(ctx, m) {
  const cam = m.cam || makeCamera();
  const shx = m.shake > 0 ? (m.rng() - 0.5) * m.shake * 8 : 0;
  const shy = m.shake > 0 ? (m.rng() - 0.5) * m.shake * 8 : 0;
  ctx.setTransform(
    cam.zoom, 0, 0, cam.zoom,
    VIEW.w / 2 - cam.cx * cam.zoom + shx,
    VIEW.h / 2 - cam.cy * cam.zoom + shy,
  );
}

// Convert a screen click back to world coordinates (camera-aware picking).
export function screenToWorld(cam, x, y) {
  return {
    x: (x - VIEW.w / 2) / cam.zoom + cam.cx,
    y: (y - VIEW.h / 2) / cam.zoom + cam.cy,
  };
}
