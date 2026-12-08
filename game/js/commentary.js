// Commentary: a one-line broadcast voice that reacts to the match.
// Lines are picked with the match RNG, so a game always tells the same
// story twice. Pure presentation — commentary never touches the play.
const LINES = {
  kickoff: [
    'Under way in the Ember derby — ninety minutes, no hiding place.',
    'Kickoff! Floodlights on, crowd loud, ball rolling.',
    'We are under way — Ember in orange, Ash in blue.',
  ],
  goal: [
    (n) => `${n} buries it! The net is still shaking.`,
    (n) => `${n} scores — listen to that noise!`,
    (n) => `Clinical from ${n}. The keeper had no chance.`,
  ],
  save: [
    'What a save! Strong wrists, brave keeping.',
    'Denied! The keeper read that all the way.',
    'Tipped away — a save worthy of the highlights.',
  ],
  catch: [
    'Safe hands — the keeper claims it and calms it all down.',
    'Gathered cleanly. No fuss from the keeper.',
  ],
  nearmiss: [
    "So close! Inches wide — the crowd can't believe it.",
    'Off the mark by a whisker! That had the keeper beaten.',
  ],
  post: [
    'Off the woodwork! The frame is still ringing.',
    'Against the post! Half the stadium had that in.',
  ],
  foul: [
    "Late challenge — that's a foul, and the referee saw it.",
    'Clumsy tackle! The whistle goes and the crowd howls.',
  ],
  tackle: [
    'Crunching tackle! Clean as you like.',
    'Won it back with a proper challenge!',
  ],
  corner: [
    'Corner kick — bodies are piling into the six-yard box.',
    'A corner, then. Time to load the box.',
  ],
  halftime: [
    'Half time. A breath, a word from the bench, then we go again.',
  ],
  late: [
    'Ten minutes left and nothing in it — someone has to blink.',
    'Late on and level-headed defending wins this now.',
  ],
  pens: [
    'Level at the whistle — penalties decide it. Nerves of steel required.',
  ],
  'talk-attack': ['The word from the bench: push up and chase the game.'],
  'talk-defend': ['The word from the bench: protect what we have.'],
  'talk-balanced': ['The word from the bench: same shape, same discipline.'],
};

// Show a commentary line for a few seconds. `arg` fills name templates.
export function say(m, key, arg) {
  const pool = LINES[key];
  if (!pool || pool.length === 0) return;
  const pick = pool[Math.floor(m.rng() * pool.length)];
  m.comm = { text: typeof pick === 'function' ? pick(arg) : pick, t: 3.6 };
}
