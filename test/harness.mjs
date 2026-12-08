// Runs the real Pages Functions locally: node:sqlite stands in for D1, a Map stands in for R2.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function makeEnv(extra = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(path.join(root, 'schema.sql'), 'utf8'));
  const DB = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      const make = (args) => ({
        bind: (...a) => make(a),
        all: async () => ({ results: stmt.all(...args) }),
        first: async () => stmt.get(...args) ?? null,
        run: async () => { stmt.run(...args); return { success: true }; },
      });
      return make([]);
    },
  };
  const store = new Map();
  const PHOTOS = {
    store,
    put: async (k, v, o) => { store.set(k, { body: v, httpMetadata: o && o.httpMetadata }); },
    get: async (k) => store.get(k) || null,
    delete: async (k) => { store.delete(k); },
  };
  return { DB, PHOTOS, sqlite, DEALER_PASSWORD: 'pw-for-tests', SESSION_SECRET: 'secret-for-tests', ...extra };
}

const routes = [
  [/^\/api\/login$/, 'api/login.js', []],
  [/^\/api\/logout$/, 'api/logout.js', []],
  [/^\/api\/me$/, 'api/me.js', []],
  [/^\/api\/cars$/, 'api/cars/index.js', []],
  [/^\/api\/cars\/([^/]+)$/, 'api/cars/[id].js', ['id']],
  [/^\/api\/photos$/, 'api/photos/index.js', []],
  [/^\/api\/photos\/([^/]+)$/, 'api/photos/[key].js', ['key']],
];

export async function handle(request, env) {
  const url = new URL(request.url);
  for (const [re, file, names] of routes) {
    const m = url.pathname.match(re);
    if (!m) continue;
    const mod = await import(path.join(root, 'functions', file));
    const fn = mod['onRequest' + request.method[0] + request.method.slice(1).toLowerCase()];
    if (!fn) return new Response('Method not allowed', { status: 405 });
    const params = {};
    names.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
    return fn({ request, env, params });
  }
  return null; // not an API route
}
export { root };
