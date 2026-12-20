# PROJECT: RCB Motors — Curated Luxury Automobiles

RCB Motors is a premium pre-owned luxury car dealership website (customer site + admin panel).
Stack: React + Node.js. Goal: a stunning, fast, user-friendly site with proper stock management.
It must WORK, not just look good.

Everything below is the target specification. Existing code that contradicts it (legacy brand
strings, legacy stock IDs, Cormorant Garamond, the old gold token) is legacy and must be migrated.
Do not copy legacy values into new work.

## BRAND IDENTITY (single source of truth)

- Name: **RCB Motors**
- Tagline: **Curated Luxury Automobiles**
- Default document title: `RCB Motors — Curated Luxury Automobiles`
- Stock ID format: `RCB-0001`, `RCB-0002`, … zero-padded to four digits.
- Voice: quiet confidence, precise, understated. No hype, exclamation marks, fake urgency,
  fake viewer counts, fake reviews or invented awards.
- Contact details (phone, WhatsApp, email, addresses) must come from env/seed data. Never invent
  a domain, mailbox or phone number. If an old address still contains the legacy brand, keep it
  working until the real RCB Motors address is supplied and confirm the change in the report.

### Rename scope — legacy name → RCB Motors

Replace the legacy brand everywhere it is user-visible or documented. This includes:

- `client/index.html`: title, meta description, Open Graph/Twitter tags, theme colour, favicon.
- All page titles, meta descriptions, SEO defaults, JSON-LD and admin document titles.
- Navbar, footer, logo alt text, preloader, admin sidebar, admin login, 404 page.
- `shared/src/seo.ts` defaults and every page title/description.
- `server/prisma/seed.ts` and `server/prisma/seed/*`: showroom names, slugs, blog kicker/author,
  descriptions, testimonials, warranty text and every other seeded string.
- `docs/API.md`: document title, examples, seeded names/slugs, cookie name, stock IDs.
- `README.md`: create it if missing; title, tagline, setup, scripts, env table, screenshots.
- `package.json` / `package-lock.json`: package name/description.
- Technical identifiers that encode the brand: npm workspace scope, Docker container/database,
  JWT issuer/audience, logger service name, session cookie, localStorage keys. Rename them
  atomically and update docs/tests. If a rename invalidates live sessions or data, flag it in the
  report and obtain approval before applying it.
- `client/dist`, `server/dist`, `shared/dist` are generated: rebuild them; never hand-edit them.

Do not leave mixed branding. After implementation, a case-insensitive project search for the old
name must return only the migration notes and any external contact detail that is intentionally
still live.

## ANTI-HALLUCINATION RULES (apply in every phase)

1. Never invent library APIs. Before using any library, check its installed version's types/docs.
   Pin exact versions in package.json.
2. Single source of truth: the Prisma schema and `shared/` types/zod schemas. Never add a field,
   route or enum that is not in them; if you need one, update the schema, migrate, and say so.
3. API contract: maintain `docs/API.md` listing every endpoint (method, path, auth, request,
   response). The client may only call endpoints listed there.
4. After each phase: run `npm run build`, `npm run lint`, start both server and client, and test the
   phase features (curl for API, browser flow for UI). Fix all errors before stopping.
5. No TODOs, stubs, dead buttons, broken links, empty pages or lorem ipsum. Real content only.
   No fake social proof. Every navigation and footer link must resolve to a real page.
6. When done, give a short report: built, tested how, known issues. Then STOP and wait for the next
   phase.
7. Do not rewrite earlier phases unless fixing a bug; say what changed.
8. If something is ambiguous, pick the simplest option, state the assumption in the report, and
   continue.

## STACK (all free)

- Monorepo with npm workspaces: `/client`, `/server`, `/shared`.
- Client: React 18 + Vite + TypeScript, React Router, Tailwind CSS, shadcn/ui, lucide-react, Framer
  Motion, TanStack Query, react-hook-form + zod, react-helmet-async, sonner, recharts, Lenis smooth
  scroll (disabled under prefers-reduced-motion).
