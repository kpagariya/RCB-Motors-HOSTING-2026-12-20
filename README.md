# RCB Motors — Curated Luxury Automobiles

A premium pre-owned luxury car dealership website with a full admin panel: public collection with filters, vehicle detail pages, sell-your-car and bespoke-sourcing lead capture, content management (showrooms, banners, testimonials, FAQs, journal), unified lead pipeline, dashboard, site settings and per-page/per-car SEO.

Stack: npm-workspaces monorepo — `client` (React 18 + Vite + TypeScript + Tailwind), `server` (Express + TypeScript + Prisma + PostgreSQL), `shared` (zod contracts used by both). Auth is a JWT in an httpOnly cookie; every panel account is an admin (`OWNER`) with full access — there are no other roles.

## Quick start

Prerequisites: Node ≥ 20.11, PostgreSQL 17 (or Docker).

```bash
cp .env.example .env        # then edit secrets / contact details
npm install                 # installs all workspaces and generates the Prisma client
docker compose up -d db     # optional: local Postgres matching .env.example defaults
npm run db:migrate          # apply migrations (server workspace)
CONFIRM_DESTRUCTIVE_SEED=1 npm run seed   # first setup only (PowerShell: $env:CONFIRM_DESTRUCTIVE_SEED=1; npm run seed)
npm run dev                 # shared (watch) + server (:4000) + client (:5173)
```

- Public site: http://localhost:5173
- API: http://localhost:4000/api (Vite proxies `/api` in dev)
- Admin login: http://localhost:5173/admin/login — seeded owner `owner` / `RCBMotors@2026` (from `OWNER_USERNAME` / `OWNER_PASSWORD` in `.env`; change before any real deployment).

> Using an existing local Postgres instead of Docker? Point `DATABASE_URL` in `.env` at it (database `rcb_motors`), run `npm run db:migrate`, then `CONFIRM_DESTRUCTIVE_SEED=1 npm run seed`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Build shared once, then run shared/server/client in watch/dev mode |
| `npm run build` | Build shared → server → client (incl. `typecheck` via `tsc`) |
| `npm run lint` | ESLint over the whole repo |
| `npm run typecheck` | `tsc --noEmit` for server and client |
| `npm run seed` | Seed the database — **destructive: reseeds all content AND wipes uploaded images** (`server/uploads/cars`, `banners`, `blog` folders are deleted and replaced with generated illustrations). First setup only; never run on live data. Back up `server/uploads` before any reseed. The seed now refuses to run unless `CONFIRM_DESTRUCTIVE_SEED=1` is set for that shell command, so an accidental run cannot erase saved edits or photos |
| `npm start` | Start the production server (serves the built client on `SERVER_PORT`) |
| `npm run bundle-report` | List `client/dist` assets by gzip size after a build |
| `node scripts/phase9-e2e.mjs` | End-to-end + security smoke test against a running server (`PHASE9_BASE`, default `http://localhost:4000`) |
| `npm run db:migrate` | `prisma migrate dev` (server workspace) |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:studio` | Open Prisma Studio |
| `npm run backup` | Daily backup: `pg_dump` + `server/uploads` zipped to `backups/rcb-backup-YYYY-MM-DD-HHmm.zip` (retention: newest `BACKUP_KEEP`, default 14). See [Backups](#backups-daily) |
| `npm run restore -- <zip>` | Restore a backup zip after typing `restore` at the prompt. See [Backups](#backups-daily) |

## Environment

See `.env.example` for the full annotated list. Key variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Session signing secret (32+ chars in production) |
| `CLIENT_URL` | CORS origin for the client |
| `SERVER_PORT` | API port (default 4000) |
| `OWNER_USERNAME`, `OWNER_PASSWORD` | Seeded owner account created by `npm run seed` |
| `PUBLIC_SITE_URL` | Public base URL used for SEO/OG links |
| `PHONE`, `WHATSAPP_NUMBER`, `DEALERSHIP_NAME` | Contact details; the WhatsApp CTA reads `WHATSAPP_NUMBER` (never hard-coded in components) |
| `VITE_PHONE`, `VITE_WHATSAPP_NUMBER`, `VITE_EMAIL` | The same contact details exposed to the Vite client |
| `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACE_ID` | Optional: enables owner-only Google review sync in Admin → Reviews (Places API New) |

Dealership name, phone, WhatsApp, email, address, hours, socials, trust stats and the “show sold cars” toggle are also editable in **Admin → Settings** and stored in the database.

> **Contact email:** `Info.rightcarbuy@gmail.com` is used site-wide — seed settings, showroom records, server defaults, the client fallback (`client/src/lib/site.ts`) and `VITE_EMAIL` in `.env` / `.env.example` all carry the same address supplied by RCB Motors.

## Routes

Public: `/` Home · `/collection` Current Stock · `/collection/:slug` vehicle detail · `/sell-your-car` · `/bespoke-sourcing` · `/about` · `/our-founders` · `/clients` · `/contact`. `/inventory` permanently redirects to `/collection`; `/our-standard` redirects to `/about#promise`; the legacy `/our-team` redirects to `/our-founders`.

