import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeEnv, handle, root } from './harness.mjs';
import { makeToken, verifyToken } from '../functions/_lib/auth.js';

const BASE = 'https://example.test';
let passed = 0;
async function t(name, fn) { await fn(); passed++; console.log('ok  ' + name); }

const env = makeEnv();
const call = (method, p, { body, cookie, type } = {}) => {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined && !(body instanceof Uint8Array)) { headers['Content-Type'] = type || 'application/json'; }
  if (body instanceof Uint8Array) headers['Content-Type'] = type || 'image/jpeg';
  return handle(new Request(BASE + p, { method, headers, body: body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body) }), env);
};
const cookieFrom = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];

await t('token: valid, tampered, expired', async () => {
  const tok = await makeToken('s', 1000);
  assert.equal(await verifyToken('s', tok, 2000), true);
  assert.equal(await verifyToken('other', tok, 2000), false);
  assert.equal(await verifyToken('s', tok.slice(0, -2) + 'xx', 2000), false);
  assert.equal(await verifyToken('s', tok, 1000 + 8 * 24 * 3600 * 1000), false);
  assert.equal(await verifyToken('s', 'garbage', 2000), false);
});

await t('public list works with an empty database', async () => {
  const r = await call('GET', '/api/cars');
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).cars, []);
});

await t('visitors cannot add, change or delete cars, or upload photos', async () => {
  assert.equal((await call('POST', '/api/cars', { body: { name: 'x', price: 1 } })).status, 401);
  assert.equal((await call('PATCH', '/api/cars/abc', { body: { price: 1 } })).status, 401);
  assert.equal((await call('DELETE', '/api/cars/abc')).status, 401);
  assert.equal((await call('POST', '/api/photos', { body: new Uint8Array([1, 2, 3]) })).status, 401);
  assert.equal((await call('GET', '/api/cars?all=1')).status, 401);
});

await t('forged or garbage cookies are rejected', async () => {
  assert.equal((await call('POST', '/api/cars', { body: { name: 'x', price: 1 }, cookie: 'pa_session=abc.def' })).status, 401);
  const fake = await makeToken('wrong-secret');
  assert.equal((await call('POST', '/api/cars', { body: { name: 'x', price: 1 }, cookie: 'pa_session=' + fake })).status, 401);
});

