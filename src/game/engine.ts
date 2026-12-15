/*
 * The authoritative game. It runs inside the HOST's browser tab: every rule,
 * timer and decision happens here, and players only receive the results.
 */
import {
  ALL_IN_DELAY_MS,
  AVATAR_COLORS,
  AVATAR_HAT_COUNT,
  AVATAR_KIND_COUNT,
  CATEGORIES,
  DEFAULT_CUT,
  DEFAULT_HEARTS,
  DEFAULT_SECONDS,
  DEFAULT_SPEED,
  BULLSEYES_FOR_HEART,
  HEART_RANGE,
  inRange,
  MAX_HEARTS,
  INTRO_MS,
  LATE_GRACE_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NAME_MAX,
  revealTimeline,
  SECONDS_RANGE,
  SPEEDS,
  speedFactor,
  STANDINGS_MS,
  validCut,
} from './constants';
import { ACTIVE_QUESTIONS, QUESTIONS, type Question } from './questions';
import { cleanDrawing } from '../pixel/drawing';
import { customQuestions, sanitizeCategory, type CustomCategory } from '../lib/custom';
import { judgeRound, wildness } from './rules';
import type { AvatarSpec, Award, CatalogEntry, HostMsg, Phase, PublicPlayer, Result, RevealView, RoomState, Settings } from './types';

export interface EngineHooks {
  /** deliver a message to one connection */
  send: (connId: string, msg: HostMsg) => void;
  /** a connection no longer belongs to a player (kicked / replaced) */
  drop: (connId: string) => void;
  /** called after state changes, for crash-safe snapshots */
  changed?: () => void;
}

interface Stats {
  wins: number;
  bullseyes: number;
  times: number[];
  wild: { w: number; value: number; question: string; answer: number; unit: string; year: boolean } | null;
}

interface Player {
  id: string;
  token: string;
  name: string;
  avatar: AvatarSpec;
  hearts: number;
  prevHearts: number;
  alive: boolean;
  eliminatedRound: number | null;
  /** distance of the guess that knocked the player out (tie-break for final standings) */
  elimDistance: number;
  rank: number;
  conn: string | null;
  joinOrder: number;
  guess: number | null;
  guessAt: number;
  /** typed but not locked in: used if time runs out */
  draft: number | null;
  late: boolean;
  stats: Stats;
  /** bullseyes toward the next bonus heart */
  charge: number;
  /** when a disconnected lobby player will be removed */
  dropAt: number | null;
}

type Step = 'question' | 'endQuestion' | 'afterReveal' | 'nextIntro';

const LOBBY_DROP_MS = 45_000;

let idCounter = 0;
const newId = () => (++idCounter).toString(36) + Math.random().toString(36).slice(2, 7);

export function sanitizeName(raw: unknown): string {
  const s = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...s].slice(0, NAME_MAX).join('') || 'Player';
}

export function sanitizeAvatar(raw: unknown): AvatarSpec {
  const a = (raw ?? {}) as Partial<AvatarSpec>;
  const int = (v: unknown, max: number) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) && n >= 0 && n < max ? n : 0;
  };
  const spec: AvatarSpec = { kind: int(a.kind, AVATAR_KIND_COUNT), color: int(a.color, AVATAR_COLORS.length), hat: int(a.hat, AVATAR_HAT_COUNT) };
  const px = cleanDrawing(a.px);
  if (px) spec.px = px;
  return spec;
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const emptyStats = (): Stats => ({ wins: 0, bullseyes: 0, times: [], wild: null });

export class Engine {
  players = new Map<string, Player>();
  hostId = '';
  phase: Phase = 'lobby';
  round = 0;
  settings: Settings = {
    hearts: DEFAULT_HEARTS,
    cut: DEFAULT_CUT,
    seconds: DEFAULT_SECONDS,
    speed: DEFAULT_SPEED,
    categories: CATEGORIES.map((c) => c.id),
    locked: false,
    bonus: true,
    public: false,
  };