- Server: Node.js + Express + TypeScript, Prisma + PostgreSQL (docker-compose for local DB), zod
  validation, JWT (httpOnly + secure + sameSite cookie) with bcrypt, helmet, cors,
  express-rate-limit, multer + sharp (WebP + thumbnails) behind a storage helper so Cloudinary/S3
  can replace it later, pino logging.
- No paid services or API keys needed.

## BRAND ASSETS

Logo files live in `client/public/brand/` and are served from `/brand/...`:

- `logo-on-dark.png` — dark surfaces: navbar, footer, preloader, admin login.
- `logo-on-light.png` — light mode: navbar, footer and any light admin surface.

Rules:

- Preserve aspect ratio. Set an explicit height (navbar ~36–40px, footer ~44–48px) and `width:auto`
  to prevent layout shift. Use `alt="RCB Motors"`.
- Do not recolour, distort, crop the wordmark or add a second wordmark beside a logo lockup.
- Switch the asset with the active theme. There must be no flash of the wrong logo on load.
- The admin login is always dark and always uses `logo-on-dark.png`.
- Preloader (when present): full-screen `#0A0A0B`, centred `logo-on-dark.png`, short fade-out, no
  artificial delay, respects `prefers-reduced-motion`.
- Favicon source: the mark in `logo-on-dark.png`. Generate `favicon.ico` (16/32/48),
  `favicon-32x32.png`, `apple-touch-icon.png` (180) and a 512px PNG. Remove the old generic
  `/favicon.svg` reference and point `index.html` at the generated files. The mark must stay
  legible at 16px.

## DESIGN SYSTEM — BLACK + GOLD OVERRIDE

This section takes precedence over earlier design notes.

### Palette

Dark mode is the default and primary experience:

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `10 10 11` (`#0A0A0B`) | Page base |
| `--surface` | `17 17 19` (`#111113`) | Cards, panels, filter sidebar |
| `--surface-raised` | `24 24 27` (`#18181B`) | Menus, hover surfaces, popovers |
| `--fg` | `243 240 233` (`#F3F0E9`) | Primary text |
| `--muted` | `166 161 150` (`#A6A196`) | Secondary text |
| `--line` | `255 255 255` | Borders at 10% opacity |
| `--gold` | `212 169 60` (`#D4A93C`) | The single accent |

- `--gold` is the one accent and **must resolve to `#D4A93C`**. With the existing Tailwind token
  pattern, store it as the RGB triplet `212 169 60` and consume it as `rgb(var(--gold) / <alpha>)`.
- Borders: **1px `rgb(255 255 255 / 0.10)`** on cards, panels, inputs, dividers and the navbar.
  Tailwind: `border border-white/10` or `border-line/10` when `--line` is white.
- Hover borders may rise to gold/30. Focus rings are gold. Do not introduce blue, teal, purple or
  a second metallic accent.
- Cards use `#111113`, not the page base. No heavy gradients; subtle glass, soft shadow and faint
  grain only.
- Buttons: primary = solid gold with near-black text; secondary = 1px gold outline, transparent
  fill, gold text, gold/10 hover. Radius follows the existing button system (pill).
- Cards: radius 16–20px (`rounded-2xl`), `overflow-hidden`, 1px white/10 border.

### Typography

- Headings: **Playfair Display** (`font-serif`), weights 400–700, tight tracking, balanced text.
- Body/UI: **Inter** (`font-sans`), weights 300–600.
- Remove Cormorant Garamond from the font stack and the Google Fonts request.
- Fluid type with `clamp()`. The collection title “Current Stock” should feel editorial and large
  (roughly `clamp(2.5rem, 6vw, 5rem)`).
- Use tabular numerals for prices, mileage and counts. 8px spacing grid.

### Light mode

