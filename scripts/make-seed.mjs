// Rebuilds seed.sql from public/demo/cars.json so the demo cars are written in one place only.
//   node scripts/make-seed.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cars = JSON.parse(readFileSync(path.join(root, 'public/demo/cars.json'), 'utf8'));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

const rows = cars.map((c) =>
  `(${q(c.id)}, ${q(c.name)}, ${c.km}, ${c.price}, ${q(c.gear)}, ${q(c.fuel)}, ${q(c.kind)}, ${q(c.color)}, ${q(c.tag)}, ${q(c.status)}, ${q(c.description)}, ${q(JSON.stringify(c.photos))}, ${c.added})`
);
const sql = `-- DEMO cars with demo photos (public/demo/). Generated from public/demo/cars.json by scripts/make-seed.mjs.
-- Prices, mileage and conditions are ESTIMATES for showing the idea to a client.
-- Remove them before going live:  DELETE FROM cars WHERE id LIKE 'demo-%';
INSERT OR REPLACE INTO cars (id, name, km, price, gear, fuel, kind, color, tag, status, description, photos, added) VALUES
${rows.join(',\n')};
`;
writeFileSync(path.join(root, 'seed.sql'), sql);
console.log(`seed.sql written with ${cars.length} cars`);
