import { isDealer } from './auth.js';

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}
export const fail = (message, status = 400) => json({ error: message }, status);

// Returns a Response to send back when the caller is not the dealer, else null.
export async function guard(request, env) {
  if (!env.SESSION_SECRET || !env.DEALER_PASSWORD) return fail('Server is not configured: set DEALER_PASSWORD and SESSION_SECRET.', 500);
  if (!(await isDealer(request, env))) return fail('Please sign in.', 401);
  return null;
}

// Mutating JSON requests must say they are JSON. Together with SameSite=Strict cookies
// this stops other websites from making the dealer's browser change stock.
export function jsonOnly(request) {
  return (request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json');
}

export const GEARS = ['Automatic', 'Manual'];
export const FUELS = ['Diesel', 'Petrol', 'Hybrid', 'Electric'];
export const KINDS = ['suv', 'pickup', 'hatch', 'sedan', 'van'];
export const COLORS = ['White', 'Silver', 'Grey', 'Black', 'Red', 'Blue', 'Green', 'Beige', 'Brown', 'Gold', 'Yellow'];
export const TAGS = ['', 'Just in', 'Price drop'];
export const STATUSES = ['available', 'reserved', 'sold'];
export const PHOTO_KEY = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
// Demo photos ship inside the site (public/demo/) instead of R2. A car may keep them in its photo list.
export const DEMO_PHOTO = /^demo\/[a-z0-9-]{1,60}\.jpg$/;

function int(v, min, max, label) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}
function oneOf(v, list, label) {
  if (!list.includes(v)) throw new Error(`${label} must be one of: ${list.filter(Boolean).join(', ')}.`);
  return v;
}

// Accepts only known fields, checks each one. `full` = creating (name and price required).
export function cleanCar(input, full) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Send a JSON object.');
  const out = {};
  if (full || 'name' in input) {
    const name = String(input.name ?? '').trim();
    if (!name || name.length > 80) throw new Error('Name must be 1 to 80 characters.');
    out.name = name;
  }
  if (full || 'price' in input) out.price = int(input.price, 1, 10000000, 'Price');
  if ('km' in input) out.km = int(input.km, 0, 2000000, 'Mileage');
  if ('gear' in input) out.gear = oneOf(input.gear, GEARS, 'Gearbox');
  if ('fuel' in input) out.fuel = oneOf(input.fuel, FUELS, 'Fuel');
  if ('kind' in input) out.kind = oneOf(input.kind, KINDS, 'Body type');
  if ('color' in input) out.color = oneOf(input.color, COLORS, 'Colour');
  if ('tag' in input) out.tag = oneOf(input.tag, TAGS, 'Label');
  if ('status' in input) out.status = oneOf(input.status, STATUSES, 'Status');
  if ('description' in input) {
    const d = String(input.description ?? '');
    if (d.length > 1000) throw new Error('Description is too long (1000 characters max).');
    out.description = d;
  }
  if ('photos' in input) {
    if (!Array.isArray(input.photos) || input.photos.length > 12) throw new Error('A car can have up to 12 photos.');
    for (const k of input.photos) if (typeof k !== 'string' || !(PHOTO_KEY.test(k) || DEMO_PHOTO.test(k))) throw new Error('Invalid photo reference.');
    out.photos = [...new Set(input.photos)];
  }
  return out;
}

export function rowToCar(r) {
  let photos = [];
  try { photos = JSON.parse(r.photos || '[]'); } catch { photos = []; }
  return {
    id: r.id, name: r.name, km: r.km, price: r.price, gear: r.gear, fuel: r.fuel, kind: r.kind,
    color: r.color, tag: r.tag, status: r.status, description: r.description, photos, added: r.added,
  };
}
