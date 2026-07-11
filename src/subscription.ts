import os from "os";
import { getSettings } from "./dashboard/settings.js";

export type BuildType = "personal" | "public";
export type PlanId = "free" | "starter" | "pro" | "business" | "godmode";
export type FeatureKey =
  | "core_dashboard"
  | "chat"
  | "planner"
  | "personal_hub"
  | "automations"
  | "multi_agent"
  | "advanced_models"
  | "provider_control"
  | "skill_control"
  | "elite_team"
  | "knowledge_tools"
  | "browser_automation"
  | "voice_tools"
  | "custom_tools"
  | "cloud_departments"
  | "priority_support"
  | "file_write"
  | "command_execution"
  | "desktop_automation"
  | "autonomous_loops";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  monthlyUsd?: number;
  yearlyUsd?: number;
  oneTimeUsd?: number;
  summary: string;
  features: FeatureKey[];
}

export interface LockedFeature {
  feature: FeatureKey;
  reason: string;
  requiredPlan?: PlanId;
}

export interface EntitlementSnapshot {
  buildType: BuildType;
  isPublicBuild: boolean;
  plan: PlanId;
  planName: string;
  isGodMode: boolean;
  appStoreCompliant: boolean;
  godModeKeyValid: boolean;
  featureFlags: Record<FeatureKey, boolean>;
  lockedFeatures: LockedFeature[];
  appStoreBlockedFeatures: FeatureKey[];
  purchase: {
    godModePurchaseUrl: string;
    godModeDownloadUrl: string;
    plans: PlanDefinition[];
  };
  system: {
    platform: string;
    cpuCount: number;
    freeMemGb: number;
  };
}

const ALL_FEATURES: FeatureKey[] = [
  "core_dashboard",
  "chat",
  "planner",
  "personal_hub",
  "automations",
  "multi_agent",
  "advanced_models",
  "provider_control",
  "skill_control",
  "elite_team",
  "knowledge_tools",
  "browser_automation",
  "voice_tools",
  "custom_tools",
  "cloud_departments",
  "priority_support",
  "file_write",
  "command_execution",
  "desktop_automation",
  "autonomous_loops",
];

const APP_STORE_BLOCKED_FEATURES: FeatureKey[] = [
  "file_write",
  "command_execution",
  "desktop_automation",
  "autonomous_loops",
  "custom_tools",
];

const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    audience: "Individuals testing ZGC",
    monthlyUsd: 0,
    yearlyUsd: 0,
    summary: "Core dashboard + chat + planner with baseline model access (7 per category).",
    features: ["core_dashboard", "chat", "planner", "personal_hub", "advanced_models"],
  },
  {
    id: "starter",
    name: "Starter",
    audience: "Solo operators",
    monthlyUsd: 19,
    yearlyUsd: 190,
    summary: "Adds automations, knowledge tools, voice tools, and more unlocked models.",
    features: [
      "core_dashboard",
      "chat",
      "planner",
      "personal_hub",
      "advanced_models",
      "automations",
      "knowledge_tools",
      "voice_tools",
      "browser_automation",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "Power users and creators",
    monthlyUsd: 49,
    yearlyUsd: 490,
    summary: "Adds multi-agent execution, model/provider controls, and specialist team routing.",
    features: [
      "core_dashboard",
      "chat",
      "planner",
      "personal_hub",
      "automations",
      "knowledge_tools",
      "voice_tools",
      "browser_automation",
      "multi_agent",
      "advanced_models",
      "provider_control",
      "skill_control",
      "elite_team",
      "custom_tools",
    ],
  },
  {
    id: "business",
    name: "Business",
    audience: "Teams and agencies",
    monthlyUsd: 129,
    yearlyUsd: 1290,
    summary: "Adds cloud department scaling, priority support, and enterprise workflows.",
    features: [
      "core_dashboard",
      "chat",
      "planner",
      "personal_hub",
      "automations",
      "knowledge_tools",
      "voice_tools",
      "browser_automation",
      "multi_agent",
      "advanced_models",
      "provider_control",
      "skill_control",
      "elite_team",
      "custom_tools",
      "cloud_departments",
      "priority_support",
    ],
  },
  {
    id: "godmode",
    name: "Godmode Direct",
    audience: "Advanced operators running full local power",
    oneTimeUsd: 399,
    summary:
      "Everything unlocked, including local command execution and deep automation. Available via direct listing and key activation.",
    features: [...ALL_FEATURES],
  },
];

const TOOL_FEATURE_MAP: Record<string, FeatureKey | null> = {
  get_current_time: "core_dashboard",
  web_search: "knowledge_tools",
  web_scrape: "knowledge_tools",
  read_file: "knowledge_tools",
  write_file: "file_write",
  list_directory: "knowledge_tools",
  run_command: "command_execution",
  save_memory: "knowledge_tools",
  memory_tool: "knowledge_tools",
  send_email: "automations",
  browser_action: "browser_automation",
  mac_gui_control: "desktop_automation",
  adjust_behavior: "custom_tools",
  knowledge_tool: "knowledge_tools",
  call_subordinate: "multi_agent",
  subordinate_swarm: "multi_agent",
  create_custom_tool: "custom_tools",
  sequential_thinking: "multi_agent",
  career_engine: "core_dashboard",
  social_engine: "core_dashboard",
  brain_parser: "knowledge_tools",
  core_scheduler: "automations",
  speak_text: "voice_tools",
  clone_voice: "voice_tools",
  bad_bitch_mode: "custom_tools",
  ai_landscape: "knowledge_tools",
  inbox_premium: "knowledge_tools",
};

