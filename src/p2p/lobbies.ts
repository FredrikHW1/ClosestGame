/*
 * Public lobbies. The list lives in the same free Cloudflare Worker as the
 * relay (see SCHOOL-WIFI.md). The host's browser lists its room and checks in
 * every 25 seconds; a room disappears from the list about a minute after its
 * host stops checking in.
 */
import { useSyncExternalStore } from 'react';
import type { AvatarSpec } from '../game/types';
import { relayReady } from './config';
import { randomString } from './signal';

export interface PublicLobby {
  code: string;
  host: string;
  avatar: AvatarSpec;
  players: number;
  max: number;
  phase: 'lobby' | 'game' | 'podium';
  round: number;
  hearts: number;
  seconds: number;
}

export type LobbyInfo = Omit<PublicLobby, 'code' | 'max'>;

async function api(path: string): Promise<string | null> {
  const endpoint = await relayReady;
  if (!endpoint) return null;
  try {
    const u = new URL(endpoint);
    u.pathname = u.pathname.replace(/\/+$/, '') + '/' + path;
    u.search = '';
    return u.toString();
  } catch {
    return null;
  }
}

export type LobbyList = { state: 'ok'; lobbies: PublicLobby[] } | { state: 'off' } | { state: 'error' };

export async function fetchLobbies(): Promise<LobbyList> {
  const url = await api('lobbies');
  if (!url) return { state: 'off' };
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (res.status === 501 || res.status === 404) return { state: 'off' };
    if (!res.ok) return { state: 'error' };
    const data = await res.json();
    return Array.isArray(data.lobbies) ? { state: 'ok', lobbies: data.lobbies } : { state: 'off' };
  } catch {
    return { state: 'error' };
  }
}

/* ------------------------------------------------------- host side: beacon */

/** what the host's Lobby screen shows about its public listing */
export type BeaconStatus = 'private' | 'locked' | 'listing' | 'listed' | 'off' | 'error';
let status: BeaconStatus = 'private';
const subs = new Set<() => void>();
function setStatus(s: BeaconStatus) {
  if (s === status) return;
  status = s;
  subs.forEach((f) => f());
}
export function useBeaconStatus() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status,
  );
}

const HEARTBEAT_MS = 25_000;

export class LobbyBeacon {
  private secret: string;
  private info: LobbyInfo | null = null;
  private sentKey = '';
  private lastSent = 0;
  private listed = false;
  private busy = false;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(readonly code: string) {
    const key = `closest:lobby-secret:${code}`;
    let s: string | null = null;
    try {
      s = sessionStorage.getItem(key);
      if (!s) sessionStorage.setItem(key, (s = randomString(32)));
    } catch {
      s = randomString(32);
    }
    this.secret = s!;
  }

  /** null = this room should not be listed right now */
  sync(info: LobbyInfo | null, why: BeaconStatus = 'private') {
    if (this.stopped) return;
    this.info = info;
    if (!info) {
      setStatus(why);
      if (this.listed) void this.remove();
      return;
    }
    if (!this.listed && status !== 'off' && status !== 'error') setStatus('listing');
    if (JSON.stringify(info) !== this.sentKey) {
      if (this.debounce) clearTimeout(this.debounce);
      this.debounce = setTimeout(() => void this.post(), this.listed ? 1200 : 200);
    }
  }

  /** called on the game clock, which keeps running in background tabs */
  tick() {
    if (this.info && !this.busy && Date.now() - this.lastSent > HEARTBEAT_MS) void this.post();
  }

  private async post() {
    const info = this.info;
    const url = await api('lobbies');
    if (!info || this.stopped) return;
    if (!url) return setStatus('off');
    this.busy = true;
    this.lastSent = Date.now();
    const key = JSON.stringify(info);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ ...info, code: this.code, secret: this.secret }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 501 || res.status === 404) setStatus('off');
      else if (!res.ok) setStatus('error');
      else if (this.info) {
        this.sentKey = key;
        this.listed = true;
        setStatus('listed');
      }
    } catch {
      setStatus('error');
    } finally {
      this.busy = false;
    }
    // the room went private while we were posting
    if (!this.info && this.listed) void this.remove();
  }

  private async remove(viaBeacon = false) {
    this.listed = false;
    this.sentKey = '';
    const url = await api('lobbies/remove');
    if (!url) return;
    const body = JSON.stringify({ code: this.code, secret: this.secret });
    if (viaBeacon && navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return;
    try {
      await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true });
    } catch {
      /* it expires on its own */
    }
  }

  /** room closed or tab closing */
  stop(viaBeacon = false) {
    if (this.debounce) clearTimeout(this.debounce);
    this.info = null;
    if (this.listed) void this.remove(viaBeacon);
    this.stopped = true;
    setStatus('private');
  }
}
