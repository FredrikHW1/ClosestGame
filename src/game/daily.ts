/*
 * DAILY 5: the same five questions for everybody, every day.
 *
 * The day flips at midnight UTC (01:00 in Norway in winter, 02:00 in summer),
 * so every player in the world gets the same set at the same time.
 * Questions are dealt from a shuffled deck: no repeats until the whole
 * question bank has been used, then the deck is reshuffled.
 */
import { BULLSEYE_TOLERANCE } from './constants';
import { DAILY_BASE_COUNT, DAILY_V2_COUNT, QUESTIONS, isRetired, type Question } from './questions';

export const DAILY_COUNT = 5;
export const DAILY_SECONDS = 20;
export const MAX_SCORE = 100;
/** Daily #1 */
const EPOCH = Date.UTC(2026, 11, 2);
const DAY = 86_400_000;

export function dailyNumber(now = Date.now()) {
  return Math.floor((now - EPOCH) / DAY) + 1;
}
export function msUntilNextDaily(now = Date.now()) {
  return EPOCH + dailyNumber(now) * DAY - now;
}

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** sorted by text hash so the order doesn't depend on where questions sit in the file */
const byHash = (a: Question, b: Question) => hash(a.text) - hash(b.text) || a.text.localeCompare(b.text);
/** the original bank: Daily #1 up to DAILY_V2_START - 1 */
const BASE = QUESTIONS.slice(0, DAILY_BASE_COUNT).sort(byHash);
/**
 * From this Daily # on, the deck is dealt from the v2 bank: the first DAILY_V2_COUNT questions
 * minus the retired ones, so the new fun questions show up and the dry ones don't.
 * Earlier dailies keep using BASE, so they never change.
 */
export const DAILY_V2_START = 5;
const BASE_V2 = QUESTIONS.slice(0, DAILY_V2_COUNT).filter((q) => !isRetired(q)).sort(byHash);

function deal(bank: Question[], index: number, seed: string): Question[] {
  const perDeck = Math.floor(bank.length / DAILY_COUNT);
  const deck = Math.floor(index / perDeck);
  const slot = index % perDeck;
  const order = [...bank];
  const r = rng(hash(`${seed}-${deck}`));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(slot * DAILY_COUNT, slot * DAILY_COUNT + DAILY_COUNT);
}

export function dailyQuestions(day: number): Question[] {
  if (day < DAILY_V2_START) return deal(BASE, Math.max(0, day - 1), 'closest-daily');
  return deal(BASE_V2, day - DAILY_V2_START, 'closest-daily-v2');
}

export interface Scored {
  score: number;
  bullseye: boolean;
  label: string;
  /** -1 … 1: where the guess landed, 0 = the answer, ±1 = worth no points (too low / too high) */
  offset: number;
}

/**
 * 0–100 points for one guess. 100 = on point (within 1%).
 * Plain amounts are judged by ratio (half or double the answer ≈ 58 points,
 * ten times off = 0). Years and questions with a set spread are judged by
 * distance within that spread.
 */
export function scoreGuess(q: Question, guess: number | null): Scored {
  if (guess === null || !Number.isFinite(guess)) return { score: 0, bullseye: false, label: 'NO ANSWER', offset: 0 };
  const a = q.answer;
  let miss: number; // 0 = perfect, 1 = worth nothing
  let bull: boolean;
  if (!q.scale && a > 0 && guess > 0) {
    miss = Math.abs(Math.log10(guess / a));
    bull = Math.abs(guess - a) <= a * BULLSEYE_TOLERANCE;
  } else {
    const spread = q.scale ?? Math.max(Math.abs(a), 1);
    miss = Math.abs(guess - a) / spread;
    bull = Math.abs(guess - a) <= spread * BULLSEYE_TOLERANCE;
  }
  const offset = Math.sign(guess - a) * Math.min(1, miss);
  if (bull) return { score: MAX_SCORE, bullseye: true, label: 'ON POINT!', offset };
  const score = Math.min(99, Math.round(MAX_SCORE * Math.pow(Math.max(0, 1 - miss), 1.5)));
  const label = score >= 90 ? 'SO CLOSE' : score >= 70 ? 'CLOSE' : score >= 45 ? 'WARM' : score >= 15 ? 'COLD' : 'WAY OFF';
  return { score, bullseye: false, label, offset };
}

/** five little pixel bars for the share text, one per question */
export function scoreBar(score: number) {
  const full = Math.round(score / 20);
  return '■'.repeat(full) + '□'.repeat(5 - full);
}

export function shareText(day: number, scores: number[], link: string | null) {
  const total = scores.reduce((a, b) => a + b, 0);
  const lines = [`CLOSEST Daily #${day}: ${total}/${DAILY_COUNT * MAX_SCORE}`, ...scores.map((s, i) => `${i + 1}. ${scoreBar(s)} ${s}`)];
  if (link) lines.push(link);
  return lines.join('\n');
}

/* ------------------------------------------------------------ saved progress */

export interface DailyProgress {
  day: number;
  /** answers given so far: null = ran out of time */
  guesses: (number | null)[];
  /** when the current question was first shown (stops refresh-to-retry) */
  shownAt: number | null;
}

export interface DailyStats {
  played: number;
  streak: number;
  bestStreak: number;
  best: number;
  total: number;
  lastDay: number;
  /** day → score, the last 60 days */
  history: Record<string, number>;
}

const PROGRESS_KEY = 'closest:daily';
const STATS_KEY = 'closest:daily-stats';

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage off: progress lives only in this tab */
  }
}

export function loadProgress(day: number): DailyProgress {
  const p = readJson<DailyProgress>(PROGRESS_KEY);
  if (p && p.day === day && Array.isArray(p.guesses)) return p;
  return { day, guesses: [], shownAt: null };
}
export function saveProgress(p: DailyProgress) {
  writeJson(PROGRESS_KEY, p);
}

export function loadStats(): DailyStats {
  return { played: 0, streak: 0, bestStreak: 0, best: 0, total: 0, lastDay: 0, history: {}, ...readJson<DailyStats>(STATS_KEY) };
}

/** current streak, counting yesterday's daily as still alive until today's is played */
export function liveStreak(s: DailyStats, today: number) {
  return s.lastDay >= today - 1 ? s.streak : 0;
}

export function recordResult(day: number, total: number): DailyStats {
  const s = loadStats();
  if (s.history[day] !== undefined) return s;
  s.played += 1;
  s.total += total;
  s.best = Math.max(s.best, total);
  s.streak = s.lastDay === day - 1 ? s.streak + 1 : 1;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  s.lastDay = day;
  s.history[day] = total;
  for (const k of Object.keys(s.history)) if (Number(k) < day - 60) delete s.history[k];
  writeJson(STATS_KEY, s);
  return s;
}