export function getBuildType(): BuildType {
  const raw = String(process.env.BUILD_TYPE || "personal").toLowerCase();
  return raw === "public" ? "public" : "personal";
}

export function validateGodModeKey(key: string): boolean {
  const normalized = String(key || "").trim().toUpperCase();
  if (!normalized) return false;
  if (/^ZERO-GOD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) return true;
  if (/^ZERO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized)) return true;
  return false;
}

function getPlanDefinition(planId: PlanId): PlanDefinition {
  return PLAN_DEFINITIONS.find((plan) => plan.id === planId) || PLAN_DEFINITIONS[0];
}

function inferPlanFromSettings(): PlanId {
  const settings = getSettings() as any;
  const key = String(settings?.apiKeys?.licenseKey || "").trim();
  const godModeKeyValid = validateGodModeKey(key);
  if (godModeKeyValid) return "godmode";
  const requested = String(settings?.subscription?.plan || "free").toLowerCase();
  if (requested === "godmode" && !godModeKeyValid) {
    return "free";
  }
  if (requested === "starter" || requested === "pro" || requested === "business" || requested === "godmode") {
    return requested as PlanId;
  }
  return "free";
}

function getAppStoreCompliantDefault(buildType: BuildType): boolean {
  return buildType === "public";
}

function getRequiredPlanForFeature(feature: FeatureKey): PlanId {
  const ordered: PlanId[] = ["free", "starter", "pro", "business", "godmode"];
  for (const planId of ordered) {
    const plan = getPlanDefinition(planId);
    if (plan.features.includes(feature)) return planId;
  }
  return "godmode";
}

export function resolveEntitlements(): EntitlementSnapshot {
  const settings = getSettings() as any;
  const buildType = getBuildType();
  const isPublicBuild = buildType === "public";
  const key = String(settings?.apiKeys?.licenseKey || "").trim();
  const godModeKeyValid = validateGodModeKey(key);

  const subscription = settings?.subscription || {};
  const appStoreCompliant = isPublicBuild
    ? true
    : typeof subscription.appStoreCompliant === "boolean"
      ? subscription.appStoreCompliant
      : getAppStoreCompliantDefault(buildType);

  const planFromSettings = inferPlanFromSettings();
  const plan: PlanId = buildType === "personal" ? "godmode" : planFromSettings;
  const planDef = getPlanDefinition(plan);

  const featureFlags: Record<FeatureKey, boolean> = Object.fromEntries(
    ALL_FEATURES.map((feature) => [feature, planDef.features.includes(feature)]),
  ) as Record<FeatureKey, boolean>;

  const appStoreBlockedFeatures: FeatureKey[] =
    isPublicBuild && appStoreCompliant ? [...APP_STORE_BLOCKED_FEATURES] : [];
  for (const feature of appStoreBlockedFeatures) {
    featureFlags[feature] = false;
  }

  const lockedFeatures: LockedFeature[] = [];
  for (const feature of ALL_FEATURES) {
    if (featureFlags[feature]) continue;
    if (appStoreBlockedFeatures.includes(feature)) {
      lockedFeatures.push({
        feature,
        reason: "Disabled in App Store-safe public mode. Use Godmode direct download.",
        requiredPlan: "godmode",
      });
      continue;
    }
    lockedFeatures.push({
      feature,
      reason: "Upgrade required for this capability.",
      requiredPlan: getRequiredPlanForFeature(feature),
    });
  }

  const godModePurchaseUrl =
    String(subscription.godModePurchaseUrl || "").trim() || "https://zerogravityclaw.com/godmode";
  const godModeDownloadUrl =
    String(subscription.godModeDownloadUrl || "").trim() || "https://zerogravityclaw.com/downloads/godmode";

  return {
    buildType,
    isPublicBuild,
    plan,
    planName: planDef.name,
    isGodMode: plan === "godmode",
    appStoreCompliant,
    godModeKeyValid,
    featureFlags,
    lockedFeatures,
    appStoreBlockedFeatures,
    purchase: {
      godModePurchaseUrl,
      godModeDownloadUrl,
      plans: PLAN_DEFINITIONS.map((planItem) => ({ ...planItem, features: [...planItem.features] })),
    },
    system: {
      platform: os.platform(),
      cpuCount: Math.max(1, os.cpus().length || 1),
      freeMemGb: Number((os.freemem() / 1024 / 1024 / 1024).toFixed(2)),
    },
  };
}

export function hasFeature(feature: FeatureKey): boolean {
  return resolveEntitlements().featureFlags[feature];
}

export function getFeatureLockReason(feature: FeatureKey): string {
  const snapshot = resolveEntitlements();
  const row = snapshot.lockedFeatures.find((item) => item.feature === feature);
  return row?.reason || "This feature is not available in the current tier.";
}

export function getToolFeature(toolName: string): FeatureKey | null {
  return toolName in TOOL_FEATURE_MAP ? TOOL_FEATURE_MAP[toolName] : null;
}

export function canUseTool(toolName: string): { allowed: boolean; reason?: string; feature?: FeatureKey } {
  const feature = getToolFeature(toolName);
  if (!feature) return { allowed: true };
  if (hasFeature(feature)) return { allowed: true, feature };
  return { allowed: false, reason: getFeatureLockReason(feature), feature };
}

export function getAllowedToolNames(toolNames: string[]): string[] {
  return toolNames.filter((toolName) => canUseTool(toolName).allowed);
}
