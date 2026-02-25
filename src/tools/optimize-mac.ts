import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { runFullOptimization } from "../mac-optimizer.js";

export const optimizeMacDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "optimize_mac",
    description: "Launch a full system optimization sweep. Clears caches, logs, purges memory, and offloads aging screenshots to Dropbox. Use this when the system feels slow or disk space is low.",
    parameters: {
      type: "object",
      properties: {},
      required: []
    }
  }
};

export async function executeOptimizeMac(): Promise<string> {
  try {
    // We run it without bot/ownerId here as it's triggered by the agent via tool call
    // The agent will report the results themselves.
    await runFullOptimization();
    return "✅ Mac Optimization sweep completed successfully. Files were backed up to Dropbox before deletion.";
  } catch (err: any) {
    return `❌ Mac Optimization failed: ${err.message}`;
  }
}
