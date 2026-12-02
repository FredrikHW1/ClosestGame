import { BULLSEYE_TOLERANCE, cutCount } from './constants';
import type { GuessResult } from './types';

export interface RoundInput {
  answer: number;
  /** scoring spread, used for the bullseye tolerance (defaults to |answer|) */
  scale?: number;
  /** ids of players still in the game, in any order */
  alive: string[];
  /** every guess received this round (alive players and ghosts) */
  guesses: Map<string, number>;
  cut: number;
}

/**
 * Elimination rules for one round.
 *
 *  1. Alive players who didn't answer always lose a heart.
 *  2. The rest of the cut is filled with the worst guesses (furthest from the answer).
 *     Everyone tied with the first losing spot loses too.
 *  3. Somebody always survives the round: if every alive player would lose a heart,
 *     the round is void and nobody does.
 */
export function judgeRound({ answer, scale, alive, guesses, cut }: RoundInput): { results: GuessResult[]; voided: boolean } {
  const spread = scale ?? Math.max(Math.abs(answer), 1);
  const aliveSet = new Set(alive);
  const row = (playerId: string, value: number | null, ghost: boolean): GuessResult => {
    const distance = value === null ? Infinity : Math.abs(value - answer);
    return {
      playerId,
      value,
      distance,
      place: 0,
      bullseye: value !== null && distance <= spread * BULLSEYE_TOLERANCE,
      ghost,
      lostHeart: false,
      eliminated: false,
      gainedHeart: false,
      charge: 0,
    };
  };

  const answered = alive.filter((id) => guesses.has(id)).map((id) => row(id, guesses.get(id)!, false));
  const silent = alive.filter((id) => !guesses.has(id)).map((id) => row(id, null, false));
  const ghosts = [...guesses.entries()].filter(([id]) => !aliveSet.has(id)).map(([id, v]) => row(id, v, true));

  // places among survivors who answered (competition ranking)
  answered.sort((a, b) => a.distance - b.distance);
  answered.forEach((r, i) => {
    r.place = i > 0 && r.distance === answered[i - 1].distance ? answered[i - 1].place : i + 1;
  });

  const target = alive.length > 1 ? cutCount(cut, alive.length) : 0;
  const losers = new Set<string>(silent.map((r) => r.playerId));
  const needed = Math.max(0, target - silent.length);
  if (needed > 0 && answered.length > 0) {
    const safeCount = Math.max(silent.length === 0 ? 1 : 0, answered.length - needed);
    if (safeCount < answered.length) {
      // everyone tied with the first losing spot loses too
      const line = answered[safeCount].distance;
      for (const r of answered) if (r.distance >= line) losers.add(r.playerId);
    }
  }

  const voided = alive.length > 0 && losers.size >= alive.length;
  if (!voided) {
    for (const r of [...answered, ...silent]) r.lostHeart = losers.has(r.playerId);
  }
  ghosts.sort((a, b) => a.distance - b.distance);
  return { results: [...answered, ...silent, ...ghosts], voided };
}

/** how "wild" a guess was, for the end-of-game Wildest Guess award */
export function wildness(value: number, answer: number, scale: number | undefined) {
  if (value > 0 && answer > 0) return Math.abs(Math.log10(value / answer));
  const spread = scale ?? Math.max(Math.abs(answer), 1);
  return Math.abs(value - answer) / spread / 2;
}