- Dark mode is the default; light mode remains a supported toggle (the light logo must be used).
- Light surfaces: ivory base, `#FFFFFF` cards, near-black text, same `#D4A93C` accent for fills and
  borders. Use a darker tone of the same gold for small text on white if needed to meet WCAG AA;
  never place small `#D4A93C` text on white.
- In light mode, borders become 1px `rgb(10 10 11 / 0.10)` so they remain visible.
- No flash of the wrong theme or logo on first paint.

### Accessibility and layout

- Mobile-first, tested at 360, 768, 1024, 1440, 1920px. No horizontal scroll.
- Semantic HTML, alt text, visible focus rings, keyboard navigation, AA contrast, and
  `prefers-reduced-motion` respected. Hover-only information must also be available on focus/tap.
- Primary navigation has 6 text links plus the Contact CTA (this overrides the old “max 6 nav
  items” rule).

## NAVIGATION AND ROUTES

Exact desktop order (uppercase labels, gold active state):

| Order | Label | Route |
| --- | --- | --- |
| 1 | HOME | `/` |
| 2 | OUR COLLECTION | `/collection` |
| 3 | SELL YOUR CAR | `/sell-your-car` |
| 4 | BESPOKE SOURCING | `/bespoke-sourcing` |
| 5 | OUR STANDARD | `/our-standard` |
| 6 | ABOUT | `/about` |
| CTA | CONTACT US | `/contact` |

- The CTA is an outlined gold button with a real **WhatsApp icon** (use an inline WhatsApp mark or
  an installed icon set that contains it; do not substitute a generic chat bubble). It links to
  the real `/contact` page; the contact page owns the WhatsApp action.
- Vehicle detail route: `/collection/:slug`.
- Every link must lead to a real, populated page. No `href="#"`, no dead `onClick`, no
  “coming soon” page behind a primary nav item, no primary nav link that only scrolls to a home
  section. Hash links may only supplement a real page, never replace one.
- Navbar: sticky, transparent over the hero then `#0A0A0B`/90 with blur and a white/10 bottom
  border on scroll. The full 6-link nav needs space: use the desktop layout at ≥1280px and the
  drawer below that. The mobile drawer contains all 6 links, the Contact CTA, phone and WhatsApp.
- Footer links must also use the real routes above (plus real showroom/contact links). Remove
  hash-only footer links.
- `/inventory` may remain as a permanent redirect to `/collection` for backwards compatibility.
  Update `PAGE_SEO_PATHS` and the API docs when the route list changes; do not leave SEO entries
  pointing at a non-existent page.

## PAGE SPECIFICATIONS

### Collection page — `/collection`

**Top banner**

- Gold uppercase label: `OUR COLLECTION`
- Serif headline: `Current Stock`
- Subtitle: `A curated selection of pre-owned luxury automobiles`
- Dark editorial banner below the navbar; no stock count in the banner (the toolbar owns it).

**Layout**

- Desktop: left sidebar ~280–300px + fluid results area, 40–48px gap.
- The sidebar is sticky below the navbar, scrolls independently when taller than the viewport,
  and becomes a full-screen left drawer below 1024px with a visible “Filters” trigger.
- Results grid: **3 columns at ≥1280px**, 2 columns at 768–1279px, 1 column below. 24px gap.
- Three-column grid, 1px white/10 card borders, `#111113` cards.

**Sidebar — heading `Filter by`**

Order: search, then accordions **Brand, Body Type, Fuel Type, Transmission, Year, Price Range,
KM**. Use accessible accordion buttons (`aria-expanded`, `aria-controls`) that work by keyboard.

- Search placeholder exactly: `Search by Brand, Model or Keyword`
  Search `make`, `model`, `variant`, `title` and `stockId`. Submit on Enter and on a search button;
  do not fire a request on every keystroke without debounce.
- Brand: checkbox list built from the makes actually present in stock, with counts. Do not hardcode
  a brand list.
