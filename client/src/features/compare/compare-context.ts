import { createContext, useContext } from "react";

export type ToggleCompareStatus = "added" | "removed" | "full";

export interface CompareState {
  ids: string[];
  count: number;
  has: (id: string) => boolean;
  toggle: (id: string) => ToggleCompareStatus;
  clear: () => void;
  setIds: (ids: string[]) => void;
}

export const CompareContext = createContext<CompareState | null>(null);

export function useCompare(): CompareState {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("useCompare must be used within CompareProvider");
  return ctx;
}
