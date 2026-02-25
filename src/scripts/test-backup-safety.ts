import fs from "fs";
import path from "path";
import os from "os";
import { safelyDeleteFile } from "../mac-optimizer.js";

async function test() {
  console.log("🧪 Starting Mac Optimizer Safety Verification...\n");

  const testFile = path.join(os.tmpdir(), `test_file_${Date.now()}.txt`);
  fs.writeFileSync(testFile, "test data");
  console.log(`📝 Created test file: ${testFile}`);

  // Scenario 1: No backup drive
  console.log("\n--- Scenario 1: No backup drive ---");
  // Temporarily ensure backup drive doesn't exist in homedir
  const backupPath = path.join(os.homedir(), "GravityCloud");
  const hadBackup = fs.existsSync(backupPath);
  let backupRenamed = false;
  if (hadBackup) {
    fs.renameSync(backupPath, `${backupPath}_hidden`);
    backupRenamed = true;
  }

  const result1 = await safelyDeleteFile(testFile);
  console.log(`Result: ${result1 ? "DELETED (FAILED SAFETY)" : "NOT DELETED (PASSED SAFETY)"}`);

  // Restore backup dir if it was renamed
  if (backupRenamed) {
    fs.renameSync(`${backupPath}_hidden`, backupPath);
  }

  if (result1 === true) {
    console.error("❌ FAILED: File was deleted without a backup drive!");
    process.exit(1);
  }

  // Scenario 2: With backup drive
  console.log("\n--- Scenario 2: With backup drive ---");
  if (!fs.existsSync(backupPath)) {
    fs.mkdirSync(backupPath, { recursive: true });
  }

  const result2 = await safelyDeleteFile(testFile);
  console.log(`Result: ${result2 ? "DELETED (PASSED SUCCESS CASE)" : "NOT DELETED (FAILED SUCCESS CASE)"}`);

  if (result2 === false) {
    console.error("❌ FAILED: File was not deleted even with a backup drive!");
    process.exit(1);
  }

  console.log("\n✅ Verification Complete: Safety logic is working as expected!");
}

test().catch(console.error);
