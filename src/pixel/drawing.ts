/*
 * Hand-drawn characters. A drawing is a 16×16 grid of palette keys, stored as
 * a short run-length code ("4.2k10b…") inside the avatar, so every player in
 * the room can see it. Keys b / d / l follow the player's chosen colour.
 */
import { FIXED_COLORS } from './sprites';

export const SIZE = 16;
export const EMPTY = '.';
/** paint colours in palette order: your colour (light / normal / dark) first */
export const PAINT_KEYS = ['l', 'b', 'd', 'k', 'G', 'g', 'w', 'q', 'Q', 's', 'S', 'n', 'N', 'p', 'm', 'r', 'o', 'y', 'z', 'e', 'c', 'B', 'v'];
const ALLOWED = new Set([EMPTY, ...PAINT_KEYS]);
const MAX_CODE = 700;

export type Grid = string[]; // SIZE strings of SIZE keys

export const blankGrid = (): Grid => Array.from({ length: SIZE }, () => EMPTY.repeat(SIZE));

export function encodeGrid(grid: Grid): string {
  const flat = grid.join('');
  let out = '';
  for (let i = 0; i < flat.length; ) {
    let j = i + 1;
    while (j < flat.length && flat[j] === flat[i]) j++;
    out += (j - i > 1 ? String(j - i) : '') + flat[i];
    i = j;
  }
  return out;
}

export function decodeGrid(code: unknown): Grid | null {
  if (typeof code !== 'string' || !code || code.length > MAX_CODE) return null;
  let flat = '';
  let num = '';
  for (const ch of code) {
    if (ch >= '0' && ch <= '9') {
      num += ch;
      if (num.length > 3) return null;
      continue;
    }
    if (!ALLOWED.has(ch)) return null;
    const n = num ? Number(num) : 1;
    num = '';
    if (n < 1 || flat.length + n > SIZE * SIZE) return null;
    flat += ch.repeat(n);
  }
  if (num || flat.length !== SIZE * SIZE) return null;
  return Array.from({ length: SIZE }, (_, y) => flat.slice(y * SIZE, y * SIZE + SIZE));
}

/** a drawing with nothing on it doesn't count */
export function isBlank(grid: Grid) {
  return grid.every((row) => /^\.+$/.test(row));
}

/** where a hat sits: the first row with paint */
export function topRow(grid: Grid) {
  const i = grid.findIndex((row) => /[^.]/.test(row));
  return i === -1 ? SIZE - 1 : i;
}

/** checks a code from the network and returns it cleaned, or undefined */
export function cleanDrawing(code: unknown): string | undefined {
  const g = decodeGrid(code);
  return g && !isBlank(g) ? encodeGrid(g) : undefined;
}

export function paintColor(key: string, body: string, dark: string, light: string) {
  return key === 'b' ? body : key === 'd' ? dark : key === 'l' ? light : (FIXED_COLORS[key] ?? null);
}

/* ------------------------------------------------- saved drawings (this browser) */

export interface SavedDrawing {
  id: string;
  name: string;
  code: string;
}
const KEY = 'closest:my-characters';
export const MAX_DRAWINGS = 16;

export function loadDrawings(): SavedDrawing[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return (Array.isArray(raw) ? raw : [])
      .filter((d) => d && typeof d.id === 'string' && cleanDrawing(d.code))
      .map((d) => ({ id: String(d.id).slice(0, 12), name: String(d.name ?? 'My character').slice(0, 20), code: d.code }))
      .slice(0, MAX_DRAWINGS);
  } catch {
    return [];
  }
}
export function saveDrawings(list: SavedDrawing[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage off */
  }
}
