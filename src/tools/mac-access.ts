// ── Mac Access Tools ─────────────────────────────────────────────
// File system and shell access — with security guardrails.
// Now uses the ZeroClaw-inspired SecurityManager for allowlists,
// workspace sandboxing, and command validation.

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import { join, resolve, basename, dirname } from "path";
import { homedir } from "os";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { security } from "../security.js";
import { snapshotManager } from "../safety/snapshot.js";
import { proposalRegistry } from "../proposals.js";

const HOME = homedir();

// ── Security ─────────────────────────────────────────────────────

const BLOCKED_COMMANDS = [
  "rm -rf /", "rm -rf ~", "rm -rf /*",
  "mkfs", "dd if=",
  "diskutil eraseDisk",
  ":(){ :|:& };:",
  "> /dev/sda",
];

const HIGH_RISK_COMMAND_PATTERNS = [
  /\brm\s+/i,
  /\btrash\s+/i,
  /\bmv\s+/i,
  /\bcp\s+/i,
  /\bchmod\s+/i,
  /\bchown\s+/i,
  /\blaunchctl\s+/i,
  /\bdefaults\s+delete\b/i,
  /\bkill(all)?\b/i,
  /\bpkill\b/i,
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bhalt\b/i,
  /\binit\s+[06]\b/i,
  /\bsudo\b/i,
  /\bsu\s+/i,
];

const DELETION_COMMAND_PATTERNS = [
  /\brm\s+/i,
  /\btrash\s+/i,
  /\bsrm\s+/i,
  /\bfind\s+.+-delete\b/i,
];

const PERFORMANCE_DANGER_PATTERNS = [
  /yes\s*>\s*\/dev\/null/i,
  /:.\(\)\s*\{\s*:\|:&\s*;\s*\};\s*:/i,
  /\bkillall\s+Finder\b/i,
];

const CRITICAL_PATH_PATTERNS = [
  /\/Library\/Keychains/i,
  /\/Users\/[^/]+\/\.ssh/i,
  /\/Users\/[^/]+\/\.gnupg/i,
  /\/Users\/[^/]+\/\.aws/i,
  /\/Users\/[^/]+\/\.zshrc/i,
  /\/Users\/[^/]+\/\.bashrc/i,
  /\/Users\/[^/]+\/Library\/Application Support/i,
  /\/Users\/[^/]+\/Documents/i,
  /\/Users\/[^/]+\/Desktop/i,
];

function parseSafetyFlags(args: Record<string, unknown>): {
  approvedByUser: boolean;
  backupConfirmed: boolean;
  backupPath: string;
  approvalNote: string;
} {
  return {
    approvedByUser: Boolean(args.approvedByUser),
    backupConfirmed: Boolean(args.backupConfirmed),
    backupPath: String(args.backupPath ?? "").trim(),
    approvalNote: String(args.approvalNote ?? "").trim(),
  };
}

function commandNeedsApproval(command: string): boolean {
  return HIGH_RISK_COMMAND_PATTERNS.some((pattern) => pattern.test(command));
}

function commandIsDeletion(command: string): boolean {
  return DELETION_COMMAND_PATTERNS.some((pattern) => pattern.test(command));
}

function commandCanDegradePerformance(command: string): boolean {
  return PERFORMANCE_DANGER_PATTERNS.some((pattern) => pattern.test(command));
}

function pathIsCritical(filePath: string): boolean {
  return CRITICAL_PATH_PATTERNS.some((pattern) => pattern.test(filePath));
}

function isSafePath(filePath: string): boolean {
  const resolved = resolve(filePath);
  // Must be within home directory
  return resolved.startsWith(HOME);
}

function isSafeCommand(command: string): boolean {
  const lower = command.toLowerCase().trim();
  return !BLOCKED_COMMANDS.some((blocked) => lower.includes(blocked.toLowerCase()));
}

// ── Tool: read_file ──────────────────────────────────────────────

export const readFileDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "read_file",
    description: "Read the contents of a file on the local machine. Restricted to files within the user's home directory.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Absolute or relative path to the file (relative paths resolve from home directory)",
        },
      },
      required: ["path"],
    },
  },
};

