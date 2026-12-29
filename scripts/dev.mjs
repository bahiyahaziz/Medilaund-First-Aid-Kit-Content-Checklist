// Local stand-in for Netlify: serves public/, runs netlify/functions/, applies _headers and _redirects. Usage: npm run dev
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname, port = +(process.env.PORT || 3000);
try { process.loadEnvFile(join(root, '.env')); } catch {}
const lines = async f => (await readFile(join(root, 'public', f), 'utf8')).split('\n').map(s => s.trim()).filter(Boolean);
const hs = Object.fromEntries((await lines('_headers')).slice(1).map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
const to200 = Object.fromEntries((await lines('_redirects')).map(l => l.split(/\s+/)));
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  try {
    if (/^\/api\/[a-z]+$/.test(url.pathname)) {
      const mod = await import(join(root, 'netlify/functions', url.pathname.slice(5) + '.js')), fn = mod.default;
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await fn(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      return res.writeHead(r.status, { ...hs, ...Object.fromEntries(r.headers) }).end(await r.text());
    }
    const to = to200[url.pathname] || (url.pathname === '/' ? '/index.html' : url.pathname);
    const f = await readFile(join(root, 'public', normalize(to)));
    res.writeHead(200, { ...hs, 'content-type': type[extname(to)] || 'application/octet-stream' }).end(f);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); if (e.code !== 'ENOENT') console.error(e); }
}).listen(port, () => console.log(`http://localhost:${port}`));
