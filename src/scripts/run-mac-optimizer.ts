import { 
  getSystemStats, 
  getRunningProcesses, 
  scanForJunk, 
  findDuplicatesAndOffload, 
  scanAndOffloadPhotos 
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

  console.log("🧹 Scanning for Junk Files...");
  const junk = await scanForJunk();
  for (const item of junk) {
    console.log(`  - Found [${item.type}] (${(item.size / 1024 / 1024).toFixed(2)} MB): ${item.path}`);
  }
  console.log("");

  console.log("🔄 Detecting Offloadable Duplicates...");
  const duplicates = await findDuplicatesAndOffload(os.homedir());
  for (const item of duplicates) {
    console.log(`  - Duplicate (${(item.size / 1024 / 1024).toFixed(2)} MB): ${item.macPath}`);
    if (item.canOffload) {
      console.log(`    ✅ Safe to offload. Backed up at: ${item.dropboxPath}`);
    } else {
      console.log(`    ⚠️ Not yet backed up in Dropbox.`);
    }
  }
  console.log("");

  console.log("📸 Running deep scan and offload on old photos/screenshots...");
  await scanAndOffloadPhotos();
  console.log("");

  console.log("✅ ZeroZeroGravityClaw Mac Optimizer complete!");
}

main().catch(console.error);