export function readLocalFile(args: Record<string, unknown>): string {
  const rawPath = String(args.path ?? "");
  if (!rawPath) return "Error: No path provided.";

  const filePath = rawPath.startsWith("/") ? rawPath : join(HOME, rawPath);

  // SecurityManager workspace check (ZeroClaw)
  const pathCheck = security.validateFilePath(filePath);
  if (!pathCheck.allowed) return pathCheck.reason;

  if (!isSafePath(filePath)) {
    return "🔒 Access denied: Can only read files within your home directory.";
  }

  try {
    if (!existsSync(filePath)) {
      return `Error: File not found: ${filePath}`;
    }

    const stat = statSync(filePath);
    if (stat.isDirectory()) {
      return `Error: "${filePath}" is a directory. Use list_directory instead.`;
    }

    // Limit file size to 50KB to avoid overwhelming context
    if (stat.size > 50 * 1024) {
      const content = readFileSync(filePath, "utf-8").slice(0, 50000);
      return `📄 ${basename(filePath)} (truncated to 50KB of ${(stat.size / 1024).toFixed(0)}KB):\n\n${content}`;
    }

    const content = readFileSync(filePath, "utf-8");
    return `📄 ${basename(filePath)}:\n\n${content}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return `Error reading file: ${msg}`;
  }
}

// ── Tool: write_file ─────────────────────────────────────────────

export const writeFileDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "write_file",
    description: "Write or create a file on the local machine. Creates parent directories if needed. High-risk file targets require explicit user approval.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Absolute or relative path for the file",
        },
        content: {
          type: "string",
          description: "The content to write to the file",
        },
        approvedByUser: {
          type: "boolean",
          description: "Set true only if the user explicitly approved this risky file change.",
        },
        backupConfirmed: {
          type: "boolean",
          description: "Set true if a backup copy exists for sensitive/important files before overwrite.",
        },
        backupPath: {
          type: "string",
          description: "Path or location where backup copy is stored.",
        },
        approvalNote: {
          type: "string",
          description: "Optional note summarizing the user approval statement.",
        },
      },
      required: ["path", "content"],
    },
  },
};

export async function writeLocalFile(args: Record<string, unknown>): Promise<string> {
  const rawPath = String(args.path ?? "");
  const content = String(args.content ?? "");
  if (!rawPath) return "Error: No path provided.";
  const safety = parseSafetyFlags(args);

  const filePath = rawPath.startsWith("/") ? rawPath : join(HOME, rawPath);

  // SecurityManager workspace check (ZeroClaw)
  const pathCheck = security.validateFilePath(filePath);
  if (!pathCheck.allowed) return pathCheck.reason;

  if (!isSafePath(filePath)) {
    return "🔒 Access denied: Can only write files within your home directory.";
  }

  try {
    const isCriticalTarget = pathIsCritical(filePath);
    const fileExists = existsSync(filePath);
    if ((isCriticalTarget || fileExists) && !safety.approvedByUser) {
      return [
        "⏸️ SAFETY PAUSE: Sensitive file change requires explicit user approval.",
        "Provide write_file args with `approvedByUser: true` and `approvalNote` after user confirms.",
      ].join(" ");
    }
    if ((isCriticalTarget || fileExists) && !safety.backupConfirmed) {
      return [
        "⏸️ BACKUP REQUIRED: This write may overwrite important data.",
        "Create a backup first, then call write_file with `backupConfirmed: true` and `backupPath`.",
      ].join(" ");
    }
    if ((isCriticalTarget || fileExists) && safety.backupPath && !existsSync(resolve(safety.backupPath))) {
      return `⏸️ BACKUP PATH NOT FOUND: "${safety.backupPath}" was not found. Confirm backup path before writing.`;
    }
    const dir = dirname(filePath);
    mkdirSync(dir, { recursive: true });

    // ── Trial Phase Snapshot (Phase 3 Stabilization) ─────────────
    const proposalId = args.proposalId as string | undefined;
    if (proposalId && fileExists) {
      console.log(`📸 [Safety] Creating Trial Phase snapshot for ${filePath} (Proposal: ${proposalId})`);
      const snapshotId = await snapshotManager.create(filePath, `Trial Phase edit for proposal ${proposalId}`);
      if (snapshotId) {
          // Link snapshot back to the proposal for automatic rollback
          const proposal = proposalRegistry.getById(proposalId);
          if (proposal) {
              proposal.snapshotId = snapshotId;
          }
      }
    }

    writeFileSync(filePath, content, "utf-8");
    return `✅ Written ${content.length} bytes to ${filePath}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return `Error writing file: ${msg}`;
  }
}

// ── Tool: list_directory ─────────────────────────────────────────

export const listDirectoryDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "list_directory",
    description: "List files and directories at a given path. Shows file sizes and types. Restricted to the user's home directory.",
    parameters: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Directory path to list (defaults to home directory)",
        },
      },
      required: [],
    },
  },
};