- Body Type: checkbox list from the shared body-type enum/labels.
- Fuel Type: checkbox list from the shared fuel-type enum/labels.
- Transmission: checkbox list (Automatic, Manual) from the shared enum/labels.
- Year: minimum and maximum year inputs/selects (e.g. 1990 → current year).
- Price Range: minimum and maximum rupee inputs; display grouped Indian values. Validate min ≤ max.
- KM: single maximum slider from `0` to `1,00,000+ km`, step 5,000. Show the current value
  (`35,000 km`, and `1,00,000+ km` at the maximum). At maximum, omit the upper bound so vehicles
  above 1,00,000 km are included.
- Primary button: solid gold `APPLY FILTERS` (full width). Secondary text button: `CLEAR ALL`.
  Clear resets search, every facet, sort may remain, and refetches.
- Filter state must be shareable and survive refresh/back: keep applied filters in URL query
  parameters. Use pending state until APPLY FILTERS commits. Show the active-filter count on the
  mobile Filters trigger.
- If a facet needs multi-select or KM bounds that `carListQuerySchema` does not yet support, extend
  the shared schema and `docs/API.md` first; do not send invented query parameters. The current
  schema supports one `make` and no KM bounds, so this contract gap must be resolved before wiring
  those controls.

**Toolbar**

- Left: `N Vehicles in Stock` (exact wording; `1 Vehicle in Stock` for one; count is the total
  filtered result set, not the current page).
- Right: label `Sort By:` and a select whose default is `Newest First`. Additional options may
  include `Price: Low to High`, `Price: High to Low`, `Year: Newest First`, `Kilometres: Low to
  High`; map each to a real shared sort field. Sort changes apply immediately.
- Grid/list toggle with accessible labels and `aria-pressed`, preserving the current view in the
  URL. List view shows horizontal cards (image left, details right) and must stack cleanly on
  mobile.
- Mobile: Filters button + sort + count in a compact toolbar.

**States**

- Loading: skeleton cards matching the grid, not a spinner-only page.
- Empty: clear message and a `CLEAR ALL` action; never a blank page.
- Error: human-readable message and a retry action.
- Pagination/load-more: use real server pagination (existing max page size 100); keep filters in
  the URL and reset to page 1 when filters/sort change.
- Public listing must not expose `DRAFT` cars or any admin-only fields. Public listing/detail
  endpoints are currently unimplemented; add them to `docs/API.md` and the shared contracts before
  the client calls them. Never call admin endpoints from the public site.

### Car card (grid and list)

- Whole card is one link to `/collection/:slug`; keyboard focus shows a gold ring. The arrow is
  decorative (`aria-hidden`), not a second link.
- Cover image: `CarImage` with `isCover` (or first image), consistent aspect ratio (4:3 or 16:10),
  `object-cover`, `loading="lazy"` below the first row, `decoding="async"`, meaningful alt text.
  Missing image uses a branded fallback, never a broken image.
- Gold badge, top-left: solid `#D4A93C` pill, near-black uppercase text, 10–11px, letter-spaced.
  Show **one** badge per card in this priority:
  1. `SOLD` — status `SOLD`
  2. `RESERVED` — status `RESERVED`
  3. `NEW ARRIVAL` — added to stock within the last 14 days (`createdAt`)
  4. `LOW KMS` — strictly under 10,000 km (`kmsDriven < 10000`; 10,000 exactly does not qualify)
- Title: the auto-generated `{year} {make} {model} {variant}` title, clamped to two lines.
- Meta line exactly in this shape: `2022 | 35,000 kms | Diesel` — year of manufacture, Indian-grouped
  kilometres with the label `kms`, then the fuel label in title case.
- Price: gold, full Indian format with no decimals: `₹42,75,000`. Never “42.75 Lakh” on a card.
- Gold arrow at the bottom-right (e.g. `ArrowUpRight`), inside a subtle circular hit area; it
  shifts slightly on hover.
- Card styling: `#111113`, 1px white/10 border, rounded-2xl, subtle shadow.
- Hover/focus: card lifts ~4px, border warms to gold/30, image zooms to ~1.05, arrow moves. Use
  200–300ms ease-out. Under `prefers-reduced-motion`, keep the colour/border change but remove
  transform and image zoom.
