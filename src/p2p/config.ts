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
 * STUN lets browsers discover their public address. TURN relays traffic when
 * a direct connection is impossible (strict school or company networks).
 *
 * If some players can't connect, add your own free TURN account below.
 * Metered.ca and ExpressTURN both have free tiers.
 */
export const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'turn:0.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  // { urls: 'turn:YOUR-TURN-HOST:443?transport=tcp', username: 'USER', credential: 'PASS' },
];

/** prefix for peer ids on the shared signaling server, so our room codes don't clash with other apps */
export const ID_PREFIX = 'closest-pixel-game-v2-';
