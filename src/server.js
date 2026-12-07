import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { panels } from './panels/index.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
export const HOST = '127.0.0.1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
};

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
  res.end(body);
}

const sendJson = (res, status, value) => send(res, status, JSON.stringify(value), 'application/json; charset=utf-8');

export function createServer(config) {
  // Only answer requests addressed to this machine by name, so a web page
  // that rebinds its own domain to 127.0.0.1 cannot read thread data.
  const allowedHosts = new Set([`${HOST}:${config.port}`, `localhost:${config.port}`]);
  const byId = new Map(panels.map((p) => [p.id, p]));

  return http.createServer(async (req, res) => {
    if (!allowedHosts.has(req.headers.host)) return send(res, 403, 'Forbidden host', 'text/plain');
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');

    const url = new URL(req.url, `http://${req.headers.host}`);
    const apiMatch = url.pathname.match(/^\/api\/([a-z0-9-]+)$/);
    if (apiMatch) {
      const panel = byId.get(apiMatch[1]);
      if (!panel) return sendJson(res, 404, { error: 'Unknown panel' });
      try {
        return sendJson(res, 200, await panel.load(config, url.searchParams));
      } catch (err) {
        return sendJson(res, 502, { error: err.message });
      }
    }

    const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = path.join(PUBLIC_DIR, path.normalize(rel));
    if (!file.startsWith(PUBLIC_DIR + path.sep) || !TYPES[path.extname(file)]) {
      return send(res, 404, 'Not found', 'text/plain');
    }
    try {
      return send(res, 200, await readFile(file), TYPES[path.extname(file)]);
    } catch {
      return send(res, 404, 'Not found', 'text/plain');
    }
  });
}
