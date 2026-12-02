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
  { id: 'animals', label: 'Animals' },
  { id: 'space', label: 'Space' },
  { id: 'body', label: 'Human body' },
  { id: 'earth', label: 'Planet Earth' },
  { id: 'history', label: 'History' },
  { id: 'food', label: 'Food' },
  { id: 'sport', label: 'Sport' },
  { id: 'tech', label: 'Science & tech' },
  { id: 'random', label: 'Wild cards' },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

/** Starting hearts */
export const HEART_OPTIONS = [1, 2, 3, 5];
/**
 * How many players lose a heart each round.
 * Positive = that many players, negative = that percentage of the players still alive.
 */
export const CUT_OPTIONS = [1, 2, 3, 5, -25, -50];
export const SECONDS_OPTIONS = [10, 20, 30];
export const DEFAULT_HEARTS = 3;
export const DEFAULT_CUT = -25;
export const DEFAULT_SECONDS = 20;
/** bullseyes needed to earn a bonus heart */
export const BULLSEYES_FOR_HEART = 2;
/** nobody can stack more hearts than this */
export const MAX_HEARTS = 9;

export function cutLabel(cut: number) {
  return cut < 0 ? `${-cut}%` : String(cut);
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
export function revealTimeline(guessCount: number) {
  const n = Math.max(0, guessCount);
  const stagger = n <= 1 ? 0 : Math.min(150, 1900 / (n - 1));
  const dropStart = 700;
  const dropEnd = dropStart + stagger * Math.max(0, n - 1) + 550;
  const answerAt = dropEnd + 1500;
  /** hearts break */
  const pointsAt = answerAt + 1100;
  const total = pointsAt + 4400;
  return { stagger, dropStart, dropEnd, answerAt, pointsAt, total };
}
