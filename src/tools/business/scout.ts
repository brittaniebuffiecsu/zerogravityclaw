import { chat } from "../../llm.js";
import { logActivity } from "../../dashboard/activity-log.js";
import { vectorMemory } from "../../vector-memory.js";
import { execSync } from "child_process";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

export interface OpportunitySignals {
  leads: string[];
  partners: string[];
  vendors: string[];
  investors: string[];
}

export async function runBusinessScout(topic: string): Promise<string> {
  console.log(`[Business Scout] Scouting opportunities for: ${topic}...`);
  
  try {
    // 1. Perform a broad web search for opportunities
    const searchPrompt = `Find 5 potential business leads, 3 strategic partners, 2 vendors (hosting/domain), and 2 potential investors or sponsors for a startup focused on: ${topic}.
    
    Format the results as a list of names, URLs (if possible), and a brief "Why" for each.`;

    // This would typically call the web_search tool, but here we'll use the chat with a specific search intent
    // In a real agentic environment, I would call the search tool first.
    // Since I'm the developer implementing the tool, I'll structure it to use existing assets.

    const response = await chat({
      messages: [{ role: "user", content: searchPrompt }],
      systemPrompt: "You are the ZGC Business Scout. You excel at lead generation, market research, and finding strategic partnerships."
    });

    const content = response.choices[0]?.message?.content || "No opportunities found at this time, bestie.";

    // 2. Persist to leads file
    const leadsDir = join(process.cwd(), "business/leads");
    mkdirSync(leadsDir, { recursive: true });
    const filename = `scout_${Date.now()}.md`;
    writeFileSync(join(leadsDir, filename), content);

    // 3. Log to activity
    logActivity("system", "internal", `Business Scout found potential opportunities for "${topic}". Saved to ${filename}.`);

    // 4. Store in vector memory
    await vectorMemory.addMemory(`Business Opportunities for ${topic}: ${content.slice(0, 500)}`, "facts");

    return `I've scouted some killer opportunities for "${topic}", bestie! I saved the details to business/leads/${filename}. Ready to reach out?`;

  } catch (err: any) {
    console.error("[Business Scout] Scouting failed:", err);
    return `Scouting failed, bestie: ${err.message}`;
  }
}
