// Tiny local server for trying the site without Cloudflare: node test/dev-server.mjs
// Static files from /public, API from /functions, in-memory data (lost on restart). Dealer password: test1234
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { makeEnv, handle, root } from './harness.mjs';

const env = makeEnv({ DEALER_PASSWORD: 'test1234', SESSION_SECRET: 'local-dev-secret' });
env.sqlite.exec(readFileSync(path.join(root, 'seed.sql'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT || 8788);

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), env);
      res.writeHead(r ? r.status : 404, r ? Object.fromEntries(r.headers) : {});
      res.end(r ? Buffer.from(await r.arrayBuffer()) : 'Not found');
      return;
    }
    let file = path.join(root, 'public', url.pathname);
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!file.startsWith(path.join(root, 'public')) || !existsSync(file)) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(port, () => console.log('http://localhost:' + port));
