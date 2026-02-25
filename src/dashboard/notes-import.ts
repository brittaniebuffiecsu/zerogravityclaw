import { execFile } from "child_process";
import util from "util";

const execFileAsync = util.promisify(execFile);

export type NotesImportSource = "apple_notes" | "text_import";

export interface NoteTaskCandidate {
  title: string;
  details: string;
  completed: boolean;
  source: NotesImportSource;
  noteTitle: string;
  folderName: string;
  rawLine: string;
}

export interface ParsedTodoResult {
  candidates: NoteTaskCandidate[];
  warnings: string[];
}

export interface AppleNotesLoadResult {
  candidates: NoteTaskCandidate[];
  notesMatched: number;
  warnings: string[];
}

export interface AppleNotesLoadOptions {
  folder?: string;
  noteQuery?: string;
  includeCompleted?: boolean;
  maxNotes?: number;
  maxTasks?: number;
}

interface ParseOptions {
  source: NotesImportSource;
  noteTitle: string;
  folderName: string;
  includeCompleted: boolean;
  allowBullets: boolean;
}

interface AppleNoteRecord {
  noteTitle: string;
  folderName: string;
  body: string;
}

const HTML_ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

const TODO_PATTERNS = {
  openCheckbox: /^\s*(?:[-*+•]\s*)?(?:\[\s?\]|☐|□|⬜|🔲)\s+(.+)$/i,
  closedCheckbox: /^\s*(?:[-*+•]\s*)?(?:\[[xX]\]|☑|✅|✔|✓)\s+(.+)$/i,
  todoPrefix: /^\s*(?:todo|to do|task|next)\s*[:\-]\s+(.+)$/i,
  bullet: /^\s*(?:[-*+•])\s+(.+)$/,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  let output = input;
  for (const [entity, value] of Object.entries(HTML_ENTITY_MAP)) {
    output = output.split(entity).join(value);
  }

  output = output.replace(/&#(\d+);/g, (_, code) => {
    const value = Number(code);
    if (!Number.isFinite(value) || value <= 0) return "";
    return String.fromCharCode(value);
  });

  output = output.replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
    const value = Number.parseInt(String(hex), 16);
    if (!Number.isFinite(value) || value <= 0) return "";
    return String.fromCharCode(value);
  });

  return output;
}