  private deck: Question[] = [];
  /** the host's own categories (made on the start screen) */
  private customCats: CustomCategory[] = [];
  private customQs: Question[] = [];
  private catalogCache: CatalogEntry[] | null = null;
  private current: Question | null = null;
  private reveal: RevealView | null = null;
  private awards: Award[] | null = null;
  private phaseStartedAt = Date.now();
  private phaseEndsAt = 0;
  private due: { at: number; step: Step } | null = null;
  private allInScheduled = false;
  private used = new Set<string>();
  private gameId = 0;
  private joinCounter = 0;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;

  constructor(
    readonly code: string,
    private hooks: EngineHooks,
  ) {}

  /* ------------------------------------------------------------- clock */

  /** called a few times per second by the host's clock (a Web Worker, so background tabs keep time) */
  tick(now = Date.now()) {
    if (this.due && now >= this.due.at) {
      const { step } = this.due;
      this.due = null;
      this.run(step);
    }
    for (const p of [...this.players.values()]) {
      if (p.dropAt !== null && now >= p.dropAt) {
        p.dropAt = null;
        if (!p.conn && !this.inGame && p.id !== this.hostId) this.remove(p.id);
      }
    }
  }

  private schedule(ms: number, step: Step) {
    this.due = { at: Date.now() + ms, step };
  }

  private run(step: Step) {
    if (step === 'question') this.startQuestion();
    else if (step === 'endQuestion') this.endQuestion();
    else if (step === 'afterReveal') this.afterReveal();
    else if (step === 'nextIntro') this.startIntro();
  }

  /* ----------------------------------------------------------- helpers */

  get inGame() {
    return this.phase === 'intro' || this.phase === 'question' || this.phase === 'reveal' || this.phase === 'standings';
  }

  get connected() {
    return [...this.players.values()].filter((p) => p.conn);
  }

  private get alivePlayers() {
    return [...this.players.values()].filter((p) => p.alive);
  }

