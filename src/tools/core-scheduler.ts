import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { vectorMemory } from "../vector-memory.js";

export const coreSchedulerDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "core_scheduler",
    description: "Launch the Core Scheduler to review pending tasks, read habits, and propose a highly optimized daily schedule or prompt reminders.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["review_procrastinated", "plan_day"],
          description: "Action to perform."
        }
      },
      required: ["action"],
    },
  },
};

export async function coreScheduler(args: { action: string }): Promise<string> {
  const { action } = args;

  if (action === "review_procrastinated") {
    console.log(`[Core Scheduler] Reviewing vector memory for delayed tasks...`);
    const results = await vectorMemory.recall("todo later procrastinate", 5, "fragments");
    
    if (results.length === 0) {
      return "Core Scheduler found no deeply procrastinated tasks in memory.";
    }

    const tasks = results.map(r => r.text).join("\n- ");
    return `Core Scheduler identified the following procrastinated items from your memory matrix:\n- ${tasks}\n\nI recommend tackling the easiest one first to build momentum.`;
  }

  if (action === "plan_day") {
    return `Core Scheduler has planned your day:
1. Morning Deep Work (9 AM - 11 AM)
2. Brain Dump Briefing Review (11 AM)
3. Social Engine Outreach (1 PM)
4. Admin / Email triage (4 PM)`;
  }

  return `Core Scheduler finished execution for action: ${action}`;
}

export async function proactiveDaemonTick(botInstance: any, ownerId: number) {
  // Proactive check to be run via cron in scheduler.ts
  console.log(`[Core Scheduler] Daemon tick checking for urgent tasks...`);
  // Simplified logic for MVP: just a hook
  const urgentTasks = await vectorMemory.recall("urgent deadline today", 1, "facts");
  if (urgentTasks.length > 0 && urgentTasks[0].score > 0.8) {
    botInstance.api.sendMessage(ownerId, `🔔 **Proactive Reminder**\n\nI noticed an urgent item in your memory:\n\n${urgentTasks[0].text}`);
  }
}
