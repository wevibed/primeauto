import { json, fail, guard } from '../../_lib/util.js';

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 4 * 1024 * 1024; // the dealer page shrinks photos first, so real uploads are far smaller

// Dealer only. Body = the raw image. Returns the key to save on the car's `photos` list.
export async function onRequestPost({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return fail('Photos must be JPEG, PNG or WebP.', 415);
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) return fail('Empty file.');
  if (bytes.byteLength > MAX_BYTES) return fail('Photo is too large (4 MB max).', 413);
  const key = `${crypto.randomUUID()}.${ext}`;
  await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: type } });
  return json({ key }, 201);
}