function stripNotesHtml(input: string): string {
  if (!input) return "";

  return decodeHtmlEntities(input)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<(li|ul|ol)[^>]*>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeTitle(input: string): string {
  return String(input || "")
    .replace(/^[\-*+•\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTaskKey(input: string): string {
  return normalizeTitle(input).toLowerCase();
}

function buildDetails(source: ParseOptions, line: string): string {
  const fromLine = normalizeTitle(line).slice(0, 220);
  const segments = [
    source.noteTitle ? `Source note: ${source.noteTitle}` : "",
    source.folderName ? `Folder: ${source.folderName}` : "",
    fromLine ? `Imported line: ${fromLine}` : "",
  ].filter(Boolean);
  return segments.join(" | ");
}

function parseTodoLine(line: string, options: ParseOptions): { title: string; completed: boolean } | null {
  const completedMatch = line.match(TODO_PATTERNS.closedCheckbox);
  if (completedMatch?.[1]) {
    return {
      title: normalizeTitle(completedMatch[1]),
      completed: true,
    };
  }

  const openMatch = line.match(TODO_PATTERNS.openCheckbox);
  if (openMatch?.[1]) {
    return {
      title: normalizeTitle(openMatch[1]),
      completed: false,
    };
  }

  const todoPrefixMatch = line.match(TODO_PATTERNS.todoPrefix);
  if (todoPrefixMatch?.[1]) {
    return {
      title: normalizeTitle(todoPrefixMatch[1]),
      completed: false,
    };
  }

  if (options.allowBullets) {
    const bulletMatch = line.match(TODO_PATTERNS.bullet);
    if (bulletMatch?.[1]) {
      return {
        title: normalizeTitle(bulletMatch[1]),
        completed: false,
      };
    }
  }

  return null;
}

function parseTodoCandidates(
  text: string,
  options: ParseOptions,
  maxTasks: number,
): ParsedTodoResult {
  const lines = String(text || "")
    .split(/\n/)
    .map((line) => normalizeTitle(line))
    .filter(Boolean);

  const candidates: NoteTaskCandidate[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const parsed = parseTodoLine(line, options);
    if (!parsed?.title) continue;
    if (parsed.title.length < 3) continue;
    if (parsed.completed && !options.includeCompleted) continue;

    const key = normalizeTaskKey(parsed.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    candidates.push({
      title: parsed.title.slice(0, 200),
      details: buildDetails(options, line),
      completed: parsed.completed,
      source: options.source,
      noteTitle: options.noteTitle,
      folderName: options.folderName,
      rawLine: line,
    });

    if (candidates.length >= maxTasks) break;
  }

  const warnings: string[] = [];
  if (!candidates.length) {
    warnings.push("No checklist/todo lines were detected in the provided notes content.");
  }

  return { candidates, warnings };
}

export function parseTodoCandidatesFromText(
  text: string,
  options: {
    noteTitle?: string;
    folderName?: string;
    includeCompleted?: boolean;
    allowBullets?: boolean;
    maxTasks?: number;
  } = {},
): ParsedTodoResult {
  return parseTodoCandidates(
    String(text || ""),
    {
      source: "text_import",
      noteTitle: String(options.noteTitle || "Manual Notes Import").trim(),
      folderName: String(options.folderName || "iPhone Notes").trim(),
      includeCompleted: Boolean(options.includeCompleted),
      allowBullets: options.allowBullets !== false,
    },
    clamp(Number(options.maxTasks || 120), 1, 500),
  );
}

function toAppleNoteRecord(raw: unknown): AppleNoteRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  return {
    noteTitle: String(value.noteTitle || "").trim(),
    folderName: String(value.folderName || "").trim(),
    body: String(value.body || ""),
  };
}

function buildAppleNotesJxaScript(folder: string, noteQuery: string, maxNotes: number): string {
  return `
function safeString(value) {
  try { return String(value || ""); } catch (error) { return ""; }
}

function run() {
  const folderFilter = ${JSON.stringify(folder || "")}.toLowerCase();
  const titleFilter = ${JSON.stringify(noteQuery || "")}.toLowerCase();
  const maxRows = ${maxNotes};
  const app = Application("Notes");
  const rows = [];
  const accounts = app.accounts();

  for (let a = 0; a < accounts.length; a += 1) {
    const folders = accounts[a].folders();
    for (let f = 0; f < folders.length; f += 1) {
      const folder = folders[f];
      const folderName = safeString(folder.name());
      if (folderFilter && folderName.toLowerCase() !== folderFilter) continue;

      const notes = folder.notes();
      for (let n = 0; n < notes.length; n += 1) {
        const note = notes[n];
        const noteTitle = safeString(note.name());
        if (titleFilter && noteTitle.toLowerCase().indexOf(titleFilter) === -1) continue;
        rows.push({
          noteTitle: noteTitle,
          folderName: folderName,
          body: safeString(note.body())
        });
        if (rows.length >= maxRows) return JSON.stringify(rows);
      }
    }
  }

  return JSON.stringify(rows);
}
`.trim();
}

export async function loadAppleNotesTodoCandidates(options: AppleNotesLoadOptions = {}): Promise<AppleNotesLoadResult> {
  const folder = String(options.folder || "").trim();
  const noteQuery = String(options.noteQuery || "").trim();
  const includeCompleted = Boolean(options.includeCompleted);
  const maxNotes = clamp(Number(options.maxNotes || 40), 1, 500);
  const maxTasks = clamp(Number(options.maxTasks || 120), 1, 1000);

  const script = buildAppleNotesJxaScript(folder, noteQuery, maxNotes);
  const { stdout = "" } = await execFileAsync("osascript", ["-l", "JavaScript", "-e", script], {
    timeout: 60_000,
    maxBuffer: 8 * 1024 * 1024,
    encoding: "utf-8",
  });

  const parsed = JSON.parse(String(stdout || "[]"));
  const rawNotes = Array.isArray(parsed) ? parsed : [];
  const notes = rawNotes.map(toAppleNoteRecord).filter((item): item is AppleNoteRecord => Boolean(item));

  const combinedCandidates: NoteTaskCandidate[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];

  for (const note of notes) {
    const plainText = stripNotesHtml(note.body);
    const result = parseTodoCandidates(
      plainText,
      {
        source: "apple_notes",
        noteTitle: note.noteTitle || "Untitled Note",
        folderName: note.folderName || folder || "Notes",
        includeCompleted,
        allowBullets: true,
      },
      maxTasks,
    );

    for (const candidate of result.candidates) {
      const key = normalizeTaskKey(candidate.title);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combinedCandidates.push(candidate);
      if (combinedCandidates.length >= maxTasks) break;
    }

    if (combinedCandidates.length >= maxTasks) break;
  }

  if (!notes.length) {
    warnings.push("No Apple Notes matched. If your iPhone notes are not synced to iCloud, use pasted import instead.");
  } else if (!combinedCandidates.length) {
    warnings.push("Notes were found but no todo/checklist lines were detected.");
  }

  return {
    candidates: combinedCandidates,
    notesMatched: notes.length,
    warnings,
  };
}
