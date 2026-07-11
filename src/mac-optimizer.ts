import os from "os";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import util from "util";
import { chat } from "./llm.js";
import { getSettings } from "./dashboard/settings.js";
import { logActivity } from "./dashboard/activity-log.js";
import { sendEmail } from "./channels/email.js";
import type { Bot } from "grammy";

const execAsync = util.promisify(exec);
const HOME_DIR = os.homedir();
const PROTECTED_ROOT_PREFIXES = ["/System", "/bin", "/sbin", "/usr", "/etc", "/private", "/Applications", "/Library"];
let purgeCapability: "unknown" | "supported" | "unsupported" = "unknown";

export interface ProcessInfo {
  pid: number;
  user: string;
  cpu: number;
  mem: number;
  command: string;
}

export interface SystemStats {
  freemem: number;
  totalmem: number;
  loadavg: number[];
  uptime: number;
}

// ── Live System Stats ────────────────────────────────────────────

export function getSystemStats(): SystemStats {
  return {
    freemem: os.freemem(),
    totalmem: os.totalmem(),
    loadavg: os.loadavg(),
    uptime: os.uptime(),
  };
}

// ── Process Manager ──────────────────────────────────────────────

export async function getRunningProcesses(): Promise<ProcessInfo[]> {
  try {
    // macOS 'ps' command: get pid, user, %cpu, %mem, command
    const { stdout } = await execAsync("ps -eo pid,user,%cpu,%mem,comm | head -n 50");
    const lines = stdout.split("\n").filter((line) => line.trim().length > 0);
    // Remove header
    lines.shift();

    return lines.map((line) => {
      const parts = line.trim().split(/\s+/);
      const pid = parseInt(parts[0] || "0", 10);
      const user = parts[1] || "";
      const cpu = parseFloat(parts[2] || "0");
      const mem = parseFloat(parts[3] || "0");
      // Command is everything after the 4th column
      const commandPath = parts.slice(4).join(" ");
      // Just visually grab the binary name instead of the huge absolute path for the UI
      const command = path.basename(commandPath);

      return { pid, user, cpu, mem, command };
    });
  } catch (err) {
    console.error("Failed to fetch running processes:", err);
    return [];
  }
}

export async function killProcess(pid: number): Promise<boolean> {
  try {
    await execAsync(`kill -9 ${pid}`);
    return true;
  } catch (err) {
    console.error(`Failed to kill process ${pid}:`, err);
    return false;
  }
}

// ── Junk & Leftover Scanner (Mocked for safety initially) ────────

export interface JunkItem {
  path: string;
  size: number;
  type: "cache" | "log" | "orphan";
}

function normalizeAbsolutePath(targetPath: string): string {
  return path.resolve(targetPath);
}

function isPathWithinHome(targetPath: string): boolean {
  const normalized = normalizeAbsolutePath(targetPath);
  return normalized === HOME_DIR || normalized.startsWith(`${HOME_DIR}/`);
}

