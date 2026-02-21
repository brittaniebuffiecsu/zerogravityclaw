// ── Activity Log ─────────────────────────────────────────────────
// Tracks all bot interactions for the dashboard activity feed.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const LOG_FILE = join(DATA_DIR, "activity.json");
const MAX_ENTRIES = 500;

export interface ActivityEntry {
  id: string;
  timestamp: string;
  type: "message" | "voice" | "tool_call" | "tool_result" | "error" | "system";
  direction: "inbound" | "outbound" | "internal";
  content: string;
  metadata?: Record<string, unknown>;
}

let activities: ActivityEntry[] = [];

/** Load activity log from disk */
export function loadActivityLog(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  if (existsSync(LOG_FILE)) {
    try {
      activities = JSON.parse(readFileSync(LOG_FILE, "utf-8"));
    } catch {
      activities = [];
    }
  }
}

/** Save activity log to disk */
function saveActivityLog(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(LOG_FILE, JSON.stringify(activities, null, 2));
}

/** Log a new activity entry */
export function logActivity(
  type: ActivityEntry["type"],
  direction: ActivityEntry["direction"],
  content: string,
  metadata?: Record<string, unknown>,
): void {
  const entry: ActivityEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    type,
    direction,
    content,
    metadata,
  };

  activities.unshift(entry);

  // Keep log bounded
  if (activities.length > MAX_ENTRIES) {
    activities = activities.slice(0, MAX_ENTRIES);
  }

  saveActivityLog();
}

/** Get recent activity entries */
export function getActivities(limit = 50): ActivityEntry[] {
  return activities.slice(0, limit);
}

/** Get activity stats for today */
export function getTodayStats() {
  const today = new Date().toISOString().split("T")[0];
  const todayEntries = activities.filter((a) => a.timestamp.startsWith(today));

  return {
    totalMessages: todayEntries.filter((a) => a.type === "message").length,
    toolCalls: todayEntries.filter((a) => a.type === "tool_call").length,
    voiceMessages: todayEntries.filter((a) => a.type === "voice").length,
    errors: todayEntries.filter((a) => a.type === "error").length,
  };
}

/** Clear all activity logs */
export function clearActivityLog(): void {
  activities = [];
  saveActivityLog();
}
