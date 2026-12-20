const STORAGE_KEY = "rcb-recently-viewed";
const MAX_RECENT = 8;

/** Car ids viewed on this device, most recent first. */
export function readRecentlyViewedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(id: string): string[] {
  const next = [id, ...readRecentlyViewedIds().filter((item) => item !== id)].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); recently viewed is best-effort.
  }
  return next;
}
