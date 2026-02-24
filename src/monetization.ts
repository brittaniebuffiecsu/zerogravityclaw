import { getSettings } from "./dashboard/settings.js";

export interface MonetizationState {
  isPremium: boolean;
  adsEnabled: boolean;
  subscriptionTier: "free" | "supporter" | "pro";
}

export function getMonetizationState(): MonetizationState {
  const settings = getSettings();
  const tier = settings.subscription?.plan || "free";
  
  return {
    isPremium: tier === "pro" || tier === "business" || tier === "godmode",
    adsEnabled: tier === "free",
    subscriptionTier: tier as any
  };
}

export function getAdPlacementPrompt(): string {
  const state = getMonetizationState();
  if (state.adsEnabled) {
    return `\n\n---\n*ZGC Sponsor: Upgrade to Pro for $5/mo to remove ads and unlock autonomous fundraising tools!*`;
  }
  return "";
}

export function checkCapabilityAccess(capability: string): boolean {
  const state = getMonetizationState();
  
  const rules = {
    "autonomous_fundraising": "pro",
    "advanced_lead_gen": "pro",
    "basic_content_gen": "free",
    "proactive_partnership": "free"
  };

  const required = (rules as any)[capability] || "free";
  
  if (required === "pro") return state.isPremium;
  if (required === "supporter") return state.subscriptionTier !== "free";
  return true;
}
