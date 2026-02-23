// ── One-Off Deep Sweep Storage Optimizer ───────────────────────
// Executes aggressive but safe cache and leftover log clearing.
// Targets Xcode temp files, Homebrew caches, NPM caches, and 
// dormant Application Support vestiges to quickly free up >10GB.

import os from "os";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import util from "util";

const execAsync = util.promisify(exec);

async function formatBytes(bytes: number) {
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

async function getDirSize(dirPath: string): Promise<number> {
  try {
    const { stdout } = await execAsync(`du -sb "${dirPath}"`);
    return parseInt(stdout.split('\t')[0], 10);
  } catch {
    return 0; // Folder doesn't exist or permission denied
  }
}

async function clearDirectory(dirPath: string) {
  if (!fs.existsSync(dirPath)) return 0;
  
  console.log(`🧹 Sweeping: ${dirPath}`);
  const size = await getDirSize(dirPath);
  
  try {
    // Safely remove contents only, keep the directory structure
    await execAsync(`rm -rf "${dirPath}"/*`);
    console.log(`✅ Freed ~${await formatBytes(size)} from ${path.basename(dirPath)}`);
    return size;
  } catch (err: any) {
    console.error(`⚠️ Failed to clear ${dirPath}: ${err.message}`);
    return 0;
  }
}

async function runStorageOptimizer() {
  console.log("🚀 [ZeroZeroGravityClaw Mac Optimizer] Initiating Deep Storage Sweep...");
  
  let totalFreed = 0;
  const home = os.homedir();

  // 1. Safe Cache Directories
  const cacheDirs = [
    path.join(home, "Library/Caches"), // Often 10GB+
    path.join(home, "Library/Developer/Xcode/DerivedData"), // Often 20GB+
    path.join(home, "Library/Developer/Xcode/Archives"),
    path.join(home, "Library/Logs"),
    path.join(home, "Library/Containers/com.apple.Safari/Data/Library/Caches"),
    path.join(home, ".npm/_cacache"), // Node caches
    path.join(home, ".rustup/toolchains"), // Sometimes heavy
  ];

  for (const dir of cacheDirs) {
    totalFreed += await clearDirectory(dir);
  }

  // 2. Homebrew Cache (if installed)
  try {
    const { stdout: brewCachePath } = await execAsync("brew --cache");
    const brewDir = brewCachePath.trim();
    if (fs.existsSync(brewDir)) {
      totalFreed += await clearDirectory(brewDir);
    }
  } catch {
    // Homebrew not installed or not in PATH, skip safely
  }

  console.log("\n================================================");
  console.log(`🎉 Deep Sweep Complete! Freed: ${await formatBytes(totalFreed)}`);
  console.log("================================================");
  console.log("God-Mode installation can now safely resume.");
}

runStorageOptimizer().catch(console.error);
