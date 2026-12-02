/*
 * CLOSEST relay helper: a Cloudflare Worker (free) that hands out short-lived
 * TURN relay passwords, so the game works on school networks.
 *
 * It needs two secrets (Worker → Settings → Variables and Secrets):
 *   TURN_KEY_ID         the "Turn Token ID" of your Cloudflare TURN key
 *   TURN_KEY_API_TOKEN  that TURN key's API token
 * and optionally one plain variable:
 *   ALLOWED_ORIGINS     e.g. https://fredrikhw1.github.io
 *                       (comma-separated; stops other websites using your relay)
 *
 * The game asks this worker for credentials; your TURN key never leaves Cloudflare.
 */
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
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!okOrigin) return new Response(JSON.stringify({ error: 'origin not allowed' }), { status: 403, headers: cors });
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) {
      return new Response(JSON.stringify({ error: 'worker secrets missing' }), { status: 500, headers: cors });
    }

    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 6 * 60 * 60 }), // 6 hours: longer than any game
      },
    );
    if (!res.ok) {
      return new Response(JSON.stringify({ error: `cloudflare answered ${res.status}` }), { status: 502, headers: cors });
    }
    const data = await res.json();
    const list = Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
    // browsers time out on port 53, so drop those addresses
    const iceServers = list.map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) }));
    return new Response(JSON.stringify({ iceServers }), { headers: cors });
  },
};
