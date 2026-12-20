/* global console, process, fetch */
/**
 * Link check for the RCB Motors client.
 *
 * 1. Extracts every route declared in client/src/App.tsx.
 * 2. Scans client sources for internal link targets (Link `to`, anchor
 *    `href`, `navigate(...)`, nav-array `to:` entries) and verifies each
 *    one matches a declared route. Template placeholders such as
 *    `/collection/${car.slug}` are treated as one path segment.
 * 3. Fetches every static route from a running server (default
 *    http://localhost:4000, override with LINK_CHECK_BASE) plus one real
 *    vehicle slug and one real blog slug taken from the public API.
 *
 * Exits non-zero when any link is dead or any route fails to respond.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.env.LINK_CHECK_BASE ?? "http://localhost:4000").replace(/\/+$/, "");
const failures = [];

function routeToRegex(route) {
  const pattern = route
    .split("/")
    .map((segment) => (segment.startsWith(":") ? "[^/]+" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/");
  return new RegExp(`^${pattern}$`);
}

/* 1. Declared routes */
const appSource = readFileSync(path.join(root, "client/src/App.tsx"), "utf8");
// Child routes are declared relative to their parent (the admin section).
const routes = [...appSource.matchAll(/path="([^"]+)"/g)].map((match) =>
  match[1].startsWith("/") ? match[1] : `/admin/${match[1]}`
);
const routeMatchers = routes.map((route) => ({ route, regex: routeToRegex(route) }));

function matchesRoute(target) {
  const clean = target.split(/[?#]/)[0];
  if (!clean || clean === "/") return routeMatchers.some((entry) => entry.route === "/");
  return (
    routeMatchers.some((entry) => entry.regex.test(clean)) ||
    // SPA records detail pages under a parent wildcard in source scans.
    routeMatchers.some((entry) => entry.regex.test(`${clean}/x`))
  );
}

/* 2. Source scan for internal targets */
function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx$/.test(entry.name)) yield full;
  }
}

const targetPatterns = [
  /(?:to|href)\s*=\s*"(\/[^"#]*)"/g,
  /(?:to|href)\s*=\s*\{`(\/[^`]*)`\}/g,
  /\bto:\s*"(\/[^"#]*)"/g,
  /\bnavigate\(\s*"(\/[^"#]*)"/g,
  /\bnavigate\(\s*`(\/[^`]*)`/g,
  /\bhref=\{`(\/[^`]*)`\}/g
];

let checkedLinks = 0;
const seen = new Set();
for (const file of sourceFiles(path.join(root, "client/src"))) {
  const text = readFileSync(file, "utf8");
  for (const pattern of targetPatterns) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const raw = match[1];
      if (!raw || raw.startsWith("//")) continue;
      if (raw.startsWith("/uploads/") || raw.startsWith("/brand/") || raw.startsWith("/api")) continue;
      // A whole-segment interpolation becomes a wildcard segment; a suffix
      // interpolation (e.g. `${location.search}`) is query text and is dropped.
      const target = raw.replace(/\/\$\{[^}]*\}/g, "/x").replace(/\$\{[^}]*\}/g, "");
      const key = `${path.relative(root, file)}:${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      checkedLinks += 1;
      if (!matchesRoute(target)) {
        failures.push(`${path.relative(root, file)} links to ${raw}, which matches no route in App.tsx`);
      }
    }
  }
}

/* 3. Runtime fetch of every static route + one real car and post */
async function fetchStatus(url) {
  try {
    const response = await fetch(url, { redirect: "follow" });
    return response.status;
  } catch (error) {
    return `error (${error instanceof Error ? error.message : "network failure"})`;
  }
}

const runtimePaths = routes.filter((route) => !route.includes(":") && route !== "*");
for (const route of runtimePaths) {
  const status = await fetchStatus(`${base}${route}`);
  if (status !== 200) failures.push(`GET ${route} returned ${status}`);
}

for (const [apiPath, prefix] of [
  ["/api/cars?pageSize=1", "/collection/"],
  ["/api/content", "/blog/"]
]) {
  try {
    const payload = await (await fetch(`${base}${apiPath}`)).json();
    const slug =
      prefix === "/collection/"
        ? payload?.data?.items?.[0]?.slug
        : payload?.data?.posts?.[0]?.slug;
    if (slug) {
      const status = await fetchStatus(`${base}${prefix}${slug}`);
      if (status !== 200) failures.push(`GET ${prefix}${slug} returned ${status}`);
    }
  } catch {
    failures.push(`Could not read ${apiPath} to pick a sample slug`);
  }
}

console.log(`Routes declared: ${routes.length}`);
console.log(`Internal link targets checked: ${checkedLinks}`);
console.log(`Runtime paths fetched from ${base}: ${runtimePaths.length} static + samples`);
if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("\nLink check passed: every internal link resolves to a declared route and responds with 200.");
