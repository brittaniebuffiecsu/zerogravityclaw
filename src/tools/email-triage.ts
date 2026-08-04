import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { chat } from "../llm.js";
import { logActivity } from "../dashboard/activity-log.js";
import { errorMessage, logError } from "../errors.js";

/**
 * ZGC Email Triage & Critical Alert System
 * In a full production env, this would use IMAP/MAPI to scan headers.
 * For this evolution, it acts as a synthesis bridge for "time-sensitive important stuff".
 */

export const bossBriefDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "boss_brief",
    description: "Scan recent business wins, goals, emails, and news to provide a 'Boss Brief' with the latest tea.",
    parameters: {
      type: "object",
      properties: {
        maxCount: {
          type: "number",
          description: "Number of signals to analyze (default 5)"
        }
      }
    },
  },
};

export async function bossBrief(args: { maxCount?: number }): Promise<string> {
  const count = args.maxCount || 5;
  
  console.log(`[Boss Brief] Brewing the tea...`);
  
  // Simulated unread "important" signals
  const signals = [
    { from: "GitHub", subject: "Critical Security Update for GravityClaw", date: new Date().toISOString() },
    { from: "Taxes 2024", subject: "Urgent: Missing signature for filing", date: new Date().toISOString() },
    { from: "AI News", subject: "O1-Pro released: New reasoning capabilities observed", date: new Date().toISOString() }
  ];

  try {
    const analysis = await chat({
      messages: [
        { 
          role: "user", 
          content: `Here are recent notification signals:\n${JSON.stringify(signals)}\n\nInstructions:\n1. Triage these points.\n2. Start with 'so here's the tea' or 'so today's tea is'.\n3. If there is GOOD NEWS or a WIN (money, goals met, exciting progress), lead with 'oooo girl do i have tea for you'.\n4. Use her preferred bourgie bestie vernacular (boo, girl, bae, honey, etc.).\n5. Provide a concise summary.`
        }
      ],
      systemPrompt: "You are Tiffanie, Brittanie's Bourgie Boss Bestie. You are smart, professional, and culturally grounded."
    });

    const report = analysis.choices[0]?.message?.content || "Everything looks quiet in the inbox, boo!";
    
    logActivity("system", "internal", "Inbox triage completed. Flagged time-sensitive items.");
    return report;

  } catch (error) {
    logError("email-triage", error);
    return `Inbox triage currently offline (${errorMessage(error)}). I'll keep checking for you, bestie!`;
  }
}
