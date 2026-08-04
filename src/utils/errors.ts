// ── Error Utilities ──────────────────────────────────────────────

const CAPACITY_ERROR_PATTERN =
  /429|rate[_\s-]?limit|tokens per|service unavailable|timeout|tool_use_failed/i;

/** Normalize an unknown thrown value into a message string. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return String(err ?? "");
}

/** True when the failure looks like provider rate limiting / capacity exhaustion. */
export function isCapacityError(err: unknown): boolean {
  return CAPACITY_ERROR_PATTERN.test(typeof err === "string" ? err : getErrorMessage(err));
}
