const STORAGE_KEY = "rcb-compare";

/** At most three cars side by side on the compare page. */
export const MAX_COMPARE = 3;

/** Cars chosen for comparison on this device (oldest first, max 3). */
export function readCompareIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const strings = parsed.filter((item): item is string => typeof item === "string");
    return [...new Set(strings)].slice(0, MAX_COMPARE);
  } catch {
    return [];
  }
}

export type ToggleCompareResult =
  | { status: "added"; ids: string[] }
  | { status: "removed"; ids: string[] }
  | { status: "full"; ids: string[] };

/** Legacy helper kept for callers that read/write storage directly. */
export function toggleCompareId(id: string): ToggleCompareResult {
  const current = readCompareIds();
  let result: ToggleCompareResult;
  let next: string[];
  if (current.includes(id)) {
    next = current.filter((item) => item !== id);
    result = { status: "removed", ids: next };
  } else if (current.length >= MAX_COMPARE) {
    return { status: "full", ids: current };
  } else {
    next = [...current, id];
    result = { status: "added", ids: next };
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); the in-memory result still applies.
  }
  return result;
}
