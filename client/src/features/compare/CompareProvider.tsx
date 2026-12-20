import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CompareContext, type ToggleCompareStatus } from "./compare-context";
import { MAX_COMPARE, readCompareIds } from "./compare";

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIdsState] = useState<string[]>(() => readCompareIds());
  // Synchronous mirror so rapid successive toggles (before a re-render) still
  // see each other's changes instead of overwriting them.
  const idsRef = useRef<string[]>(ids);

  useEffect(() => {
    try {
      window.localStorage.setItem("rcb-compare", JSON.stringify(ids));
    } catch {
      // Storage can be unavailable (private mode); the list still works in-memory.
    }
  }, [ids]);

  const toggle = useCallback((id: string): ToggleCompareStatus => {
    const current = idsRef.current;
    if (current.includes(id)) {
      const next = current.filter((item) => item !== id);
      idsRef.current = next;
      setIdsState(next);
      return "removed";
    }
    if (current.length >= MAX_COMPARE) return "full";
    const next = [...current, id];
    idsRef.current = next;
    setIdsState(next);
    return "added";
  }, []);

  const clear = useCallback(() => {
    idsRef.current = [];
    setIdsState([]);
  }, []);

  const setIds = useCallback((next: string[]) => {
    const deduped = [...new Set(next)].slice(0, MAX_COMPARE);
    idsRef.current = deduped;
    setIdsState((current) =>
      current.length === deduped.length && current.every((id, i) => id === deduped[i])
        ? current
        : deduped
    );
  }, []);

  const value = useMemo(
    () => ({
      ids,
      count: ids.length,
      has: (id: string) => ids.includes(id),
      toggle,
      clear,
      setIds
    }),
    [ids, toggle, clear, setIds]
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}
