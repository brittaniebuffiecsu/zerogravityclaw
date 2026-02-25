import { resolveEntitlements } from "../subscription.js";
import { getToolDefinitionsForCurrentPlan, executeTool } from "../tools/index.js";

async function verifyBuild(type: "public" | "personal") {
  console.log(`\n🔍 VERIFYING BUILD TYPE: ${type.toUpperCase()}`);
  process.env.BUILD_TYPE = type;

  const entitlements = resolveEntitlements();
  console.log(`Plan: ${entitlements.planName} (${entitlements.plan})`);
  console.log(`App Store Compliant: ${entitlements.appStoreCompliant}`);

  const tools = getToolDefinitionsForCurrentPlan();
  const toolNames = tools
    .filter((tool) => Boolean(tool.function?.name))
    .map((tool) => String(tool.function?.name));
  
  const dangerousTools = ["write_file", "run_command", "mac_gui_control", "bad_bitch_mode"];
  const presentDangerous = dangerousTools.filter(t => toolNames.includes(t));

  if (type === "public") {
    if (presentDangerous.length > 0) {
      console.error(`❌ FAILED: Dangerous tools exposed in PUBLIC build: ${presentDangerous.join(", ")}`);
    } else {
      console.log(`✅ SUCCESS: Dangerous tools filtered from PUBLIC build.`);
    }

    // Try executing a blocked tool
    const result = await executeTool("run_command", { command: "whoami" });
    if (result.includes("locked")) {
      console.log(`✅ SUCCESS: run_command execution blocked.`);
    } else {
      console.error(`❌ FAILED: run_command execution NOT blocked! Result: ${result}`);
    }
  } else {
    const missingDangerous = dangerousTools.filter(t => !toolNames.includes(t));
    if (missingDangerous.length > 0) {
      console.error(`❌ FAILED: Personal build missing tools: ${missingDangerous.join(", ")}`);
    } else {
      console.log(`✅ SUCCESS: All tools available in PERSONAL build.`);
    }
  }
}

async function run() {
  await verifyBuild("public");
  await verifyBuild("personal");
}

run().catch(console.error);