- `SOLD` and `RESERVED` cards remain navigable; the detail page reflects the status.

### Vehicle detail page — `/collection/:slug`

- Price block is prominent:
  - Headline: **`₹51.75 Lakh`** (large, gold).
  - Directly below: **`₹51,75,000`** (smaller, muted, tabular).
- Formatting rules share one integer source:
  - `>= 1 crore`: `₹1.59 Cr`
  - `>= 1 lakh`: `₹51.75 Lakh` (trim trailing zeros: `₹52 Lakh`)
  - `< 1 lakh`: show the full amount only
  - Full amount always uses Indian grouping (`en-IN`) and no paise/decimals: `₹51,75,000`.
  - Never show a rounded headline that disagrees with the full amount beneath it.
- Show stock ID (`RCB-0001`), status, key facts, gallery, inspection/spec sheet and real CTAs.
  `SOLD` replaces enquiry with a sold notice; `RESERVED` is clearly labelled.
- Use the cover image for OG metadata and a descriptive SEO title.

### Other public pages (must be real, not placeholders)

- **Home** — existing hero/featured/showroom direction, updated to the RCB Motors brand, black/gold
  system and real stock. Stats only if genuinely measured.
- **Sell Your Car** — real sell/trade-in page with the existing `SellLead` form, what happens next,
  required documents and honest timelines. No guaranteed-price claims.
- **Bespoke Sourcing** — real sourcing-request page describing the service and capturing a lead.
  Use the existing `Enquiry` contract until a dedicated lead type exists in the shared schema.
- **Our Standard** — inspection and preparation process drawn from the actual `INSPECTION_ITEMS`
  and workflow. Do not invent a point count, award or certification.
- **About** — real story, real team (only people who exist), real showrooms from the database.
- **Contact** — real phone, WhatsApp, email and showroom addresses from env/seed; map links;
  enquiry form; the navbar CTA lands here.

## CAR DATA MODEL (fields exactly as below)

Public: `stockId` (`RCB-0001` auto), slug, make, model, variant, title (auto:
`"{year} {make} {model} {variant}"`), yearOfManufacture, yearOfRegistration, ownerCount (1,2,3+;
display "1st owner"), fuelType (Petrol/Diesel/CNG/Electric/Hybrid) + bsNorm (e.g. BS6),
transmission, bodyType (SUV/Sedan/Hatchback/Luxury/Coupe/Convertible/MUV/Pickup/Sports), colour,
kmsDriven, registrationCode (e.g. "DD", "MH-12"), insuranceType (Comprehensive/Zero Dep/Third
Party), insuranceValidTill (date), servicePackage (text, e.g. "BSI till 2027"),
servicePackageValidTill, warrantyText, engineCc, powerBhp, seats, price, features[], customSpecs
(Json), description, inspection items (name + pass/fail), documents available, status
(AVAILABLE/RESERVED/SOLD/COMING_SOON/DRAFT), isFeatured, featuredOrder, showroomId, SEO fields
(seoTitle, seoDescription, ogImage).

Admin-only: purchaseDate, purchasePrice, floorPrice, expenses (list: label, amount, date),
soldPrice, soldDate, buyerName, buyerPhone, reservedUntil, tokenAmount, viewCount, price history,
status history, audit log.

Other models: User (role OWNER/MANAGER/STAFF), CarImage (order, isCover), Enquiry, SellLead,
TestDriveBooking, NotifyRequest, Banner, Showroom, Testimonial, Faq, BlogPost, SiteSetting,
PageSeo, AuditLog, FollowUp.

Indexes on slug, make, price, yearOfManufacture, status, isFeatured, createdAt.

Stock IDs: allocate the next free `RCB-####` from the highest existing `RCB-` ID; never reuse an
ID. Seed data starts at `RCB-0001`. If an existing database must be renumbered, do it atomically
and preserve uniqueness/references; confirm before touching production records.