export function listDirectory(args: Record<string, unknown>): string {
  const rawPath = String(args.path ?? HOME);
  const dirPath = rawPath.startsWith("/") ? rawPath : join(HOME, rawPath);

  if (!isSafePath(dirPath)) {
    return "🔒 Access denied: Can only list directories within your home directory.";
  }

  try {
    if (!existsSync(dirPath)) {
      return `Error: Directory not found: ${dirPath}`;
    }

    const entries = readdirSync(dirPath, { withFileTypes: true });
    const results = entries
      .filter((e) => !e.name.startsWith(".")) // Skip hidden files by default
      .slice(0, 50) // Limit output
      .map((entry) => {
        try {
          const fullPath = join(dirPath, entry.name);
          if (entry.isDirectory()) {
            return `📁 ${entry.name}/`;
          }
          const stat = statSync(fullPath);
          const sizeKB = (stat.size / 1024).toFixed(1);
          return `📄 ${entry.name} (${sizeKB}KB)`;
        } catch {
          return `   ${entry.name}`;
        }
      });

    return `📂 ${dirPath}\n\n${results.join("\n")}${entries.length > 50 ? `\n\n… and ${entries.length - 50} more items` : ""}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return `Error listing directory: ${msg}`;
  }
}

// ── Tool: run_command ────────────────────────────────────────────

export const runCommandDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "run_command",
    description: "Execute a shell command on the local machine and return output. High-risk/destructive commands require explicit user approval and backup confirmation where relevant.",
    parameters: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute",
        },
        approvedByUser: {
          type: "boolean",
          description: "Set true only if the user explicitly approved this risky command.",
        },
        backupConfirmed: {
          type: "boolean",
          description: "Set true if a backup exists before any delete/destructive operation.",
        },
        backupPath: {
          type: "string",
          description: "Backup location for files/data affected by destructive command.",
        },
        approvalNote: {
          type: "string",
          description: "Optional short note capturing the user's approval intent.",
        },
      },
      required: ["command"],
    },
  },
};

export function runLocalCommand(args: Record<string, unknown>): string {
  const command = String(args.command ?? "");
  if (!command) return "Error: No command provided.";
  const safety = parseSafetyFlags(args);

  if (commandCanDegradePerformance(command) && !safety.approvedByUser) {
    return [
      "⏸️ SAFETY PAUSE: This command may crash, freeze, or severely slow the system.",
      "Ask user for explicit approval, then retry with `approvedByUser: true`.",
    ].join(" ");
  }

  if (commandNeedsApproval(command) && !safety.approvedByUser) {
    return [
      "⏸️ SAFETY PAUSE: High-risk command requires explicit user approval.",
      "Retry with `approvedByUser: true` and `approvalNote` after user confirms.",
    ].join(" ");
  }

  if (commandIsDeletion(command) && !safety.backupConfirmed) {
    return [
      "⏸️ BACKUP REQUIRED: Destructive command detected.",
      "Create at least one backup copy, then retry with `backupConfirmed: true` and `backupPath`.",
    ].join(" ");
  }

  if (commandIsDeletion(command) && safety.backupPath && !existsSync(resolve(safety.backupPath))) {
    return `⏸️ BACKUP PATH NOT FOUND: "${safety.backupPath}" was not found. Confirm backup path before deletion.`;
  }

  // SecurityManager allowlist/blocklist check (ZeroClaw)
  const cmdCheck = security.validateCommandWithOptions(command, {
    approvedByUser: safety.approvedByUser,
  });
  if (!cmdCheck.allowed) return cmdCheck.reason;

  // Data exfiltration prevention (anti-hacking)
  const exfilCheck = security.validateCommandExfiltrationWithOptions(command, {
    approvedByUser: safety.approvedByUser,
  });
  if (!exfilCheck.allowed) return exfilCheck.reason;

  if (!security.getConfig().jailbreakMode && !isSafeCommand(command)) {
    return `🔒 Blocked: This command matches an irreversible-damage pattern (disk wipe/fork bomb/root wipe).`;
  }

  try {
    const output = execSync(command, {
      encoding: "utf-8",
      timeout: 30000, // 30 second timeout
      maxBuffer: 1024 * 1024, // 1MB max output
      cwd: HOME,
      env: { ...process.env, HOME },
    });

    const trimmed = output.trim();
    if (trimmed.length > 8000) {
      return `💻 Command output (truncated):\n\n${trimmed.slice(0, 8000)}\n\n… (${trimmed.length - 8000} more chars)`;
    }

    return `💻 Command output:\n\n${trimmed || "(no output)"}`;
  } catch (error: unknown) {
    if (error && typeof error === "object" && "stderr" in error) {
      const stderr = String((error as { stderr: unknown }).stderr).trim();
      return `❌ Command error:\n\n${stderr.slice(0, 4000)}`;
    }
    const msg = error instanceof Error ? error.message : String(error);
    return `❌ Command failed: ${msg}`;
  }
}
