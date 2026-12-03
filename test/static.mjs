import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const file = process.argv[2], port = Number(process.argv[3] || 4000);
// serves the game for every path, plus relay.txt from the same folder when present
http.createServer((q, s) => {
  if (q.url.split('?')[0].endsWith('/relay.txt')) {
    const r = path.join(path.dirname(file), 'relay.txt');
    if (!fs.existsSync(r)) { s.writeHead(404); return s.end('not found'); }
    s.writeHead(200, { 'Content-Type': 'text/plain' }); return fs.createReadStream(r).pipe(s);
  }
  s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); fs.createReadStream(file).pipe(s);
}).listen(port);
