import { isDealer } from '../_lib/auth.js';
import { json } from '../_lib/util.js';

// The dealer page calls this to learn whether to show the login form or the stock panel.
export async function onRequestGet({ request, env }) {
  return json({ dealer: await isDealer(request, env) });
}
