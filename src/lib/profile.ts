import { AVATAR_COLORS, AVATAR_HAT_COUNT, AVATAR_KIND_COUNT } from '../game/constants';
import type { AvatarSpec } from '../game/types';

export interface Profile {
  name: string;
  avatar: AvatarSpec;
}

function randomToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes); // works on plain http LAN addresses too (unlike randomUUID)
  return Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'[b & 63]).join('');
}

function safeGet(store: Storage, key: string) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(store: Storage, key: string, value: string | null) {
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    /* storage disabled */
  }
}

/** One token per browser tab, so several tabs can play side by side and a refresh keeps your seat. */
let memoryToken: string | null = null;
export function getToken() {
  let t = safeGet(sessionStorage, 'closest:token') ?? memoryToken;
  if (!t) {
    t = randomToken();
    safeSet(sessionStorage, 'closest:token', t);
  }
  memoryToken = t;
  return t;
}

const NAMES = [
  'Pixel', 'Noodle', 'Biscuit', 'Comet', 'Pickle', 'Waffle', 'Zippy', 'Mochi', 'Nugget', 'Sprout',
  'Bean', 'Gizmo', 'Turbo', 'Pebble', 'Muffin', 'Rocket', 'Taco', 'Bubbles', 'Quokka', 'Fizz',
];

export function randomAvatar(): AvatarSpec {
  return {
    kind: Math.floor(Math.random() * AVATAR_KIND_COUNT),
    color: Math.floor(Math.random() * AVATAR_COLORS.length),
    hat: Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * (AVATAR_HAT_COUNT - 1)),
  };
}

export function randomName() {
  return NAMES[Math.floor(Math.random() * NAMES.length)] + (10 + Math.floor(Math.random() * 90));
}

export function loadProfile(): Profile {
  try {
    const raw = safeGet(localStorage, 'closest:profile');
    if (raw) {
      const p = JSON.parse(raw) as Profile;
      if (p && typeof p.name === 'string' && p.avatar) return p;
    }
  } catch {
    /* ignore */
  }
  return { name: '', avatar: randomAvatar() };
}

export function saveProfile(p: Profile) {
  safeSet(localStorage, 'closest:profile', JSON.stringify(p));
}
