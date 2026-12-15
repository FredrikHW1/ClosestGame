import type { Speed } from './constants';
export type Phase = 'lobby' | 'intro' | 'question' | 'reveal' | 'standings' | 'podium';

export interface AvatarSpec {
  kind: number;
  color: number;
  hat: number;
  /** a hand-drawn character (see pixel/drawing.ts); replaces `kind` when set */
  px?: string;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarSpec;
  hearts: number;
  /** hearts at the start of this round */
  prevHearts: number;
  alive: boolean;
  /** round in which the player ran out of hearts */
  eliminatedRound: number | null;
  /** current standing (alive players with equal hearts share a rank) */
  rank: number;
  /** rounds in which this player was the closest */
  wins: number;
  /** bullseyes collected toward the next bonus heart (0 or 1) */
  charge: number;
  connected: boolean;
  answered: boolean;
  isHost: boolean;
  /** joined after the current game started: watches and guesses for fun */
  late: boolean;
}

export interface Settings {
  hearts: number;
  /** players losing a heart per round; negative = percentage of survivors */
  cut: number;
  seconds: number;
  /** pace of the screens between questions (missing when the host runs an older version) */
  speed?: Speed;
  categories: string[];
  locked: boolean;
  /** two bullseyes earn an extra heart */
  bonus: boolean;
  /** listed in the public lobby list on the start screen */
  public: boolean;
}

export interface QuestionView {
  text: string;
  unit: string;
  category: string;
  /** display name of the category (custom categories have host-made names) */
  label: string;
  year: boolean;
}

export interface GuessResult {
  playerId: string;
  /** null = an alive player who did not answer */
  value: number | null;
  distance: number;
  /** 1 = closest among survivors. Ties share. 0 for ghosts and non-answers. */
  place: number;
  bullseye: boolean;
  /** eliminated or late player guessing for fun */
  ghost: boolean;
  lostHeart: boolean;
  eliminated: boolean;
  /** this bullseye completed the set and earned a bonus heart */
  gainedHeart: boolean;
  /** bullseyes toward the next bonus heart after this round */
  charge: number;
}

export interface RevealView {
  answer: number;
  unit: string;
  year: boolean;
  fact: string;
  results: GuessResult[];
  /** everybody would have lost a heart, so nobody did */
  voided: boolean;
}

export interface Award {
  id: 'sharpshooter' | 'bullseye' | 'wildcard' | 'speedy';
  playerId: string;
  value: number;
  guess?: number;
  answer?: number;
  question?: string;
  unit?: string;
  year?: boolean;
}

export interface RoomState {
  code: string;
  phase: Phase;
  round: number;
  hostId: string;
  you: string;
  yourGuess: number | null;
  players: PublicPlayer[];
  settings: Settings;
  question: QuestionView | null;
  reveal: RevealView | null;
  awards: Award[] | null;
  aliveCount: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  serverNow: number;
  gameId: number;
  /** every category this room can use, including the host's own */
  catalog: CatalogEntry[];
}

export interface CatalogEntry {
  id: string;
  label: string;
  count: number;
  custom: boolean;
}

export type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string };

/* --------------------------------------------------- wire protocol (data channel) */

export type ClientMsg =
  | { t: 'join'; rid: number; token: string; name: string; avatar: AvatarSpec }
  | { t: 'guess'; rid: number; value: number }
  /** what the player has typed so far: counts as their guess if time runs out */
  | { t: 'draft'; value: number | null }
  | { t: 'profile'; name: string; avatar: AvatarSpec }
  | { t: 'leave' }
  | { t: 'ping' };

export type HostMsg =
  | { t: 'ack'; rid: number; res: Result }
  | { t: 'state'; s: RoomState }
  | { t: 'kicked' }
  | { t: 'replaced' }
  | { t: 'closed' }
  | { t: 'pong' };
