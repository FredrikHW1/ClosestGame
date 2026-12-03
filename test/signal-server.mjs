// TEST-ONLY local stand-in for the PeerJS cloud signaling server (same wire protocol).
import { WebSocketServer } from 'ws';
import http from 'node:http';
const port = Number(process.argv[2] || 9000);
const clients = new Map(); // id -> {ws, token}
const queue = [];          // undelivered messages
const server = http.createServer((q, s) => s.end('ok'));
const wss = new WebSocketServer({ server, path: '/peerjs' });
wss.on('connection', (ws, req) => {
  const u = new URL(req.url, 'http://x');
  const id = u.searchParams.get('id'), token = u.searchParams.get('token'), key = u.searchParams.get('key');
  if (!id || !token || !key) { ws.send(JSON.stringify({ type: 'ERROR', payload: { msg: 'No id, token, or key supplied to websocket server' } })); return ws.close(); }
  const existing = clients.get(id);
  if (existing && existing.token !== token) { ws.send(JSON.stringify({ type: 'ID-TAKEN', payload: { msg: 'ID is taken' } })); return ws.close(); }
  if (existing) try { existing.ws.close(); } catch {}
  clients.set(id, { ws, token });
  ws.send(JSON.stringify({ type: 'OPEN' }));
  for (const m of queue.filter((m) => m.dst === id)) { ws.send(JSON.stringify(m)); queue.splice(queue.indexOf(m), 1); }
  ws.on('message', (data) => {
    let m; try { m = JSON.parse(String(data)); } catch { return; }
    if (m.type === 'HEARTBEAT') return;
    m.src = id;
    // mirror 0.peerjs.com: offers must look like the PeerJS library's or nothing is relayed
    if (m.type === 'OFFER' && !(m.payload && m.payload.label && 'reliable' in m.payload && m.payload.serialization && m.payload.connectionId)) return;
    if ((m.type === 'ANSWER' || m.type === 'CANDIDATE') && !(m.payload && m.payload.connectionId)) return;
    if (m.type === 'LEAVE' && !m.dst) { clients.delete(id); return; }
    const dst = clients.get(m.dst);
    if (dst && dst.ws.readyState === 1) return dst.ws.send(JSON.stringify(m));
    if (m.type === 'LEAVE' || m.type === 'EXPIRE') return;
    queue.push(m);
    setTimeout(() => {
      const i = queue.indexOf(m);
      if (i >= 0) { queue.splice(i, 1); const src = clients.get(id); if (src) src.ws.send(JSON.stringify({ type: 'EXPIRE', src: m.dst, dst: id })); }
    }, 5000);
  });
  ws.on('close', () => { if (clients.get(id)?.ws === ws) clients.delete(id); });
});
server.listen(port, () => console.log('signal stand-in on', port));
