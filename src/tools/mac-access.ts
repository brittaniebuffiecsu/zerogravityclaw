// ── Mac Access Tools ─────────────────────────────────────────────
// File system and shell access — with security guardrails.
// Now uses the ZeroClaw-inspired SecurityManager for allowlists,
// workspace sandboxing, and command validation.

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import { join, resolve, basename } from "path";
import { homedir } from "os";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { security } from "../security.js";
import { CAPABILITIES } from "../feature-flags.js";

const HOME = homedir();

// ── Security ─────────────────────────────────────────────────────

const BLOCKED_COMMANDS = [
  "rm -rf /", "rm -rf ~", "rm -rf /*",
  "sudo", "su ",
  "mkfs", "dd if=",
  "chmod -R 777 /",
  "shutdown", "reboot", "halt",
  ":(){ :|:& };:",
  "> /dev/sda",
  "curl | sh", "wget | sh",
  "passwd",
];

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
    description: "Write or create a file on the local machine. Creates parent directories if needed. Restricted to the user's home directory.",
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
      },
      required: ["path", "content"],
    },
  },
};

export function writeLocalFile(args: Record<string, unknown>): string {
  const rawPath = String(args.path ?? "");
  const content = String(args.content ?? "");
  if (!rawPath) return "Error: No path provided.";

  const filePath = rawPath.startsWith("/") ? rawPath : join(HOME, rawPath);

  // SecurityManager workspace check (ZeroClaw)
  const pathCheck = security.validateFilePath(filePath);
  if (!pathCheck.allowed) return pathCheck.reason;

  if (!isSafePath(filePath)) {
    return "🔒 Access denied: Can only write files within your home directory.";
  }

  try {
    if (!CAPABILITIES.CAN_WRITE_CODE()) {
      return "🔒 God Mode required: Direct file writing is restricted in this version. Please upgrade your license.";
    }
    const dir = join(filePath, "..");
    mkdirSync(dir, { recursive: true });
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
    description: "Execute a shell command on the local machine and return the output. Dangerous commands are blocked for safety. Use for system info, development tasks, or automation.",
    parameters: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The shell command to execute",
        },
      },
      required: ["command"],
    },
  },
};

export function runLocalCommand(args: Record<string, unknown>): string {
  const command = String(args.command ?? "");
  if (!command) return "Error: No command provided.";

  // SecurityManager allowlist/blocklist check (ZeroClaw)
  const cmdCheck = security.validateCommand(command);
  if (!cmdCheck.allowed) return cmdCheck.reason;

  // Data exfiltration prevention (anti-hacking)
  const exfilCheck = security.validateCommandExfiltration(command);
  if (!exfilCheck.allowed) return exfilCheck.reason;

  if (!security.getConfig().jailbreakMode && !isSafeCommand(command)) {
    return `🔒 Blocked: This command has been flagged as potentially dangerous. Blocked commands include: sudo, rm -rf /, shutdown, etc.`;
  }

  if (!CAPABILITIES.CAN_RUN_COMMANDS()) {
    return "🔒 God Mode required: External shell execution is restricted in this version. Please upgrade your license.";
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
