import { runAgent } from "./agent.js";
import { logActivity } from "./dashboard/activity-log.js";
import { bot, sendAdminNotification } from "./bot.js";
import { config } from "./config.js";
import { CORE_IDLE_SUBAGENT_NAMES } from "./elite-agent-team.js";

/**
 * 🛡️ Elite Guard Daily Audit
 * 
 * Conducts a deep-dive scan of the codebase using the 4 main subagents.
 * Finds bugs, optimizes performance, and suggests upgrades.
 */
export async function runEliteGuardAudit(): Promise<void> {
  console.log("🛡️ [Elite Guard] Starting Daily Codebase Audit...");
  logActivity("system", "internal", "Elite Guard Daily Audit triggered.");

  const auditPrompt = `
    DAILY CODEBASE AUDIT: "Tiffanie, lead your Elite Guard in a full sweep of the ZGC codebase (./src)."
    
    MISSION:
    1. **Bugs & Leaks**: Spot any potential crashes, logic errors, or memory leaks.
    2. **Architecture**: App Architecture God, evaluate if our modules are staying lean.
    3. **Upgrades**: Full-Stack Builder Genius, find a way to make us 10% faster or more capable today.
    4. **UX/Product**: UX Product Design Director & Business Ops Commander, find a product-market gap we can fill.
    
    Produce a concise 'ZGC Improvement Report' for Brittanie.
  `;

  try {
    const report = await runAgent(auditPrompt, "You are Tiffanie leading a mandatory Elite Guard engineering audit. Be critical, be brilliant, and be proactive.");
    
    const finalReport = `🛡️ **Elite Guard Daily Audit Report**\n\n${report}`;
    
    // Send to admin
    await sendAdminNotification(finalReport);
    
    logActivity("system", "internal", "Elite Guard Daily Audit completed successfully.");
    console.log("🛡️ [Elite Guard] Audit complete. Report sent.");
    
  } catch (err: any) {
    console.error("  ❌ Elite Guard Audit failed:", err.message);
    logActivity("error", "internal", `Elite Guard Audit failed: ${err.message}`);
  }
}
