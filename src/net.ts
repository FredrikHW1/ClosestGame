/*
 * The bridge between the UI and the game.
 *
 *   HOST   – runs the Engine in this tab, accepts players over WebRTC and
 *            plays through a local loop-back connection.
 *   PLAYER – connects to the host's tab and sends guesses; gets state back.
 */
import { useSyncExternalStore } from 'react';
import { Engine } from './game/engine';
import type { ClientMsg, HostMsg, Result, RoomState, Settings } from './game/types';
import { getToken, loadProfile, type Profile } from './lib/profile';
import { sfx } from './lib/sound';
import { startClock } from './p2p/clock';
import { ClientNet, HostNet, SignalError } from './p2p/peers';
import { LobbyBeacon } from './p2p/lobbies';
import { loadCustom, onCustomChange } from './lib/custom';

export interface Notice {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

interface Snapshot {
  room: RoomState | null;
  /** host: matchmaking reachable · player: channel to host open */
  connected: boolean;
  /** restoring a session after a refresh */
  booting: boolean;
  isHost: boolean;
  notices: Notice[];
}

let snapshot: Snapshot = { room: null, connected: true, booting: true, isHost: false, notices: [] };
const listeners = new Set<() => void>();
function set(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((l) => l());
}
export function useStore() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );
}

/* ------------------------------------------------------------ clock sync */

const offsets: number[] = [];
let offset = 0;
export function serverNow() {
  return Date.now() + offset;
}
function sampleClock(t: number) {
  offsets.push(t - Date.now());
  if (offsets.length > 12) offsets.shift();
  offset = Math.max(...offsets);
}

/* --------------------------------------------------------------- notices */

let noticeId = 0;
export function notify(text: string, kind: Notice['kind'] = 'info') {
  const n = { id: ++noticeId, text, kind };
  set({ notices: [...snapshot.notices, n].slice(-3) });
  if (kind === 'error') sfx.error();
  setTimeout(() => set({ notices: snapshot.notices.filter((x) => x.id !== n.id) }), 4500);
}

/* --------------------------------------------------------------- session */

