# RCB Motors API

Base URL: `http://localhost:4000/api` in development (the Vite dev server proxies `/api`).

## Conventions

### Success responses

Every successful response is wrapped in a `data` key:

```json
{
  "data": {
    "status": "ok"
  }
}
```

A list is always an array inside `data` (never an object with a `cars` key):

```json
{
  "data": [ ... ]
}
```

### Error responses

All errors use the HTTP status code plus this body:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields need your attention.",
    "details": {
      "fieldErrors": { "phone": ["Enter a valid Indian mobile number"] }
    }
  }
}
```

`details` is optional. Common codes:

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | Zod validation failed (details has `fieldErrors`) |
| `BAD_REQUEST` | 400 | Malformed request or business-rule violation |
| `UNAUTHORIZED` | 401 | Missing, expired or invalid session |
| `FORBIDDEN` | 403 | Authenticated but not allowed |
| `NOT_FOUND` | 404 | Route or record does not exist |
| `CONFLICT` | 409 | Duplicate unique value |
| `PAYLOAD_TOO_LARGE` | 413 | Body or upload too large |
| `RATE_LIMITED` | 429 | Too many requests |
| `ACCOUNT_LOCKED` | 429 | Too many failed sign-ins; `details.retryAfterSeconds` says when to retry |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
| `SERVICE_UNAVAILABLE` | 503 | Database or dependency unavailable |

### Requests

- `Content-Type: application/json` for JSON bodies.
- JSON bodies are limited to **1 MB**.
- Authentication uses the httpOnly cookie **`rcb_session`**. Send `credentials: "include"` from the client. The cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, secure in production, and expires after **12 hours**.
- The cookie is a JWT. Do not copy it into local storage or read it from JavaScript.
- All public form endpoints are rate-limited. The API-wide limit is 300 requests / 15 minutes per IP.
- Login has an additional limit of **10 attempts / 15 minutes per IP**. Five failed attempts for the same username within 15 minutes lock that account for 15 minutes. A lockout is released by a successful owner password reset or a server restart (the throttle is held in memory).
- There is no CSRF token: the session cookie is `SameSite=Lax`, CORS allows only `CLIENT_URL`, and state-changing endpoints accept JSON only.

### Dates and prices

- Dates are ISO-8601 UTC strings (`2026-01-15T09:30:00.000Z`).
- Prices are **integer rupees** (no paise, no strings). Format them on the client as `₹51.75 Lakh` with the full `₹51,75,000` beneath.

---

## Roles

| Role | Access |
| --- | --- |
| `OWNER` | Everything, including user management and purchase/expense data. This is the only role: every panel account is a full admin. |

Every `/api/admin/*` route requires a signed-in, active admin account. Each admin router additionally applies `requireRole("OWNER")`. The live user record is loaded on every request, so deactivation takes effect immediately. Admins cannot deactivate their own account.

### Audit log

Every admin create/update/delete action writes an `AuditLog` row with:

- `userId` — the acting user (nullable if the account is later removed),
- `action` — e.g. `CREATE`, `UPDATE`, `RESET_PASSWORD`, `UPDATE_PASSWORD`,
- `entity` and `entityId` — e.g. `User` / `cm…`,
- `meta.before` and `meta.after` — small JSON-safe summaries without password hashes,
- `ip` and `createdAt`.

Audit data is written by the server; it is not exposed through an API endpoint yet.

---

## Authentication

### `POST /api/auth/login`

Public. Verifies credentials and sets the session cookie.

**Request**

```json
{
  "username": "owner",
  "password": "RCBMotors@2026"
}
```

Usernames are trimmed and lower-cased. Passwords are 8–72 characters when set; the login body accepts any non-empty password so wrong credentials always return a normal `401`.

**Response `200`**

```json
{
  "data": {
    "id": "cm...",
    "username": "owner",
    "name": "Showroom Owner",
    "role": "OWNER",
    "phone": "+91 95555 55632",
    "isActive": true,
    "createdAt": "2026-12-13T07:11:17.175Z",
    "updatedAt": "2026-12-13T07:11:17.175Z"
  }
}
```

**Errors**

- `401` `UNAUTHORIZED` — invalid credentials or inactive account.
- `422` `VALIDATION_ERROR` — malformed body.
- `429` `RATE_LIMITED` — IP limit exceeded.
- `429` `ACCOUNT_LOCKED` — account lockout; response includes `details.retryAfterSeconds` and a `Retry-After` header.

---

### `POST /api/auth/logout`

Public. Clears the session cookie. Returns `{ "data": { "success": true } }`.

---

### `GET /api/auth/me`

Public probe run on every page load. Returns the signed-in user in exactly the same shape as the login response, or `{ "data": null }` with **200** when there is no valid session (or the account is deactivated) — a signed-out visitor is the normal case, so this route deliberately does not answer `401`. All other authenticated routes still return `401` via the session guard.

---

### `POST /api/auth/change-password`

Requires a session. Changes the current user's password, records an audit entry and re-issues the session cookie. Rate-limited: 5 failed attempts per 15 minutes per client (`429 RATE_LIMITED` afterwards).

**Request**

```json
{
  "currentPassword": "RCBMotors@2026",
  "newPassword": "NewRCBMotors@2026"
}
```

**Response `200`**

```json
{ "data": { "success": true } }
```

**Errors**

- `400` `BAD_REQUEST` — current password is incorrect, or the new password matches the current one.
- `401` `UNAUTHORIZED` — no valid session.
- `422` `VALIDATION_ERROR` — password does not meet the 8–72 character rule.

---

## Admin — Users

All routes below are **owner-only** (`requireRole("OWNER")`). User objects never include the password hash.

### `GET /api/admin/users`

Returns all users, oldest first.

```json
{
  "data": [
    {
      "id": "cm...",
      "username": "owner",
      "name": "Showroom Owner",
      "role": "OWNER",
      "phone": "+91 95555 55632",
      "isActive": true,
      "createdAt": "2026-12-13T07:11:17.175Z",
      "updatedAt": "2026-12-13T07:11:17.175Z"
    }
  ]
}
```

### `POST /api/admin/users`

Creates an admin account. Every account created here is an `OWNER` with full panel access; there is no role field.

**Request**

```json
{
  "username": "priya.admin",
  "password": "AtLeast8Chars",
  "name": "Priya Sharma",
  "phone": "+91 90000 00001"
}
```

`phone` may be omitted, `null` or an empty string. Returns `201` with the created user.

**Errors**

- `409` `CONFLICT` — username already exists.
- `422` `VALIDATION_ERROR` — invalid username, password, name or phone.

### `GET /api/admin/users/:id`

Returns one user in the same shape as the list. `404` if missing.

### `PATCH /api/admin/users/:id`

Updates `name`, `phone` and/or `isActive`. At least one field is required. Send `"phone": null` to clear it.

```json
{
  "name": "Priya S. Sharma",
  "isActive": false
}
```

- Deactivating takes effect immediately: the user's existing cookie stops working on the next request.
- Admins cannot deactivate their own account.
- Returns the updated user.

### `POST /api/admin/users/:id/reset-password`

Sets a new password for another account, clears any sign-in lockout and records an audit entry.

```json
{ "newPassword": "AnotherSecure8" }
```

Returns `{ "data": { "success": true } }`. Accounts are deactivated rather than deleted; there is no `DELETE` endpoint.

---

## Admin — Cars (inventory)

Every route requires a signed-in admin (`OWNER`). Every admin account has full access to all routes, including commercial fields, history and deletion.

Commercial fields — `purchaseDate`, `purchasePrice`, `floorPrice`, `expenses`, `expensesTotal`, `soldPrice`, `soldDate`, `buyerName`, `buyerPhone`, `tokenAmount`, `profit` and `daysInStock` — are included in admin responses for every signed-in admin, together with `reservedUntil`, `viewCount`, `priceHistory` and `statusHistory`. These fields are never returned by public endpoints.

### `GET /api/admin/cars`

Paginated inventory with search, filters and sorting.

| Query | Type | Notes |
| --- | --- | --- |
| `q` | string | Matches title, stock ID, make, model, variant, registration code and slug (case-insensitive). |
| `status` | `DRAFT` \| `COMING_SOON` \| `AVAILABLE` \| `RESERVED` \| `SOLD` | Exact status. |
| `make` | string | Partial, case-insensitive. |
| `bodyType` | `SUV` \| `SEDAN` \| `HATCHBACK` \| `MUV` \| `COUPE` \| `CONVERTIBLE` \| `PICKUP` \| `LUXURY` \| `SPORTS` | |
| `fuelType` | `PETROL` \| `DIESEL` \| `CNG` \| `ELECTRIC` \| `HYBRID` | |
| `transmission` | `MANUAL` \| `AUTOMATIC` | |
| `featured` | `true` \| `false` | |
| `yearMin`, `yearMax` | integer | Manufacture year range. |
| `priceMin`, `priceMax` | integer rupees | List price range. |

Range pairs (`priceMin`/`priceMax`, `yearMin`/`yearMax`, `kmsMin`/`kmsMax`) are validated: a minimum greater than its maximum returns `422 VALIDATION_ERROR`.
| `sort` | `createdAt` \| `price` \| `yearOfManufacture` \| `kmsDriven` \| `title` \| `status` \| `featuredOrder` \| `updatedAt` | Default `createdAt`. |
| `order` | `asc` \| `desc` | Default `desc`. |
| `page` | integer ≥ 1 | Default `1`. |
| `pageSize` | 1–100 | Default `20`. |

**Response `200`**

```json
{
  "data": {
    "items": [
      {
        "id": "cm...",
        "stockId": "RCB-0001",
        "slug": "2024-bmw-x3-20d-m-sport",
        "title": "2024 BMW X3 20d M Sport",
        "yearOfManufacture": 2024,
        "yearOfRegistration": 2024,
        "kmsDriven": 12400,
        "price": 6175000,
        "status": "AVAILABLE",
        "isFeatured": true,
        "featuredOrder": 1,
        "reservedUntil": null,
        "images": [
          {
            "id": "cm...",
            "url": "/uploads/cars/2024-bmw-x3-20d-m-sport-...-webp",
            "thumbnailUrl": "/uploads/cars/2024-bmw-x3-20d-m-sport-...-thumb.webp",
            "alt": "2024 BMW X3 20d M Sport — photo 1",
            "order": 0,
            "isCover": true
          }
        ],
        "createdAt": "2026-12-13T07:30:00.000Z",
        "updatedAt": "2026-12-13T07:30:00.000Z",
        "daysInStock": 196,
        "expensesTotal": 0,
        "profit": null
      }
    ],
    "total": 18,
    "page": 1,
    "pageSize": 20,
    "totalPages": 1
  }
}
```

`daysInStock`, `expensesTotal` and `profit` appear only for `OWNER`. `profit` is `soldPrice − purchasePrice − expensesTotal`, or `null` until the car has both a purchase and sold price.

### `POST /api/admin/cars`

Creates a vehicle as `DRAFT` by default. The server allocates `stockId` (`RCB-0001`, `RCB-0002`, …), a unique slug from year/make/model/variant, and the display `title`. `seoTitle` and `seoDescription` are generated when omitted. The initial list price and status are written to the price and status histories. Records a `CREATE` audit entry.

Required fields:

```json
{
  "make": "BMW",
  "model": "X3",
  "variant": "20d M Sport",
  "yearOfManufacture": 2024,
  "ownerCount": 1,
  "fuelType": "DIESEL",
  "transmission": "AUTOMATIC",
  "bodyType": "SUV",
  "colour": "Phytonic Blue",
  "kmsDriven": 12400,
  "registrationCode": "DD",
  "insuranceType": "COMPREHENSIVE",
  "insuranceValidTill": "2027-03-18",
  "engineCc": 1998,
  "powerBhp": 190,
  "seats": 5,
  "price": 6175000,
  "showroomId": "cm..."
}
```

Optional fields: `yearOfRegistration` (defaults to the manufacture year), `bsNorm` (default `BS6`), `servicePackage`, `servicePackageValidTill`, `warrantyText`, the RCB Assurance verified flags `nonAccidental`, `nonFlooded`, `genuineKms`, `serviceHistory`, `cleanPaperwork` (booleans, default `false` — tick only what was verified for the car; the public page shows RCB Assurance only for ticked flags and hides the section when none are ticked), `features[]`, `customSpecs` (string map), `description`, `documents[]`, `status`, `isFeatured`, `featuredOrder`, `seoTitle`, `seoDescription`, `ogImage`, `inspectionItems[]` (`name`, `result` `PASS`/`FAIL`, `note`, `order`), `reservedUntil`, and the owner-only `purchaseDate`, `purchasePrice`, `floorPrice`, `soldPrice`, `soldDate`, `buyerName`, `buyerPhone`, `tokenAmount`, `expenses[]` (`label`, `amount`, `date`).

Dates accept `YYYY-MM-DD` or a full ISO timestamp. Returns `201` with the full record.

### `GET /api/admin/cars/:id`

Returns the full record including `showroom`, ordered `images`, `inspectionItems`, `priceHistory`, `statusHistory` and (admin only) `expenses` plus the calculated fields. `404` if missing.

### `PATCH /api/admin/cars/:id`

Partial update using the same field names. Changing the year/make/model/variant recalculates the title. Changing `price` appends to `priceHistory`; changing `status` appends to `statusHistory` and clears reservation or sale data as appropriate. Marking `SOLD` requires a `soldPrice` and `buyerName`. Returns the updated record and writes `UPDATE`, `UPDATE_PRICE` or `UPDATE_STATUS` to the audit log.

### `DELETE /api/admin/cars/:id`

Owner only. Deletes the car and its history (cascade). Uploaded image files are removed only when no other listing references the same URL. Returns `{ "data": { "success": true } }` and an audit entry.

### `POST /api/admin/cars/:id/duplicate`

Copies the vehicle, its images (URLs are reused), inspection points, expenses and owner cost data into a new `DRAFT` with a new `stockId` and slug. Returns `201`.

### `POST /api/admin/cars/:id/status`

```json
{
  "status": "RESERVED",
  "note": "Optional internal note",
  "reservedUntil": "2027-01-05T18:00:00.000Z",
  "tokenAmount": 100000
}
```

Used for simple transitions. `SOLD` requires `soldPrice` and `buyerName` (admin only). Moving out of `RESERVED` clears the hold; moving out of `SOLD` clears the sale data. Writes `UPDATE_STATUS`.

### `POST /api/admin/cars/:id/reserve`

```json
{
  "tokenAmount": 100000,
  "reservedUntil": "2027-01-05T18:00:00.000Z",
  "note": "Optional"
}
```

Sets `status: "RESERVED"`, `reservedUntil` and `tokenAmount`. A scheduler runs every 10 seconds and releases expired holds back to `AVAILABLE`, adding a status-history note and an `AUTO_RELEASE_RESERVATION` audit entry with no acting user. A sold car cannot be reserved. Writes `RESERVE`.

### `POST /api/admin/cars/:id/sold`

Owner only.

```json
{
  "soldPrice": 6000000,
  "soldDate": "2026-12-20",
  "buyerName": "Asha Verma",
  "buyerPhone": "+91 90000 00002",
  "note": "Optional"
}
```

Sets `SOLD`, clears any reservation, records the sale in status history and writes `SOLD`. The detail response then includes `profit`.

### `POST /api/admin/cars/:id/price`

```json
{ "price": 5995000, "note": "Year-end offer" }
```

Changes the list price, appends a price-history row and writes `UPDATE_PRICE`. Rejects a price equal to the current one.

### `POST /api/admin/cars/:id/featured`

```json
{ "isFeatured": true, "featuredOrder": 2 }
```

Toggles the homepage feature flag. When enabling without an order, the next free order is assigned. Disabling clears the order. Writes `UPDATE_FEATURED`.

### `GET /api/admin/cars/:id/status-history`

Admin only. Returns every status change, newest first:

```json
{
  "data": [
    {
      "id": "cm...",
      "status": "AVAILABLE",
      "note": "Reservation expired; automatically released back to available stock",
      "createdAt": "2026-12-14T05:03:28.000Z"
    }
  ]
}
```

### `GET /api/admin/cars/:id/price-history`

Admin only. Returns every list price, newest first, in the same shape with `price` instead of `status`.

### `POST /api/admin/cars/bulk-status`

```json
{ "ids": ["cm...", "cm..."], "status": "COMING_SOON", "note": "Optional" }
```

Statuses allowed here: `AVAILABLE`, `RESERVED`, `COMING_SOON`, `DRAFT` (not `SOLD`). Clears reservation data when the target status is not `RESERVED`. Returns `{ "data": { "updated": 2 } }` and writes a `BULK_UPDATE_STATUS` audit entry.

### Images

`POST /api/admin/cars/:id/images` — `multipart/form-data` with one or more `images` fields. Accepts JPG, PNG or WebP up to **5 MB each** (max 20 per request). Every file is re-encoded to WebP (max 1600 px) with a 640 px thumbnail; the first image becomes the cover when the car has none. Returns `201` with the updated record and writes `UPLOAD_IMAGES`.

`PATCH /api/admin/cars/:id/images/reorder` — `{ "imageIds": ["cm...", "cm..."] }` must contain every image exactly once. The array order becomes the display order. Writes `REORDER_IMAGES`.

`PATCH /api/admin/cars/:id/images/:imageId/cover` — makes that image the cover and moves it first. Writes `SET_COVER_IMAGE`.

`DELETE /api/admin/cars/:id/images/:imageId` — removes the image; if it was the cover, the next image is promoted. Files are deleted from disk only when no other car references the URL. Writes `DELETE_IMAGE`.

---

## Endpoints

### `GET /api/health`

Public. Liveness + database readiness. Excluded from rate limiting and request logging.

**Response `200`**

```json
{
  "data": {
    "status": "ok",
    "database": "up",
    "uptimeSeconds": 42,
    "timestamp": "2026-12-13T08:00:00.000Z",
    "version": "1.0.0"
  }
}
```

**Response `503`** — database unreachable (`SERVICE_UNAVAILABLE`).

---

### `GET /api/showrooms`

Public. Active showrooms, oldest first.

**Response `200`**

```json
{
  "data": [
    {
      "id": "cm...",
      "name": "RCB Motors — Andheri West",
      "slug": "rcb-motors-andheri-west",
      "addressLine1": "Lotus Business Park, Veera Desai Industrial Estate",
      "addressLine2": "Andheri West",
      "city": "Mumbai",
      "state": "Maharashtra",
      "pincode": "400053",
      "phone": "+91 95555 55632",
      "email": "Info.rightcarbuy@gmail.com",
      "mapUrl": "https://www.google.com/maps/search/?api=1&query=Lotus+Business+Park+Veera+Desai+Industrial+Estate+Andheri+West+Mumbai+400053",
      "openingHours": "Mon–Sat, 10:00–19:00 · Sun by appointment",
      "isActive": true,
      "createdAt": "2026-12-13T07:30:00.000Z",
      "updatedAt": "2026-12-13T07:30:00.000Z"
    }
  ]
}
```

---

## Public — Cars

Public endpoints never return admin-only fields (purchase price, expenses, buyer details, view count, histories) and never return `DRAFT` cars.

### `GET /api/cars`

Public. Filterable, sortable, paginated public collection. `SOLD` cars are included only when the `showSoldCars` site setting is on; `RESERVED` and `COMING_SOON` cars are included.

**Query** (all optional, validated by `carListQuerySchema` in `shared/src/car.ts`)

| Param | Notes |
| --- | --- |
| `q` | Search `make`, `model`, `variant`, `title`, `stockId` (`RCB-0001`) |
| `makes`, `models`, `colours`, `bodyTypes`, `fuelTypes`, `transmissions` | Comma-separated multi-select lists |
| `ownerCounts` | Comma-separated owner counts; `3` means three-or-more owners |
| `ids` | Comma-separated public car ids (client-side wishlist lookups; max 100) |
| `make`, `model`, `colour`, `ownerCount`, `bodyType`, `fuelType`, `transmission`, `status` | Single-value equivalents. An explicit `status` only narrows the public set (`DRAFT` never matches; `SOLD` only when `showSoldCars` is on) |
| `featured` | `true` \| `false` |
| `yearMin`, `yearMax`, `priceMin`, `priceMax`, `kmsMin`, `kmsMax` | Inclusive integer bounds (rupees / km) |
| `sort` | `createdAt` (default), `price`, `yearOfManufacture`, `kmsDriven`, `title`, `status`, `featuredOrder`, `updatedAt` |
| `order` | `asc` \| `desc` (default `desc`) |
| `page`, `pageSize` | `pageSize` max 100 |

**Ordering** — the default (`sort=createdAt&order=desc`) groups cars by status (Available, Coming Soon, Reserved, Sold, then newest first). Explicit sorts are primary, with status and `createdAt` as deterministic tie-breakers.

**Response `200`** — `{ "data": { "items": [...], "total": 42, "page": 1, "pageSize": 20, "totalPages": 3, "makes": [{ "make": "BMW", "count": 9 }] } }`. `total` is the full filtered count, not the page size. Each item is a `CarPublicListItem` (public fields + `images`, `status`, `createdAt`, and a derived `previousPrice`/`hasPriceDropped` pair: `previousPrice` is the most recent distinct earlier list price only when it was higher than the current price, otherwise `null` — the price history itself is never returned).

Budget and EMI searches are client-side: the visitor's total budget, or a monthly EMI plus down payment, tenure and rate converted with the standard amortisation formula, becomes a `priceMax` ceiling on this endpoint. No extra server parameters exist for them.

---

### `GET /api/cars/filters`

Public. Live facet counts and ranges over the public set (`CarFilters`), for building the collection filters without hardcoding brands, models or ranges. Never returns `DRAFT` cars; `SOLD` cars count only when `showSoldCars` is on.

**Query** (optional, validated by `carFiltersQuerySchema`)

| Param | Notes |
| --- | --- |
| `makes` | Comma-separated brands scoping every facet (dependent brand → model list) |
| `make` | Single-brand equivalent of `makes` |

**Response `200`**

```json
{
  "data": {
    "total": 20,
    "makes": [{ "make": "BMW", "count": 3 }],
    "models": [{ "make": "BMW", "model": "X3", "count": 1 }],
    "bodyTypes": [{ "bodyType": "SUV", "count": 7 }],
    "fuelTypes": [{ "fuelType": "DIESEL", "count": 9 }],
    "transmissions": [{ "transmission": "AUTOMATIC", "count": 15 }],
    "colours": [{ "colour": "Santorini Black", "count": 2 }],
    "ownerCounts": [{ "ownerCount": 1, "count": 14 }],
    "priceMin": 850000,
    "priceMax": 15000000,
    "yearMin": 2019,
    "yearMax": 2024,
    "kmsMin": 3200,
    "kmsMax": 98000
  }
}
```

Range fields are `null` when no public car matches the scope.

---

### `GET /api/cars/archive/sold`

Public. The sold-cars archive (`/sold-cars` page): always returns `SOLD` cars regardless of the `showSoldCars` collection setting, newest sale first (`soldDate` descending, then `updatedAt`). Same response shape as `GET /api/cars` (`CarPublicListResponse`); admin-only sale fields (`soldPrice`, buyer details) are never returned. Query parameters are validated by `carListQuerySchema`; only `q`, `page` and `pageSize` affect the result — status/facet parameters are ignored because the archive is SOLD-only by definition.

---

### `GET /api/cars/:slug`

Public. Full public detail for one vehicle (`CarPublicDetail`, including `seoTitle`, `seoDescription`, `ogImage`, inspection items, features, documents, the RCB Assurance verified flags `nonAccidental`, `nonFlooded`, `genuineKms`, `serviceHistory`, `cleanPaperwork`, and the derived `previousPrice`/`hasPriceDropped` pair described under `GET /api/cars`). Does not change `viewCount` — the detail page records a view through the endpoint below, once per browser session. `404` when missing or `DRAFT`.

### `POST /api/cars/:slug/view`

Public. Records one vehicle view by incrementing the admin-only `viewCount`. The public detail page calls this once per browser session (guarded with `sessionStorage`); the count itself is never returned by public endpoints and is visible only in admin (dashboard “Most viewed”).

**Response `200`** — `{ "data": { "success": true } }`. `404` when the slug is missing or the car is `DRAFT`.

---

## Production site serving (non-API routes)

When the client build exists (`client/dist/index.html`), the Express server also serves the built client. These routes are not under `/api`:

| Route | Behaviour |
| --- | --- |
| `GET /collection/:slug`, `GET /cars/:slug` | Serves `index.html` with the vehicle's `<title>`, meta description, Open Graph and Twitter tags (title, description, price via `product:price:amount`/`product:price:currency`, cover image) and a canonical link to `/collection/:slug` injected server-side, so WhatsApp/Google link previews work without running JavaScript. Unknown or `DRAFT` slugs return HTTP `404` with the same page shell (the client then renders its not-found state). |
| `GET /sitemap.xml` | Dynamically generated XML sitemap: every page in `PAGE_SEO_PATHS`, every public vehicle (`/collection/:slug`, sold cars only when the `showSoldCars` setting is on) and every published blog post (`/blog/:slug`), with `lastmod` from each record's `updatedAt`. |
| `GET /robots.txt` | Dynamically generated robots file allowing `/`, disallowing `/admin/` and `/api/`, with a `Sitemap:` line pointing at the sitemap URL. |
| `GET /*` (other page routes) | SPA fallback serving `index.html`; unknown page paths render the client's 404 page. Legacy `/our-team` is served the SPA shell and the client redirects it to `/our-founders` (the canonical path in `PAGE_SEO_PATHS`, sitemap and SEO defaults). `/clients` is a separate public page backed by `GET /api/clients`. |

Prices in injected previews are integer rupees; the canonical URL base is `PUBLIC_SITE_URL` in production (the request origin in development).

## Public — Home, settings, content, SEO and leads

### `GET /api/home`

Public. Everything the home page renders in one payload (`PublicHome`): `settings` (`SiteSettings`), live `banners` (date-window filtered, admin-managed), `featured` cars (flagged, `featuredOrder` first, max 8), `latest` Available/Reserved cars (newest first, max 8), `comingSoon` cars (max 8) — all as `CarPublicListItem`s — plus live `categories` (body-type counts), `brands` (make counts), measured `stats` (`totalVehicles`, `available`, `reserved`, `comingSoon`, `sold`, `brands`, `showrooms`; `sold`/`totalVehicles` respect `showSoldCars`), published `testimonials`, active `showrooms` and published `faqs`.

### `GET /api/settings`

Public. The current `SiteSettings` (dealership contact/socials, `trustStats`, `showSoldCars`) — the same object embedded in `GET /api/content` and `GET /api/home`, for callers that only need contact details (navbar/footer call and WhatsApp actions).

### `GET /api/content`

Public. Everything the public pages render in one payload (`PublicContent`): `settings` (`SiteSettings`: dealership, trust stats, `showSoldCars`), active `showrooms` (ordered), live `banners` (date-window filtered), published `testimonials`, published `faqs`, published blog `posts` (list shape, newest first).

### `GET /api/content/blog/:slug`

Public. One published post (`PublicBlogPost`, including body `content` and SEO fields). `404` when missing or unpublished.

### `GET /api/seo/pages`

Public. Page SEO for every route in `PAGE_SEO_PATHS` (home, collection, compare, wishlist, finance, test drives, coming soon, sold archive, showrooms, FAQ, blog, privacy, terms and the core marketing pages), with database rows merged over `DEFAULT_PAGE_SEO` in `shared/src/seo.ts`: `[{ "path": "/", "title": "...", "description": "...", "ogImage": null }]`.

### `POST /api/leads/enquiries`

Public, rate-limited (12 / 10 min / IP). Body (`enquiryCreateSchema`): `carId?` (must resolve to a non-`DRAFT` car), `name`, `phone` (Indian mobile), `email?`, `message` (10–1500 chars), `source?` (`CAR_DETAIL`, `CONTACT_PAGE`, `HOME_HERO`, `FINANCE_PAGE`, …), `preferredContactTime?` (`Morning` \| `Afternoon` \| `Evening`; stored appended to the message as `Preferred contact time: …`), `website?` (honeypot — when present and non-empty the request is silently dropped with a `201` success response and nothing is stored). Creates an `Enquiry` with status `NEW`, `isRead: false`. Response `201` `{ "data": { "success": true } }`.

### `POST /api/leads/sell-requests`

Public, rate-limited. Two body shapes share one validation (`sellLeadCreateSchema`):

- **JSON** (`application/json`): `name`, `phone`, `email?`, `make`, `model`, `year`, `kmsDriven`, `ownerCount` (1–10, defaults to 1 when omitted), `expectedPrice?`, `city` (required), `message?`, `photos?` (up to 6 URLs previously returned by this endpoint's multipart uploads; paths must match `/uploads/sell-leads/…`).
- **Multipart** (`multipart/form-data`, used by the sell page): the same text fields (numbers sent as strings and coerced) plus up to 6 photo files in the `photos` field. Each photo must be JPG/PNG/WebP ≤ 5 MB and is re-encoded to WebP via sharp before the lead is stored; anything else is rejected and no partial uploads are kept.

Text is validated before any photo is processed. Response `201` `{ "data": { "success": true } }`.

### `POST /api/leads/test-drives`

Public, rate-limited. Body (`testDriveCreateSchema`): `carId` (required, non-`DRAFT`), `name`, `phone`, `email?`, `preferredDate` (`YYYY-MM-DD`), `preferredTime` (`HH:MM`), `visitType?` (`SHOWROOM` \| `HOME`, defaults to `SHOWROOM`), `showroomId?` (required when `visitType` is `SHOWROOM`; must resolve to an active showroom — enforced by the schema refine and again server-side), `notes?`. Response `201`.

### `POST /api/leads/notify-requests`

Public, rate-limited. Body (`notifyCreateSchema`): `carId?`, `name`, `email` (required), `phone?`, `message?`. Response `201`.

---

## Public — Founders, clients, reviews and about

Read-only. Only active/visible records are returned; admin-only fields (for example `active`, `visible` and `googleReviewId`) are never included.

### `GET /api/founders`

Public. Active founders in display order (`position` ascending): `[{ id, name, role, tagline, headline, bio[], stats[{ value, label }], quote, quoteAttribution, photoUrl (nullable), position }]`. Empty text fields and a missing photo are returned as `""`/`null` and hidden by the client.

### `GET /api/clients`

Public. Active clients only, in display order: `[{ id, name, logoUrl (nullable), position }]`. Seeded clients are active with a typographic wordmark image under `/logos/clients/<slug>.webp` (neutral name plate, not an official brand logo). An admin can replace any logo with an uploaded image, hide a client (active `false`) or reorder the list in Admin → Clients; hidden clients are omitted here.

### `GET /api/reviews`

Public. Visible reviews in display order: `[{ id, authorName, rating (1–5), text, reviewDate, source ("GOOGLE" | "MANUAL"), position }]`. Returns `[]` when the `showReviews` setting is off. Aggregate Google rating/count and links come from `SiteSettings` (`GET /api/settings`).

### `GET /api/about`

Public. Site content (`SiteContent`): `{ "about": { heroTitle, heroIntro, heroImageUrl, promiseTitle, promiseClosing, promises[{ title, description }], storyParagraphs[], storyBelief, principles[{ title, description }], stats[{ value, label }] }, "clients": { eyebrow, headline, intro, statValue, statLabel } }`. Empty strings/arrays (for example about `stats`, or the clients stat) mean the block is hidden on the public site.

---

## Admin — Founders, clients, reviews and site content

Reads and writes: signed-in admins only (every admin account is an `OWNER` with full access, including review `DELETE` and Google sync). All bodies are validated by the schemas in `shared/src/profile.ts`; updates are partial (at least one field). The client only calls the endpoints listed here.

### Founders — `GET|POST /api/admin/founders`, `PATCH|DELETE /api/admin/founders/:id`, `PATCH /api/admin/founders/reorder`

`FounderAdmin` rows (public fields + `active`, `createdAt`, `updatedAt`). Create body (`founderInputSchema`): `name`, `role` required; `tagline`, `headline`, `bio[]`, `stats[{ value, label }]`, `quote`, `quoteAttribution`, `photoUrl` (nullable; upload via `POST /api/admin/content/upload`), `position`, `active`. Reorder body: `{ "ids": ["...", "..."] }` — every id exactly once; array order becomes `position` 0, 1, 2….

### Clients — `GET|POST /api/admin/clients`, `PATCH|DELETE /api/admin/clients/:id`, `PATCH /api/admin/clients/reorder`, `POST /api/admin/clients/logo-upload`

`ClientAdmin` rows (public fields + `active`, timestamps). Create body (`clientInputSchema`): `name` required, `logoUrl` (nullable), `position`, `active` (default `false`). `POST /api/admin/clients/logo-upload` (admin only) accepts `multipart/form-data` field `image` (single file, PNG/JPG/WebP/SVG up to **2 MB**); SVG is rasterised to WebP by sharp server-side (never stored as SVG) and every file is re-encoded to WebP. Response `201` `{ "data": { "url": "/uploads/logos/...", "width": 800, "height": 200 } }`.

### Reviews — `GET|POST /api/admin/reviews`, `PATCH|DELETE /api/admin/reviews/:id` (admin only), `PATCH /api/admin/reviews/reorder`

`ReviewAdmin` rows (public fields + `googleReviewId` (nullable), `visible`, timestamps). Manual create/update body (`reviewInputSchema`): `authorName`, `rating` (1–5), `text`, `reviewDate` (free text such as `"2 months ago"`), `visible`, `position`. `source` is set by the server (`MANUAL` here, `GOOGLE` for synced reviews) and cannot be sent. The show/hide toggle and Google link/rating settings are the `SiteSettings` keys in `PATCH /api/admin/settings` above.

### Google sync — `POST /api/admin/reviews/sync-google` (admin only)

Optional. Requires server env `GOOGLE_PLACES_API_KEY` and `GOOGLE_PLACE_ID`; without them returns `503 SERVICE_UNAVAILABLE` with a message naming both keys. Calls the official Places API (New) Place Details endpoint `GET https://places.googleapis.com/v1/places/{GOOGLE_PLACE_ID}` with headers `X-Goog-Api-Key` and `X-Goog-FieldMask: rating,userRatingCount,reviews` (per Google's current Place Details documentation; no key in the URL). Reviews are upserted by `googleReviewId` (the review resource `name`), `googleRating`/`googleReviewCount` settings are updated from `rating`/`userRatingCount`, and the result is cached for 24 hours (repeat calls within 24 hours return `cached: true` without calling Google). Google returns only a few reviews (up to five). Upstream failures return `502 BAD_GATEWAY` with Google's message when available.

**Response `200`** (`googleSyncResponseSchema`): `{ "data": { "synced": 5, "cached": false, "rating": 4.8, "userRatingCount": 132, "googleReviewCount": 132, "lastSyncedAt": "2026-12-15T10:00:00.000Z" } }`.

### Site content — `GET|PATCH /api/admin/site-content`

`GET` returns `SiteContent` (`{ about, clients }`, shapes under `GET /api/about`). `PATCH` (admin only) takes any of `{ "about": { …partial AboutContent… } }` and/or `{ "clients": { …partial ClientsContent… } }` (`siteContentUpdateSchema`); provided sections are merged over the stored ones and the full `SiteContent` is returned. The about hero image uploads via `POST /api/admin/content/upload`.

---

## Admin — Leads

All admin routes require a session (`401` otherwise). All routes: signed-in admins only (every admin is an `OWNER` with full access).

Lead pipeline (Enquiries & Sell leads): `NEW → CONTACTED → TEST_DRIVE → NEGOTIATION → WON | LOST`. Test drives: `PENDING | CONFIRMED | COMPLETED | CANCELLED`. Notify requests: `PENDING | NOTIFIED`. Every lead carries `isRead`, `adminNotes` and `followUpAt`, normalised into one `LeadItem` DTO (`shared/src/leads.ts`): `id, type, name, phone, email, message, source, status, car {id, stockId, title, slug} | null, sellCar | null, preferredDate, preferredTime, visitType, showroomName, isRead, adminNotes, followUpAt, createdAt, updatedAt`. `sellCar` is `{ make, model, year, kmsDriven, ownerCount, expectedPrice, city, photos[] }` for SELL leads (`ownerCount`/`city` nullable on rows predating Phase 7; `photos` empty when none were uploaded). `visitType`/`showroomName` are set only on TEST_DRIVE rows (`showroomName` is the booked showroom's name, `null` for home visits).

### `GET /api/admin/leads/summary`

**Response `200`** — `{ "data": { "unread": { "ENQUIRY": 0, "SELL": 0, "TEST_DRIVE": 0, "NOTIFY": 0, "total": 0 }, "followUpsDue": 0 } }`. Powers the sidebar unread badge.

### `GET /api/admin/leads/follow-ups/due`

Returns a `LeadListResponse` (`{ items, total, page, pageSize, totalPages }`) of leads whose `followUpAt` is today or overdue and whose status is not terminal (`WON`/`LOST`/`COMPLETED`/`CANCELLED`/`NOTIFIED`).

### `GET /api/admin/leads/enquiries` · `GET /api/admin/leads/sell-requests` · `GET /api/admin/leads/test-drives` · `GET /api/admin/leads/notify-requests`

Paginated lists (`LeadListResponse`). Query (`leadListQuerySchema`): `q` (name/phone/email/message), `status`, `source`, `due` (`today|overdue|upcoming|any`), `page`, `pageSize` (max 500), `sort` (`createdAt|followUpAt|name`), `order`.

### `PATCH /api/admin/leads/enquiries/:id` (+ `sell-requests`, `test-drives`, `notify-requests`)

Body (`leadUpdateSchema`, at least one field): `status` (validated against the type's status set), `adminNotes` (empty string clears to `null`), `followUpAt` (`YYYY-MM-DD` or ISO datetime; empty/`null` clears), `isRead`. Returns the updated `LeadItem`. Invalid status for the type → `400`.

### `DELETE /api/admin/leads/enquiries/:id` (+ other three)

admin only. Returns `{ "data": { "success": true } }`.

CSV export is generated client-side from these list endpoints (see `client/src/features/leads/api.ts`).

---

## Admin — Dashboard

### `GET /api/admin/dashboard`

Requires a session (signed-in admin). Returns stock counts, lead flow, recent enquiries and `profitThisMonth`.

**Response `200`** (`dashboardSchema` in `shared/src/dashboard.ts`):

```json
{
  "data": {
    "counts": { "totalCars": 20, "available": 12, "reserved": 2, "sold": 3, "comingSoon": 3, "newEnquiriesToday": 0, "newEnquiriesWeek": 2, "followUpsDue": 1 },
    "inventoryValue": 85000000,
    "profitThisMonth": 450000,
    "ageing": {
      "buckets": [
        { "label": "0–30 days", "minDays": 0, "maxDays": 30, "count": 8, "value": 32000000 },
        { "label": "31–60 days", "minDays": 31, "maxDays": 60, "count": 5, "value": 21000000 },
        { "label": "61–90 days", "minDays": 61, "maxDays": 90, "count": 4, "value": 18000000 },
        { "label": "90+ days", "minDays": 91, "maxDays": null, "count": 3, "value": 14000000 }
      ],
      "oldest": [{ "id": "...", "stockId": "RCB-0004", "title": "...", "slug": "...", "status": "AVAILABLE", "price": 4250000, "daysInStock": 112, "listedAt": "..." }]
    },
    "alerts": {
      "insuranceExpiring": [{ "id": "...", "stockId": "RCB-0001", "title": "...", "slug": "...", "date": "...", "daysRemaining": 12, "price": 0 }],
      "reservationsExpiring": [{ "id": "...", "stockId": "...", "title": "...", "slug": "...", "date": "...", "daysRemaining": 2, "price": 0 }]
    },
    "enquiriesOverTime": [{ "date": "2026-12-14", "count": 3 }],
    "mostEnquired": [{ "id": "...", "stockId": "RCB-0001", "title": "...", "slug": "...", "count": 5 }],
    "mostViewed": [{ "id": "...", "stockId": "RCB-0002", "title": "...", "slug": "...", "count": 120 }]
  }
}
```

Ageing is measured from `createdAt` over non-`DRAFT`, non-`SOLD` stock. Insurance alerts: `insuranceValidTill` within 30 days. Reservation alerts: `reservedUntil` within 3 days.

---

## Admin — Content

Reads and writes: signed-in admins only. All bodies validated by the schemas in `shared/src/content.ts`; updates are partial (at least one field).

### `POST /api/admin/content/upload`

Admin only. `multipart/form-data`, field `image` (single file). Re-encodes to WebP via sharp. Response `201` `{ "data": { "url": "/uploads/content/...", "width": 1600, "height": 900 } }` (`contentUploadResponseSchema`).

### Showrooms — `GET|POST /api/admin/content/showrooms`, `PATCH|DELETE /api/admin/content/showrooms/:id`, `PATCH /api/admin/content/showrooms/reorder`

`ShowroomAdmin` rows (public fields + `order`). Reorder body: `{ "ids": ["...", "..."] }` — every id exactly once; array order becomes display order. Showroom `mapUrl` is an embed URL rendered on the contact page.

### Banners — `GET|POST /api/admin/content/banners`, `PATCH|DELETE /api/admin/content/banners/:id`

`BannerAdmin`; `placement` ∈ `HOME_HERO | HOME_SECONDARY | FINANCE | ABOUT_HERO` (the first live banner per placement — lowest `order`, then most recently updated — is the one each page renders; ABOUT_HERO is the About page hero backdrop, with the About content `heroImageUrl` only as fallback when no ABOUT_HERO banner is live; returned in `GET /api/content` banners); optional `startsAt`/`endsAt` window (public list filters by it; a date-only `endsAt` is live through the end of that day).

### Testimonials — `GET|POST /api/admin/content/testimonials`, `PATCH|DELETE /api/admin/content/testimonials/:id`

`TestimonialAdmin`; `rating` 1–5; `isPublished` controls public visibility.

### FAQs — `GET|POST /api/admin/content/faqs`, `PATCH|DELETE /api/admin/content/faqs/:id`

`FaqAdmin`; grouped by `category` on the public site.

### Blog — `GET|POST /api/admin/content/blog`, `PATCH|DELETE /api/admin/content/blog/:id`

`BlogPostAdmin`; slug auto-generated from title when omitted; `isPublished` + `publishedAt` control the public list/detail.

---

## Admin — Settings

### `GET /api/admin/settings`

Signed-in admins only. Returns `SiteSettings` (`shared/src/content.ts`): `dealership { name, logoUrl, phone, whatsapp, email, address, openingHours, socials { instagram, facebook, youtube, linkedin, x } }`, `trustStats [{ label, value, suffix }]` (max 8 — publish only measured numbers), `showSoldCars` (boolean), `googleReviewsUrl` and `googleWriteReviewUrl` (strings, `""` by default), `googleRating` (number 0–5 or `null`), `googleReviewCount` (integer or `null`) and `showReviews` (boolean, `true` by default; when `false` the public reviews endpoint returns an empty list and the reviews block is hidden).

### `PATCH /api/admin/settings`

admin only. Partial body (`siteSettingsUpdateSchema`): any of `dealership` (partial), `trustStats`, `showSoldCars`, `googleReviewsUrl`, `googleWriteReviewUrl`, `googleRating`, `googleReviewCount`, `showReviews`. Returns the full updated `SiteSettings`. Writes `UPDATE_SETTINGS` audit entry.

---

## Admin — SEO

Reads and writes: signed-in admins only.

### `GET /api/admin/seo/pages`

All public paths (`PAGE_SEO_PATHS`) merged over defaults. Rows materialised in the database have real ids; defaults not yet saved appear with id `default:<path>` (e.g. `default:/collection`). Shape: `PageSeoAdmin[]` (`id, path, title, description, ogImage, updatedAt`).

### `POST /api/admin/seo/pages`

Materialises a defaults row so it can be patched. Body: `{ "path": "/collection" }`. Returns `201` `PageSeoAdmin`. `400` for an unknown path.

### `PATCH /api/admin/seo/pages/:id`

Body (`pageSeoUpdateSchema`, at least one field): `title?`, `description?`, `ogImage?` (empty string clears to `null`).

### `GET /api/admin/seo/cars`

Per-vehicle SEO list (`CarSeoAdmin[]`: `id, stockId, title, slug, status, seoTitle, seoDescription, ogImage, coverImage, updatedAt`), with generated fallbacks applied. Optional `?q=` searches title/stockId.

### `PATCH /api/admin/seo/cars/:id`

Body (`carSeoUpdateSchema`, at least one field): `seoTitle?`, `seoDescription?`, `slug?` (lower-case hyphenated; uniqueness enforced), `ogImage?` (empty clears; public detail falls back to the cover image). Slug is edited here, not via the general car update.

---

This file is updated in the same commit that adds an endpoint. The client may only call endpoints listed here.
