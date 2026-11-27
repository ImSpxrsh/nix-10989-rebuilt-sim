'use strict';
// Static file server for the robot preview (mods/preview) on localhost only.   node tools/preview-server.js [port=8801]
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'mods', 'preview')), PORT = +(process.argv[2] || 8801), TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.bin': 'application/octet-stream', '.js': 'text/javascript' };
http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname), p = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u));
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); });
}).listen(PORT, '127.0.0.1', () => console.log('robot preview on http://localhost:' + PORT));