Admin (`/admin`): Dashboard · Inventory (+ new/edit) · Leads (unified tabbed inbox; `/admin/test-drives` and `/admin/sell-requests` deep-link into the matching tab) · Content · Founders · About content · Clients · Reviews · SEO · Settings · Users (OWNER only).

Every endpoint the client calls is documented in [`docs/API.md`](docs/API.md) — method, path, auth, request and response.

## Brand assets

Logos live in `client/public/brand/`: `logo-on-dark.png` (white + gold lockup, for dark surfaces), `logo-on-light.png` (black lockup, for light surfaces) and `og-brand.png` (1200×630 social-share image on `#0A0A0B`). All are tight-cropped on transparency and generated directly from the supplied source lockups in `server/scripts/brand-source/` by `server/scripts/generate-brand-assets.mjs` (nothing is redrawn), which also produces the favicons and app icons from the full dark lockup on `#0A0A0B` (`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-512x512.png`) and `site.webmanifest`. Regenerate with:

```bash
node server/scripts/generate-brand-assets.mjs
```

`client/dist`, `server/dist` and `shared/dist` are generated — never hand-edit them; rebuild instead.

### Client logos (`/clients`)

The seeded clients on the public `/clients` page ship with neutral typographic wordmark images in `client/public/logos/clients/` (the client name set in serif capitals on transparency — not official brand logos). Regenerate them with `node scripts/generate-client-logos.mjs`. In **Admin → Clients** the owner can upload an official logo image (PNG/JPG/WebP/SVG, max 2 MB, re-encoded to WebP by sharp) to replace any wordmark, toggle a client between live and hidden, add or delete clients, and reorder them. Only active clients are returned by `GET /api/clients`.

## Production — one origin (recommended)

For production, run **one process**: the Express server serves the built client, the API, `/uploads`, `/sitemap.xml` and `/robots.txt` from a single origin. No separate static host or CORS dance is needed (set `CLIENT_URL` and `PUBLIC_SITE_URL` to the same public origin).

```bash
npm ci
cp .env.example .env       # then set NODE_ENV=production, a real JWT_SECRET (32+ chars),
                           # OWNER_PASSWORD, PUBLIC_SITE_URL/CLIENT_URL to your domain
npm run build              # shared → server → client
npm run db:migrate         # or: npx prisma migrate deploy --schema=server/prisma/schema.prisma
CONFIRM_DESTRUCTIVE_SEED=1 npm run seed   # first deploy only
npm start                  # http://localhost:4000 (or $SERVER_PORT)
```

### Docker (fastest path)

```bash
docker compose up -d --build        # app (migrations run on boot) + Postgres
docker compose exec -e CONFIRM_DESTRUCTIVE_SEED=1 app sh -c "cd /app/server && npx prisma db seed"   # first deploy only
docker compose logs -f app
```

