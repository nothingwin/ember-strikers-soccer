// Keyboard and mouse input. Keys are tracked as a live set; the game loop
// reads movement from it, and single-press actions go through a queue.
export function makeInput() {
  return {
    keys: new Set(),
    pressed: [], // one-shot actions, consumed by the loop each frame
    mouse: { x: 0, y: 0, clicked: false },
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass', KeyX: 'shoot', KeyK: 'shoot',
  KeyQ: 'switchPrev', KeyE: 'switchNext', Tab: 'switchNext',
  KeyT: 'stats',
  KeyP: 'pause', KeyM: 'mute', KeyR: 'restart',
  Enter: 'confirm',
  Digit1: 'diff1', Digit2: 'diff2', Digit3: 'diff3',
  Digit4: 'mode4', Digit5: 'mode5', Digit6: 'mode6', Digit7: 'mode7',
  Digit8: 'wx8', Digit9: 'wx9',
};

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.push(action);
      if (action === 'confirm' || action === 'pause' || action === 'mute' ||
          action === 'restart' || action.startsWith('diff')) {
        // One-shot actions stay in the queue for the loop to consume.
      }
    }
    input.keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouse.x = (e.clientX - rect.left) * scaleX;
    input.mouse.y = (e.clientY - rect.top) * scaleY;
    input.mouse.clicked = true;
  });
}

// Movement vector from the held keys, normalised.
export function moveVector(input) {
  let x = 0, y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}

// Consume one-shot actions queued since the last frame.
export function drainPressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

// Switch the active player to the nearest teammate to the ball (or cycle).
export function switchActive(m, dir) {
  const mates = m.home.filter((p) => p.role !== 'keeper' || true);
  const sorted = mates.slice().sort((a, b) =>
    Math.hypot(a.x - m.ball.x, a.y - m.ball.y) - Math.hypot(b.x - m.ball.x, b.y - m.ball.y));
  const cur = sorted.indexOf(m.active);
  const next = dir > 0
    ? sorted[(cur + 1) % sorted.length]
    : sorted[(cur - 1 + sorted.length) % sorted.length];
  m.active = next;
}

// Click a teammate to take control of them.
export function clickSelect(m, x, y) {
  let best = null; let bestD = 30;
  for (const p of m.home) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) m.active = best;
}
