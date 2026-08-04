// ── JSON Store ───────────────────────────────────────────────────
// Shared helpers for the read-parse-fallback / write-pretty-JSON pattern
// used by every on-disk registry in `data/`.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";

/** Create a directory (and parents) if it does not exist yet. */
export function ensureDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}

/**
 * Read and parse a JSON file. Returns `fallback` when the file is missing,
 * unreadable or corrupt so callers never have to guard with try/catch.
 */
export function readJsonFile<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

/** Read a JSON file expected to hold an array, returning `[]` when it does not. */
export function readJsonArray<T>(filePath: string): T[] {
  const parsed = readJsonFile<unknown>(filePath, []);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

/** Write pretty-printed JSON, creating the parent directory when needed. */
export function writeJsonFile(filePath: string, data: unknown): void {
  ensureDir(dirname(filePath));
  writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}