  private uniqueName(name: string, selfId?: string) {
    const taken = new Set([...this.players.values()].filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; i < 100; i++) {
      const s = String(i);
      const candidate = [...name].slice(0, NAME_MAX - s.length).join('') + s;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
    return name;
  }

  /** alive players first (more hearts = better), then the eliminated, latest out first */
  private standingOrder(): Player[] {
    return [...this.players.values()].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (a.alive) return b.hearts - a.hearts || b.stats.wins - a.stats.wins || a.joinOrder - b.joinOrder;
      const ra = a.eliminatedRound ?? -1;
      const rb = b.eliminatedRound ?? -1;
      return rb - ra || a.elimDistance - b.elimDistance || a.joinOrder - b.joinOrder;
    });
  }

  private recomputeRanks(final = false) {
    const order = this.standingOrder();
    order.forEach((p, i) => {
      const prev = order[i - 1];
      const tied =
        !final &&
        prev &&
        prev.alive === p.alive &&
        (p.alive ? prev.hearts === p.hearts : prev.eliminatedRound === p.eliminatedRound && prev.elimDistance === p.elimDistance);
      p.rank = tied ? prev.rank : i + 1;
    });
  }

  private setPhase(phase: Phase, durationMs: number) {
    this.phase = phase;
    this.phaseStartedAt = Date.now();
    this.phaseEndsAt = durationMs > 0 ? this.phaseStartedAt + durationMs : 0;
    this.broadcast(true);
  }

  /* -------------------------------------------------------- membership */

  join(conn: string, token: string, rawName: unknown, rawAvatar: unknown): Result<{ playerId: string }> {
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return { ok: false, error: 'Bad request.' };
    const existing = [...this.players.values()].find((p) => p.token === token);
    if (existing) {
      if (existing.conn && existing.conn !== conn) {
        this.hooks.send(existing.conn, { t: 'replaced' });
        this.hooks.drop(existing.conn);
      }
      existing.conn = conn;
      existing.dropAt = null;
      if (!this.inGame) {
        existing.name = this.uniqueName(sanitizeName(rawName), existing.id);
        existing.avatar = sanitizeAvatar(rawAvatar);
      }
      this.broadcast(true);
      return { ok: true, playerId: existing.id };
    }
    if (this.settings.locked && this.players.size > 0) return { ok: false, error: 'This room is locked by the host.' };
    if (this.players.size >= MAX_PLAYERS) return { ok: false, error: `This room is full (${MAX_PLAYERS} players max).` };

    const late = this.inGame;
    const p: Player = {
      id: newId(),
      token,
      name: this.uniqueName(sanitizeName(rawName)),
      avatar: sanitizeAvatar(rawAvatar),
      hearts: late ? 0 : this.settings.hearts,
      prevHearts: late ? 0 : this.settings.hearts,
      alive: !late,
      eliminatedRound: null,
      elimDistance: Infinity,
      rank: 1,
      conn,
      joinOrder: this.joinCounter++,
      guess: null,
      guessAt: 0,
      draft: null,
      late,
      stats: emptyStats(),
      charge: 0,
      dropAt: null,
    };
    this.players.set(p.id, p);
    if (!this.hostId) this.hostId = p.id;
    this.recomputeRanks();
    this.broadcast(true);
    return { ok: true, playerId: p.id };
  }

  remove(playerId: string) {
    const p = this.players.get(playerId);
    if (!p || playerId === this.hostId) return;
    this.players.delete(playerId);
    if (p.conn) this.hooks.drop(p.conn);
    this.recomputeRanks();
    this.checkAllIn();
    this.checkWinner();
    this.broadcast(true);
  }

  disconnect(conn: string) {
    const p = [...this.players.values()].find((x) => x.conn === conn);
    if (!p) return;
    p.conn = null;
    if (!this.inGame) p.dropAt = Date.now() + LOBBY_DROP_MS;
    this.checkAllIn();
    this.broadcast(true);
  }

  /** every live connection id, e.g. to tell players the room is closing */
  connIds() {
    return [...this.players.values()].map((p) => p.conn).filter((c): c is string => !!c);
  }

  playerByConn(conn: string) {
    return [...this.players.values()].find((p) => p.conn === conn) ?? null;
  }

  updateProfile(playerId: string, rawName: unknown, rawAvatar: unknown) {
    const p = this.players.get(playerId);
    if (!p || this.inGame) return;
    p.name = this.uniqueName(sanitizeName(rawName), p.id);
    p.avatar = sanitizeAvatar(rawAvatar);
    this.broadcast(true);
  }

  /* -------------------------------------------------------- host tools */

  /** load or refresh the host's own categories. New ones are switched on. */
  setCustom(raw: CustomCategory[]) {
    const known = new Set(this.customCats.map((c) => c.id));
    this.customCats = raw.map(sanitizeCategory).filter((c): c is CustomCategory => !!c && c.questions.length > 0);
    this.customQs = customQuestions(this.customCats);
    this.catalogCache = null;
    const ids = new Set(this.catalog.map((c) => c.id));
    if (!this.inGame) {
      const fresh = this.customCats.filter((c) => !known.has(c.id)).map((c) => c.id);
      let cats = this.settings.categories.filter((id) => ids.has(id));
      cats = [...cats, ...fresh.filter((id) => !cats.includes(id))];
      this.settings.categories = cats.length ? cats : CATEGORIES.map((c) => c.id);
      this.deck = [];
    }
    this.broadcast(true);
  }

  get catalog(): CatalogEntry[] {
    if (!this.catalogCache) {
      const counts = new Map<string, number>();
      for (const q of ACTIVE_QUESTIONS) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
      this.catalogCache = [
        ...CATEGORIES.map((c) => ({ id: c.id as string, label: c.label as string, count: counts.get(c.id) ?? 0, custom: false })),
        ...this.customCats.map((c) => ({ id: c.id, label: c.name, count: c.questions.length, custom: true })),
      ];
    }
    return this.catalogCache;
  }

  updateSettings(patch: Partial<Settings>) {
    if (!patch || typeof patch !== 'object') return;
    if (typeof patch.locked === 'boolean') this.settings.locked = patch.locked;
    if (typeof patch.public === 'boolean') this.settings.public = patch.public;
    if (!this.inGame) {
      if (typeof patch.bonus === 'boolean') this.settings.bonus = patch.bonus;
      if (inRange(Number(patch.hearts), HEART_RANGE)) this.settings.hearts = Number(patch.hearts);
      if (validCut(Number(patch.cut))) this.settings.cut = Number(patch.cut);
      if (inRange(Number(patch.seconds), SECONDS_RANGE)) this.settings.seconds = Number(patch.seconds);
      if (patch.speed && SPEEDS.includes(patch.speed)) this.settings.speed = patch.speed;
      if (Array.isArray(patch.categories)) {
        const valid = this.catalog.map((c) => c.id).filter((id) => patch.categories!.includes(id));
        if (valid.length) this.settings.categories = valid;
      }
      if (this.phase === 'lobby') {
        for (const p of this.players.values()) p.hearts = p.prevHearts = this.settings.hearts;
      }
    }
    this.broadcast(true);
  }

  kick(targetId: string) {
    const target = this.players.get(String(targetId));
    if (!target || target.id === this.hostId) return;
    if (target.conn) this.hooks.send(target.conn, { t: 'kicked' });
    this.remove(target.id);
  }

  start(): Result {
    if (this.inGame) return { ok: false, error: 'The game is already running.' };
    // people who left during the podium are dropped now
    for (const p of [...this.players.values()]) if (!p.conn && p.id !== this.hostId) this.players.delete(p.id);
    if (this.connected.length < MIN_PLAYERS) return { ok: false, error: `You need at least ${MIN_PLAYERS} players.` };
    for (const p of this.players.values()) {
      Object.assign(p, {
        hearts: this.settings.hearts,
        prevHearts: this.settings.hearts,
        alive: true,
        eliminatedRound: null,
        elimDistance: Infinity,
        guess: null,
        draft: null,
        late: false,
        charge: 0,
        dropAt: null,
      });
      p.stats = emptyStats();
    }
    this.gameId++;
    this.round = 0;
    this.awards = null;
    this.deck = [];
    this.recomputeRanks();
    this.startIntro();
    return { ok: true };
  }

  skip() {
    if (!this.due) return;
    const { step } = this.due;
    this.due = null;
    this.run(step);
  }

  endGame() {
    this.due = null;
    this.current = null;
    this.reveal = null;
    for (const p of this.players.values()) {
      p.guess = null;
      p.alive = true;
      p.late = false;
      p.hearts = p.prevHearts = this.settings.hearts;
      p.eliminatedRound = null;
      if (!p.conn && p.id !== this.hostId) p.dropAt = Date.now() + LOBBY_DROP_MS;
    }
    this.recomputeRanks();
    this.setPhase('lobby', 0);
  }

  /* ---------------------------------------------------------- the game */

  private drawQuestion(): Question {
    if (this.deck.length === 0) {
      let pool = [...ACTIVE_QUESTIONS, ...this.customQs].filter((q) => this.settings.categories.includes(q.category));
      if (pool.length === 0) pool = ACTIVE_QUESTIONS.slice();
      let fresh = pool.filter((q) => !this.used.has(q.id));
      if (fresh.length < 5) {
        for (const q of pool) this.used.delete(q.id);
        fresh = pool.slice();
      }
      this.deck = shuffle(fresh);
    }
    // avoid the same category twice in a row where possible
    const prev = this.current?.category;
    const idx = this.deck.findIndex((q) => q.category !== prev);
    const q = this.deck.splice(idx === -1 ? 0 : idx, 1)[0];
    this.used.add(q.id);
    return q;
  }

  private startIntro() {
    this.round++;
    this.current = this.drawQuestion();
    this.reveal = null;
    this.allInScheduled = false;
    for (const p of this.players.values()) {
      p.guess = null;
      p.guessAt = 0;
      p.draft = null;
      p.prevHearts = p.hearts;
    }
    const ms = INTRO_MS * speedFactor(this.settings.speed);
    this.setPhase('intro', ms);
    this.schedule(ms, 'question');
  }

  private startQuestion() {
    const ms = this.settings.seconds * 1000;
    this.setPhase('question', ms);
    this.schedule(ms + LATE_GRACE_MS, 'endQuestion');
  }

  guess(playerId: string, raw: unknown): Result {
    const p = this.players.get(playerId);
    if (!p) return { ok: false, error: 'You are not in this room.' };
    if (this.phase !== 'question') return { ok: false, error: 'Too late, the round is over!' };
    if (Date.now() > this.phaseEndsAt + LATE_GRACE_MS) return { ok: false, error: 'Too late, time is up!' };
    if (p.guess !== null) return { ok: false, error: 'You already locked in a guess.' };
    const value = Number(raw);
    if (!Number.isFinite(value) || Math.abs(value) > 1e24) return { ok: false, error: 'That is not a number we can use.' };
    p.guess = value;
    p.guessAt = Date.now() - this.phaseStartedAt;
    this.broadcast();
    this.checkAllIn();
    return { ok: true };
  }

  /** what a player has typed so far; becomes their guess if the timer runs out */
  draft(playerId: string, raw: unknown) {
    const p = this.players.get(playerId);
    if (!p || this.phase !== 'question' || p.guess !== null) return;
    const value = raw === null ? null : Number(raw);
    p.draft = value !== null && Number.isFinite(value) && Math.abs(value) <= 1e24 ? value : null;
  }

  /** end early once every connected survivor has answered (ghosts never hold up the game) */
  private checkAllIn() {
    if (this.phase !== 'question' || this.allInScheduled) return;
    const live = this.alivePlayers.filter((p) => p.conn);
    if (live.length > 0 && live.every((p) => p.guess !== null)) {
      this.allInScheduled = true;
      this.schedule(ALL_IN_DELAY_MS * speedFactor(this.settings.speed), 'endQuestion');
    }
  }

  private endQuestion() {
    const q = this.current;
    if (!q) return;
    // time ran out: whatever someone had typed counts as their guess
    for (const p of this.players.values()) {
      if (p.guess === null && p.draft !== null) {
        p.guess = p.draft;
        p.guessAt = this.settings.seconds * 1000;
      }
      p.draft = null;
    }
    const guesses = new Map<string, number>();
    for (const p of this.players.values()) if (p.guess !== null) guesses.set(p.id, p.guess);
    const alive = this.alivePlayers;
    const { results, voided } = judgeRound({
      answer: q.answer,
      scale: q.scale,
      alive: alive.map((p) => p.id),
      guesses,
      cut: this.settings.cut,
    });

    for (const p of this.players.values()) p.prevHearts = p.hearts;
    for (const r of results) {
      const p = this.players.get(r.playerId)!;
      if (r.value !== null && !r.ghost) {
        if (r.place === 1) p.stats.wins++;
        if (r.bullseye) p.stats.bullseyes++;
        p.stats.times.push(p.guessAt);
        const w = wildness(r.value, q.answer, q.scale);
        if (!p.stats.wild || w > p.stats.wild.w) {
          p.stats.wild = { w, value: r.value, question: q.text, answer: q.answer, unit: q.unit, year: !!q.year };
        }
      }
      if (r.lostHeart) {
        p.hearts = Math.max(0, p.hearts - 1);
        if (p.hearts === 0) {
          p.alive = false;
          p.eliminatedRound = this.round;
          p.elimDistance = r.distance;
          r.eliminated = true;
        }
      }
      // two on-point guesses earn a bonus heart
      if (this.settings.bonus && !r.ghost && r.bullseye && p.alive) {
        p.charge++;
        if (p.charge >= BULLSEYES_FOR_HEART) {
          p.charge = 0;
          if (p.hearts < MAX_HEARTS) {
            p.hearts++;
            r.gainedHeart = true;
          }
        }
      }
      r.charge = p.charge;
    }
    this.recomputeRanks();
    this.reveal = { answer: q.answer, unit: q.unit, year: !!q.year, fact: q.fact, results, voided };

    // ghost guesses are private, so they don't make the reveal longer for everyone
    const shown = results.filter((r) => r.value !== null && !r.ghost).length;
    const { total } = revealTimeline(shown, this.settings.speed);
    this.setPhase('reveal', total);
    this.schedule(total, 'afterReveal');
  }

  private afterReveal() {
    if (this.alivePlayers.length <= 1) return this.finish();
    const ms = STANDINGS_MS * speedFactor(this.settings.speed);
    this.setPhase('standings', ms);
    this.schedule(ms, 'nextIntro');
  }

  /** a player leaving mid-game can hand the win to the last survivor */
  private checkWinner() {
    if (this.inGame && this.alivePlayers.length <= 1 && this.phase !== 'reveal') this.finish();
  }

  private finish() {
    this.due = null;
    this.recomputeRanks(true);
    this.awards = this.computeAwards();
    this.current = null;
    for (const p of this.players.values()) {
      p.guess = null;
      if (!p.conn && p.id !== this.hostId) p.dropAt = Date.now() + LOBBY_DROP_MS;
    }
    this.setPhase('podium', 0);
  }

  private computeAwards(): Award[] {
    const ps = [...this.players.values()].filter((p) => !p.late);
    const awards: Award[] = [];
    const best = <T>(list: T[], key: (x: T) => number) => list.reduce<T | null>((a, b) => (a === null || key(b) > key(a) ? b : a), null);

    const sharp = best(ps, (p) => p.stats.wins * 1000 - p.rank);
    if (sharp && sharp.stats.wins > 0) awards.push({ id: 'sharpshooter', playerId: sharp.id, value: sharp.stats.wins });

    const eye = best(ps, (p) => p.stats.bullseyes * 1000 - p.rank);
    if (eye && eye.stats.bullseyes > 0) awards.push({ id: 'bullseye', playerId: eye.id, value: eye.stats.bullseyes });

    const avg = (p: Player) => p.stats.times.reduce((a, b) => a + b, 0) / p.stats.times.length;
    const fast = best(
      ps.filter((p) => p.stats.times.length >= 2),
      (p) => -avg(p),
    );
    if (fast) awards.push({ id: 'speedy', playerId: fast.id, value: Math.round(avg(fast) / 100) / 10 });

    const wild = best(
      ps.filter((p) => p.stats.wild),
      (p) => p.stats.wild!.w,
    );
    if (wild?.stats.wild && wild.stats.wild.w > 0.15) {
      const w = wild.stats.wild;
      awards.push({ id: 'wildcard', playerId: wild.id, value: w.w, guess: w.value, answer: w.answer, question: w.question, unit: w.unit, year: w.year });
    }
    return awards;
  }

  /* ---------------------------------------------------------- broadcast */

  /**
   * Sends every player their view of the game. Phase changes go out at once;
   * small updates (someone locked in) are batched to save the host's upload.
   */
  broadcast(urgent = false) {
    this.dirty = true;
    if (urgent) {
      if (this.flushTimer) clearTimeout(this.flushTimer);
      this.flushTimer = setTimeout(() => this.flush(), 0);
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => this.flush(), 250);
    }
  }

  private flush() {
    this.flushTimer = null;
    if (!this.dirty) return;
    this.dirty = false;
    const now = Date.now();
    for (const p of this.players.values()) {
      if (p.conn) this.hooks.send(p.conn, { t: 'state', s: this.stateFor(p, now) });
    }
    this.hooks.changed?.();
  }

  private publicPlayer(p: Player, viewer: Player): PublicPlayer {
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      hearts: p.hearts,
      prevHearts: p.prevHearts,
      alive: p.alive,
      eliminatedRound: p.eliminatedRound,
      rank: p.rank,
      wins: p.stats.wins,
      charge: p.charge,
      connected: !!p.conn,
      // a ghost's guess is private: nobody else even learns that they guessed
      answered: p.guess !== null && (p.alive || p.id === viewer.id),
      isHost: p.id === this.hostId,
      late: p.late,
    };
  }

  /** the round result as one player sees it: ghost guesses are only shown to the ghost who made them */
  private revealFor(viewer: Player): RevealView | null {
    if (!this.reveal || (this.phase !== 'reveal' && this.phase !== 'standings')) return null;
    return { ...this.reveal, results: this.reveal.results.filter((r) => !r.ghost || r.playerId === viewer.id) };
  }

  stateFor(viewer: Player, now = Date.now()): RoomState {
    const players = this.standingOrder().map((p) => this.publicPlayer(p, viewer));
    const q = this.current;
    const showText = q && this.phase !== 'intro';
    return {
      code: this.code,
      phase: this.phase,
      round: this.round,
      hostId: this.hostId,
      you: viewer.id,
      yourGuess: viewer.guess,
      players,
      settings: this.settings,
      question: q
        ? {
            text: showText ? q.text : '',
            unit: showText ? q.unit : '',
            category: q.category,
            label: this.catalog.find((c) => c.id === q.category)?.label ?? 'Mystery',
            year: !!q.year,
          }
        : null,
      reveal: this.revealFor(viewer),
      awards: this.phase === 'podium' ? this.awards : null,
      aliveCount: this.alivePlayers.length,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      serverNow: now,
      gameId: this.gameId,
      catalog: this.catalog,
    };
  }

  /* -------------------------------------------- snapshot (host refresh) */

  serialize(): string {
    return JSON.stringify({
      v: 1,
      code: this.code,
      players: [...this.players.values()].map((p) => ({ ...p, conn: null, elimDistance: Number.isFinite(p.elimDistance) ? p.elimDistance : null })),
      hostId: this.hostId,
      phase: this.phase,
      round: this.round,
      settings: this.settings,
      deck: this.deck.map((q) => q.id),
      custom: this.customCats,
      current: this.current?.id ?? null,
      reveal: this.reveal && { ...this.reveal, results: this.reveal.results.map((r) => ({ ...r, distance: Number.isFinite(r.distance) ? r.distance : null })) },
      awards: this.awards,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      due: this.due,
      allInScheduled: this.allInScheduled,
      used: [...this.used],
      gameId: this.gameId,
      joinCounter: this.joinCounter,
      savedAt: Date.now(),
    });
  }

  static restore(json: string, hooks: EngineHooks): Engine | null {
    try {
      const d = JSON.parse(json);
      if (d.v !== 1) return null;
      const e = new Engine(d.code, hooks);
      e.customCats = Array.isArray(d.custom) ? d.custom : [];
      e.customQs = customQuestions(e.customCats);
      const byId = new Map([...QUESTIONS, ...e.customQs].map((q) => [q.id, q]));
      for (const p of d.players as Player[]) {
        e.players.set(p.id, { ...p, conn: null, elimDistance: p.elimDistance ?? Infinity, charge: p.charge ?? 0, draft: p.draft ?? null, dropAt: null });
      }
      e.hostId = d.hostId;
      e.phase = d.phase;
      e.round = d.round;
      e.settings = { ...d.settings, bonus: d.settings.bonus ?? true, speed: d.settings.speed ?? DEFAULT_SPEED, public: d.settings.public ?? false };
      e.deck = (d.deck as string[]).map((id) => byId.get(id)).filter(Boolean) as Question[];
      e.current = d.current ? byId.get(d.current) ?? null : null;
      e.reveal = d.reveal && { ...d.reveal, results: d.reveal.results.map((r: { distance: number | null }) => ({ ...r, distance: r.distance ?? Infinity })) };
      e.awards = d.awards;
      e.phaseStartedAt = d.phaseStartedAt;
      e.phaseEndsAt = d.phaseEndsAt;
      e.due = d.due;
      e.allInScheduled = d.allInScheduled;
      e.used = new Set(d.used);
      e.gameId = d.gameId;
      e.joinCounter = d.joinCounter;
      // while the host was away the clock kept running: give everyone a moment to reconnect
      const pause = Date.now() - d.savedAt;
      if (e.due && pause > 0) {
        e.due.at += pause + 1500;
        e.phaseEndsAt = e.phaseEndsAt ? e.phaseEndsAt + pause + 1500 : 0;
        e.phaseStartedAt += pause + 1500;
      }
      for (const p of e.players.values()) if (!e.inGame && p.id !== e.hostId) p.dropAt = Date.now() + LOBBY_DROP_MS;
      return e;
    } catch {
      return null;
    }
  }
}