interface Session {
  role: 'host' | 'player';
  code: string;
}
const SESSION_KEY = 'closest:session';
const SNAP_KEY = 'closest:host-snapshot';
function store(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* storage disabled */
  }
}
function read(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function setSession(s: Session | null) {
  store(SESSION_KEY, s ? JSON.stringify(s) : null);
}
function getSession(): Session | null {
  try {
    return JSON.parse(read(SESSION_KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** room links: #ABCD works on any static host, even GitHub Pages */
function setUrlCode(code: string | null) {
  try {
    history.replaceState(null, '', location.pathname + location.search + (code ? `#${code}` : ''));
  } catch {
    /* file:// in some browsers */
  }
}

const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
function makeCode() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/* ================================================================== HOST */

const LOCAL = 'local';
let engine: Engine | null = null;
let hostNet: HostNet | null = null;
let stopClock: (() => void) | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function deliver(msg: HostMsg) {
  if (msg.t === 'state') {
    sampleClock(msg.s.serverNow);
    set({ room: msg.s });
    if (engine) syncBeacon(msg.s);
  }
}

/* public rooms: keep this room on the start-screen list while it's public */
let beacon: LobbyBeacon | null = null;
function syncBeacon(room: RoomState) {
  if (!beacon || beacon.code !== room.code) {
    beacon?.stop();
    beacon = new LobbyBeacon(room.code);
  }
  const host = room.players.find((p) => p.isHost);
  const s = room.settings;
  if (!s.public || !host) return beacon.sync(null, 'private');
  if (s.locked) return beacon.sync(null, 'locked');
  beacon.sync({
    host: host.name,
    avatar: { kind: host.avatar.kind, color: host.avatar.color, hat: host.avatar.hat },
    players: room.players.filter((p) => p.connected).length,
    phase: room.phase === 'lobby' ? 'lobby' : room.phase === 'podium' ? 'podium' : 'game',
    round: room.round,
    hearts: s.hearts,
    seconds: s.seconds,
  });
}
window.addEventListener('pagehide', () => {
  beacon?.stop(true);
  beacon = null;
});

function saveSnapshot() {
  if (saveTimer || !engine || !hostNet) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (engine && hostNet) store(SNAP_KEY, JSON.stringify({ token: hostNet.token, engine: engine.serialize() }));
  }, 500);
}

/* reload / tab close: save right away instead of waiting for the timer */
window.addEventListener('pagehide', () => {
  if (engine && hostNet) store(SNAP_KEY, JSON.stringify({ token: hostNet.token, engine: engine.serialize() }));
});

function hostHooks() {
  return {
    send: (cid: string, msg: HostMsg) => (cid === LOCAL ? deliver(msg) : hostNet?.send(cid, msg)),
    drop: (cid: string) => {
      if (cid !== LOCAL) setTimeout(() => hostNet?.close(cid), 400);
    },
    changed: saveSnapshot,
  };
}

function wireHost(net: HostNet) {
  net.onMessage = (cid, raw) => {
    const m = raw as ClientMsg;
    if (!engine || !m || typeof m !== 'object') return;
    const ack = (rid: number, res: Result) => net.send(cid, { t: 'ack', rid, res } satisfies HostMsg);
    const me = engine.playerByConn(cid);
    switch (m.t) {
      case 'join':
        ack(m.rid, engine.join(cid, m.token, m.name, m.avatar));
        break;
      case 'guess':
        ack(m.rid, me ? engine.guess(me.id, m.value) : { ok: false, error: 'Rejoin the room first.' });
        break;
      case 'draft':
        if (me) engine.draft(me.id, m.value);
        break;
      case 'profile':
        if (me) engine.updateProfile(me.id, m.name, m.avatar);
        break;
      case 'leave':
        if (me) engine.remove(me.id);
        break;
      case 'ping':
        net.send(cid, { t: 'pong' } satisfies HostMsg);
        break;
    }
  };
  net.onClose = (cid) => engine?.disconnect(cid);
  net.onSignalLost = () => {
    set({ connected: false });
    notify('Lost the matchmaking server. Players already in the game can keep playing.', 'error');
  };
}

function startHosting(e: Engine, net: HostNet) {
  engine = e;
  hostNet = net;
  wireHost(net);
  stopClock?.();
  stopClock = startClock(() => {
    engine?.tick();
    beacon?.tick();
  });
  set({ isHost: true, connected: true });
}

async function openHostNet(code: string, token?: string) {
  const net = new HostNet(code, token);
  await net.start();
  return net;
}

function stopHosting(notifyPlayers: boolean) {
  if (engine && hostNet && notifyPlayers) {
    for (const cid of engine.connIds()) if (cid !== LOCAL) hostNet.send(cid, { t: 'closed' } satisfies HostMsg);
  }
  const net = hostNet;
  setTimeout(() => net?.destroy(), 300);
  stopClock?.();
  stopClock = null;
  beacon?.stop();
  beacon = null;
  engine = null;
  hostNet = null;
  store(SNAP_KEY, null);
  set({ isHost: false });
}

/* warn the host before closing the tab mid-game: their tab IS the server */
window.addEventListener('beforeunload', (e) => {
  if (engine && engine.players.size > 1) {
    e.preventDefault();
    e.returnValue = '';
  }
});

/* ================================================================ PLAYER */

let client: ClientNet | null = null;
let rid = 0;
const pendingAcks = new Map<number, (r: Result) => void>();
let reconnecting = false;

function request(msg: ClientMsg & { rid: number }, timeout = 8000): Promise<Result> {
  return new Promise((resolve) => {
    pendingAcks.set(msg.rid, resolve);
    if (!client?.send(msg)) {
      pendingAcks.delete(msg.rid);
      resolve({ ok: false, error: 'Not connected to the host.' });
      return;
    }
    setTimeout(() => {
      if (pendingAcks.delete(msg.rid)) resolve({ ok: false, error: 'The host did not answer.' });
    }, timeout);
  });
}

function onHostMessage(raw: unknown) {
  const m = raw as HostMsg;
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ack') {
    pendingAcks.get(m.rid)?.(m.res);
    pendingAcks.delete(m.rid);
  } else if (m.t === 'state') deliver(m);
  else if (m.t === 'kicked') leaveAsPlayer('The host removed you from the room.');
  else if (m.t === 'closed') leaveAsPlayer('The host closed the room.');
  else if (m.t === 'replaced') leaveAsPlayer('This game was opened in another tab.', false);
}

function leaveAsPlayer(reason?: string, clearSession = true) {
  client?.close();
  client = null;
  reconnecting = false;
  if (clearSession) {
    setSession(null);
    setUrlCode(null);
  }
  set({ room: null, connected: true });
  if (reason) notify(reason, 'error');
}

async function joinAsPlayer(code: string, profile: Profile): Promise<Result<{ code: string }>> {
  client?.close();
  const net = new ClientNet(code);
  client = net;
  net.onMessage = onHostMessage;
  try {
    await net.connect();
  } catch (err) {
    if (client === net) client = null;
    net.close();
    return { ok: false, error: (err as Error).message };
  }
  const res = await request({ t: 'join', rid: ++rid, token: getToken(), name: profile.name, avatar: profile.avatar });
  if (!res.ok) {
    net.close();
    if (client === net) client = null;
    return res;
  }
  net.onClose = () => void reconnect(net);
  setSession({ role: 'player', code });
  setUrlCode(code);
  set({ connected: true, isHost: false });
  return { ok: true, code };
}

/** the host's tab went quiet (Wi-Fi blip, laptop lid, host refreshed): keep trying for a while */
async function reconnect(net: ClientNet) {
  if (reconnecting || client !== net) return;
  reconnecting = true;
  set({ connected: false });
  const until = Date.now() + 120_000;
  while (reconnecting && client === net && Date.now() < until) {
    try {
      await net.connect(10_000);
      const p = loadProfile();
      const res = await request({ t: 'join', rid: ++rid, token: getToken(), name: p.name, avatar: p.avatar });
      if (res.ok) {
        reconnecting = false;
        net.onClose = () => void reconnect(net);
        set({ connected: true });
        return;
      }
      return leaveAsPlayer(res.error);
    } catch {
      await new Promise((r) => setTimeout(r, 2500));
    }
  }
  if (reconnecting && client === net) leaveAsPlayer('Lost the connection to the host.');
}

/* =============================================================== ACTIONS */

const hostOnly = (fn: (e: Engine) => void) => () => {
  if (engine) fn(engine);
};

export const actions = {
  async create(profile: Profile): Promise<Result<{ code: string }>> {
    let lastErr = 'Could not create a room.';
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeCode();
      try {
        const net = await openHostNet(code);
        const e = new Engine(code, hostHooks());
        e.setCustom(loadCustom());
        startHosting(e, net);
        const res = e.join(LOCAL, getToken(), profile.name, profile.avatar);
        if (!res.ok) return res;
        setSession({ role: 'host', code });
        setUrlCode(code);
        saveSnapshot();
        return { ok: true, code };
      } catch (err) {
        if (err instanceof SignalError && err.kind === 'id-taken') continue;
        lastErr = (err as Error).message;
        break;
      }
    }
    return { ok: false, error: lastErr };
  },
  join(code: string, profile: Profile) {
    return joinAsPlayer(code.toUpperCase(), profile);
  },
  leave() {
    if (engine) stopHosting(true);
    else if (client) {
      client.send({ t: 'leave' } satisfies ClientMsg);
      setTimeout(() => leaveAsPlayer(), 150);
    }
    setSession(null);
    setUrlCode(null);
    set({ room: null });
  },
  async guess(value: number): Promise<Result> {
    if (engine) {
      const me = engine.playerByConn(LOCAL);
      return me ? engine.guess(me.id, value) : { ok: false, error: 'Not in the room.' };
    }
    return request({ t: 'guess', rid: ++rid, value });
  },
  /** what's typed so far (not locked in): counts if the timer runs out */
  draft(value: number | null) {
    if (engine) {
      const me = engine.playerByConn(LOCAL);
      if (me) engine.draft(me.id, value);
    } else client?.send({ t: 'draft', value } satisfies ClientMsg);
  },
  updateProfile(profile: Profile) {
    if (engine) {
      const me = engine.playerByConn(LOCAL);
      if (me) engine.updateProfile(me.id, profile.name, profile.avatar);
    } else client?.send({ t: 'profile', name: profile.name, avatar: profile.avatar } satisfies ClientMsg);
  },
  async start(): Promise<Result> {
    return engine ? engine.start() : { ok: false, error: 'Only the host can start the game.' };
  },
  settings: (patch: Partial<Settings>) => engine?.updateSettings(patch),
  kick: (id: string) => engine?.kick(id),
  skip: hostOnly((e) => e.skip()),
  end: hostOnly((e) => e.endGame()),
  playAgain: hostOnly((e) => e.start()),
};

/* the host edited its own categories while a room is open */
onCustomChange(() => engine?.setCustom(loadCustom()));

/* ================================================================== BOOT */

/** after a refresh, put the tab back where it was */
async function boot() {
  const s = getSession();
  if (!s) return set({ booting: false });

  if (s.role === 'host') {
    const raw = read(SNAP_KEY);
    try {
      const { token, engine: snap } = JSON.parse(raw ?? 'null');
      const e = Engine.restore(snap, hostHooks());
      if (!e) throw new Error('no snapshot');
      e.setCustom(loadCustom());
      const net = await openHostNet(s.code, token);
      startHosting(e, net);
      const p = loadProfile();
      e.join(LOCAL, getToken(), p.name, p.avatar);
      notify('Room restored. Players are reconnecting…');
    } catch {
      setSession(null);
      store(SNAP_KEY, null);
      setUrlCode(null);
      notify('Your room could not be restored after the refresh.', 'error');
    }
    return set({ booting: false });
  }

  const res = await joinAsPlayer(s.code, loadProfile());
  if (!res.ok) {
    setSession(null);
    setUrlCode(null);
    notify(res.error, 'error');
  }
  set({ booting: false });
}
void boot();
