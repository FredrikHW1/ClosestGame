/*
 * Runs relay/turn-worker.js locally, with a D1 stand-in on Node's SQLite and a
 * fake Cloudflare TURN API.  node test/worker-host.mjs [port] [--no-db]
 */
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
const worker = (await import(new URL('../relay/turn-worker.js', import.meta.url))).default;
const port = Number(process.argv[2] || 4001);

const sqlite = new DatabaseSync(':memory:');
const D1 = {
  prepare(sql) {
    let args = [];
    const stmt = {
      bind: (...a) => ((args = a), stmt),
      run: async () => (sqlite.prepare(sql).run(...args), { success: true }),
      first: async () => sqlite.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    };
    return stmt;
  },
};
const env = { TURN_KEY_ID: 'kid', TURN_KEY_API_TOKEN: 'tok', ...(process.argv.includes('--no-db') ? {} : { DB: D1 }) };

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://rtc.live.cloudflare.com/'))
    return new Response(JSON.stringify({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: ['turn:127.0.0.1:3479?transport=udp', 'turns:127.0.0.1:5349?transport=tcp'], username: 'u', credential: 'c' }] }));
  return realFetch(url, init);
};

http
  .createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks);
    const r = await worker.fetch(new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers: req.headers, body }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
    if (req.url !== '/' ) console.log(req.method, req.url, r.status);
  })
  .listen(port);
