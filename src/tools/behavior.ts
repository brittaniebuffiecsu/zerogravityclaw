// ── Dynamic Behavior Adjustment Tool ─────────────────────────────
// Agent Zero-inspired: lets the AI modify its own behavioral rules.
// Rules are stored in data/behaviour.md, injected into the system prompt.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { chat } from "../llm.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

const DATA_DIR = join(process.cwd(), "data");
const BEHAVIOUR_FILE = join(DATA_DIR, "behaviour.md");

/**
 * Load current behavioral rules.
 */
export function loadBehaviourRules(): string {
  mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(BEHAVIOUR_FILE)) return "";
  return readFileSync(BEHAVIOUR_FILE, "utf-8");
}

export const adjustBehaviorDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "adjust_behavior",
    description:
      "Permanently modify your own behavioral rules. Use when the user asks you to change how you act, respond, or communicate. Rules persist across conversations. Examples: 'always respond in British English', 'sign off every message with 🪐', 'be more concise'.",
    parameters: {
      type: "object",
      properties: {
        rule: {
          type: "string",
          description: "The behavioral rule to add or modify (e.g., 'Always use emoji in responses')",
        },
      },
      required: ["rule"],
    },
  },
};

export async function adjustBehavior(args: Record<string, unknown>): Promise<string> {
  const newRule = String(args.rule ?? "");
  if (!newRule) return "Error: No rule provided.";

  mkdirSync(DATA_DIR, { recursive: true });
  const existingRules = loadBehaviourRules();

  try {
    // Use the LLM to intelligently merge the new rule with existing ones
    const mergeResponse = await chat({
      systemPrompt: `You are a behavioral rule manager. Given existing rules and a new rule, produce a clean, merged ruleset.
Rules:
1. Remove duplicates or conflicting rules (new rule takes priority)
2. Keep rules concise and actionable
3. Output ONLY the final merged rules as a markdown bullet list
4. Maximum 15 rules total
5. If the existing rules are empty, just output the new rule as a single bullet`,
      messages: [
        {
          role: "user",
          content: `Existing rules:\n${existingRules || "(none)"}\n\nNew rule to add:\n${newRule}`,
        },
      ],
      maxTokens: 512,
    });

    const mergedRules = mergeResponse.choices[0]?.message?.content ?? `- ${newRule}`;

    // Write the merged rules
    writeFileSync(
      BEHAVIOUR_FILE,
      `# ZeroZeroGravityClaw — Active Behavioral Rules\n\n${mergedRules}\n`,
      "utf-8"
    );

    return `✅ Behavioral rule updated: "${newRule}"\n\nActive rules:\n${mergedRules}`;
  } catch (err) {
    // Fallback: just append the rule
    const fallback = existingRules
      ? `${existingRules}\n- ${newRule}`
      : `- ${newRule}`;
    writeFileSync(
      BEHAVIOUR_FILE,
      `# ZeroZeroGravityClaw — Active Behavioral Rules\n\n${fallback}\n`,
      "utf-8"
    );
    return `✅ Behavioral rule saved (merge unavailable): "${newRule}"`;
  }
}
