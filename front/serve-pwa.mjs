import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { basename, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/front/browser/', import.meta.url)).replace(/\/+$/, '');
const apiOrigin = (process.env.API_URL ?? 'http://localhost:8000').replace(/\/+$/, '');
const port = Number(process.env.PORT ?? 4300);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
};

const NO_CACHE = new Set([
  'index.html',
  'ngsw-worker.js',
  'ngsw.json',
  'manifest.webmanifest',
  'safety-worker.js',
]);

function safePath(pathname) {
  try {
    const target = normalize(join(root, decodeURIComponent(pathname)));

    return target === root || target.startsWith(`${root}${sep}`) ? target : null;
  } catch {
    return null;
  }
}

async function sendFile(res, file) {
  const body = await readFile(file);
  const name = basename(file);
  const extension = extname(file).toLowerCase();
  const cache = NO_CACHE.has(name) || '.html' === extension
    ? 'no-cache'
    : 'public, max-age=3600';

  res.writeHead(200, {
    'content-type': MIME[extension] ?? 'application/octet-stream',
    'content-length': body.length,
    'cache-control': cache,
  });
  res.end(body);
}

async function proxy(req, res, url) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      headers.set(key, value.join(', '));
    }
  }
  headers.delete('host');

  try {
    const upstream = await fetch(`${apiOrigin}${url.pathname}${url.search}`, {
      method: req.method,
      headers,
      body: 'GET' === req.method || 'HEAD' === req.method ? undefined : Buffer.concat(chunks),
      redirect: 'manual',
    });

    const responseHeaders = {};
    upstream.headers.forEach((value, key) => {
      if (!['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(key)) {
        responseHeaders[key] = value;
      }
    });

    res.writeHead(upstream.status, responseHeaders);
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ detail: 'API injoignable.' }));
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname.startsWith('/api/')) {
    await proxy(req, res, url);
    return;
  }

  const file = safePath('/' === url.pathname ? '/index.html' : url.pathname);
  const exists = file ? await stat(file).then((info) => info.isFile()).catch(() => false) : false;

  if (file && exists) {
    await sendFile(res, file);
    return;
  }

  const acceptsHtml = (req.headers.accept ?? '').includes('text/html');

  if (acceptsHtml && '' === extname(url.pathname)) {
    await sendFile(res, join(root, 'index.html'));
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Introuvable');
});

server.listen(port, () => {
  console.log(`PWA EventFlow : http://localhost:${port} (API ${apiOrigin})`);
});
