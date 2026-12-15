export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 40;
export const NAME_MAX = 14;

/** Avatar option counts – the art lives in src/pixel, the engine only validates indices. */
export const AVATAR_KIND_COUNT = 22;
export const AVATAR_COLORS = [
  '#9be22d', // lime
  '#ff6fae', // pink
  '#3fd0ff', // sky
  '#ffcf3a', // sun
  '#ff8a3d', // tangerine
  '#a77bff', // grape
  '#ff5a5a', // cherry
  '#e9eef2', // snow
  '#2fe0b0', // mint
  '#6b8cff', // cobalt
  '#c98a4b', // caramel
  '#5a5f68', // charcoal
  '#ffb3d1', // bubblegum
  '#ff3fd2', // magenta
  '#8fe8ff', // ice
  '#3f9a4a', // forest
];
export const AVATAR_HAT_COUNT = 19;

export const CATEGORIES = [
  { id: 'animals', label: 'Weird Creatures', blurb: 'Octopus hearts and sloth bathroom breaks', color: '#7ee07a', icon: 'paw' },
  { id: 'space', label: 'Space Is Huge', blurb: 'Stupidly big numbers, out there', color: '#a77bff', icon: 'star' },
  { id: 'body', label: 'Your Weird Body', blurb: "Things your body does that you didn't ask for", color: '#ff8fb8', icon: 'heart' },
  { id: 'earth', label: 'Extreme Earth', blurb: 'The hottest, deepest, tallest and wettest', color: '#4fe3ff', icon: 'globe' },
  { id: 'history', label: 'Time Travel', blurb: 'Guess the year it happened', color: '#ffd23f', icon: 'clock' },
  { id: 'food', label: 'Snack Attack', blurb: 'Food facts to chew on', color: '#ff9a3d', icon: 'burger' },
  { id: 'sport', label: 'Sweaty Records', blurb: 'Fastest, highest, longest', color: '#ff4d5e', icon: 'ball' },
  { id: 'tech', label: 'Mad Science', blurb: 'Lightning, lasers and lab coats', color: '#8fe8ff', icon: 'bolt' },
  { id: 'games', label: 'Games & Screens', blurb: 'Minecraft, Mario, Monopoly and more', color: '#ff3fd2', icon: 'gamepad' },
  { id: 'gross', label: 'Gross Out', blurb: 'Snot, poop and bugs. Sorry.', color: '#b4ff39', icon: 'drip' },
  { id: 'random', label: 'Totally Random', blurb: 'Anything goes', color: '#f6ead0', icon: 'dice' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

/** custom categories made on the start screen start with this */
export const CUSTOM_PREFIX = 'my-';
export const CUSTOM_COLOR = '#ffb3d1';

/** label, colour and icon for any category id (built-in or custom) */
export function categoryInfo(id: string, customLabel?: string) {
  const c = CATEGORIES.find((x) => x.id === id);
  if (c) return { label: c.label as string, blurb: c.blurb as string, color: c.color as string, icon: c.icon as string };
  return { label: customLabel || 'My category', blurb: 'Made by the host', color: CUSTOM_COLOR, icon: 'pencil' };
}

/** Starting hearts (nobody can stack more than MAX_HEARTS either) */
export const HEART_RANGE = { min: 1, max: 9 };
/**
 * How many players lose a heart each round.
 * Positive = that many players, negative = that percentage of the players still alive.
 */
export const CUT_COUNT_RANGE = { min: 1, max: 20 };
export const CUT_PERCENT_RANGE = { min: 5, max: 90 };
export const SECONDS_RANGE = { min: 5, max: 120 };
export const DEFAULT_HEARTS = 3;
export const DEFAULT_CUT = -25;
export const DEFAULT_SECONDS = 20;
/** bullseyes needed to earn a bonus heart */
export const BULLSEYES_FOR_HEART = 2;
/** nobody can stack more hearts than this */
export const MAX_HEARTS = 9;

export function inRange(n: number, r: { min: number; max: number }) {
  return Number.isInteger(n) && n >= r.min && n <= r.max;
}

export function validCut(cut: number) {
  return cut < 0 ? inRange(-cut, CUT_PERCENT_RANGE) : inRange(cut, CUT_COUNT_RANGE);
}

/** number of players who lose a heart this round (never everyone) */
export function cutCount(cut: number, alive: number) {
  const n = cut < 0 ? Math.round((alive * -cut) / 100) : cut;
  return Math.max(1, Math.min(n, alive - 1));
}

/** rough game length, assuming heart losses spread evenly */
export function estimateRounds(players: number, hearts: number, cut: number) {
  if (players < 2) return 0;
  const h = Array.from({ length: players }, () => hearts);
  let rounds = 0;
  let next = 0;
  while (h.filter((x) => x > 0).length > 1 && rounds < 500) {
    rounds++;
    const alive = h.map((x, i) => (x > 0 ? i : -1)).filter((i) => i >= 0);
    const k = cutCount(cut, alive.length);
    for (let j = 0; j < k; j++) {
      const idx = alive[(next + j) % alive.length];
      h[idx]--;
    }
    next = (next + k) % Math.max(1, alive.length);
  }
  return rounds;
}

/**
 * How long the screens between questions stay up (round intro, reveal, survivors).
 * The host picks one; 'slow' is the pace the game had before this was a setting.
 */
export const SPEEDS = ['fast', 'normal', 'slow'] as const;
export type Speed = (typeof SPEEDS)[number];
export const DEFAULT_SPEED: Speed = 'normal';
const SPEED_FACTOR: Record<Speed, number> = { fast: 0.5, normal: 0.75, slow: 1 };
/** hosts running an older version send no speed: they play at the old pace */
export function speedFactor(speed: Speed | undefined) {
  return (speed && SPEED_FACTOR[speed]) || 1;
}

export const INTRO_MS = 3200;
export const STANDINGS_MS = 6500;
/** extra time the host accepts guesses after the visible timer hits zero (network latency) */
export const LATE_GRACE_MS = 500;
/** pause after the last player locks in before revealing */
export const ALL_IN_DELAY_MS = 900;
/** within this fraction of the answer counts as a bullseye */
export const BULLSEYE_TOLERANCE = 0.01;

/**
 * Timeline of the reveal animation, shared so that the host waits exactly
 * as long as the players need to watch it.
 */
export function revealTimeline(guessCount: number, speed: Speed | undefined) {
  const f = speedFactor(speed);
  const n = Math.max(0, guessCount);
  const stagger = n <= 1 ? 0 : Math.min(150, 1900 / (n - 1)) * f;
  const dropStart = 700 * f;
  const dropEnd = dropStart + stagger * Math.max(0, n - 1) + 550 * f;
  const answerAt = dropEnd + 1500 * f;
  /** hearts break */
  const pointsAt = answerAt + 1100 * f;
  const total = pointsAt + 4400 * f;
  return { stagger, dropStart, dropEnd, answerAt, pointsAt, total };
}

/** roughly how many seconds pass between two questions */
export function breakSeconds(players: number, speed: Speed) {
  const f = speedFactor(speed);
  return Math.round((ALL_IN_DELAY_MS * f + revealTimeline(players, speed).total + (STANDINGS_MS + INTRO_MS) * f) / 1000);
}