await t('login: wrong password refused, right password sets a safe cookie', async () => {
  assert.equal((await call('POST', '/api/login', { body: { password: 'nope' } })).status, 401);
  const ok = await call('POST', '/api/login', { body: { password: 'pw-for-tests' } });
  assert.equal(ok.status, 200);
  const sc = ok.headers.get('Set-Cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/); assert.match(sc, /Secure/);
  env.cookie = cookieFrom(ok);
  const me = await (await call('GET', '/api/me', { cookie: env.cookie })).json();
  assert.equal(me.dealer, true);
  assert.equal((await (await call('GET', '/api/me')).json()).dealer, false);
});

await t('login needs JSON (blocks cross-site form posts)', async () => {
  const r = await handle(new Request(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{"password":"pw-for-tests"}' }), env);
  assert.equal(r.status, 415);
});

let carId;
await t('dealer adds a car; bad input is refused', async () => {
  const c = env.cookie;
  const bad = await call('POST', '/api/cars', { cookie: c, body: { name: 'Hilux', price: -5 } });
  assert.equal(bad.status, 400);
  assert.equal((await call('POST', '/api/cars', { cookie: c, body: { name: '', price: 100 } })).status, 400);
  assert.equal((await call('POST', '/api/cars', { cookie: c, body: { name: 'A', price: 100, gear: 'Hover' } })).status, 400);
  assert.equal((await call('POST', '/api/cars', { cookie: c, body: { name: 'A', price: 100, photos: ['../../etc/passwd'] } })).status, 400);
  const ok = await call('POST', '/api/cars', { cookie: c, body: { name: '2020 Toyota Fortuner', price: 41000, km: 64000, fuel: 'Diesel', kind: 'suv', color: 'Grey' } });
  assert.equal(ok.status, 201);
  const car = (await ok.json()).car;
  assert.equal(car.status, 'available'); assert.equal(car.gear, 'Automatic');
  carId = car.id;
});

await t('public sees the car; sold cars disappear for the public but not the dealer', async () => {
  assert.equal((await (await call('GET', '/api/cars')).json()).cars.length, 1);
  const r = await call('PATCH', '/api/cars/' + carId, { cookie: env.cookie, body: { status: 'sold' } });
  assert.equal(r.status, 200);
  assert.equal((await (await call('GET', '/api/cars')).json()).cars.length, 0);
  assert.equal((await (await call('GET', '/api/cars?all=1', { cookie: env.cookie })).json()).cars.length, 1);
  await call('PATCH', '/api/cars/' + carId, { cookie: env.cookie, body: { status: 'available', price: 39500 } });
  const car = (await (await call('GET', '/api/cars')).json()).cars[0];
  assert.equal(car.price, 39500);
});

await t('SQL injection attempts do nothing', async () => {
  const r = await call('POST', '/api/cars', { cookie: env.cookie, body: { name: "x'); DROP TABLE cars;--", price: 5 } });
  assert.equal(r.status, 201);
  assert.ok(env.sqlite.prepare('SELECT COUNT(*) n FROM cars').get().n >= 2);
  const bogus = await call('PATCH', '/api/cars/' + carId, { cookie: env.cookie, body: { 'name = 1, price': 5 } });
  assert.equal(bogus.status, 400);
});

await t('photos: type and size checks, upload, public fetch, cleanup on remove', async () => {
  const c = env.cookie;
  assert.equal((await call('POST', '/api/photos', { cookie: c, body: new Uint8Array([1]), type: 'text/html' })).status, 415);
  assert.equal((await call('POST', '/api/photos', { cookie: c, body: new Uint8Array(5 * 1024 * 1024) })).status, 413);
  const up = await call('POST', '/api/photos', { cookie: c, body: new Uint8Array([255, 216, 255, 224]) });
  assert.equal(up.status, 201);
  const { key } = await up.json();
  const got = await call('GET', '/api/photos/' + key);
  assert.equal(got.status, 200); assert.equal(got.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await call('GET', '/api/photos/not-a-key')).status, 404);
  assert.equal((await call('GET', '/api/photos/00000000-0000-0000-0000-000000000000.jpg')).status, 404);
  await call('PATCH', '/api/cars/' + carId, { cookie: c, body: { photos: [key] } });
  assert.equal((await (await call('GET', '/api/cars')).json()).cars.find((x) => x.id === carId).photos[0], key);
  await call('PATCH', '/api/cars/' + carId, { cookie: c, body: { photos: [] } });
  assert.equal((await call('GET', '/api/photos/' + key)).status, 404, 'removed photo should be deleted from storage');
});

await t('delete removes the car and its photos', async () => {
  const c = env.cookie;
  const { key } = await (await call('POST', '/api/photos', { cookie: c, body: new Uint8Array([137, 80, 78, 71]), type: 'image/png' })).json();
  await call('PATCH', '/api/cars/' + carId, { cookie: c, body: { photos: [key] } });
  assert.equal((await call('DELETE', '/api/cars/' + carId, { cookie: c })).status, 200);
  assert.equal((await call('GET', '/api/photos/' + key)).status, 404);
  assert.equal((await call('DELETE', '/api/cars/' + carId, { cookie: c })).status, 404);
});

await t('server refuses to run without secrets set', async () => {
  const bare = makeEnv({ DEALER_PASSWORD: '', SESSION_SECRET: '' });
  const r = await handle(new Request(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"password":""}' }), bare);
  assert.equal(r.status, 500);
});

await t('seed.sql loads 9 demo cars with photos that exist as files', async () => {
  const e = makeEnv();
  e.sqlite.exec(readFileSync(path.join(root, 'seed.sql'), 'utf8'));
  const r = await handle(new Request(BASE + '/api/cars'), e);
  const cars = (await r.json()).cars;
  assert.equal(cars.length, 9);
  assert.equal(cars.filter((c) => c.status === 'reserved').length, 1);
  for (const c of cars) {
    assert.ok(c.photos.length >= 1, c.name + ' has a photo');
    for (const p of c.photos) assert.ok(existsSync(path.join(root, 'public', p)), 'missing file ' + p);
    assert.ok(c.price > 0 && c.km >= 0 && c.description.startsWith('Condition:'));
  }
});

await t('cars.json and seed.sql agree (run scripts/make-seed.mjs after editing cars.json)', async () => {
  const list = JSON.parse(readFileSync(path.join(root, 'public/demo/cars.json'), 'utf8'));
  const sql = readFileSync(path.join(root, 'seed.sql'), 'utf8');
  for (const c of list) assert.ok(sql.includes(`'${c.id}'`) && sql.includes(String(c.price)));
});

await t('a seeded car keeps its demo photos when the dealer edits it, and bad paths are refused', async () => {
  const e = makeEnv();
  e.sqlite.exec(readFileSync(path.join(root, 'seed.sql'), 'utf8'));
  const login = await handle(new Request(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"password":"pw-for-tests"}' }), e);
  const cookie = (login.headers.get('Set-Cookie') || '').split(';')[0];
  const send = (body) => handle(new Request(BASE + '/api/cars/demo-aqua', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) }), e);
  assert.equal((await send({ price: 14500 })).status, 200);
  assert.equal((await send({ photos: ['demo/aqua-rear.jpg'] })).status, 200);
  assert.equal((await send({ photos: ['demo/../../secret.jpg'] })).status, 400);
  assert.equal((await send({ photos: ['/etc/passwd'] })).status, 400);
  assert.equal((await send({ color: 'Yellow' })).status, 200);
});

console.log(`\n${passed} checks passed`);
