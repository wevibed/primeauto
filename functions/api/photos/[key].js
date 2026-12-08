import { PHOTO_KEY } from '../../_lib/util.js';

// Public: customers load car photos from here.
export async function onRequestGet({ env, params }) {
  const key = params.key;
  if (!PHOTO_KEY.test(key)) return new Response('Not found', { status: 404 });
  const obj = await env.PHOTOS.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/jpeg',
      // Keys are random and never reused, so browsers may keep photos for a year.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
