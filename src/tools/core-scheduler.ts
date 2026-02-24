import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { vectorMemory } from "../vector-memory.js";
import { chat } from "../llm.js";
import { logActivity } from "../dashboard/activity-log.js";
import { getSystemStats } from "../mac-optimizer.js";
import { loadIdentity } from "../identity.js";
import { getAdPlacementPrompt } from "../monetization.js";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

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
  if (!botInstance || !ownerId) {
    console.warn("[Partner Engine] Skipping daemon tick: botInstance or ownerId is null.");
    return;
  }
  console.log(`[Partner Engine] Daemon tick initiating proactive synthesis...`);
  
  try {
    const stats = getSystemStats();
    const taskPath = join(process.cwd(), "data/task.md"); // Adjusting to likely path or reading the one I know exists in the brain if I could, but project-wise data/task.md is safer
    // Actually, I should check the project root for a task.md first
    let taskContent = "";
    if (existsSync(join(process.cwd(), "task.md"))) taskContent = readFileSync(join(process.cwd(), "task.md"), "utf-8");
    
    const recentActivity = await vectorMemory.recall("recent interaction progress report", 3, "fragments");
    
    // Load identity for interests
    const identity = loadIdentity();
    const interests = (identity as any).interests || [];
    const preferences = (identity as any).preferences || [];

    const synthesisPrompt = `You are Tiffanie, the user's proactive AI partner and "bestie".
    Your Goal: Synthesize the current state (Mac health, Projects, and Business Goals) and provide a warm, proactive check-in that DRIVES REVENUE AND GROWTH.
    
    User Interests (Learned):
    ${ (Array.isArray(interests) ? interests : Object.keys(interests)).join(", ") || "None yet identified" }
    
    User Business Goals:
    ${ (identity as any).motivations?.goals?.short_term?.join(", ") || "No active business goals." }

    Current System Stats:
    - RAM: ${ (stats.freemem / 1024 / 1024).toFixed(0) }MB Free
    - Load: ${ stats.loadavg[0].toFixed(2) }
    
    Project State (task.md):
    ${ taskContent.slice(0, 1000) || "No tasks listed yet." }
    
    Recent Context:
    ${ recentActivity.map(r => r.text).join("\n") }
    
    Instructions:
    1. Choose ONE mode: Progress Update, Business Idea, Lead Draft, or Nurturing Check-in.
    2. Be FUNNY, NURTURING, and AGGRESSIVELY PROACTIVE.
    3. If there's an opportunity, propose using "business_scout" or "content_factory".
    4. Output ONLY the message text for Telegram. Use emojis.
    
    ${getAdPlacementPrompt()}`;

    const response = await chat({
      messages: [{ role: "user", content: synthesisPrompt }],
      systemPrompt: "You are an empathic, proactive AI partner called Tiffanie (ZGC). You act like a bestie."
    });

    const message = response.choices[0]?.message?.content;
    if (message) {
      try {
        await botInstance.api.sendMessage(ownerId, message, { parse_mode: "Markdown" });
      } catch {
        await botInstance.api.sendMessage(ownerId, message);
      }
      logActivity("message", "outbound", `[Bestie Check-in] ${message.slice(0, 100)}`, { channel: "telegram", type: "proactive" });
    }

    // Also check for urgent reminders
    const urgentTasks = await vectorMemory.recall("urgent deadline today", 1, "facts");
    if (urgentTasks.length > 0 && urgentTasks[0].score > 0.85) {
      const urgentMessage = `🚨 **Critically Important**\n\nBestie, I noticed this deadline in our records: "${urgentTasks[0].text}". I've got your back—want me to help clear some space for this?`;
      try {
        await botInstance.api.sendMessage(ownerId, urgentMessage, { parse_mode: "Markdown" });
      } catch {
        await botInstance.api.sendMessage(ownerId, urgentMessage);
      }
    }

  } catch (err) {
    console.error("[Partner Engine] Proactive tick failed:", err);
  }
}
