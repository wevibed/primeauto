# Deploy checklist: Prime Auto (website + dealer page)

Tick each box as you go. Two stages: **A. Demo link for the client** (10 minutes, no database), then **B. Go live** (after he says yes).

Commands run in this project folder in a terminal. Needs Node 20 or newer.

---

## A. Demo link for the client (static only)

Shows the full public site with the 9 sample cars. The dealer page will not work here (it needs the database).

- [ ] **A1. GitHub.** Create a new **private** repository and push this folder.
  ```
  git init && git add . && git commit -m "Prime Auto" 
  git branch -M main && git remote add origin <your-repo-url> && git push -u origin main
  ```
- [ ] **A2. Cloudflare Pages.** Dashboard: Workers & Pages, Create, Pages, Connect to Git, pick the repo.
  Build command: *(empty)*. Build output directory: `public`.
  (If the dashboard only offers Workers, the same folders work, but the screens differ.)
- [ ] **A3. Open** `https://<project>.pages.dev` on your phone and a laptop. Check: hero loads, the 3D ring turns, a car opens, the calculator moves.
- [ ] **A4.** Do not share the link publicly. Send it only to the client.

---

## B. Go live

### 1. Get the dealer's details (ask him)
- [ ] Business name (and a short name for the big footer wordmark)
- [ ] WhatsApp number with country code, digits only, e.g. `263771234567`
- [ ] Phone shown on the site, showroom address, opening hours
- [ ] Facebook page link (optional) and logo file (optional)
- [ ] A dealer password. Long, not reused anywhere (a 4-word phrase is fine)
- [ ] His real cars: photos from his phone, price, mileage, gearbox, fuel
- [ ] Domain name if he has or wants one

### 2. Edit the project
- [ ] `public/js/config.js`: name, shortName, tagline, whatsapp, phoneDisplay, address, hours, facebook, `financeRate` (his real example rate)
- [ ] Set `demoMode: false` in `config.js`
- [ ] Delete the folder `public/demo/`
- [ ] Logo: replace the letter box in `public/index.html` and `public/favicon.svg`
- [ ] Hero car: set `featuredId` in `config.js` to one of his real cars after step 6 (it falls back to his dearest car if not found)
- [ ] Optional colours: top of `public/css/site.css` (public site) and `public/css/style.css` (dealer page)

### 3. Database and photo storage
- [ ] `npx wrangler login`
- [ ] `npx wrangler d1 create prime-auto-db` then paste the printed `database_id` into `wrangler.toml`
- [ ] Create the table: `npm run db:remote`
  **Do not run `seed.sql`** on the live database. That file is the sample cars.
- [ ] `npx wrangler r2 bucket create prime-auto-photos`
  (Cloudflare may ask for a payment method to switch on R2. There is a free allowance; check current pricing.)

### 4. Check before deploying
- [ ] `npm test` (all checks pass)
- [ ] `npm run preflight`: fix every line under MUST FIX. Read the CHECK lines.

### 5. Connect it in Cloudflare (Pages project, Settings)
- [ ] **Bindings:** D1 database named exactly `DB` and R2 bucket named exactly `PHOTOS`
- [ ] **Secrets** (Variables and Secrets, type *Secret*), for Production:
  - `DEALER_PASSWORD` = his password
  - `SESSION_SECRET` = output of `openssl rand -hex 32`
- [ ] Commit and push (or run `npm run deploy`). Wait for the build to go green.

### 6. Test the live site (do all of it)
- [ ] `https://<project>.pages.dev/dealer/` asks for a password. Wrong password is refused. Right one signs in.
- [ ] Add a real car with 2 photos from your phone. It shows on the public site straight away.
- [ ] Change its price and mark it Reserved, then Sold. Sold disappears from the public site.
- [ ] Open the public site in a private/incognito window: no dealer buttons anywhere.
- [ ] In that incognito window, open `/api/cars?all=1`. It must say not signed in.
- [ ] WhatsApp buttons open a chat with **his** number and the car named.
- [ ] Phone check: 3D ring swipes, nothing scrolls sideways, text is readable.

### 7. Protect it
- [ ] Cloudflare dashboard: Security, WAF, Rate limiting rules. Add a rule on path `/api/login`: 5 requests per minute per IP, action Block.
- [ ] Custom domain: Pages project, Custom domains. Wait for the certificate to show Active.
- [ ] Keep `.dev.vars` out of GitHub (it is already ignored). Never paste the password in chat or email.
- [ ] Repo stays private.

### 8. Hand over to the dealer
- [ ] Show him: add a car, add photos, change price, mark Reserved and Sold. Put `/dealer/` on his phone's home screen.
- [ ] Give him the password in person or by a call, not in a public group.
- [ ] Agree who pays for what: Cloudflare (usually free at this size), the domain, your maintenance.
- [ ] Note the date, so you know when to check the Cloudflare free limits and renew the domain.

---

## If something goes wrong

| Symptom | Likely cause |
|---|---|
| Site shows "The stock list could not load" | DB binding missing or wrong name, or table not created (step 3 and 5) |
| Dealer sign-in says server not configured | `DEALER_PASSWORD` or `SESSION_SECRET` not set for Production, redeploy after adding |
| Photos upload but do not show | R2 binding must be named `PHOTOS`, bucket must exist |
| Sample cars still appear | `demoMode` still true, or `seed.sql` was run. Fix: `npx wrangler d1 execute prime-auto-db --remote --command "DELETE FROM cars WHERE id LIKE 'demo-%'"` |
| Changes not showing after push | Wait for the build to finish, then hard-refresh |
| Locked out | Change `DEALER_PASSWORD` in Cloudflare and redeploy. Changing `SESSION_SECRET` signs everyone out |
