import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import {
  getAiLandscape,
  getFeatureDemand,
  getLandscapeCategories,
  getZgcAdoptionMatrix,
  summarizeNativeReplication,
  type AiLandscapeCategory,
} from "../ai-landscape.js";

function normalizeCategory(value: unknown): AiLandscapeCategory | undefined {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return undefined;
  const valid = new Set(getLandscapeCategories());
  return valid.has(raw as AiLandscapeCategory) ? (raw as AiLandscapeCategory) : undefined;
}

function clampLimit(value: unknown, fallback = 10): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.min(50, Math.round(parsed)));
}

export const aiLandscapeDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "ai_landscape",
    description:
      "Competitive AI landscape intelligence for ZGC. Lists ranked tools/technologies, top demanded features, and native replication/adoption plans.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["list", "features", "adoption", "replication_plan"],
          description:
            "Action: 'list' = ranked ecosystem items, 'features' = high-demand feature list, 'adoption' = ZGC adoption matrix, 'replication_plan' = plain-English native build strategy.",
        },
        category: {
          type: "string",
          enum: [
            "ai_technologies",
            "autonomous_agents",
            "ai_business_builders",
            "godmode_ai_teams",
            "ai_agent_builders",
          ],
          description: "Optional category filter for list/replication_plan actions.",
        },
        limit: {
          type: "number",
          description: "Maximum rows to return (1-50).",
        },
      },
      required: ["action"],
    },
  },
};

export async function aiLandscape(args: Record<string, unknown>): Promise<string> {
  const action = String(args.action || "").trim();
  const category = normalizeCategory(args.category);
  const limit = clampLimit(args.limit, 10);

  if (!action) {
    return "Error: action is required. Use list, features, adoption, or replication_plan.";
  }

  if (action === "list") {
    const rows = getAiLandscape(category).slice(0, limit);
    if (rows.length === 0) return "No matching AI landscape records found.";
    const lines = rows.map((row, idx) => {
      return `${idx + 1}. ${row.name} [${row.category}] momentum=${row.momentum} demand=${row.demandScore} power=${row.powerScore}\n   Pattern: ${row.architecturePattern}\n   Why: ${row.whyItMatters}`;
    });
    return [
      `AI Landscape (${category || "all categories"})`,
      ...lines,
      "",
      "Use action='features' for high-demand capabilities and action='adoption' for ZGC implementation mapping.",
    ].join("\n");
  }

  if (action === "features") {
    const rows = getFeatureDemand().slice(0, limit);
    const lines = rows.map((row, idx) => {
      return `${idx + 1}. ${row.name} [demand=${row.demandScore}, status=${row.adoptionStatus}]\n   Why: ${row.whyDemanded}\n   ZGC: ${row.zgcImplementation}`;
    });
    return ["Top Demanded Features", ...lines].join("\n");
  }

  if (action === "adoption") {
    const rows = getZgcAdoptionMatrix().slice(0, limit);
    const lines = rows.map((row, idx) => {
      return `${idx + 1}. ${row.borrowedPattern} -> ${row.replicatedAs} [${row.status}]\n   Files: ${row.files.join(", ")}\n   Basic: ${row.basicExplanation}`;
    });
    return ["ZGC Adoption Matrix", ...lines].join("\n");
  }

  if (action === "replication_plan") {
    return summarizeNativeReplication(category);
  }

  return `Unknown action: ${action}. Use list, features, adoption, or replication_plan.`;
}

