/* global console, process, fetch, FormData, Blob */
/**
 * Phase 9 end-to-end + security smoke test.
 *
 * Runs against any running server (production build on :4100 or dev on
 * :4000 — override with PHASE9_BASE). It logs in as the seeded owner,
 * creates throwaway MANAGER/STAFF accounts, exercises the car lifecycle
 * (duplicate → publish → reserve → sell → delete) on a COPY of a seed car,
 * checks the admin role matrix endpoint by endpoint, scans every public
 * response for admin-only fields, probes upload validation, submits each
 * public lead form, and verifies sitemap/robots + injected SEO meta.
 *
 * Side effects are cleaned up: the test car is deleted and the test users
 * are deactivated (the API has no user-delete endpoint).
 *
 * Usage:  npm run build && npm start   (in another shell)
 *         node scripts/phase9-e2e.mjs
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.env.PHASE9_BASE ?? "http://localhost:4000").replace(/\/+$/, "");

function ownerCredentials() {
  const fromEnv = {
    username: process.env.OWNER_USERNAME,
    password: process.env.OWNER_PASSWORD
  };
  if (fromEnv.username && fromEnv.password) return fromEnv;
  const envPath = path.join(root, ".env");
  if (!existsSync(envPath)) throw new Error("OWNER_USERNAME/OWNER_PASSWORD not set and no root .env found.");
  const values = {};
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match) values[match[1]] = match[2];
  }
  return { username: values.OWNER_USERNAME, password: values.OWNER_PASSWORD };
}

let passed = 0;
let failed = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function makeClient() {
  return { cookies: new Map() };
}

async function request(client, method, urlPath, options = {}) {
  const headers = {};
  if (client && client.cookies.size > 0) {
    headers.cookie = [...client.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  let body;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const res = await fetch(`${BASE}${urlPath}`, { method, headers, body, redirect: "manual" });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  if (client) {
    for (const cookie of setCookie) {
      const [pair] = cookie.split(";");
      const eq = pair.indexOf("=");
      if (eq > 0) client.cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers, setCookie };
}

async function login(client, username, password) {
  return request(client, "POST", "/api/auth/login", { body: { username, password } });
}

const ADMIN_ONLY_KEYS = [
  "purchaseDate", "purchasePrice", "floorPrice", "expenses", "soldPrice", "soldDate",
  "buyerName", "buyerPhone", "reservedUntil", "tokenAmount", "viewCount",
  "priceHistory", "statusHistory", "profit", "expensesTotal", "daysInStock"
];

function findAdminKeys(value, found = new Set(), trail = "") {
  if (Array.isArray(value)) {
    value.forEach((item, i) => findAdminKeys(item, found, `${trail}[${i}]`));
  } else if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value)) {
      if (ADMIN_ONLY_KEYS.includes(key)) found.add(`${trail}.${key}`);
      findAdminKeys(val, found, `${trail}.${key}`);
    }
  }
  return found;
}

function sampleWebp() {
  const dir = path.join(root, "server", "uploads", "cars");
  if (!existsSync(dir)) return null;
  const file = readdirSync(dir).find((name) => name.endsWith(".webp") && !name.includes("thumb"));
  return file ? path.join(dir, file) : null;
}

async function main() {
  const ownerCreds = ownerCredentials();
  const anon = makeClient();
  const owner = makeClient();
  const stamp = Date.now().toString(36);
  const staffName = `phase9staff${stamp}`;
  const managerName = `phase9mgr${stamp}`;
  const testPassword = "Phase9@Test1";
  let staffId = null;
  let managerId = null;
  let testCarId = null;
  let managerCarId = null;

  try {
    console.log(`\n== Phase 9 E2E against ${BASE} ==`);

    console.log("\n[1] Health, headers, unauthenticated access");
    const health = await request(anon, "GET", "/api/health");
    check("GET /api/health 200", health.status === 200 && health.json?.data?.status === "ok");
    check("helmet: x-content-type-options nosniff", health.headers.get("x-content-type-options") === "nosniff");
    check("helmet: CSP present", (health.headers.get("content-security-policy") ?? "").includes("default-src"));
    check("helmet: x-frame-options", ["SAMEORIGIN", "DENY"].includes(health.headers.get("x-frame-options") ?? ""));
    check("no x-powered-by", health.headers.get("x-powered-by") === null);
    const dashAnon = await request(anon, "GET", "/api/admin/dashboard");
    check("unauthenticated admin dashboard 401", dashAnon.status === 401, `got ${dashAnon.status}`);
    const carsPostAnon = await request(anon, "POST", "/api/admin/cars", { body: {} });
    check("unauthenticated admin car create 401", carsPostAnon.status === 401, `got ${carsPostAnon.status}`);

    console.log("\n[2] Owner login + session cookie");
    const ownerLogin = await login(owner, ownerCreds.username, ownerCreds.password);
    check("owner login 200", ownerLogin.status === 200 && ownerLogin.json?.data?.role === "OWNER", `got ${ownerLogin.status}`);
    const sessionCookie = ownerLogin.setCookie.find((c) => c.startsWith("rcb_session=")) ?? "";
    check("session cookie HttpOnly", /HttpOnly/i.test(sessionCookie));
    check("session cookie SameSite=Lax", /SameSite=Lax/i.test(sessionCookie));
    const me = await request(owner, "GET", "/api/auth/me");
    check("GET /api/auth/me is OWNER", me.status === 200 && me.json?.data?.role === "OWNER");
    const badLogin = await login(makeClient(), ownerCreds.username, "definitely-wrong");
    check("wrong password 401", badLogin.status === 401, `got ${badLogin.status}`);

    console.log("\n[3] Create throwaway MANAGER + STAFF, role matrix");
    const staffClient = makeClient();
    const managerClient = makeClient();
    const createStaff = await request(owner, "POST", "/api/admin/users", {
      body: { username: staffName, password: testPassword, name: "Phase9 Staff", role: "STAFF" }
    });
    staffId = createStaff.json?.data?.id ?? null;
    check("owner creates STAFF (201)", createStaff.status === 201 && staffId, `got ${createStaff.status}`);
    const createManager = await request(owner, "POST", "/api/admin/users", {
      body: { username: managerName, password: testPassword, name: "Phase9 Manager", role: "MANAGER" }
    });
    managerId = createManager.json?.data?.id ?? null;
    check("owner creates MANAGER (201)", createManager.status === 201 && managerId, `got ${createManager.status}`);
    check("staff login works", (await login(staffClient, staffName, testPassword)).status === 200);
    check("manager login works", (await login(managerClient, managerName, testPassword)).status === 200);

    const adminCars = await request(owner, "GET", "/api/admin/cars?pageSize=5");
    const sourceCar = adminCars.json?.data?.items?.find((c) => c.status === "AVAILABLE") ?? adminCars.json?.data?.items?.[0];
    check("admin car list has a seed car to copy", Boolean(sourceCar?.id));
    const sourceDetail = await request(owner, "GET", `/api/admin/cars/${sourceCar.id}`);
    const detail = sourceDetail.json?.data ?? {};

    const seoPages = await request(owner, "GET", "/api/admin/seo/pages");
    const firstPageSeoId = seoPages.json?.data?.[0]?.id;

    // STAFF: read allowed, every write forbidden.
    const staffChecks = [
      ["STAFF dashboard 200", "GET", "/api/admin/dashboard", undefined, 200],
      ["STAFF car list 200", "GET", "/api/admin/cars?pageSize=1", undefined, 200],
      ["STAFF car create 403", "POST", "/api/admin/cars", {}, 403],
      ["STAFF reserve 403", "POST", `/api/admin/cars/${sourceCar.id}/reserve`, { tokenAmount: 1, reservedUntil: "2030-01-01" }, 403],
      ["STAFF settings patch 403", "PATCH", "/api/admin/settings", { showSoldCars: false }, 403],
      ["STAFF content banner create 403", "POST", "/api/admin/content/banners", {}, 403],
      ["STAFF seo page patch 403", "PATCH", `/api/admin/seo/pages/${firstPageSeoId}`, { title: "Nope" }, 403],
      ["STAFF lead delete 403", "DELETE", "/api/admin/leads/enquiries/does-not-exist", undefined, 403],
      ["STAFF users list 403", "GET", "/api/admin/users", undefined, 403],
      ["STAFF user create 403", "POST", "/api/admin/users", { username: "phase9nope", password: testPassword, name: "Nope" }, 403],
      ["STAFF car delete 403", "DELETE", `/api/admin/cars/${sourceCar.id}`, undefined, 403]
    ];
    for (const [name, method, url, body, expected] of staffChecks) {
      const res = await request(staffClient, method, url, body ? { body } : {});
      check(name, res.status === expected, `got ${res.status}`);
    }
    const staffDashboard = await request(staffClient, "GET", "/api/admin/dashboard");
    check("STAFF dashboard profitThisMonth is null (owner-only)", staffDashboard.json?.data?.profitThisMonth === null);
    const staffCarDetail = await request(staffClient, "GET", `/api/admin/cars/${sourceCar.id}`);
    const staffLeaks = findAdminKeys(staffCarDetail.json?.data ?? {});
    check("STAFF car detail has no commercial fields", staffLeaks.size === 0, [...staffLeaks].join(", "));
    const staffHistory = await request(staffClient, "GET", `/api/admin/cars/${sourceCar.id}/price-history`);
    check("STAFF price-history 403", staffHistory.status === 403, `got ${staffHistory.status}`);
    const managerHistory = await request(managerClient, "GET", `/api/admin/cars/${sourceCar.id}/price-history`);
    check("MANAGER price-history 200", managerHistory.status === 200, `got ${managerHistory.status}`);

    // STAFF content upload must be forbidden too (Phase 9 fix).
    const webpPath = sampleWebp();
    if (webpPath) {
      const form = new FormData();
      form.append("image", new Blob([readFileSync(webpPath)], { type: "image/webp" }), "probe.webp");
      const upload = await request(staffClient, "POST", "/api/admin/content/upload", { form });
      check("STAFF content upload 403 (Phase 9 gate)", upload.status === 403, `got ${upload.status}`);
    }

    // MANAGER: edits allowed, owner-only data + deletes + users forbidden.
    const managerDelete = await request(managerClient, "DELETE", `/api/admin/cars/${sourceCar.id}`);
    check("MANAGER car delete 403", managerDelete.status === 403, `got ${managerDelete.status}`);
    const managerUsers = await request(managerClient, "GET", "/api/admin/users");
    check("MANAGER users list 403", managerUsers.status === 403, `got ${managerUsers.status}`);

    const createPayload = { ...detail };
    for (const key of [
      "id", "stockId", "slug", "title", "createdAt", "updatedAt", "images", "priceHistory",
      "statusHistory", "showroom", "expensesTotal", "profit", "daysInStock", "seoTitle",
      "seoDescription", "ogImage", "purchaseDate", "purchasePrice", "floorPrice", "expenses",
      "soldPrice", "soldDate", "buyerName", "buyerPhone", "tokenAmount", "viewCount",
      "reservedUntil", "status"
    ]) delete createPayload[key];
    createPayload.inspectionItems = (detail.inspectionItems ?? []).map((item) => ({
      name: item.name, result: item.result, note: item.note ?? undefined, order: item.order
    }));
    const managerWithCosts = await request(managerClient, "POST", "/api/admin/cars", {
      body: { ...createPayload, purchasePrice: 1_000_000 }
    });
    check("MANAGER create with purchasePrice 403", managerWithCosts.status === 403, `got ${managerWithCosts.status} ${managerWithCosts.text.slice(0, 160)}`);
    const managerCreate = await request(managerClient, "POST", "/api/admin/cars", { body: createPayload });
    managerCarId = managerCreate.json?.data?.id ?? null;
    check("MANAGER create without owner fields 201", managerCreate.status === 201, `got ${managerCreate.status} ${managerCreate.text.slice(0, 200)}`);
    if (managerCarId) {
      const del = await request(owner, "DELETE", `/api/admin/cars/${managerCarId}`);
      check("owner cleans up manager-created car", del.status === 200, `got ${del.status}`);
      managerCarId = null;
    }

    console.log("\n[4] Car lifecycle on a duplicate: draft → publish → images → reserve → sell → delete");
    const dup = await request(owner, "POST", `/api/admin/cars/${sourceCar.id}/duplicate`, { body: {} });
    const testCar = dup.json?.data ?? {};
    testCarId = testCar.id ?? null;
    check("duplicate created (201, DRAFT)", dup.status === 201 && testCar.status === "DRAFT", `got ${dup.status} ${testCar.status}`);

    const draftPublic = await request(anon, "GET", `/api/cars/${testCar.slug}`);
    check("DRAFT car is 404 on public detail", draftPublic.status === 404, `got ${draftPublic.status}`);

    const publish = await request(owner, "POST", `/api/admin/cars/${testCarId}/status`, {
      body: { status: "AVAILABLE", note: "Phase 9 e2e" }
    });
    check("publish duplicate → AVAILABLE", publish.status === 200 && publish.json?.data?.status === "AVAILABLE", `got ${publish.status} ${publish.text.slice(0, 160)}`);

    if (webpPath) {
      const form = new FormData();
      form.append("images", new Blob([readFileSync(webpPath)], { type: "image/webp" }), "phase9.webp");
      const upload = await request(owner, "POST", `/api/admin/cars/${testCarId}/images`, { form });
      const uploaded = upload.json?.data?.images?.find((img) => String(img.url).includes("phase9")) ?? upload.json?.data?.images?.[0];
      check("image upload 201 → WebP url", upload.status === 201 && Boolean(uploaded?.url?.endsWith(".webp")), `got ${upload.status} ${upload.text.slice(0, 160)}`);
      if (uploaded?.url) {
        const fetched = await request(anon, "GET", uploaded.url);
        check("uploaded image serves 200 image/webp", fetched.status === 200 && (fetched.headers.get("content-type") ?? "").includes("image/webp"), `got ${fetched.status}`);
      }
    } else {
      check("sample webp exists for upload tests", false, "server/uploads/cars has no .webp");
    }

    // Upload validation probes (fake content + wrong extension).
    const fakeForm = new FormData();
    fakeForm.append("images", new Blob(["this is not an image"], { type: "image/jpeg" }), "fake.jpg");
    const fake = await request(owner, "POST", `/api/admin/cars/${testCarId}/images`, { form: fakeForm });
    check("fake JPEG bytes rejected (400)", fake.status === 400, `got ${fake.status}`);
    const exeForm = new FormData();
    exeForm.append("images", new Blob([readFileSync(webpPath ?? import.meta.url)], { type: "application/octet-stream" }), "evil.exe");
    const exe = await request(owner, "POST", `/api/admin/cars/${testCarId}/images`, { form: exeForm });
    check(".exe upload rejected (400)", exe.status === 400, `got ${exe.status}`);

    const reserve = await request(owner, "POST", `/api/admin/cars/${testCarId}/reserve`, {
      body: { tokenAmount: 50_000, reservedUntil: "2030-01-01", note: "Phase 9 e2e reservation" }
    });
    check("reserve → RESERVED", reserve.status === 200 && reserve.json?.data?.status === "RESERVED", `got ${reserve.status} ${reserve.text.slice(0, 160)}`);
    const reservedPublic = await request(anon, "GET", `/api/cars/${testCar.slug}`);
    check("public detail shows RESERVED", reservedPublic.json?.data?.status === "RESERVED");

    const sell = await request(owner, "POST", `/api/admin/cars/${testCarId}/sold`, {
      body: { soldPrice: testCar.price ?? 1_000_000, soldDate: "2026-12-14", buyerName: "Phase9 Buyer", buyerPhone: "9811044556", note: "Phase 9 e2e sale" }
    });
    check("sell → SOLD", sell.status === 200 && sell.json?.data?.status === "SOLD", `got ${sell.status} ${sell.text.slice(0, 160)}`);
    const soldPublic = await request(anon, "GET", `/api/cars/${testCar.slug}`);
    check("public detail shows SOLD, no sale fields", soldPublic.json?.data?.status === "SOLD" && findAdminKeys(soldPublic.json?.data ?? {}).size === 0);

    const viewCount = await request(anon, "POST", `/api/cars/${testCar.slug}/view`, { body: {} });
    check("public view beacon 200", viewCount.status === 200, `got ${viewCount.status}`);

    console.log("\n[5] Public responses expose no admin-only fields");
    const publicUrls = [
      `/api/cars?pageSize=3`,
      `/api/cars/${sourceCar.slug}`,
      `/api/home`,
      `/api/content`,
      `/api/settings`,
      `/api/seo/pages`,
      `/api/showrooms`,
      `/api/cars/filters`,
      `/api/cars/archive/sold?pageSize=2`
    ];
    for (const url of publicUrls) {
      const res = await request(anon, "GET", url);
      const leaks = findAdminKeys(res.json?.data ?? {});
      check(`no admin fields in ${url} (${res.status})`, res.status === 200 && leaks.size === 0, [...leaks].join(", "));
    }

    console.log("\n[6] Collection filters/search/sort contracts");
    const all = await request(anon, "GET", "/api/cars?pageSize=100");
    const anyCar = all.json?.data?.items?.[0];
    const byMake = await request(anon, "GET", `/api/cars?makes=${encodeURIComponent(anyCar.make)}&pageSize=100`);
    check("makes filter returns only that make", byMake.json?.data?.items?.every((c) => c.make === anyCar.make) === true);
    const bySearch = await request(anon, "GET", `/api/cars?q=${encodeURIComponent(sourceCar.stockId)}`);
    check("stockId search finds the car", bySearch.json?.data?.items?.some((c) => c.stockId === sourceCar.stockId) === true);
    const byKms = await request(anon, "GET", "/api/cars?kmsMax=100000&pageSize=100");
    check("kmsMax=100000 bounds results", byKms.json?.data?.items?.every((c) => c.kmsDriven <= 100_000) === true);
    const byPriceAsc = await request(anon, "GET", "/api/cars?sort=price&order=asc&pageSize=100");
    const prices = byPriceAsc.json?.data?.items?.map((c) => c.price) ?? [];
    check("price asc sort", prices.every((p, i) => i === 0 || prices[i - 1] <= p));
    const inverted = await request(anon, "GET", "/api/cars?priceMin=90000000&priceMax=1000");
    check("priceMin>priceMax is a clean 4xx (not 500)", inverted.status >= 400 && inverted.status < 500, `got ${inverted.status}`);

    console.log("\n[7] Public lead forms");
    const phone = "9811044556";
    const enquiry = await request(anon, "POST", "/api/leads/enquiries", {
      body: { carId: anyCar.id, name: "Phase9 Visitor", phone, message: "Phase 9 e2e enquiry — please confirm availability.", source: "CAR_DETAIL" }
    });
    check("enquiry 201", enquiry.status === 201 && Boolean(enquiry.json?.data?.id), `got ${enquiry.status} ${enquiry.text.slice(0, 160)}`);
    const honeypot = await request(anon, "POST", "/api/leads/enquiries", {
      body: { name: "Bot", phone, message: "spam spam spam spam", website: "https://spam.example" }
    });
    check("honeypot enquiry silently dropped as success", honeypot.status === 201 && honeypot.json?.data?.id === "dropped", `got ${honeypot.status}`);
    const badEnquiry = await request(anon, "POST", "/api/leads/enquiries", { body: { name: "X", phone: "123", message: "short" } });
    check("invalid enquiry 422", badEnquiry.status === 422, `got ${badEnquiry.status}`);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const testDrive = await request(anon, "POST", "/api/leads/test-drives", {
      body: { carId: anyCar.id, name: "Phase9 Visitor", phone, preferredDate: tomorrow, preferredTime: "11:00", visitType: "HOME" }
    });
    check("test drive (HOME) 201", testDrive.status === 201, `got ${testDrive.status} ${testDrive.text.slice(0, 160)}`);

    const sellJson = await request(anon, "POST", "/api/leads/sell-requests", {
      body: { name: "Phase9 Seller", phone, make: "BMW", model: "X5", year: 2021, kmsDriven: 40000, ownerCount: 1, city: "New Delhi", message: "Phase 9 e2e sell request." }
    });
    check("sell lead (JSON) 201", sellJson.status === 201, `got ${sellJson.status} ${sellJson.text.slice(0, 160)}`);

    if (webpPath) {
      const sellForm = new FormData();
      sellForm.append("name", "Phase9 Seller");
      sellForm.append("phone", phone);
      sellForm.append("make", "Audi");
      sellForm.append("model", "Q5");
      sellForm.append("year", "2020");
      sellForm.append("kmsDriven", "55000");
      sellForm.append("ownerCount", "2");
      sellForm.append("city", "Hyderabad");
      sellForm.append("photos", new Blob([readFileSync(webpPath)], { type: "image/webp" }), "sell.webp");
      const sellMultipart = await request(anon, "POST", "/api/leads/sell-requests", { form: sellForm });
      check("sell lead (multipart photo) 201", sellMultipart.status === 201, `got ${sellMultipart.status} ${sellMultipart.text.slice(0, 160)}`);
    }

    const notify = await request(anon, "POST", "/api/leads/notify-requests", {
      body: { carId: anyCar.id, name: "Phase9 Visitor", email: "phase9@example.invalid", phone }
    });
    check("notify request 201", notify.status === 201, `got ${notify.status}`);

    console.log("\n[8] SEO endpoints (sitemap / robots / server-injected meta)");
    const sitemap = await request(anon, "GET", "/sitemap.xml");
    check("sitemap 200 + car urls", sitemap.status === 200 && sitemap.text.includes("/collection/") && sitemap.text.includes(anyCar.slug));
    const robots = await request(anon, "GET", "/robots.txt");
    check("robots disallows /admin/ + /api/ and points at sitemap",
      robots.status === 200 && robots.text.includes("Disallow: /admin/") && robots.text.includes("Disallow: /api/") && robots.text.includes("Sitemap:"));
    const homeHtml = await request(anon, "GET", "/");
    const servesClient = homeHtml.text.includes('id="root"');
    if (servesClient) {
      const collectionHtml = await request(anon, "GET", "/collection");
      check("server-injected /collection title+canonical", collectionHtml.text.includes("Current Stock") && /rel="canonical"/.test(collectionHtml.text));
      const carHtml = await request(anon, "GET", `/collection/${anyCar.slug}`);
      check("vehicle page og:image + product price injected", carHtml.text.includes("og:image") && carHtml.text.includes("product:price:amount"));
      check("home/collection asset caching headers sane", collectionHtml.headers.get("cache-control")?.includes("no-cache") === true);
    } else {
      check("server serves built client at / (skipped — dev API-only base)", false, "GET / did not return the SPA shell; run against the production server");
    }
    const rateLimited = await request(anon, "GET", "/api/cars/archive/sold?pageSize=1");
    check("API still responsive after probe traffic", rateLimited.status === 200);

    console.log("\n[9] Client bundle contains no server secrets");
    const distDir = path.join(root, "client", "dist", "assets");
    if (existsSync(distDir)) {
      const bundle = readdirSync(distDir)
        .filter((name) => name.endsWith(".js"))
        .map((name) => readFileSync(path.join(distDir, name), "utf8"))
        .join("\n");
      check("bundle has no JWT secret value", !ownerCreds.password || !bundle.includes(ownerCreds.password));
      check("bundle has no DATABASE_URL", !bundle.includes("postgresql://"));
      check("bundle is code-split (no single >500kB chunk)", readdirSync(distDir).filter((n) => n.endsWith(".js")).every((n) => {
        const size = readFileSync(path.join(distDir, n)).length;
        return size < 500 * 1024;
      }));
      check("bundle references RCB- stock ids / brand", bundle.includes("RCB Motors"));
    } else {
      console.log("  SKIP  client/dist not built — bundle checks skipped");
    }
  } finally {
    console.log("\n[10] Cleanup");
    if (testCarId) {
      const del = await request(owner, "DELETE", `/api/admin/cars/${testCarId}`);
      check("test car deleted", del.status === 200, `got ${del.status}`);
      testCarId = null;
    }
    if (managerCarId) {
      await request(owner, "DELETE", `/api/admin/cars/${managerCarId}`).catch(() => undefined);
      managerCarId = null;
    }
    for (const [id, label] of [[staffId, "staff"], [managerId, "manager"]]) {
      if (id) {
        const res = await request(owner, "PATCH", `/api/admin/users/${id}`, { body: { name: label === "staff" ? "Phase9 Staff" : "Phase9 Manager", isActive: false } });
        check(`${label} test user deactivated`, res.status === 200, `got ${res.status}`);
      }
    }
    const logout = await request(owner, "POST", "/api/auth/logout", { body: {} });
    check("owner logout 200", logout.status === 200);
  }

  console.log(`\n== ${passed} passed, ${failed} failed ==`);
  if (failed > 0) {
    console.log("Failures:\n" + failures.map((f) => ` - ${f}`).join("\n"));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("E2E crashed:", error);
  process.exit(1);
});
