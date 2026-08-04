import { beforeEach, describe, expect, it, vi } from "vitest";

const getSettings = vi.fn(() => ({}) as any);

vi.mock("../dashboard/settings.js", () => ({
  getSettings: () => getSettings(),
}));

const { checkCapabilityAccess, getAdPlacementPrompt, getMonetizationState } = await import(
  "../monetization.js"
);

function usePlan(plan?: string) {
  getSettings.mockReturnValue({ subscription: plan ? { plan } : {} } as any);
}

beforeEach(() => {
  getSettings.mockReset();
  usePlan();
});

describe("getMonetizationState", () => {
  it("defaults to the ad-supported free tier", () => {
    expect(getMonetizationState()).toEqual({
      isPremium: false,
      adsEnabled: true,
      subscriptionTier: "free",
    });
  });

  it.each(["pro", "business", "godmode"])("treats %s as premium without ads", (plan) => {
    usePlan(plan);
    const state = getMonetizationState();
    expect(state.isPremium).toBe(true);
    expect(state.adsEnabled).toBe(false);
  });

  it("treats supporter as a non-premium paid tier without ads", () => {
    usePlan("supporter");
    expect(getMonetizationState()).toEqual({
      isPremium: false,
      adsEnabled: false,
      subscriptionTier: "supporter",
    });
  });
});

describe("getAdPlacementPrompt", () => {
  it("appends a sponsor line on the free tier", () => {
    usePlan("free");
    expect(getAdPlacementPrompt()).toContain("ZGC Sponsor");
  });

  it("returns nothing for paying users", () => {
    usePlan("pro");
    expect(getAdPlacementPrompt()).toBe("");
  });
});

describe("checkCapabilityAccess", () => {
  it("gates pro capabilities behind a premium plan", () => {
    usePlan("free");
    expect(checkCapabilityAccess("autonomous_fundraising")).toBe(false);
    expect(checkCapabilityAccess("advanced_lead_gen")).toBe(false);

    usePlan("pro");
    expect(checkCapabilityAccess("autonomous_fundraising")).toBe(true);
  });

  it("allows free capabilities on every plan", () => {
    usePlan("free");
    expect(checkCapabilityAccess("basic_content_gen")).toBe(true);
    expect(checkCapabilityAccess("proactive_partnership")).toBe(true);
  });

  it("defaults unknown capabilities to free access", () => {
    usePlan("free");
    expect(checkCapabilityAccess("some_future_capability")).toBe(true);
  });
});
