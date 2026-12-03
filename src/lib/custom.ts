/*
 * Custom categories: made on the start screen, saved in this browser, and
 * used when this browser hosts a room. They can be moved to another device
 * with a share code.
 */
import { useSyncExternalStore } from 'react';
import { CUSTOM_PREFIX } from '../game/constants';
import type { Question } from '../game/questions';

export interface CustomQuestion {
  id: string;
  text: string;
  answer: number;
  unit: string;
  fact: string;
  year: boolean;
}
export interface CustomCategory {
  id: string;
  name: string;
  questions: CustomQuestion[];
}

export const LIMITS = { categories: 30, questions: 200, name: 24, text: 160, unit: 20, fact: 200 };
const KEY = 'closest:custom-categories';
const SHARE_PREFIX = 'CLOSEST-CAT:';

const clean = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

function sanitizeQuestion(raw: unknown): CustomQuestion | null {
  const q = raw as Partial<CustomQuestion> | null;
  if (!q || typeof q !== 'object') return null;
  const text = clean(q.text, LIMITS.text);
  const answer = Number(q.answer);
  if (!text || !Number.isFinite(answer) || Math.abs(answer) > 1e24) return null;
  return {
    id: clean(q.id, 12) || newId(),
    text,
    answer,
    unit: clean(q.unit, LIMITS.unit),
    fact: clean(q.fact, LIMITS.fact),
    year: !!q.year,
  };
}

export function sanitizeCategory(raw: unknown): CustomCategory | null {
  const c = raw as Partial<CustomCategory> | null;
  if (!c || typeof c !== 'object') return null;
  const name = clean(c.name, LIMITS.name) || 'My category';
  const questions = (Array.isArray(c.questions) ? c.questions : [])
    .slice(0, LIMITS.questions)
    .map(sanitizeQuestion)
    .filter((q): q is CustomQuestion => !!q);
  let id = clean(c.id, 32);
  if (!id.startsWith(CUSTOM_PREFIX)) id = CUSTOM_PREFIX + newId();
  return { id, name, questions };
}

/* --------------------------------------------------------------- store */

let cache: CustomCategory[] | null = null;
const subs = new Set<() => void>();

export function loadCustom(): CustomCategory[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    cache = (Array.isArray(raw) ? raw : [])
      .map(sanitizeCategory)
      .filter((c): c is CustomCategory => !!c)
      .slice(0, LIMITS.categories);
  } catch {
    cache = [];
  }
  return cache;
}

export function saveCustom(list: CustomCategory[]) {
  cache = list;
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or off: kept for this visit only */
  }
  subs.forEach((f) => f());
}

/** called after every change (used by the host to refresh its room) */
export function onCustomChange(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export function useCustom() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    loadCustom,
  );
}

/** turns the categories into game questions (only categories with questions) */
export function customQuestions(list: CustomCategory[]): Question[] {
  return list.flatMap((c) =>
    c.questions.map((q) => ({
      id: `${c.id}~${q.id}`,
      category: c.id,
      text: q.text,
      answer: q.answer,
      unit: q.unit,
      fact: q.fact || 'Question made by the host.',
      year: q.year || undefined,
      scale: q.year ? 100 : undefined,
    })),
  );
}

/* ------------------------------------------------------------- sharing */

export function shareCode(c: CustomCategory) {
  const json = JSON.stringify({ name: c.name, questions: c.questions.map(({ id: _id, ...q }) => q) });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return SHARE_PREFIX + btoa(bin);
}

export function readShareCode(text: string): CustomCategory | null {
  const t = text.trim().replace(/\s+/g, '');
  const at = t.indexOf(SHARE_PREFIX);
  if (at === -1) return null;
  try {
    const bin = atob(t.slice(at + SHARE_PREFIX.length));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const c = sanitizeCategory({ ...data, id: '' });
    return c && c.questions.length ? c : null;
  } catch {
    return null;
  }
}
