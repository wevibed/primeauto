import { isDealer } from '../../_lib/auth.js';
import { json, fail, guard, jsonOnly, cleanCar, rowToCar } from '../../_lib/util.js';

// Public: the cars customers may see (sold cars are hidden).
// Dealer: /api/cars?all=1 returns every car including sold ones.
export async function onRequestGet({ request, env }) {
  const wantAll = new URL(request.url).searchParams.get('all') === '1';
  if (wantAll) {
    if (!(await isDealer(request, env))) return fail('Please sign in.', 401);
    const { results } = await env.DB.prepare('SELECT * FROM cars ORDER BY added DESC').all();
    return json({ cars: results.map(rowToCar) });
  }
  const { results } = await env.DB.prepare("SELECT * FROM cars WHERE status != 'sold' ORDER BY added DESC").all();
  // No caching: when the dealer marks a car sold, customers must stop seeing it immediately.
  return json({ cars: results.map(rowToCar) });
}

export async function onRequestPost({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  if (!jsonOnly(request)) return fail('Send JSON.', 415);
  let car;
  try { car = cleanCar(await request.json(), true); } catch (e) { return fail(e.message); }
  const id = crypto.randomUUID();
  const row = {
    km: 0, gear: 'Automatic', fuel: 'Petrol', kind: 'suv', color: 'White', tag: '', status: 'available',
    description: '', photos: [], ...car,
  };
  await env.DB.prepare(
    'INSERT INTO cars (id, name, km, price, gear, fuel, kind, color, tag, status, description, photos, added) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(id, row.name, row.km, row.price, row.gear, row.fuel, row.kind, row.color, row.tag, row.status, row.description, JSON.stringify(row.photos), Date.now()).run();
  const saved = await env.DB.prepare('SELECT * FROM cars WHERE id = ?').bind(id).first();
  return json({ car: rowToCar(saved) }, 201);
}
