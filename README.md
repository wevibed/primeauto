# Prime Auto: dealership website and dealer stock page

**Deploying? Follow [DEPLOY-CHECKLIST.md](DEPLOY-CHECKLIST.md).** `npm run preflight` lists anything still demo or placeholder.

A public car showroom for customers (no login) and a private `/dealer/` page where the dealer adds cars, uploads photos, changes prices and marks cars Reserved or Sold. Changes show on the public site immediately.

Built for **Cloudflare Pages** with Pages Functions, a **D1** database (cars) and an **R2** bucket (photos). Code lives on **GitHub**.

```
public/            the website files customers get (HTML, CSS, JS)
  index.html         public showroom (3D ring, hero, finance gauge; styled by css/site.css)
  dealer/index.html  dealer page (sign in, stock, photos)
  js/config.js       business name, WhatsApp number, address: edit this first
functions/api/     the backend (runs on Cloudflare)
  cars/              list (public), add, edit, delete (dealer only)
  photos/            upload (dealer only), view (public)
  login, logout, me  dealer sign-in
schema.sql         creates the cars table
seed.sql           9 DEMO cars with photos (generated from public/demo/cars.json)
test/              automated checks and a local test server
```

## Who can do what

| | Customers (not signed in) | Dealer (signed in) |
|---|---|---|
| See available and reserved cars, photos | yes | yes |
| See sold cars | no | yes |
| Add, edit, delete cars, upload photos | no, refused by the server | yes |

The server checks the dealer's login on every change. Hiding a button is never the protection.

## The demo cars

`seed.sql` loads 9 demo cars with photos (kept in `public/demo/`). **Prices, mileage and conditions are estimates made up for showing the idea to a client.** The photos come from the web and are for the demo only. Replace them with the dealer's own photos before going live. Number plates in the demo photos are blurred.

- **Quick client preview, no database needed:** deploy just the `public` folder to Cloudflare Pages. While `demoMode` is `true` in `public/js/config.js`, the site shows the 9 demo cars from `public/demo/cars.json` and a "Demo preview" strip at the top. The dealer page needs the full setup below.
- **Change the demo cars:** edit `public/demo/cars.json`, then run `node scripts/make-seed.mjs` to rebuild `seed.sql`.
- **Go live:** remove the demo cars (`npx wrangler d1 execute prime-auto-db --remote --command "DELETE FROM cars WHERE id LIKE 'demo-%'"`), delete the `public/demo/` folder, and set `demoMode: false` in `public/js/config.js`.

## Try it on your computer first

Needs Node 20 or newer.

```
npm install
cp .dev.vars.example .dev.vars      # then edit the two values inside
npm run db:local                    # creates the local database with sample cars
npm run dev                         # opens http://localhost:8788
```

Even without Cloudflare tools: `node test/dev-server.mjs` runs the site in memory (dealer password `test1234`), and `npm test` runs the automated checks.

## Put it live (about 30 minutes)

1. **GitHub.** Create a new private repository and push this folder to it.

2. **Database.** In this folder run:
   ```
   npx wrangler login
   npx wrangler d1 create prime-auto-db
   ```
   Copy the `database_id` it prints into `wrangler.toml`, then create the table and sample cars:
   ```
   npx wrangler d1 execute prime-auto-db --remote --file=schema.sql
   npx wrangler d1 execute prime-auto-db --remote --file=seed.sql
   ```

3. **Photo storage.**
   ```
   npx wrangler r2 bucket create prime-auto-photos
   ```
   Cloudflare may ask you to add a payment method before R2 can be switched on. It has a free allowance, so a small dealership should stay inside it, but check the current pricing page.

4. **Pages project.** In the Cloudflare dashboard: Workers & Pages, Create, Pages, Connect to Git, choose the repository. Leave the build command empty and set the output directory to `public`. (Cloudflare has been steering new projects towards Workers. If the dashboard only offers Workers, the same folders work there, but the setup screens differ.)

5. **Secrets.** In the project's Settings, Variables and Secrets, add two **secrets**:
   - `DEALER_PASSWORD`: the dealer's password. Use a long one.
   - `SESSION_SECRET`: a random string. Make one with `openssl rand -hex 32`.

6. **Bindings.** The site needs the database and bucket connected under the exact names `DB` and `PHOTOS`. `wrangler.toml` declares them. If your project does not pick them up, add them in Settings, Bindings: D1 database `DB` and R2 bucket `PHOTOS`. Redeploy afterwards.

7. Open `https://<your-project>.pages.dev/dealer/`, sign in, and try changing a price or a status. When the real cars are ready, remove the demo cars (see "The demo cars" above) and add real ones with photos.

## Make it his

- Edit `public/js/config.js`: business name, WhatsApp number (digits only, with country code, for example `263771234567`), address, hours, Facebook link and the example finance rate.
- Change the colours at the top of `public/css/site.css` (public site) and `public/css/style.css` (dealer page) and the letter in `public/favicon.svg`. Add his logo by replacing the letter box in `public/index.html`.
- Add a custom domain in the Pages project under Custom domains.
- Real photos need no code change: the dealer uploads them from his phone on the dealer page. Photos are shrunk on the phone before upload.

## Security notes

- Add a rate-limiting rule for `/api/login` in the Cloudflare dashboard (Security, WAF, Rate limiting rules) so passwords cannot be guessed endlessly. The code also adds a short delay per attempt.
- There is one dealer password. If several staff need their own accounts, that is a next step (Cloudflare Access with email codes is a good option and needs no password code).
- Sessions last 7 days. Changing `SESSION_SECRET` signs everyone out.
- Never commit `.dev.vars`. It is already in `.gitignore`.

## Not included yet

Enquiries go through WhatsApp links, so there is no leads list in the dealer page. The payment calculator uses a flat example rate and is not a financial quote. There is no search box or sorting yet. All of these are easy to add.

## What was tested, and what was not

Tested here: all server routes against a local SQLite stand-in for D1 (sign-in, permissions, input checks, photos, deleting), and the public and dealer pages in a real browser, including adding a car with a photo, at desktop and phone widths. **Not tested:** Cloudflare itself (real D1, R2 and deployment), because it cannot be reached from where this was built. Expect to fix small setup details on the first deploy, mostly in steps 4 to 6.
