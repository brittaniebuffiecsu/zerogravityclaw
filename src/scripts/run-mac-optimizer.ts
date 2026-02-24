import { 
  getSystemStats, 
  getRunningProcesses, 
  scanForJunk, 
  findDuplicatesAndOffload, 
  scanAndOffloadPhotos,
  purgeMemory,
  safelyDeleteFile
} from "../mac-optimizer.js";
import os from "os";

async function main() {
  console.log("🚀 Starting ZeroZeroGravityClaw Mac Optimizer...\n");

  const stats = getSystemStats();
  console.log("📊 System Stats:");
  console.log(`- Free Memory: ${(stats.freemem / 1024 / 1024 / 1024).toFixed(2)} GB`);
  console.log(`- Total Memory: ${(stats.totalmem / 1024 / 1024 / 1024).toFixed(2)} GB`);
  console.log(`- Load Average: ${stats.loadavg.map(a => a.toFixed(2)).join(", ")}`);
  console.log(`- Uptime: ${(stats.uptime / 3600).toFixed(2)} hours\n`);

  console.log("🧹 Scanning and Cleaning Junk Files...");
  const junk = await scanForJunk();
  let totalSaved = 0;
  for (const item of junk) {
    console.log(`  - Found [${item.type}] (${(item.size / 1024 / 1024).toFixed(2)} MB): ${item.path}`);
    if (item.size > 0) {
      console.log(`    🗑️ Cleaning ${item.path}...`);
      const success = await safelyDeleteFile(item.path);
      if (success) totalSaved += item.size;
    }
  }
  console.log(`\n✨ Total junk cleared: ${(totalSaved / 1024 / 1024).toFixed(2)} MB\n`);
  
  await purgeMemory();

  console.log("\n🔄 Detecting Offloadable Duplicates...");
  const duplicates = await findDuplicatesAndOffload(os.homedir());
  // ... (keeping duplicate logic as scan for now for safety)
  
  console.log("\n📸 Running deep scan and offload on old photos/screenshots...");
  await scanAndOffloadPhotos();
  console.log("");

  console.log("✅ ZeroZeroGravityClaw Mac Optimizer complete!");
}

main().catch(console.error);