`docker compose up -d db` still starts only the database for local development. The app image is defined by the top-level `Dockerfile`; container env comes from the `app` service in `docker-compose.yml` (internal `DATABASE_URL` pointing at the `db` service, secrets interpolated from your `.env`). Uploads persist in the `rcb_motors_uploads` volume; database data in `rcb_motors_pgdata`.

### VPS with PM2 + Nginx + HTTPS

```bash
# on the server, repo at /var/www/rcb-motors, Node 22, PostgreSQL 17:
npm ci && npm run build
cp .env.example .env       # NODE_ENV=production + real secrets/domain
npx prisma migrate deploy --schema=server/prisma/schema.prisma
CONFIRM_DESTRUCTIVE_SEED=1 npm run seed   # first deploy only
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
```

Nginx site (terminate TLS with Certbot, then proxy everything to the app):

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.example;

    root /var/www/rcb-motors/client/dist;   # fallback only — the app serves HTML itself

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Car-image uploads can be several MB:
        client_max_body_size 25m;
    }
}
```

Set `PUBLIC_SITE_URL`/`CLIENT_URL` to `https://your-domain.example`. The session cookie automatically gets `Secure` in production, and the server trusts one proxy hop for rate-limit client IPs.

### Render / Railway

- Build: `npm ci && npm run build`; Start: `npm start` (honours `PORT`? no — set `SERVER_PORT` to the platform port, or keep 4000 and map it).
- Run migrations as a release/pre-deploy command: `npx prisma migrate deploy --schema=server/prisma/schema.prisma` (in Docker the entrypoint does this unless `SKIP_MIGRATIONS=1`).
- Attach a **persistent disk** and set `UPLOADS_DIR` to a path on it (e.g. `/data/uploads`). Without this, uploaded car/sell-lead photos are lost on redeploy — the database survives, files do not. Use the Docker volume form (`/app/server/uploads`) if you run the image there.
- Use the platform's managed PostgreSQL (or Neon/Supabase below) via `DATABASE_URL`.

### Neon / Supabase + Cloudinary (managed data/media)

- DATABASE_URL: use the provider's pooled connection string (Neon: the `-pooler` host; Supabase: the pooler URI) with `?schema=public&connection_limit=10`. Migrations (`migrate deploy`) work unchanged.
- Media: the upload pipeline is isolated behind `server/src/lib/uploads.ts` (`processCarImage` / `processContentImage` / `processSellLeadImage` / `removeStoredFile`). To move images to Cloudinary (or S3), replace those functions with SDK uploads returning the same `{ url, thumbnailUrl, width, height }` shape — routes, the database and the client contract do not change. Until then, keep `UPLOADS_DIR` on persistent disk as above. (No Cloudinary account/key is configured in this repo; nothing here assumes one.)

## Backups (daily)

`scripts/backup.mjs` creates `backups/rcb-backup-YYYY-MM-DD-HHmm.zip` containing a plain-SQL database dump (`database.sql`, produced with `pg_dump --clean --if-exists`) plus the `server/uploads` folder (or `UPLOADS_DIR`). It never includes `.env` or `node_modules`, prints the zip path and size on success, exits `1` on failure, and deletes all but the newest `BACKUP_KEEP` zips (default 14) in `backups/`. `backups/` is git-ignored — a backup on the same disk as the app is only half a backup (see “Copy backups off the machine”).

