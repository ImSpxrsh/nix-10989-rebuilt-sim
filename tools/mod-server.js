'use strict';
// Local file server for the Tampermonkey loader: node tools/mod-server.js [port]  (default 8802). Serves patched chunks + NIX model data with CORS.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'mods'), port = +process.argv[2] || 8802;
http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), n = path.basename(u);
  const f = u.startsWith('/chunks/') ? path.join(root, 'patched', n) : u.startsWith('/nix/') ? path.join(root, 'preview', n) : null;
  r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Cache-Control', 'no-store'); r.setHeader('Access-Control-Allow-Private-Network', 'true'); r.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS'); r.setHeader('Access-Control-Allow-Headers', '*'); if (q.method === 'OPTIONS') { r.statusCode = 204; return r.end(); }
  if (!f || !/^[\w.\-]+$/.test(n) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream');
  fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log('mod server on http://localhost:' + port));
