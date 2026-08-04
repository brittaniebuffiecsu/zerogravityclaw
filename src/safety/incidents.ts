import { join } from "path";
import { readJsonArray, writeJsonFile } from "../utils/json-store.js";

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
  cache = readJsonArray<IncidentRecord>(INCIDENTS_FILE);
  return cache;
}

function saveIncidents(records: IncidentRecord[]): void {
  writeJsonFile(INCIDENTS_FILE, records);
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
