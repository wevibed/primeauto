import { json, fail, guard, jsonOnly, cleanCar, rowToCar, PHOTO_KEY } from '../../_lib/util.js';

// Demo photos live in the site files, not in R2, so only real uploads are deleted from storage.
const stored = (keys) => keys.filter((k) => PHOTO_KEY.test(k));

const FIELDS = ['name', 'km', 'price', 'gear', 'fuel', 'kind', 'color', 'tag', 'status', 'description', 'photos'];

async function load(env, id) {
  return env.DB.prepare('SELECT * FROM cars WHERE id = ?').bind(id).first();
}

export async function onRequestPatch({ request, env, params }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  if (!jsonOnly(request)) return fail('Send JSON.', 415);
  const old = await load(env, params.id);
  if (!old) return fail('Car not found.', 404);
  let patch;
  try { patch = cleanCar(await request.json(), false); } catch (e) { return fail(e.message); }
  const keys = FIELDS.filter((k) => k in patch);
  if (!keys.length) return fail('Nothing to change.');
  const values = keys.map((k) => (k === 'photos' ? JSON.stringify(patch[k]) : patch[k]));
  await env.DB.prepare(`UPDATE cars SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...values, params.id).run();
  if (patch.photos) {
    // Photos the dealer removed are deleted from storage so it does not fill up.
    const before = rowToCar(old).photos;
    const gone = before.filter((k) => !patch.photos.includes(k));
    await Promise.all(stored(gone).map((k) => env.PHOTOS.delete(k)));
  }
  return json({ car: rowToCar(await load(env, params.id)) });
}

export async function onRequestDelete({ request, env, params }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const old = await load(env, params.id);
  if (!old) return fail('Car not found.', 404);
  await env.DB.prepare('DELETE FROM cars WHERE id = ?').bind(params.id).run();
  await Promise.all(stored(rowToCar(old).photos).map((k) => env.PHOTOS.delete(k)));
  return json({ ok: true });
}
