/**
 * Per-account login throttle. Kept in memory: it is reset by a server restart
 * and is intentionally simple for a single-instance dealership deployment.
 * The IP-based express-rate-limit in the login route covers distributed guessing.
 */
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number | null;
}

const attempts = new Map<string, AttemptRecord>();

function keyFor(username: string): string {
  return username.trim().toLowerCase();
}

function prune(now: number): void {
  if (attempts.size < 500) return;
  for (const [key, record] of attempts) {
    const expired = record.lockedUntil
      ? record.lockedUntil <= now
      : now - record.firstFailureAt > ATTEMPT_WINDOW_MS;
    if (expired) attempts.delete(key);
  }
}

export interface LockoutState {
  locked: boolean;
  retryAfterSeconds: number;
}

export function getLockoutState(username: string): LockoutState {
  const now = Date.now();
  const record = attempts.get(keyFor(username));
  if (!record) return { locked: false, retryAfterSeconds: 0 };

  if (record.lockedUntil && record.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((record.lockedUntil - now) / 1000))
    };
  }

  if (record.lockedUntil && record.lockedUntil <= now) {
    attempts.delete(keyFor(username));
    return { locked: false, retryAfterSeconds: 0 };
  }

  if (now - record.firstFailureAt > ATTEMPT_WINDOW_MS) {
    attempts.delete(keyFor(username));
    return { locked: false, retryAfterSeconds: 0 };
  }

  return { locked: false, retryAfterSeconds: 0 };
}

export interface FailureResult {
  locked: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

export function recordLoginFailure(username: string): FailureResult {
  const now = Date.now();
  const key = keyFor(username);
  prune(now);

  const existing = attempts.get(key);
  const record: AttemptRecord =
    existing && now - existing.firstFailureAt <= ATTEMPT_WINDOW_MS
      ? existing
      : { failures: 0, firstFailureAt: now, lockedUntil: null };

  record.failures += 1;

  if (record.failures >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
    attempts.set(key, record);
    return {
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000)
    };
  }

  attempts.set(key, record);
  return {
    locked: false,
    remainingAttempts: MAX_FAILED_ATTEMPTS - record.failures,
    retryAfterSeconds: 0
  };
}

export function clearLoginFailures(username: string): void {
  attempts.delete(keyFor(username));
}
