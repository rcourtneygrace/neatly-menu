/**
 * Neatly Menu server (Cloudflare Worker + D1). Two jobs:
 *
 * 1. Household sync (same design as Neatly Household). A household is shared by an invite key
 *    "<householdId>.<secret>"; anyone holding the key can read and write that household, so the key
 *    is only ever shown to the person who shares it. Each change carries the time it was made on the
 *    phone ("at"); the newest write wins.
 * 2. Recipe fetch (SPEC 6.6). GET /recipe?url=<page> returns the page's HTML so the app can read its
 *    JSON-LD ingredient list (browsers can't read other sites directly). Nothing is stored.
 */

const TABLES = new Set(['household', 'categories', 'items', 'ingredients', 'picks', 'nightNotes']);
const PULL_LIMIT = 500;
const PULL_BYTES = 4_000_000;
const MAX_DATA = 200_000;

/** Only the app may call this: the live site, or the dev server on this computer / home Wi-Fi. */
function allowedOrigin(origin) {
  if (!origin) return null;
  if (origin === 'https://rcourtneygrace.github.io') return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin)) return origin;
  return null;
}

function corsHeaders(origin) {
  return origin
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function reply(status, body, origin, contentType = 'text/plain; charset=utf-8') {
  return new Response(body, { status, headers: { 'Content-Type': contentType, 'Cache-Control': 'no-store', ...corsHeaders(origin) } });
}

function json(origin, body, status = 200) {
  return reply(status, JSON.stringify(body), origin, 'application/json');
}

/* ---------- Household sync ---------- */

function randomHex(bytes) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time compare of two hex strings. */
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function authorize(req, env) {
  const m = /^Bearer ([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(req.headers.get('Authorization') ?? '');
  if (!m) return null;
  const row = await env.DB.prepare('SELECT secret_hash FROM households WHERE id = ?').bind(m[1]).first();
  if (!row || !same(row.secret_hash, await sha256(m[2]))) return null;
  return m[1];
}

async function createHousehold(env, origin) {
  const id = randomHex(16);
  const secret = randomHex(32);
  await env.DB.prepare('INSERT INTO households (id, secret_hash, created_at) VALUES (?, ?, ?)')
    .bind(id, await sha256(secret), new Date().toISOString())
    .run();
  return json(origin, { key: `${id}.${secret}` });
}

/** Save this phone's changes, then return everything newer than its cursor. */
async function sync(req, env, household, origin) {
  let body;
  try {
    body = await req.json();
  } catch {
    return json(origin, { error: 'bad json' }, 400);
  }
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, 500) : [];
  const since = Number.isInteger(body.since) ? body.since : 0;

  const stmts = [];
  for (const c of changes) {
    if (!TABLES.has(c.tbl) || typeof c.id !== 'string' || c.id.length > 100 || typeof c.at !== 'string') continue;
    const data = c.deleted ? null : JSON.stringify(c.data ?? null);
    if (data && data.length > MAX_DATA) continue;
    stmts.push(
      env.DB.prepare(
        `INSERT INTO rows (household, tbl, id, data, deleted, changed_at, seq)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT COALESCE(MAX(seq), 0) + 1 FROM rows WHERE household = ?1))
         ON CONFLICT (household, tbl, id) DO UPDATE SET
           data = excluded.data, deleted = excluded.deleted, changed_at = excluded.changed_at, seq = excluded.seq
         WHERE excluded.changed_at > rows.changed_at`,
      ).bind(household, c.tbl, c.id, data, c.deleted ? 1 : 0, c.at),
    );
  }
  // D1 runs a batch as one transaction
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));

  const { results } = await env.DB.prepare(
    'SELECT tbl, id, data, deleted, changed_at, seq FROM rows WHERE household = ? AND seq > ? ORDER BY seq LIMIT ?',
  )
    .bind(household, since, PULL_LIMIT)
    .all();
  const out = [];
  let bytes = 0;
  for (const r of results) {
    bytes += r.data ? r.data.length : 0;
    if (out.length && bytes > PULL_BYTES) break;
    out.push({ tbl: r.tbl, id: r.id, at: r.changed_at, deleted: !!r.deleted, data: r.data ? JSON.parse(r.data) : null, seq: r.seq });
  }
  const cursor = out.length ? out[out.length - 1].seq : since;
  return json(origin, { changes: out, cursor, more: out.length < results.length || results.length === PULL_LIMIT });
}

/* ---------- Recipe fetch ---------- */

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';


function isPrivateHost(host) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return true;
  return false;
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


async function fetchRecipe(request, origin) {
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
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request.headers.get('Origin'));
    if (request.method === 'OPTIONS') return reply(origin ? 204 : 403, null, origin);
    if (!origin) return reply(403, 'Forbidden', null);
    const { pathname } = new URL(request.url);
    try {
      if (request.method === 'GET' && pathname === '/recipe') return await fetchRecipe(request, origin);
      if (request.method === 'POST' && pathname === '/households') return await createHousehold(env, origin);
      if (request.method === 'POST' && pathname === '/sync') {
        const household = await authorize(request, env);
        if (!household) return json(origin, { error: 'not allowed' }, 401);
        return await sync(request, env, household, origin);
      }
      return json(origin, { error: 'not found' }, 404);
    } catch (err) {
      console.error(err);
      return json(origin, { error: 'server error' }, 500);
    }
  },
};
