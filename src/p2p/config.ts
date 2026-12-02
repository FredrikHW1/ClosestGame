/*
 * Networking settings.
 *
 * CLOSEST has no game server. The host's browser runs the game and players
 * connect straight to it over WebRTC. Browsers only need a little help to find
 * each other ("signaling"), and for that we use the free public PeerJS server.
 *
 * Optional overrides, e.g. for a self-hosted PeerJS server:
 *   https://your-site/?signal=wss://my-peer-server.example.com/
 */

export interface SignalConfig {
  url: string; // base URL; "peerjs?..." is appended
  key: string;
}

function fromQuery(): string | null {
  try {
    return new URLSearchParams(location.search).get('signal');
  } catch {
    return null;
  }
}

export const SIGNAL: SignalConfig = {
  url: (fromQuery() ?? 'wss://0.peerjs.com:443/').replace(/\/?$/, '/'),
  key: 'peerjs',
};

/**
 * ── RELAY (for school and work networks) ─────────────────────────────────
 * Many school networks block the direct browser-to-browser traffic WebRTC
 * normally uses. A TURN relay fixes that by carrying the game over port 443,
 * just like a normal secure website.
 *
 * Easiest: put the address of YOUR Cloudflare Worker in a file called
 * relay.txt next to index.html (see SCHOOL-WIFI.md). Or paste it here.
 * The worker hands out short-lived relay passwords, so no secret is ever in
 * the game. With no relay the game still works on most home Wi-Fi.
 * You can also test one without changing files: https://your-site/?turn=https://…
 */
export const TURN_ENDPOINT = '';

/** STUN lets browsers discover their public address (free, no relay). */
export const STUN_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];

let endpoint = '';

/** where to ask for relay passwords: ?turn= → TURN_ENDPOINT → relay.txt */
export const relayReady: Promise<string> = (async () => {
  try {
    const q = new URLSearchParams(location.search).get('turn');
    if (q) return (endpoint = q);
  } catch {
    /* ignore */
  }
  if (TURN_ENDPOINT) return (endpoint = TURN_ENDPOINT);
  if (!/^https?:$/.test(location.protocol)) return '';
  try {
    const res = await fetch('relay.txt', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!res.ok) return '';
    const text = (await res.text()).trim().split(/\s+/)[0] ?? '';
    if (/^https?:\/\/[^\s<>"]+$/.test(text)) endpoint = text;
  } catch {
    /* no relay.txt: play without a relay */
  }
  return endpoint;
})();

export const relayConfigured = () => !!endpoint;

let cached: { at: number; servers: RTCIceServer[] } | null = null;
let inflight: Promise<RTCIceServer[]> | null = null;

/**
 * ICE servers for a new connection: STUN, plus fresh TURN relay credentials
 * from the worker when one is configured. Credentials are reused for an hour.
 */
export async function getIceServers(): Promise<RTCIceServer[]> {
  const url = await relayReady;
  if (!url) return STUN_SERVERS;
  if (cached && Date.now() - cached.at < 60 * 60_000) return cached.servers;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      const list: RTCIceServer[] = (Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers]).filter(Boolean);
      const turn = list
        .map((s) => ({ ...s, urls: ([] as string[]).concat(s.urls).filter((u) => /^turns?:/.test(u) && !/:53(\?|$)/.test(u)) }))
        .filter((s) => s.urls.length > 0 && s.username && s.credential);
      if (!turn.length) throw new Error('no relay servers in response');
      const servers = [...STUN_SERVERS, ...turn];
      cached = { at: Date.now(), servers };
      return servers;
    } catch (err) {
      console.warn('[closest] relay unavailable, connecting without it:', err);
      return STUN_SERVERS;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** prefix for peer ids on the shared signaling server, so our room codes don't clash with other apps */
export const ID_PREFIX = 'closest-pixel-game-v2-';
