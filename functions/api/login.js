import { makeToken, passwordMatches, sessionCookie } from '../_lib/auth.js';
import { json, fail, jsonOnly } from '../_lib/util.js';

export async function onRequestPost({ request, env }) {
  if (!env.SESSION_SECRET || !env.DEALER_PASSWORD) return fail('Server is not configured: set DEALER_PASSWORD and SESSION_SECRET.', 500);
  if (!jsonOnly(request)) return fail('Send JSON.', 415);
  let body;
  try { body = await request.json(); } catch { return fail('Send JSON.'); }
  // A short pause makes guessing passwords slow. Add a Cloudflare rate-limit rule on /api/login too (see README).
  await new Promise((r) => setTimeout(r, 400));
  if (!(await passwordMatches(body && body.password, env.DEALER_PASSWORD))) return fail('Wrong password.', 401);
  const token = await makeToken(env.SESSION_SECRET);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token, request) });
}
