// Run before going live: npm run preflight
// Reads the project files and lists what still looks like demo or placeholder content.
// "Must fix" items stop the deploy script. "Check" items are only warnings.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(root, p), 'utf8');
const must = [], check = [];

const cfg = read('public/js/config.js');
const wrangler = read('wrangler.toml');
const val = (k) => (cfg.match(new RegExp(k + "\\s*:\\s*'([^']*)'")) || [])[1] || '';

if (wrangler.includes('REPLACE_WITH_YOUR_D1_DATABASE_ID')) must.push('wrangler.toml: paste the real D1 database_id (checklist step 4).');
if (/demoMode\s*:\s*true/.test(cfg)) must.push('config.js: demoMode is still true. Set it to false (it also stops the sample-car fallback).');
if (existsSync(path.join(root, 'public/demo'))) must.push('public/demo/ still exists. Delete the folder (sample photos and cars).');
if (!/^\d{9,15}$/.test(val('whatsapp').replace(/\D/g, ''))) must.push("config.js: whatsapp is empty or invalid. Use digits with country code, e.g. 263771234567.");
for (const k of ['phoneDisplay', 'address', 'hours']) if (/\[YOUR/i.test(val(k)) || !val(k)) must.push(`config.js: ${k} still has placeholder text.`);
if (/Prime Auto/.test(val('name'))) check.push("config.js: business name is still the placeholder 'Prime Auto Zimbabwe'. Replace with the dealer's name (also shortName).");
if (!val('facebook')) check.push('config.js: no Facebook link set (optional).');
if (/INSERT[\s\S]*'demo-/.test(read('seed.sql'))) check.push("seed.sql holds demo cars. Do not run it on the live database. If you did: DELETE FROM cars WHERE id LIKE 'demo-%'.");
if (/\bP\b<\/span>/.test(read('public/index.html')) || val('name') === '') check.push('Logo is still the letter box. Replace with the dealer logo if he has one.');

console.log('\nPreflight\n');
if (must.length) { console.log('MUST FIX before going live:'); must.forEach((m) => console.log('  x ' + m)); }
if (check.length) { console.log('\nCHECK:'); check.forEach((m) => console.log('  ! ' + m)); }
if (!must.length && !check.length) console.log('All clear.');
console.log('\nNot checked here: the Cloudflare secrets (DEALER_PASSWORD, SESSION_SECRET) and the DB and PHOTOS bindings. See DEPLOY-CHECKLIST.md.\n');
process.exit(must.length ? 1 : 0);
