import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

export type IncidentKind = "crash" | "repair" | "alert";

export interface IncidentRecord {
  id: string;
  ts: string;
  kind: IncidentKind;
  source: string;
  message: string;
  details?: Record<string, unknown>;
}

const DATA_DIR = join(process.cwd(), "data");
const INCIDENTS_FILE = join(DATA_DIR, "incidents.json");
const MAX_INCIDENTS = 500;

let cache: IncidentRecord[] | null = null;

function loadIncidents(): IncidentRecord[] {
  if (cache) return cache;
  mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(INCIDENTS_FILE)) {
    cache = [];
    return cache;
  }

  try {
    const parsed = JSON.parse(readFileSync(INCIDENTS_FILE, "utf-8"));
    cache = Array.isArray(parsed) ? (parsed as IncidentRecord[]) : [];
  } catch {
    cache = [];
  }

  return cache;
}

function saveIncidents(records: IncidentRecord[]): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(INCIDENTS_FILE, JSON.stringify(records, null, 2));
  cache = records;
}

export function recordIncident(
  kind: IncidentKind,
  source: string,
  message: string,
  details?: Record<string, unknown>,
): IncidentRecord {
  const records = loadIncidents();
  const entry: IncidentRecord = {
    id: `incident-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ts: new Date().toISOString(),
    kind,
    source,
    message,
    details,
  };

  const next = [entry, ...records].slice(0, MAX_INCIDENTS);
  saveIncidents(next);
  return entry;
}

export function getRecentIncidents(kind: IncidentKind, windowMs: number): IncidentRecord[] {
  const cutoff = Date.now() - Math.max(0, windowMs);
  return loadIncidents().filter((entry) => {
    if (entry.kind !== kind) return false;
    const ts = Date.parse(entry.ts);
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export function getLatestIncident(kind: IncidentKind): IncidentRecord | null {
  return loadIncidents().find((entry) => entry.kind === kind) || null;
}
