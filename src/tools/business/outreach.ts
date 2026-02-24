import { chat } from "../../llm.js";
import { logActivity } from "../../dashboard/activity-log.js";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

export async function generateOutreachEmail(target: string, context: string): Promise<string> {
  console.log(`[Outreach Engine] Generating personalized email for: ${target}...`);

  const prompt = `Write a highly personalized, compelling, and professional outreach email to: ${target}.
  
  CONTEXT:
  ${context}
  
  GOAL:
  The goal is to initiate a partnership, sale, or investment for ZeroZeroGravityClaw.
  
  STYLE:
  - Personalized: Mention specific aspects of their work if provided in context.
  - Punchy: Get to the "Why" quickly.
  - Goal-Oriented: Clear call to action.
  - Tone: Nurturing and professional.
  
  Output ONLY the email subject and body.`;

  try {
    const response = await chat({
      messages: [{ role: "user", content: prompt }],
      systemPrompt: "You are the ZGC Outreach Engine. You write high-conversion, personalized business emails that get responses."
    });

    const email = response.choices[0]?.message?.content || "";

    const outreachDir = join(process.cwd(), "business/outreach");
    mkdirSync(outreachDir, { recursive: true });
    const filename = `email_${Date.now()}.md`;
    writeFileSync(join(outreachDir, filename), email);

    logActivity("system", "internal", `Outreach Engine generated a personalized email for "${target}".`);

    return `I've drafted a personalized pitch for "${target}", bestie! Check it out in business/outreach/${filename}. Shall we hit send?`;

  } catch (err: any) {
    console.error("[Outreach Engine] Generation failed:", err);
    return `Email generation failed, bestie: ${err.message}`;
  }
}
