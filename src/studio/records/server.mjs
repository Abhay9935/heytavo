import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { openStore, api } from './records.mjs';
import { pathToFileURL } from 'node:url';

const files = new Map([
  ['', 'text/html'],
  ['app.js', 'text/javascript'],
  ['style.css', 'text/css'],
  ['config.json', 'application/json'],
]);
export async function serve(req, res, file, base, config, origin) {
  const action = (req.url || '').split('?')[0].slice(base.length);
  const reply = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(value));
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (
    req.headers.host !== new URL(origin).host ||
    (req.method === 'POST' && req.headers.origin !== origin)
  )
    return reply(403, { error: 'Use the application origin.' });
  if (req.method === 'GET' && files.has(action)) {
    res.writeHead(200, { 'Content-Type': files.get(action) + '; charset=utf-8' });
    return res.end(
      action === 'config.json'
        ? JSON.stringify(config)
        : readFileSync(new URL(action || 'index.html', import.meta.url)),
    );
  }
  if (!action.startsWith('api/')) return reply(404, { error: 'Unknown path.' });
  let body;
  if (req.method === 'POST') {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json')
      return reply(415, { error: 'Send JSON.' });
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 8192) return reply(413, { error: 'Request too large.' });
      }
      body = JSON.parse(raw);
    } catch {
      return reply(400, { error: 'Invalid JSON.' });
    }
  }
  let store;
  try {
    store = openStore(file);
    const result = api(store, action.slice(4), req.method, body, req.headers.cookie, base, base);
    if (result.cookie) res.setHeader('Set-Cookie', result.cookie);
    reply(result.status, result.data);
  } catch {
    reply(503, { error: 'Database unavailable. Check storage and migration.' });
  } finally {
    store?.db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  const file = './requests.sqlite';
  const config = JSON.parse(readFileSync('./config.json', 'utf8'));
  openStore(file, {
    login: process.env.MANAGER_LOGIN,
    password: process.env.MANAGER_PASSWORD,
  }).db.close();
  delete process.env.MANAGER_PASSWORD;
  const port = Number(process.env.PORT || 3456);
  const origin = 'http://127.0.0.1:' + port;
  createServer((req, res) => serve(req, res, file, '/', config, origin)).listen(port, '127.0.0.1', () =>
    console.log(origin),
  );
}
