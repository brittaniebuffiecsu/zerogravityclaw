import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "../../data");
const CONTROL_FILE = join(DATA_DIR, "control-center.json");
const MAX_RUN_HISTORY = 500;

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type RunStatus = "queued" | "running" | "completed" | "failed";

export interface TaskItem {
  id: string;
  title: string;
  details: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  dueAt?: string;
}

export interface RunEntry {
  id: string;
  kind: "agent" | "automation" | "system";
  title: string;
  input: string;
  status: RunStatus;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  outputPreview?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface AgentControlState {
  schedulerEnabled: boolean;
  automationsEnabled: boolean;
  osGuardianEnabled: boolean;
  deepCleanupEnabled: boolean;
  researcherEnabled: boolean;
  heartbeatEnabled: boolean;
  agentChatEnabled: boolean;
  isPaused: boolean;
  subagentsPaused: boolean;
}

export interface ControlCenterState {
  tasks: TaskItem[];
  runs: RunEntry[];
  agentControls: AgentControlState;
}

const DEFAULT_STATE: ControlCenterState = {
  tasks: [],
  runs: [],
  agentControls: {
    schedulerEnabled: true,
    automationsEnabled: true,
    osGuardianEnabled: true,
    deepCleanupEnabled: true,
    researcherEnabled: true,
    heartbeatEnabled: true,
    agentChatEnabled: true,
    isPaused: false,
    subagentsPaused: false,
  },
};

let state: ControlCenterState = structuredClone(DEFAULT_STATE);

function nowIso(): string {
  return new Date().toISOString();
}

function save(): void {
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(CONTROL_FILE, JSON.stringify(state, null, 2), "utf-8");
}

export function loadControlCenterState(): void {
  mkdirSync(DATA_DIR, { recursive: true });

  if (!existsSync(CONTROL_FILE)) {
    state = structuredClone(DEFAULT_STATE);
    save();
    return;
  }

  try {
    const raw = JSON.parse(readFileSync(CONTROL_FILE, "utf-8"));
    state = {
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      runs: Array.isArray(raw.runs) ? raw.runs.slice(0, MAX_RUN_HISTORY) : [],
      agentControls: {
        ...DEFAULT_STATE.agentControls,
        ...(raw.agentControls || {}),
      },
    };

    const recoveredAt = nowIso();
    let recoveredRuns = 0;
    state.runs = state.runs.map((run) => {
      if (run.status === "running" || run.status === "queued") {
        recoveredRuns += 1;
        return {
          ...run,
          status: "failed",
          endedAt: run.endedAt || recoveredAt,
          error: run.error || "Interrupted by restart/crash recovery.",
        };
      }
      return run;
    });

    if (recoveredRuns > 0) {
      save();
    }
  } catch {
    state = structuredClone(DEFAULT_STATE);
  }
}

export function getControlCenterState(): ControlCenterState {
  return state;
}

export function getTasks(): TaskItem[] {
  return [...state.tasks];
}

export function addTask(input: {
  title: string;
  details?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  tags?: string[];
  dueAt?: string;
}): TaskItem {
  const task: TaskItem = {
    id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: input.title.trim(),
    details: (input.details || "").trim(),
    status: input.status || "todo",
    priority: input.priority || "medium",
    tags: Array.isArray(input.tags) ? input.tags.filter(Boolean) : [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
    dueAt: input.dueAt,
  };

  state.tasks.unshift(task);
  save();
  return task;
}

export function updateTask(
  id: string,
  updates: Partial<Pick<TaskItem, "title" | "details" | "status" | "priority" | "tags" | "dueAt">>,
): TaskItem | null {
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return null;

  if (typeof updates.title === "string") task.title = updates.title.trim();
  if (typeof updates.details === "string") task.details = updates.details.trim();
  if (typeof updates.status === "string") task.status = updates.status;
  if (typeof updates.priority === "string") task.priority = updates.priority;
  if (Array.isArray(updates.tags)) task.tags = updates.tags.filter(Boolean);
  if (typeof updates.dueAt === "string" || updates.dueAt === undefined) {
    task.dueAt = updates.dueAt;
  }

  task.updatedAt = nowIso();
  save();
  return task;
}

export function deleteTask(id: string): boolean {
  const before = state.tasks.length;
  state.tasks = state.tasks.filter((t) => t.id !== id);
  const changed = state.tasks.length !== before;
  if (changed) save();
  return changed;
}

export function setAgentControls(partial: Partial<AgentControlState>): AgentControlState {
  state.agentControls = {
    ...state.agentControls,
    ...partial,
  };
  save();
  return state.agentControls;
}

export function addRun(input: {
  kind: RunEntry["kind"];
  title: string;
  input: string;
  status?: RunStatus;
  metadata?: Record<string, unknown>;
}): RunEntry {
  const run: RunEntry = {
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind: input.kind,
    title: input.title,
    input: input.input,
    status: input.status || "queued",
    createdAt: nowIso(),
    startedAt: input.status === "running" ? nowIso() : undefined,
    metadata: input.metadata,
  };

  state.runs.unshift(run);
  if (state.runs.length > MAX_RUN_HISTORY) {
    state.runs = state.runs.slice(0, MAX_RUN_HISTORY);
  }

  save();
  return run;
}

export function updateRun(
  id: string,
  updates: Partial<Pick<RunEntry, "status" | "startedAt" | "endedAt" | "outputPreview" | "error" | "metadata">>,
): RunEntry | null {
  const run = state.runs.find((r) => r.id === id);
  if (!run) return null;

  if (updates.status) run.status = updates.status;
  if (updates.startedAt !== undefined) run.startedAt = updates.startedAt;
  if (updates.endedAt !== undefined) run.endedAt = updates.endedAt;
  if (updates.outputPreview !== undefined) run.outputPreview = updates.outputPreview;
  if (updates.error !== undefined) run.error = updates.error;
  if (updates.metadata !== undefined) run.metadata = updates.metadata;

  save();
  return run;
}

export function getRuns(limit = 80): RunEntry[] {
  return state.runs.slice(0, Math.max(1, limit));
}

export function getActiveRuns(): RunEntry[] {
  return state.runs.filter((r) => r.status === "queued" || r.status === "running");
}

export function getTaskById(id: string): TaskItem | undefined {
  return state.tasks.find((t) => t.id === id);
}
