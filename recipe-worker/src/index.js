/**
 * Neatly Menu recipe fetcher (SPEC 6.6).
 * GET /?url=<recipe page> → the page's HTML, so the app can read its JSON-LD ingredient list.
 * Browsers can't read other sites directly; this does only that. Nothing is stored or logged.
 */

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/** Only the app may call this. */
function allowedOrigin(origin) {
  if (!origin) return null;
  if (origin === 'https://rcourtneygrace.github.io') return origin;
  // Local development: the Vite dev server on this computer or the home Wi-Fi.
  if (/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin)) return origin;
  return null;
}

function isPrivateHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
}

function reply(status, body, origin, contentType = 'text/plain; charset=utf-8') {
  const headers = { 'Content-Type': contentType, 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
  }
  return new Response(body, { status, headers });
}

async function readLimited(response) {
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error('too large');
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

export default {
  async fetch(request) {
    const origin = allowedOrigin(request.headers.get('Origin'));
    if (request.method === 'OPTIONS') return reply(origin ? 204 : 403, null, origin);
    if (request.method !== 'GET') return reply(405, 'Method not allowed', origin);
    if (!origin) return reply(403, 'Forbidden', null);

    let target;
    try {
      target = new URL(new URL(request.url).searchParams.get('url') ?? '');
    } catch {
      return reply(400, 'Bad url', origin);
    }
    if (!['http:', 'https:'].includes(target.protocol) || isPrivateHost(target.hostname) || target.username || target.password) {
      return reply(400, 'Bad url', origin);
    }

    try {
      const response = await fetch(target.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return reply(502, `Upstream ${response.status}`, origin);
      const length = Number(response.headers.get('Content-Length') ?? 0);
      if (length > MAX_BYTES) return reply(413, 'Too large', origin);
      const html = await readLimited(response);
      return reply(200, html, origin, 'text/html; charset=utf-8');
    } catch (err) {
      const timedOut = err && err.name === 'TimeoutError';
      return reply(timedOut ? 504 : 502, timedOut ? 'Timed out' : 'Fetch failed', origin);
    }
  },
};
