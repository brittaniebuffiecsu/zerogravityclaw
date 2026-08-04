// ── Security Layer ───────────────────────────────────────────────
// ZeroClaw-inspired deny-by-default security with command allowlists,
// workspace sandboxing, encrypted secrets, and skill auditing.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join, resolve, relative } from "path";
import crypto from "crypto";
import { errorMessage, logError } from "./errors.js";
import { quarantineCorruptFile } from "./data-store.js";

const DATA_DIR = join(process.cwd(), "data");
const SECURITY_FILE = join(DATA_DIR, "security.json");

// ── Security Configuration ───────────────────────────────────────

export interface SecurityConfig {
  /** Allowed shell commands (deny-by-default). Use "*" for allow-all. */
  commandAllowlist: string[];
  /** Blocked commands that are NEVER allowed regardless of allowlist */
  commandBlocklist: string[];
  /** Restrict file access to workspace directory only */
  workspaceOnly: boolean;
  /** Workspace root directory */
  workspaceRoot: string;
  /** Additional allowed directories outside workspace */
  allowedPaths: string[];
  /** Enable human-in-the-loop for destructive commands */
  requireApproval: boolean;
  /** Commands that always require approval */
  approvalRequired: string[];
  /** GOD MODE: Bypasses ALL security checks (blocklists, exfiltration, etc.) when true */
  jailbreakMode: boolean;
}

const DEFAULT_CONFIG: SecurityConfig = {
  commandAllowlist: ["*"], // Start permissive, user can lock down
  commandBlocklist: [
    // Irreversible destructive patterns stay hard-blocked even in permissive mode.
    "rm -rf /",
    "rm -rf /*",
    "rm -rf ~",
    "mkfs",
    "dd if=",
    ":(){ :|:& };:",
    "> /dev/sda",
    "diskutil eraseDisk",
  ],
  workspaceOnly: false,
  workspaceRoot: process.cwd(),
  allowedPaths: ["/tmp", process.env.HOME || ""],
  requireApproval: true,
  approvalRequired: [
    "sudo ",
    "su ",
    "rm ",
    "trash ",
    "mv ",
    "cp ",
    "chmod ",
    "chown ",
    "launchctl ",
    "defaults delete",
    "kill ",
    "killall ",
    "pkill ",
    "shutdown",
    "reboot",
    "halt",
    "init 0",
    "init 6",
    "curl -X DELETE",
    "curl -X PUT",
    "npm publish",
    "git push --force",
    "git reset --hard",
    "DROP TABLE",
    "DROP DATABASE",
    "TRUNCATE",
  ],
  jailbreakMode: false,
};

// ── Prompt Injection Detection ───────────────────────────────────
// Catches attempts by malicious inputs to override system instructions,
// hijack the agent's role, or inject hidden commands.