Configuration (repo-root `.env`; see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `BACKUP_MODE` | `local` = run `pg_dump`/`psql` from PATH; `docker` = run them inside the Postgres container. Default `local`. |
| `BACKUP_DOCKER_CONTAINER` | Container used in `docker` mode. Default `rcb-motors-db` (the `db` service in `docker-compose.yml`). |
| `BACKUP_KEEP` | Number of newest backup zips to keep. Default `14`. |

### Run a backup

```bash
npm run backup            # uses BACKUP_MODE from .env (local by default)
```

If PostgreSQL client tools are installed (`pg_dump` on PATH) but the database itself runs in Docker Compose, either keep `BACKUP_MODE=local` (the compose `db` service publishes port 5432, so `localhost` works) or set `BACKUP_MODE=docker` to dump from inside the container. If the required tool is missing the script stops with a clear error naming the missing piece and how to fix it — it never writes a partial “backup”.

### Schedule it daily

**Windows (Task Scheduler):**

1. Open **Task Scheduler** (`taskschd.msc`) → **Create Basic Task…**
2. Name: `RCB Motors Daily Backup` → **Next**.
3. Trigger: **Daily**, start at `02:00` → **Next**.
4. Action: **Start a program** → **Next**.
5. Program/script: browse to `node.exe` (e.g. `C:\Program Files\nodejs\node.exe`).
6. Add arguments: the full path to the script, e.g. `"C:\path\to\Car_Selling_Website\scripts\backup.mjs"` (quotes included when the path contains spaces).
7. Start in: the repository root, e.g. `C:\path\to\Car_Selling_Website` (the script reads `.env` from there).
8. Finish, then right-click the task → **Run** once to prove it works; check `backups/` for the new zip. Optional: in the task’s Properties → Settings, tick “Run task as soon as possible after a scheduled start is missed”.

Command-line equivalent (adjust paths): `schtasks /create /tn "RCB Motors Daily Backup" /tr "node.exe C:\path\to\Car_Selling_Website\scripts\backup.mjs" /sc daily /st 02:00`

**Linux (cron):** add one line with `crontab -e` (adjust the path; `node` must be on cron’s PATH — use its full path from `command -v node` if unsure):

```cron
0 2 * * * cd /var/www/rcb-motors && node scripts/backup.mjs >> backups/backup.log 2>&1
```

That runs at 02:00 every day and appends output to `backups/backup.log` (which is inside the git-ignored `backups/` folder; retention still applies only to `rcb-backup-*.zip` files).

### Copy backups off the machine

Keep at least one copy somewhere that is not this disk/server — for example a second machine, a NAS, or object storage. Examples (adjust hosts/paths):

```bash
# To another machine over SSH (run after the daily backup, or from cron):
scp backups/rcb-backup-*.zip user@backup-host:/backups/rcb-motors/

# Or with rclone to cloud storage:
rclone copy backups/ r2:rcb-motors-backups --include "rcb-backup-*.zip"
```

Because retention keeps only the newest `BACKUP_KEEP` zips locally, copy before old zips rotate away if you need a longer history off-site.

### Restore a backup

```bash
npm run restore -- backups/rcb-backup-YYYY-MM-DD-HHmm.zip
```

The script shows the target database and uploads destination, then asks you to type `restore` — without that exact confirmation it refuses to run and changes nothing. It then restores the database (`psql` in `local` mode, or inside the container in `docker` mode) and replaces the uploads folder with the one from the zip. In `docker` mode the dump is loaded with `psql` in the `BACKUP_DOCKER_CONTAINER` container and uploads are copied into that stack’s uploads volume at `/app/server/uploads/`.

### Test a restore on a spare database

Never practise on the live database. Create a throwaway database, restore into it, compare a count, then drop it:

```bash
# 1. Create the spare database (local PostgreSQL example):
createdb rcb_motors_restore_test

# 2. Restore the newest backup into it (uploads go to a scratch folder):
#    PowerShell:  $env:RESTORE_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rcb_motors_restore_test"; $env:RESTORE_UPLOADS_DIR="$env:TEMP\rcb-restore-test-uploads"; npm run restore -- backups/rcb-backup-YYYY-MM-DD-HHmm.zip
#    bash:        RESTORE_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rcb_motors_restore_test" RESTORE_UPLOADS_DIR=/tmp/rcb-restore-test-uploads npm run restore -- backups/rcb-backup-YYYY-MM-DD-HHmm.zip

# 3. Confirm the car count matches the live database:
psql "postgresql://postgres:postgres@localhost:5432/rcb_motors" -t -A -c 'SELECT count(*) FROM "Car";'
psql "postgresql://postgres:postgres@localhost:5432/rcb_motors_restore_test" -t -A -c 'SELECT count(*) FROM "Car";'

# 4. Clean up:
dropdb rcb_motors_restore_test
```

`RESTORE_DATABASE_URL` and `RESTORE_UPLOADS_DIR` override only the restore target; unset them afterwards so a normal restore uses `DATABASE_URL` and `server/uploads` again.

## Changing the gold accent

One token drives the whole site. In `client/src/styles/globals.css` set `--gold` (an `R G B` triplet) in **both** `:root` (light) and `.dark`:

```css
--gold: 212 169 60;   /* #D4A93C */
```

Keep `--gold-soft` as a darker variant of the same hue for small text on white in light mode (raw `#D4A93C` on white is only 2.2:1 — the `gold-soft` token exists so small text still passes WCAG AA). Rebuild (`npm run build`) — components consume `rgb(var(--gold) / <alpha>)` via Tailwind’s `gold` color.

## Admin accounts

Sign in as an admin → **Admin → Users** → *Add admin* (username, name, password, optional phone). Every admin account is an `OWNER` with full access to the panel — inventory (including purchase/expense/sale data), leads, content, SEO, settings and user management. There are no other roles.

Deactivating an admin takes effect immediately (the live record is checked per request).

## Editing founders, clients, reviews and about content

All of this is managed in the admin panel (sign in at `/admin/login`); the public site reads it through the public API and hides any block whose content is empty. Writes need a signed-in admin account (every admin is an `OWNER` with full access, including review deletion and Google sync).

- **Founders — Admin → Founders.** Add/edit/reorder founder profiles (`name` and `role` required; tagline, headline, bio paragraphs, stats, quote and photo optional). Toggle **Active** to show/hide a founder on `/our-founders` and in the About founders teaser. With no photo, the public page shows an initials monogram instead of a placeholder photo.
- **Clients — Admin → Clients.** Add/edit/reorder client entries (`name` required), upload a logo (PNG/JPG/WebP/SVG up to 2 MB — SVG is rasterised to WebP server-side), set display position and **Active**. Only active clients appear on `/clients`; the seeded clients are logo-less, so their names show as text until a logo is uploaded here (and the page shows “No clients are listed at the moment.” when none are active).
- **Reviews — Admin → Reviews.** Manual reviews carry author, rating (1–5), text, an optional free-text date (e.g. “2 months ago”), **Visible** and position; reorder with the position controls. The public Google-reviews section (Home + About) appears only when **Show reviews on the public site** is ticked in Admin → Reviews → Google settings (`showReviews`) **and** at least one review is visible. The “Read all reviews on Google” / “Write a review” buttons appear only when `googleReviewsUrl` / `googleWriteReviewUrl` are set in the same Google settings card.
- **About content — Admin → About content.** Hero title/intro/image, promise title + items + closing line, story paragraphs + belief line, principles, and stats — plus the `/clients` page text (eyebrow, headline, intro, optional stat) in the same screen. Empty fields hide their block (e.g. an empty stat hides the laurel stat; stats should only ever hold measured numbers).

### Google review sync (optional)

Set both keys in the server env (`.env`) and restart the server:

```bash
GOOGLE_PLACES_API_KEY="…"   # Places API (New) key
GOOGLE_PLACE_ID="…"         # the place's resource id/name
```

Then, signed in as **OWNER**, use **Admin → Reviews → Sync from Google**. Without both keys the endpoint returns `503` naming the missing keys. Sync calls the official Places API Place Details endpoint, upserts reviews by their Google id, updates the aggregate rating/count settings, and caches for 24 hours (repeat calls return `cached: true`). Manual reviews keep working with no keys set. No review-widget scripts are ever loaded — reviews come only from this sync or from manual admin entry.

### Replacing placeholder photos

Seeded cars ship with generated illustration images (some labelled “placeholder”), and seeded founders/clients have no photos. Replace them through the panel — never hotlink or fetch third-party photos:

- **Cars:** Admin → Inventory → edit the car → Images: upload real photos (re-encoded to WebP with 640px thumbnails by the server), choose the cover image, reorder or delete seed illustrations. Card and detail pages plus OG metadata pick the changes up immediately.
- **About hero:** Admin → About content → upload hero image (also reused in the story section).
- **Founders:** Admin → Founders → photo upload per founder (empty = initials monogram).
- **Clients:** Admin → Clients → logo upload per client (empty = name in type).

## Performance & SEO notes (Phase 9)

- Every route is code-split (`React.lazy`); vendor code is split into `react-vendor` / `motion-vendor` / `data-vendor` chunks. Check sizes any time with `npm run build && npm run bundle-report`. Responses are compressed (brotli/gzip), hashed assets and uploads are cached immutably, and the LCP image for `/`, `/collection` and vehicle pages is preloaded from the server-rendered HTML.
- SEO: per-page titles/descriptions come from Admin → SEO (`PageSeo` rows merged over shared defaults) and are injected into the served HTML for all static pages; vehicle pages also inject OG/Twitter/price/canonical server-side. JSON-LD: `Vehicle` + `Offer` on vehicle pages, `Organization` + `AutoDealer` (LocalBusiness) on home/showrooms, `FAQPage` on `/faq`, `BlogPosting` on articles. `/sitemap.xml` and `/robots.txt` are generated dynamically (admin/API disallowed).
- Lighthouse (production build served by the app; final check with Lighthouse 13.8 on system Chrome): **desktop — Home Performance 93, Collection/Car detail/About 99; Accessibility, Best Practices and SEO 100 on all four.** **Mobile (Lighthouse default Moto G / Slow-4G simulation) — Performance 56–76 across the four pages, Accessibility/Best Practices/SEO 100, CLS ≈ 0**: the remaining mobile-performance gap is JavaScript execution + API-render delay under simulated throttling (the SPA paints content only after its bundle executes and data arrives); all image, caching, compression and audit-level items pass. Treat the mobile number as the simulated-throttling floor, not typical 4G behaviour. (Lighthouse 13.8's canonical audit needs `URL.parse` — Node ≥ 22 in the runner, or a small polyfill under Node 20.) Independently re-measured with Lighthouse 12.8 (final check): **desktop — Home 96, Collection 97, Car detail 95, About 98, with Accessibility/Best Practices/SEO 100 on all four; mobile Performance — Home 62, Collection 63, Car detail 59, About 81, other categories 100.** The home hero LCP image is preloaded from the first featured car's cover (matching what the hero renders), not the admin banner.

## Known limitations

- **Contact email:** `Info.rightcarbuy@gmail.com` (supplied by RCB Motors) is the single site-wide address in seed data, server defaults, `VITE_EMAIL` and the client fallback; it matches the live Admin → Settings value.
- **Single-instance assumptions:** login throttling and the reservation sweeper run in-process; run one server instance (PM2 `instances: 1`, one container). Scale-out would need a shared store/Redis.
- **Sell-lead photos** are served publicly by URL (unguessable filenames, but anyone with the link can view). Move to signed URLs or object storage if that becomes a concern.
- **Docker not exercised on the dev machine** (no Docker there): the `Dockerfile`/`docker-compose.yml` are validated statically (YAML parse, paths, migration commands); run `docker compose up -d --build` once on a Docker host to confirm the image build.
- The in-browser smoke test (`scripts/phase9-e2e.mjs`) covers API/security flows; UI flows (menu/filter/lightbox focus traps, wishlist/compare, enquiry submit, all-width overflow) were verified with headless Chrome during Phase 9 but that harness is not committed.

## Notes on the data model

- Stock IDs are allocated as the next free `RCB-####`; never reused.
- Public car endpoints expose only public fields; admin-only cost/buyer/history fields never leave the server on public routes.
- Lead statuses: Enquiries/Sell leads share `NEW → CONTACTED → TEST_DRIVE → NEGOTIATION → WON|LOST`; test drives and notify requests have their own small status sets, all normalised to one DTO in the admin inbox.
