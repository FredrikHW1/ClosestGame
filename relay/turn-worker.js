/*
 * CLOSEST helper: a free Cloudflare Worker that
 *   1. hands out short-lived TURN relay passwords, so the game works on school networks
 *   2. keeps the list of PUBLIC lobbies shown on the start screen
 *
 * Setup is in SCHOOL-WIFI.md. Settings (Worker → Settings → Variables and Secrets):
 *   TURN_KEY_ID         secret: the "Turn Token ID" of your Cloudflare TURN key
 *   TURN_KEY_API_TOKEN  secret: that TURN key's API token
 *   ALLOWED_ORIGINS     text, optional: e.g. https://fredrikhw1.github.io
 *                       (comma-separated; stops other websites using your worker)
 * Binding (Worker → Settings → Bindings → D1 database), for public lobbies:
 *   DB                  a D1 database (any name). The table is created automatically.
 *
 * Routes:
 *   GET  /                ICE servers {iceServers:[...]}
 *   GET  /lobbies         {lobbies:[...]}
 *   POST /lobbies         list or refresh a lobby (the host's browser does this)
 *   POST /lobbies/remove  take a lobby off the list
 */

const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/;
const LOBBY_TTL = 75_000; // a lobby disappears if its host stops checking in
const MAX_LOBBIES = 300;
let tableReady = false;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // "" = you opening the worker address directly to test it; "null" = the game opened as a local file
    const okOrigin = allowed.length === 0 || allowed.includes(origin) || origin === '' || origin === 'null';
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin || '*' : 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
      Vary: 'Origin',
    };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!okOrigin) return reply({ error: 'origin not allowed' }, 403);

    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    try {
      if (path.endsWith('/lobbies/remove')) return reply(await removeLobby(request, env));
      if (path.endsWith('/lobbies')) {
        return reply(request.method === 'POST' ? await upsertLobby(request, env) : await listLobbies(env));
      }
      return await iceServers(env, reply);
    } catch (err) {
      return reply({ error: String((err && err.message) || err) }, err && err.status ? err.status : 500);
    }
  },
};

/* ------------------------------------------------------------------ relay */

async function iceServers(env, reply) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return reply({ error: 'worker secrets missing' }, 500);
  const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: 6 * 60 * 60 }), // 6 hours: longer than any game
  });
  if (!res.ok) return reply({ error: `cloudflare answered ${res.status}` }, 502);
  const data = await res.json();
  const list = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
  // browsers time out on port 53, so drop those addresses
  return reply({ iceServers: list.map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) })) });
}

/* ---------------------------------------------------------------- lobbies */

function fail(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function db(env) {
  if (!env.DB) throw fail('public lobbies are off: add a D1 binding called DB', 501);
  if (!tableReady) {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS lobbies (code TEXT PRIMARY KEY, secret TEXT NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL)').run();
    tableReady = true;
  }
  return env.DB;
}

async function body(request) {
  const text = await request.text(); // sent as text/plain so browsers skip the preflight
  if (text.length > 2000) throw fail('too big');
  try {
    return JSON.parse(text);
  } catch {
    throw fail('bad json');
  }
}

const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : lo);
const clean = (s, max) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, max);

async function upsertLobby(request, env) {
  const d = await db(env);
  const b = await body(request);
  if (!CODE.test(b.code)) throw fail('bad code');
  const secret = clean(b.secret, 64);
  if (secret.length < 16) throw fail('bad secret');
  const lobby = {
    code: b.code,
    host: clean(b.host, 14) || 'Someone',
    avatar: { kind: int(b.avatar?.kind, 0, 99), color: int(b.avatar?.color, 0, 99), hat: int(b.avatar?.hat, 0, 99) },
    players: int(b.players, 1, 40),
    max: 40,
    phase: ['lobby', 'game', 'podium'].includes(b.phase) ? b.phase : 'lobby',
    round: int(b.round, 0, 999),
    hearts: int(b.hearts, 1, 9),
    seconds: int(b.seconds, 5, 120),
  };
  const now = Date.now();
  await d.prepare('DELETE FROM lobbies WHERE expires < ?').bind(now).run();
  const existing = await d.prepare('SELECT secret FROM lobbies WHERE code = ?').bind(lobby.code).first();
  if (existing && existing.secret !== secret) throw fail('code taken', 409);
  if (!existing) {
    const { n } = await d.prepare('SELECT COUNT(*) AS n FROM lobbies').first();
    if (n >= MAX_LOBBIES) throw fail('list is full', 429);
  }
  await d
    .prepare('INSERT INTO lobbies (code, secret, data, expires) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(code) DO UPDATE SET data = ?3, expires = ?4')
    .bind(lobby.code, secret, JSON.stringify(lobby), now + LOBBY_TTL)
    .run();
  return { ok: true };
}

async function removeLobby(request, env) {
  const d = await db(env);
  const b = await body(request);
  await d.prepare('DELETE FROM lobbies WHERE code = ? AND secret = ?').bind(String(b.code), String(b.secret)).run();
  return { ok: true };
}

async function listLobbies(env) {
  const d = await db(env);
  const { results } = await d.prepare('SELECT data FROM lobbies WHERE expires > ? ORDER BY expires DESC LIMIT 60').bind(Date.now()).all();
  const lobbies = results.map((r) => JSON.parse(r.data));
  lobbies.sort((a, b) => (a.phase === 'lobby' ? 0 : 1) - (b.phase === 'lobby' ? 0 : 1) || b.players - a.players);
  return { lobbies };
}