## TITLES AND SEO

Use the RCB Motors name and the tagline consistently:

- Home: `RCB Motors — Curated Luxury Automobiles`
- Collection: `Current Stock | RCB Motors`
- Detail: `{year} {make} {model} {variant} for sale | RCB Motors`
- Sell: `Sell Your Car | RCB Motors`
- Bespoke: `Bespoke Sourcing | RCB Motors`
- Standard: `Our Standard | RCB Motors`
- About: `About RCB Motors — Curated Luxury Automobiles`
- Contact: `Contact RCB Motors`
- Admin: `RCB Motors Admin`

Descriptions must be real, unique per page, and free of the legacy brand. Update `PAGE_SEO_PATHS`
to the final routes and keep `docs/API.md` in sync.

## ENV (.env.example)

`DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`, `SERVER_PORT`, `OWNER_USERNAME`, `OWNER_PASSWORD`,
`PUBLIC_SITE_URL`, `PHONE`, `WHATSAPP_NUMBER`, `DEALERSHIP_NAME=RCB Motors`.

- Update `.env.example` comments/branding and the local `.env` dealership name.
- The WhatsApp CTA reads `WHATSAPP_NUMBER`; never hardcode it in components.
- Dev-only credentials must not contain the legacy brand; never commit production secrets.

## SECURITY

Server-side validation and sanitisation of all input; XSS/CSRF/SQL-injection protection; upload
validation (type, size, sharp re-encode); rate limiting on login and all public forms; role checks
on every admin route; admin-only fields never returned by public endpoints.

## DEFINITION OF DONE — BRAND/DESIGN MIGRATION

Before declaring this migration complete:

1. Search the repo (excluding `node_modules`, generated `dist`) for legacy brand strings, legacy
   `CB-####` stock IDs, `Cormorant`, the old gold value and the old tagline. Fix every real hit.
2. Rebuild all workspaces and confirm generated `dist` contains the new brand and `RCB-` IDs.
3. Run `npm run build`, `npm run lint`, typecheck, start server + client.
4. Visit every navbar/footer route: no 404, no placeholder, no dead button.
5. Test collection filters (search, every accordion, apply, clear, URL state), sort, grid/list,
   empty/loading/error, and count accuracy.
6. Test card badges at the 14-day and 10,000 km boundaries; test `SOLD`/`RESERVED` precedence.
7. Verify card price `₹42,75,000` and detail headline/full amount (`₹51.75 Lakh` over
   `₹51,75,000`) with Indian grouping.
8. Verify dark/light logo switching in navbar and footer, preloader, admin login and favicon.
9. Test 360, 768, 1024, 1440, 1920px; no horizontal scroll; keyboard and reduced-motion passes.
10. Confirm public APIs expose no admin-only fields and that every client call is documented in
    `docs/API.md`.

## ADD-ON RULES (founders, clients, about, reviews)
- Use ONLY the text given in the prompts. Copy it verbatim. Never invent testimonials, statistics, awards, addresses, dates, logos, photos or client names. If content is missing, leave the field empty and HIDE that block on the public site.
- Never download, fetch or redraw third-party logos or photos. Logos and photos are uploaded by the admin through the panel.
- No external review-widget scripts. Google reviews come only from the official Places API (optional, env keys) or are entered manually in admin.
- Use the project's existing DB layer for new tables/models and keep docs/API.md up to date. Admin-only fields never appear in public responses.
- After each prompt: run build + lint, start the app, test the feature, then reply in 5 lines max and stop.

## NAVIGATION (final)
HOME, OUR COLLECTION, SELL YOUR CAR, BESPOKE SOURCING, ABOUT (dropdown: About Us /about, Our Founders /our-founders, Our Clients /clients), and an outlined gold "CONTACT US" button with a WhatsApp icon. /our-standard redirects to /about#promise. /our-team redirects to /our-founders (legacy URL). Mobile drawer shows the same items expanded. Footer lists every page.