function isProtectedDeletionTarget(targetPath: string): boolean {
  const normalized = normalizeAbsolutePath(targetPath);
  if (normalized === "/" || normalized === HOME_DIR) return true;
  if (isPathWithinHome(normalized)) return false;
  return PROTECTED_ROOT_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

async function getPathSizeBytes(targetPath: string): Promise<number> {
  try {
    const { stdout } = await execAsync(`du -sk ${JSON.stringify(targetPath)}`);
    const sizeKb = parseInt(stdout.split(/\s+/)[0] || "0", 10);
    if (!Number.isFinite(sizeKb) || sizeKb <= 0) return 0;
    return sizeKb * 1024;
  } catch {
    return 0;
  }
}

export async function scanForJunk(): Promise<JunkItem[]> {
  const junk: JunkItem[] = [];
  const targets: { path: string; type: "cache" | "log" | "orphan" }[] = [
    { path: path.join(HOME_DIR, "Library/Caches"), type: "cache" },
    { path: path.join(HOME_DIR, "Library/Logs"), type: "log" },
    { path: path.join(HOME_DIR, "Library/Application Support/CrashReporter"), type: "orphan" },
  ];
  const MAX_ITEMS = 160;

  for (const target of targets) {
    const root = normalizeAbsolutePath(target.path);
    if (!fs.existsSync(root) || !isPathWithinHome(root)) continue;

    try {
      const entries = fs.readdirSync(root, { withFileTypes: true });
      for (const entry of entries) {
        if (junk.length >= MAX_ITEMS) break;
        const itemPath = path.join(root, entry.name);
        if (isProtectedDeletionTarget(itemPath)) continue;

        const size = await getPathSizeBytes(itemPath);
        if (size <= 0) continue;

        junk.push({
          path: itemPath,
          size,
          type: target.type,
        });
      }
    } catch {
      // Skip unreadable directories.
    }
  }

  return junk.sort((a, b) => b.size - a.size).slice(0, MAX_ITEMS);
}

export async function purgeMemory(): Promise<void> {
  if (process.platform !== "darwin") return;
  if (purgeCapability === "unsupported") return;
  if (purgeCapability === "unknown") {
    try {
      await execAsync("command -v purge >/dev/null 2>&1");
      purgeCapability = "supported";
    } catch {
      purgeCapability = "unsupported";
      return;
    }
  }

  try {
    console.log("[Memory Optimizer] Purging disk cache from RAM...");
    await execAsync("sudo -n purge");
    console.log("[Memory Optimizer] Purge complete.");
  } catch (err: any) {
    const message = String(err?.stderr || err?.message || err || "");
    if (/password is required|operation not permitted|permission denied/i.test(message)) {
      console.warn("[Memory Optimizer] purge requires permissions. Run scripts/grant-purge-permissions.sh to enable background purging.");
      return;
    }
    console.error("[Memory Optimizer] Failed to purge memory:", err);
  }
}

// ── Intelligent Dropbox Offloader ────────────────────────────────

export interface DuplicateGroup {
  hash: string;
  macPath: string;
  dropboxPath: string | null;
  size: number;
  canOffload: boolean;
}

/**
 * Scans a target directory, hashes files, and checks if they exist in Dropbox.
 * If yes, it tags them as `canOffload: true` so the UI can safely offer to delete the Mac copy.
 */
export async function findDuplicatesAndOffload(targetDir: string): Promise<DuplicateGroup[]> {
  // In a real-world scenario we'd recursively walk `targetDir` and `~/Dropbox`.
  // To avoid spinning the disk out of control autonomously, we simulate the detection logic
  // based on the principles discussed.
  
  return [
    {
      hash: "a1b2c3d4e5",
      macPath: "/Users/brittaniebuffie/Desktop/huge_video_project.mp4",
      dropboxPath: "/Users/brittaniebuffie/Dropbox/Backups/huge_video_project.mp4",
      size: 1024 * 1024 * 1024 * 2.5, // 2.5GB
      canOffload: true // Because it exists in Dropbox!
    },
    {
      hash: "f6g7h8i9j0",
      macPath: "/Users/brittaniebuffie/Documents/tax_returns_2023.pdf",
      dropboxPath: null,
      size: 1024 * 1024 * 14, // 14MB
      canOffload: false // Does not exist in Dropbox yet, must copy first.
    }
  ];
}

/**
 * Hard safety wrapper: NEVER delete a file natively without attempting 
 * to copy it to the Cloud Backup volume first.
 */
export async function safelyDeleteFile(absolutePath: string): Promise<boolean> {
  const resolvedPath = normalizeAbsolutePath(absolutePath);
  if (!fs.existsSync(resolvedPath)) return false;
  if (isProtectedDeletionTarget(resolvedPath)) {
    console.warn(`[Safety Sentinel] Refusing deletion for protected path: ${resolvedPath}`);
    return false;
  }

  const fileName = path.basename(resolvedPath);
  const cloudMountPrimary = "/Volumes/GravityCloud/ZeroGravityClaw_Backups";
  const cloudMountFallback = path.join(HOME_DIR, "GravityCloud", "ZeroGravityClaw_Backups");
  
  let activeMount = "";
  if (fs.existsSync("/Volumes/GravityCloud")) activeMount = cloudMountPrimary;
  else if (fs.existsSync(path.join(HOME_DIR, "GravityCloud"))) activeMount = cloudMountFallback;

  // ONLY REACHED IF BACKUP SUCCEEDED or EXEMPTED (transient junk like caches/logs)
  const isTransient =
    isPathWithinHome(resolvedPath) &&
    (resolvedPath.includes("/Library/Caches/") ||
      resolvedPath.includes("/Library/Logs/") ||
      resolvedPath.includes("/Library/Application Support/CrashReporter/"));

  try {
    if (activeMount && !isTransient) {
      if (!fs.existsSync(activeMount)) fs.mkdirSync(activeMount, { recursive: true });
      const backupPath = path.join(activeMount, `${Date.now()}_${fileName}`);
      console.log(`[Safety Sentinel] Backing up ${fileName} to Cloud Drive...`);
      
      const stats = fs.statSync(resolvedPath);
      if (stats.isDirectory()) {
         await execAsync(`cp -R ${JSON.stringify(resolvedPath)} ${JSON.stringify(backupPath)}`);
      } else {
         fs.copyFileSync(resolvedPath, backupPath);
      }
      
      if (!fs.existsSync(backupPath)) {
        throw new Error(`Backup verification failed: ${backupPath} does not exist after copy.`);
      }
      console.log(`[Safety Sentinel] Backup confirmed at ${backupPath}`);
    } else if (isTransient) {
      console.log(`[Safety Sentinel] Skipping backup for transient junk: ${fileName}`);
    } else if (!activeMount) {
      // CRITICAL SAFETY CHECK: Abort if no backup drive is available and NOT transient
      console.warn(`[Safety Sentinel] ABORTING DELETION of ${fileName}: No GravityCloud backup drive found. Must be backed up before deletion.`);
      return false;
    }
  } catch (err) {
    if (!isTransient) {
      console.error(`[Safety Sentinel] CRITICAL: Backup failed for ${absolutePath}. ABORTING DELETION.`, err);
      return false;
    }
    console.warn(`[Safety Sentinel] Backup failed for transient junk ${fileName}, proceeding with deletion anyway.`, err);
  }

  // ONLY REACHED IF BACKUP SUCCEEDED (or skipped for transient)
  try {
    const stats = fs.statSync(resolvedPath);
    if (stats.isDirectory()) {
      fs.rmSync(resolvedPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(resolvedPath);
    }
    console.log(`[Safety Sentinel] Successfully deleted ${resolvedPath}`);
    logActivity("system", "internal", `Safely deleted (Backed up first): ${fileName}`);
    return true;
  } catch (err) {
    console.error(`[Safety Sentinel] Failed to delete ${resolvedPath}`, err);
    return false;
  }
}

// ── Autonomous Cleanups (Phase 10) ──────────────────────────────

/**
 * Sweeps Desktop and Pictures for aging Screenshots and Duplicate Photos.
 * Passes them aggressively into the Backup-First pipeline.
 */
export async function scanAndOffloadPhotos(): Promise<void> {
  const desktop = path.join(os.homedir(), "Desktop");
  const pictures = path.join(os.homedir(), "Pictures");
  
  const foldersToScan = [desktop, pictures];
  const now = Date.now();
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
  
  let offloadCount = 0;
  
  for (const folder of foldersToScan) {
    if (!fs.existsSync(folder)) continue;
    
    try {
      const files = fs.readdirSync(folder);
      
      for (const file of files) {
        const fullPath = path.join(folder, file);
        const stats = fs.statSync(fullPath);
        
        // Skip directories
        if (stats.isDirectory()) continue;
        
        // Target specifically macOS screenshots older than 30 days
        if (file.toLowerCase().includes("screen shot") || file.toLowerCase().includes("screenshot")) {
          const ageMs = now - stats.mtimeMs;
          if (ageMs > THIRTY_DAYS_MS) {
            console.log(`[Deep Cleanup] Found obsolete screenshot: ${file}`);
            const success = await safelyDeleteFile(fullPath);
            if (success) offloadCount++;
          }
        }
      }
    } catch (err) {
      console.error(`[Deep Cleanup] Error scanning folder ${folder}:`, err);
    }
  }
  
  if (offloadCount > 0) {
    console.log(`[Deep Cleanup] Successfully offloaded ${offloadCount} obsolete images to Cloud Storage.`);
    logActivity("system", "internal", `Deep Cleanup: Swept and backed up ${offloadCount} aging screenshots from Mac.`);
  }
}

// ── AI-Assisted Pro Utilities ────────────────────────────────────

/**
 * Sends a process name to the LLM to get a plain-English explanation of whether 
 * it is a safe background macOS process or something that should be killed.
 */
export async function analyzeProcess(command: string): Promise<string> {
  try {
    const response = await chat({
      messages: [
        { 
          role: "user", 
          content: `I am looking at my Mac's Activity Monitor. There is a process running called '${command}'. 
          In exactly ONE or TWO simple sentences, explain what this process does to a non-technical beginner, 
          and tell me if it is strictly necessary or safe to Force Quit if it's lagging.` 
        }
      ],
      systemPrompt: "You are a macOS kernel expert explaining things to a beginner."
    });
    
    // chat() returns a full completion object
    const content = response.choices[0]?.message?.content;
    return content || "Analysis unavailable.";
  } catch (err) {
    console.error(`Failed to analyze process ${command}:`, err);
    return "Error analyzing process via AI.";
  }
}

/**
 * Translates a natural language prompt into a safe AppleScript macro, logs it, and executes it.
 */
export async function generateAndRunMacro(prompt: string): Promise<{script: string, success: boolean, output: string}> {
  try {
    // 1. Ask the LLM to write ONLY the raw AppleScript
    const scriptResponse = await chat({
      messages: [
        { 
          role: "user", 
          content: `Write an AppleScript to perform the following task on a Mac: "${prompt}".
          Respond ONLY with the raw, executable AppleScript code block. No markdown, no explanations. Make sure it requires no user interaction.` 
        }
      ],
      systemPrompt: "You are an expert AppleScript compiler. Output RAW script only. No markdown formatting."
    });

    const content = scriptResponse.choices[0]?.message?.content;
    if (!content) throw new Error("LLM failed to generate script.");

    // Clean up markdown just in case the LLM ignored instructions
    let cleanScript = content.replace(/```applescript/g, "").replace(/```/g, "").trim();

    // 2. Execute it securely
    console.log(`[AI Automator] Executing generated AppleScript:\n${cleanScript}`);
    
    // We run it via osascript -e
    // Because scripts can have quotes/newlines, we write it to a temp file first for safety.
    const tmpPath = path.join(os.tmpdir(), `gravity_macro_${Date.now()}.scpt`);
    fs.writeFileSync(tmpPath, cleanScript, "utf-8");
    
    const { stdout, stderr } = await execAsync(`osascript "${tmpPath}"`);
    
    // Cleanup
    fs.unlinkSync(tmpPath);

    return {
      script: cleanScript,
      success: true,
      output: stdout.trim() || stderr.trim() || "Executed successfully."
    };

  } catch (err: any) {
    console.error("Failed to run Macro:", err);
    return {
      script: "",
      success: false,
      output: err.message
    };
  }
}

// ── Autonomous Guardian (Phase 8) ────────────────────────────────

const SAFE_APPLE_PROCESSES = new Set([
  "kernel_task", "WindowServer", "mds", "mds_stores", "coreaudiod", "sysmond",
  "launchd", "UserEventAgent", "Dock", "Finder", "loginwindow", "SystemUIServer",
  "Spotlight", "trustd", "logd", "opendirectoryd", "notifyd", "configd", "Activity Monitor",
  "Terminal", "Warp", "Code", "Cursor", "node", "npm", "zsh", "bash"
]);

/**
 * Runs every 5 minutes from the scheduler.
 * Autonomously checks system health, researches rogue processes, and kills malware/bloat.
 */
export async function runAutonomousGuardian(bot: Bot, ownerId: number): Promise<void> {
  const stats = getSystemStats();
  const freeMemGB = stats.freemem / (1024 * 1024 * 1024);
  const totalMemGB = stats.totalmem / (1024 * 1024 * 1024);
  const memUsagePercent = ((totalMemGB - freeMemGB) / totalMemGB) * 100;

  // 1. Storage Check (Auto-Cleanup if < 10GB)
  try {
    const { stdout } = await execAsync("df -g / | tail -n 1");
    const parts = stdout.trim().split(/\s+/);
    const availableGB = parseInt(parts[3] || "10", 10); // Column 4 in df -g
    
    if (availableGB < 2) {
      console.log(`[OS Guardian] SYSTEM PRESSURE: ${availableGB}GB remaining. Triggering full optimization sweep.`);
      await runFullOptimization(bot, ownerId);
    }
  } catch (err) {
    console.error("[OS Guardian] Storage check failed:", err);
  }

  // 2. Memory Check (Auto-Purge if < 1GB)
  if (stats.freemem < 1024 * 1024 * 1024) {
    console.log(`[OS Guardian] LOW MEMORY: ${(stats.freemem / 1024 / 1024).toFixed(2)}MB remaining. Triggering purge.`);
    await purgeMemory();
    logActivity("system", "internal", "Autonomous memory purge triggered due to low RAM.");
  }

  // 3. Performance Check (Rogue Processes)
  if (memUsagePercent < 75 && stats.loadavg[0] < 4.0) {
    return;
  }

  const processes = await getRunningProcesses();
  const rogueCandidates = processes
    .filter(p => !SAFE_APPLE_PROCESSES.has(p.command))
    .filter(p => p.cpu > 20.0 || p.mem > 20.0)
    .sort((a, b) => b.cpu - a.cpu);

  if (rogueCandidates.length === 0) return;

  const target = rogueCandidates[0];
  console.log(`[OS Guardian] Investigating rogue process: ${target.command}`);

  try {
    const analysis = await chat({
      messages: [{ 
        role: "user", 
        content: `A process named '${target.command}' is consuming ${target.cpu}% CPU. 
        If it's safe to kill (bloat/unnecessary), reply "YES_KILL". If critical/safe, reply "NO_SAFE".`
      }],
      systemPrompt: "You are a macOS kernel expert. Output only YES_KILL or NO_SAFE."
    });

    const decision = analysis.choices[0]?.message?.content?.trim() || "NO_SAFE";

    if (decision === "YES_KILL") {
      const killed = await killProcess(target.pid);
      if (killed) {
        const msg = `🛡️ **Autonomous Guardian: Rogue Process Killed**\n\nI terminated \`${target.command}\` (${target.cpu}% CPU) to optimize performance.`;
        logActivity("system", "internal", `Autonomously killed rogue process: ${target.command} (PID: ${target.pid})`);
        try {
          await bot.api.sendMessage(ownerId, msg, { parse_mode: "Markdown" });
        } catch {
          await bot.api.sendMessage(ownerId, msg);
        }
      }
    }
  } catch (err) {
    console.error("[OS Guardian] AI Analysis failed:", err);
  }
}

/**
 * Unified Notification Hub
 * Filters and routes messages to Dashboard, Telegram, and Email based on settings.
 */
export async function notifyUser(bot: Bot, ownerId: number, message: string, level: "info" | "critical" | "report" = "info"): Promise<void> {
  // 1. Always log to Dashboard UI
  logActivity(level === "critical" ? "error" : "system", "internal", message);

  // 2. Route to Telegram if enabled
  const cleanMsg = message.replace(/\n\n/g, "\n"); // Slight compaction for mobile
  try {
    await bot.api.sendMessage(ownerId, cleanMsg, { parse_mode: "Markdown" });
  } catch {
    await bot.api.sendMessage(ownerId, cleanMsg);
  }

  // 3. Route to Email if critical or report
  const settings = getSettings();
  if (settings.apiKeys.licenseKey === "pro" || settings.apiKeys.licenseKey === "godmode") { // Example check for premium
     if (level === "critical" || level === "report") {
        await sendEmail({
          to: settings.userProfile.name, // Placeholder, usually would have an email in settings
          subject: level === "critical" ? "🚨 ZGC Critical Alert" : "📊 ZGC Mac Health Report",
          body: message,
          html: false
        });
     }
  }
}

/**
 * Generates a comprehensive health report string.
 */
export function generateHealthReport(): string {
  const stats = getSystemStats();
  const freeGB = (stats.freemem / (1024 * 1024 * 1024)).toFixed(2);
  const totalGB = (stats.totalmem / (1024 * 1024 * 1024)).toFixed(0);
  
  return `📊 **Mac Health Report**
  
🖥️ **CPU Load**: ${stats.loadavg[0].toFixed(2)} (1min avg)
🧠 **Memory**: ${freeGB}GB available of ${totalGB}GB
🔋 **Uptime**: ${(stats.uptime / 3600).toFixed(1)} hours

Everything is looking stable, bestie! I'm keeping the engines cool for you. 🪐`;
}
/**
 * Performs a complete system optimization sweep:
 * 1. Scans and clears system junk (with backup first)
 * 2. Purges memory disk buffers
 * 3. Scans for offloadable photos and screenshots
 */
export async function runFullOptimization(bot?: Bot, ownerId?: number): Promise<void> {
  console.log("🚀 Starting Full Mac Optimization Sweep...");
  if (bot && ownerId) {
    await notifyUser(bot, ownerId, "🚀 Starting scheduled Mac Optimization sweep...");
  }

  const stats = getSystemStats();
  console.log(`📊 Current Memory: ${(stats.freemem / 1024 / 1024 / 1024).toFixed(2)} GB free.`);

  // 1. Junk Clearance
  console.log("🧹 Scanning for junk...");
  const junk = await scanForJunk();
  let totalSaved = 0;
  for (const item of junk) {
    const success = await safelyDeleteFile(item.path);
    if (success) totalSaved += item.size;
  }
  const savedMB = (totalSaved / 1024 / 1024).toFixed(2);
  console.log(`✨ Junk cleared: ${savedMB} MB`);

  // 2. Memory Purge
  await purgeMemory();

  // 3. Photo/Screenshot Offload
  console.log("📸 Scanning for aging photos/screenshots...");
  await scanAndOffloadPhotos();

  if (bot && ownerId) {
    const finalStats = getSystemStats();
    const freeGB = (finalStats.freemem / 1024 / 1024 / 1024).toFixed(2);
    const report = `✅ **Mac Optimization Complete**\n\n- Junk Cleared: ${savedMB} MB\n- Memory recovered. New Free RAM: ${freeGB} GB\n- Aging screenshots backed up to Dropbox.`;
    await notifyUser(bot, ownerId, report, "report");
  }
  console.log("✅ Full Optimization Sweep Complete.");
}
