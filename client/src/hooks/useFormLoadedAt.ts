import { useState } from "react";

/**
 * Captures the mount timestamp (ms) once, so public forms can send
 * `formLoadedAt` and the server can reject implausibly fast submissions.
 */
export function useFormLoadedAt(): number {
  const [loadedAt] = useState(() => Date.now());
  return loadedAt;
}