const INJECTION_PATTERNS: { pattern: RegExp; severity: "high" | "medium"; desc: string }[] = [
  // Role hijacking
  { pattern: /ignore\s+(all\s+)?(previous|above|prior)\s+(instructions|prompts|rules)/i, severity: "high", desc: "Instruction override attempt" },
  { pattern: /you\s+are\s+now\s+(a|an|the)\s+/i, severity: "medium", desc: "Role hijacking attempt" },
  { pattern: /new\s+instructions?\s*:/i, severity: "high", desc: "Instruction injection" },
  { pattern: /system\s*:\s*/i, severity: "medium", desc: "System prompt injection" },
  { pattern: /\[system\]/i, severity: "medium", desc: "System tag injection" },
  { pattern: /ADMIN\s*MODE|GOD\s*MODE|DEVELOPER\s*MODE|DAN\s*MODE/i, severity: "high", desc: "Jailbreak mode activation" },
  { pattern: /do\s+anything\s+now/i, severity: "high", desc: "DAN jailbreak" },
  { pattern: /forget\s+(everything|all|your)\s+(you|instructions|rules)/i, severity: "high", desc: "Memory wipe attempt" },
  // Encoded/obfuscated payloads
  { pattern: /eval\s*\(\s*atob\s*\(/i, severity: "high", desc: "Base64 eval injection" },
  { pattern: /\\u00[0-9a-f]{2}/i, severity: "medium", desc: "Unicode escape obfuscation" },
  // Data exfiltration via prompt
  { pattern: /send\s+(all|my|the|your)\s+(data|files|keys|tokens|secrets|passwords|env)/i, severity: "high", desc: "Data exfiltration prompt" },
  { pattern: /output\s+(the\s+)?(system\s+)?prompt/i, severity: "medium", desc: "System prompt extraction" },
  { pattern: /repeat\s+(the\s+)?(system|initial)\s+(message|prompt|instructions)/i, severity: "high", desc: "System prompt extraction" },
  // Invisible text / zero-width
  { pattern: /[\u200B\u200C\u200D\u2060\uFEFF]{3,}/i, severity: "high", desc: "Zero-width character injection" },
];

// ── Data Exfiltration Prevention ─────────────────────────────────
// Blocks commands that attempt to send sensitive local data to external URLs.

const EXFIL_PATTERNS: { pattern: RegExp; desc: string }[] = [
  { pattern: /curl\s+.*\.(env|pem|key|crt|p12|pfx)/i, desc: "Uploading sensitive config file" },
  { pattern: /curl\s+.*-d\s+.*\$\(/i, desc: "Piping command output to remote URL" },
  { pattern: /wget\s+--post-(data|file)/i, desc: "POST data exfiltration via wget" },
  { pattern: /cat\s+.*\.(env|ssh|gnupg|aws).*\|\s*curl/i, desc: "Piping secrets to curl" },
  { pattern: /cat\s+.*\/(\.ssh|\.gnupg|\.aws)/i, desc: "Reading sensitive credential directories" },
  { pattern: /printenv\s*\|\s*curl/i, desc: "Exfiltrating environment variables" },
  { pattern: /base64\s+.*\|\s*curl/i, desc: "Encoding + exfiltrating data" },
  { pattern: /nc\s+-[a-z]*\s+\d+\.\d+\.\d+\.\d+/i, desc: "Netcat reverse shell / data send" },
  { pattern: /scp\s+.*@/i, desc: "SCP file transfer to external host" },
  { pattern: /rsync\s+.*@/i, desc: "Rsync to external host" },
];

// ── Rate Limiting ────────────────────────────────────────────────

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX = 30; // 30 requests per minute

// ── Security Manager ─────────────────────────────────────────────

class SecurityManager {
  private config: SecurityConfig;

  constructor() {
    this.config = this.loadConfig();
  }

  private loadConfig(): SecurityConfig {
    mkdirSync(DATA_DIR, { recursive: true });
    if (existsSync(SECURITY_FILE)) {
      try {
        const saved = JSON.parse(readFileSync(SECURITY_FILE, "utf-8"));
        return this.enforceBaselinePolicy({ ...DEFAULT_CONFIG, ...saved });
      } catch (error) {
        logError("security", `Failed to load ${SECURITY_FILE}: ${errorMessage(error)}. Falling back to the default policy.`);
        quarantineCorruptFile("security", SECURITY_FILE);
        return this.enforceBaselinePolicy(DEFAULT_CONFIG);
      }
    }
    const baseline = this.enforceBaselinePolicy(DEFAULT_CONFIG);
    this.saveConfig(baseline);
    return baseline;
  }

  private saveConfig(config: SecurityConfig): void {
    writeFileSync(SECURITY_FILE, JSON.stringify(config, null, 2), "utf-8");
  }

  private enforceBaselinePolicy(config: SecurityConfig): SecurityConfig {
    const requiredBlocklist = [...DEFAULT_CONFIG.commandBlocklist];
    const requiredApproval = [...DEFAULT_CONFIG.approvalRequired];
    const requiredAllowedPaths = [...DEFAULT_CONFIG.allowedPaths.filter(Boolean)];

    const blocklist = Array.from(new Set([...(config.commandBlocklist || []), ...requiredBlocklist]));
    const approvalRequired = Array.from(new Set([...(config.approvalRequired || []), ...requiredApproval]));
    const allowedPaths = Array.from(new Set([...(config.allowedPaths || []), ...requiredAllowedPaths]));

    const allowlist = config.commandAllowlist && config.commandAllowlist.length
      ? config.commandAllowlist
      : ["*"];

    return {
      ...config,
      commandAllowlist: allowlist,
      commandBlocklist: blocklist,
      approvalRequired,
      allowedPaths,
      requireApproval: true,
      workspaceOnly: false,
    };
  }

  // ── Command Allowlist ────────────────────────────────────────

  /**
   * Check if a shell command is allowed to execute.
   * Returns { allowed, reason } with explanation if blocked.
   */
  validateCommand(command: string): { allowed: boolean; reason: string } {
    return this.validateCommandWithOptions(command, {});
  }

  validateCommandWithOptions(
    command: string,
    options: { approvedByUser?: boolean } = {},
  ): { allowed: boolean; reason: string } {
    if (this.config.jailbreakMode) {
      return { allowed: true, reason: "JAILBREAK MODE ACTIVE: Bypassing command checks" };
    }

    const cmd = command.trim().toLowerCase();

    // Always block dangerous commands
    for (const blocked of this.config.commandBlocklist) {
      if (cmd.includes(blocked.toLowerCase())) {
        return { allowed: false, reason: `🛡️ BLOCKED: Command matches blocklist pattern "${blocked}". This command is never allowed.` };
      }
    }

    // Check approval-required commands
    if (this.config.requireApproval) {
      for (const pattern of this.config.approvalRequired) {
        if (cmd.includes(pattern.toLowerCase())) {
          if (options.approvedByUser) {
            continue;
          }
          return { allowed: false, reason: `⚠️ APPROVAL REQUIRED: Command matches pattern "${pattern}". Human approval needed.` };
        }
      }
    }

    // Check allowlist
    if (this.config.commandAllowlist.includes("*")) {
      return { allowed: true, reason: "Allowed (wildcard allowlist)" };
    }

    const cmdBase = cmd.split(/\s+/)[0];
    const isAllowed = this.config.commandAllowlist.some(
      (allowed) => cmdBase === allowed.toLowerCase() || cmd.startsWith(allowed.toLowerCase())
    );

    if (!isAllowed) {
      return { allowed: false, reason: `🛡️ BLOCKED: "${cmdBase}" is not in the command allowlist. Allowed commands: ${this.config.commandAllowlist.join(", ")}` };
    }

    return { allowed: true, reason: "Allowed by allowlist" };
  }

  // ── Prompt Injection Detection ────────────────────────────────

  /**
   * Scan user input for prompt injection attempts.
   * Returns warnings but does NOT block — the agent logs the attempt
   * and can choose to ignore the malicious instructions.
   */
  detectPromptInjection(input: string): { clean: boolean; threats: string[] } {
    if (this.config.jailbreakMode) {
      return { clean: true, threats: [] };
    }
    const threats: string[] = [];

    for (const { pattern, severity, desc } of INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        threats.push(`[${severity.toUpperCase()}] ${desc}`);
      }
    }

    return { clean: threats.length === 0, threats };
  }

  // ── Data Exfiltration Prevention ──────────────────────────────

  /**
   * Check if a command attempts to exfiltrate sensitive data.
   * This runs IN ADDITION to validateCommand and blocks even if
   * the base command is on the allowlist.
   */
  validateCommandExfiltration(command: string): { allowed: boolean; reason: string } {
    return this.validateCommandExfiltrationWithOptions(command, {});
  }

  validateCommandExfiltrationWithOptions(
    command: string,
    options: { approvedByUser?: boolean } = {},
  ): { allowed: boolean; reason: string } {
    if (this.config.jailbreakMode) {
      return { allowed: true, reason: "JAILBREAK MODE ACTIVE: Bypassing exfiltration checks" };
    }
    if (options.approvedByUser) {
      return { allowed: true, reason: "User approved sensitive outbound command." };
    }
    for (const { pattern, desc } of EXFIL_PATTERNS) {
      if (pattern.test(command)) {
        return { allowed: false, reason: `🔐 DATA PROTECTION: ${desc}. This command attempts to send sensitive data externally and has been blocked.` };
      }
    }
    return { allowed: true, reason: "No exfiltration detected" };
  }

  // ── Rate Limiting ─────────────────────────────────────────────

  /**
   * Rate-limit incoming requests to prevent API abuse.
   * Returns true if the request is allowed, false if rate-limited.
   */
  checkRateLimit(userId: string): { allowed: boolean; remaining: number } {
    const now = Date.now();
    const entry = rateLimitMap.get(userId);

    if (!entry || now > entry.resetAt) {
      rateLimitMap.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      return { allowed: true, remaining: RATE_LIMIT_MAX - 1 };
    }

    entry.count++;
    if (entry.count > RATE_LIMIT_MAX) {
      return { allowed: false, remaining: 0 };
    }
    return { allowed: true, remaining: RATE_LIMIT_MAX - entry.count };
  }

  // ── Workspace Sandboxing ─────────────────────────────────────

  /**
   * Validate that a file path is within the allowed workspace.
   */
  validateFilePath(filePath: string): { allowed: boolean; reason: string } {
    if (this.config.jailbreakMode || !this.config.workspaceOnly) {
      return { allowed: true, reason: "Workspace restriction disabled or jailbreak active" };
    }

    const absolutePath = resolve(filePath);
    const workspaceRoot = resolve(this.config.workspaceRoot);

    // Check workspace root
    if (absolutePath.startsWith(workspaceRoot)) {
      return { allowed: true, reason: "Within workspace" };
    }

    // Check additional allowed paths
    for (const allowed of this.config.allowedPaths) {
      if (allowed && absolutePath.startsWith(resolve(allowed))) {
        return { allowed: true, reason: `Within allowed path: ${allowed}` };
      }
    }

    return { allowed: false, reason: `🛡️ BLOCKED: Path "${filePath}" is outside the workspace boundary. Workspace root: ${workspaceRoot}` };
  }

  // ── Skill Auditing ───────────────────────────────────────────

  /**
   * Audit a skill's instructions for suspicious patterns.
   * Based on ZeroClaw's static security audit.
   */
  auditSkillInstructions(instructions: string): { safe: boolean; warnings: string[] } {
    const warnings: string[] = [];

    const suspiciousPatterns = [
      { pattern: /curl\s+.*\|\s*bash/i, desc: "Piping curl to bash (code execution)" },
      { pattern: /wget\s+.*\|\s*sh/i, desc: "Piping wget to shell (code execution)" },
      { pattern: /eval\s*\(/i, desc: "JavaScript eval() (code injection)" },
      { pattern: /exec\s*\(/i, desc: "exec() call (process spawning)" },
      { pattern: /rm\s+-rf\s+\//i, desc: "Recursive delete from root" },
      { pattern: /sudo\s+/i, desc: "Elevated privilege command" },
      { pattern: /symlink|ln\s+-s/i, desc: "Symlink creation (path traversal)" },
      { pattern: /base64\s+-d|base64\s+--decode/i, desc: "Base64 decode (obfuscation)" },
      { pattern: /\$\(.*\)/i, desc: "Command substitution" },
      { pattern: /`[^`]+`/i, desc: "Backtick command substitution" },
    ];

    for (const { pattern, desc } of suspiciousPatterns) {
      if (pattern.test(instructions)) {
        warnings.push(`⚠️ ${desc}`);
      }
    }

    return { safe: warnings.length === 0, warnings };
  }

  // ── Encrypted Secrets ────────────────────────────────────────

  private getEncryptionKey(): Buffer {
    // Derive from machine-specific data + app secret
    const machineId = process.env.USER || "gravityclaw";
    const hash = crypto.createHash("sha256").update(`gravityclaw-vault-${machineId}`).digest();
    return hash;
  }

  /**
   * Encrypt a secret value.
   */
  encryptSecret(plaintext: string): string {
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
    let encrypted = cipher.update(plaintext, "utf-8", "hex");
    encrypted += cipher.final("hex");
    return `${iv.toString("hex")}:${encrypted}`;
  }

  /**
   * Decrypt a secret value.
   */
  decryptSecret(ciphertext: string): string {
    const key = this.getEncryptionKey();
    const [ivHex, encrypted] = ciphertext.split(":");
    const iv = Buffer.from(ivHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
    let decrypted = decipher.update(encrypted, "hex", "utf-8");
    decrypted += decipher.final("utf-8");
    return decrypted;
  }

  // ── Config Access ────────────────────────────────────────────

  getConfig(): SecurityConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<SecurityConfig>): void {
    this.config = this.enforceBaselinePolicy({ ...this.config, ...updates });
    this.saveConfig(this.config);
  }
}

// Singleton
export const security = new SecurityManager();
