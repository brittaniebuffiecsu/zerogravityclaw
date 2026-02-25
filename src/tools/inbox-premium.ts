import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { InboxPowerSuite } from "../dashboard-server/core/InboxPowerSuite.js";

const inboxSuite = new InboxPowerSuite();

export const inboxPremiumDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "inbox_premium",
    description:
      "Premium inbox cleaner controls: screener decisions, unsubscriber/mute actions, auto-clean rules, read-later actions, and snapshot reporting.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["snapshot", "add_rule", "toggle_rule", "delete_rule", "screener", "apply_action"],
          description: "Operation to perform.",
        },
        rule_id: { type: "string", description: "Rule ID for toggle/delete." },
        enabled: { type: "boolean", description: "Enable/disable for toggle_rule." },
        name: { type: "string", description: "Rule name for add_rule." },
        matcher: {
          type: "object",
          description: "Rule matcher object with senderIncludes, subjectIncludes, tag, olderThanDays, minImportance.",
        },
        rule_action: {
          type: "string",
          enum: ["archive", "trash", "read_later", "mute_sender", "keep_newest", "unsubscribe"],
          description: "Action to use for add_rule or apply_action.",
        },
        keep_count: { type: "number", description: "For keep_newest action." },
        sender: { type: "string", description: "Sender identity for screener/apply_action." },
        decision: {
          type: "string",
          enum: ["allow", "block"],
          description: "Screener decision.",
        },
        item_ids: {
          type: "array",
          items: { type: "string" },
          description: "Inbox item IDs for apply_action.",
        },
        note: { type: "string", description: "Optional note for audit history." },
      },
      required: ["action"],
    },
  },
};

export async function inboxPremium(args: Record<string, unknown>): Promise<string> {
  const action = String(args.action || "").trim();
  if (!action) return "Error: action is required.";

  if (action === "snapshot") {
    const snapshot = inboxSuite.getSnapshot();
    return [
      "Inbox Premium Snapshot",
      `Messages: ${snapshot.stats.totalMessages}`,
      `Screener queue: ${snapshot.stats.screenerCount}`,
      `Unsubscriber candidates: ${snapshot.stats.unsubscribeCount}`,
      `Read later: ${snapshot.stats.readLaterCount}`,
      `Privacy alerts: ${snapshot.stats.privacyAlertCount}`,
      `Rules enabled: ${snapshot.stats.rulesEnabled}`,
      "",
      "Top recommendations:",
      ...(snapshot.recommendations || []).map((item, idx) => `${idx + 1}. ${item}`),
    ].join("\n");
  }

  if (action === "add_rule") {
    const name = String(args.name || "").trim() || "Inbox rule";
    const ruleAction = String(args.rule_action || "").trim() as any;
    if (!ruleAction) return "Error: rule_action is required for add_rule.";
    const matcher = (args.matcher && typeof args.matcher === "object" ? args.matcher : {}) as Record<string, unknown>;
    const rule = inboxSuite.upsertRule({
      name,
      action: ruleAction,
      matcher: {
        senderIncludes: String(matcher.senderIncludes || "").trim() || undefined,
        subjectIncludes: String(matcher.subjectIncludes || "").trim() || undefined,
        tag: String(matcher.tag || "").trim() || undefined,
        olderThanDays: Number(matcher.olderThanDays) || undefined,
        minImportance: Number(matcher.minImportance) || undefined,
      },
      keepCount: Number(args.keep_count) || undefined,
    });
    return `Added rule "${rule.name}" (${rule.id}) with action "${rule.action}".`;
  }

  if (action === "toggle_rule") {
    const ruleId = String(args.rule_id || "").trim();
    if (!ruleId) return "Error: rule_id is required for toggle_rule.";
    const enabled = Boolean(args.enabled);
    const rule = inboxSuite.toggleRule(ruleId, enabled);
    if (!rule) return `Rule not found: ${ruleId}`;
    return `Rule "${rule.name}" is now ${rule.enabled ? "enabled" : "disabled"}.`;
  }

  if (action === "delete_rule") {
    const ruleId = String(args.rule_id || "").trim();
    if (!ruleId) return "Error: rule_id is required for delete_rule.";
    const ok = inboxSuite.deleteRule(ruleId);
    return ok ? `Deleted rule ${ruleId}.` : `Rule not found: ${ruleId}`;
  }

  if (action === "screener") {
    const sender = String(args.sender || "").trim();
    const decision = String(args.decision || "").trim();
    if (!sender) return "Error: sender is required for screener.";
    if (decision !== "allow" && decision !== "block") return "Error: decision must be allow or block.";
    const profile = inboxSuite.resolveSenderDecision(sender, decision);
    return `Screener decision saved: ${profile.sender} => ${profile.status}.`;
  }

  if (action === "apply_action") {
    const ruleAction = String(args.rule_action || "").trim() as any;
    if (!ruleAction) return "Error: rule_action is required for apply_action.";
    const sender = String(args.sender || "").trim();
    const itemIds = Array.isArray(args.item_ids) ? args.item_ids.map((item) => String(item || "").trim()).filter(Boolean) : [];
    const result = inboxSuite.applyManualAction({
      action: ruleAction,
      sender,
      itemIds,
      keepCount: Number(args.keep_count) || undefined,
      note: String(args.note || "").trim() || undefined,
    });
    return `Applied ${ruleAction} to ${result.affectedIds.length} message(s). Action record: ${result.record.id}.`;
  }

  return "Unknown action. Use snapshot, add_rule, toggle_rule, delete_rule, screener, or apply_action.";
}

