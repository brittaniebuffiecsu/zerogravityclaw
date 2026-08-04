// ── Error helpers ────────────────────────────────────────────────
// Shared utilities so failures are always described and never swallowed silently.

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  const message = (error as any)?.message;
  if (typeof message === "string" && message) return message;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

/** Log a failure that aborts the current operation. */
export function logError(scope: string, error: unknown): void {
  console.error(`[${scope}] ${errorMessage(error)}`);
}

/** Log a failure the caller intentionally tolerates (degraded but non-fatal). */
export function logWarning(scope: string, error: unknown): void {
  console.warn(`[${scope}] ${errorMessage(error)}`);
}
