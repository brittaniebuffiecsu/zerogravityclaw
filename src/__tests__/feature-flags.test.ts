import { beforeEach, describe, expect, it, vi } from "vitest";

const hasFeature = vi.fn((_feature: string) => false);
const resolveEntitlements = vi.fn(() => ({ isGodMode: false }) as any);
const validateGodModeKey = vi.fn((_key: string) => false);

vi.mock("../subscription.js", () => ({
  getBuildType: () => "personal",
  hasFeature: (feature: string) => hasFeature(feature),
  resolveEntitlements: () => resolveEntitlements(),
  validateGodModeKey: (key: string) => validateGodModeKey(key),
}));

const { BUILD_TYPE, CAPABILITIES, isGodModeAuthorized, validateLicenseKey } = await import(
  "../feature-flags.js"
);

beforeEach(() => {
  hasFeature.mockReset().mockReturnValue(false);
  resolveEntitlements.mockReset().mockReturnValue({ isGodMode: false } as any);
  validateGodModeKey.mockReset().mockReturnValue(false);
});

describe("BUILD_TYPE", () => {
  it("is resolved from the subscription layer at import time", () => {
    expect(BUILD_TYPE).toBe("personal");
  });
});

describe("isGodModeAuthorized", () => {
  it("mirrors the entitlement snapshot", () => {
    expect(isGodModeAuthorized()).toBe(false);
    resolveEntitlements.mockReturnValue({ isGodMode: true } as any);
    expect(isGodModeAuthorized()).toBe(true);
  });
});

describe("validateLicenseKey", () => {
  it("delegates to the god mode key validator", () => {
    validateGodModeKey.mockReturnValue(true);
    expect(validateLicenseKey("ZERO-GOD-AB12-CD34")).toBe(true);
    expect(validateGodModeKey).toHaveBeenCalledWith("ZERO-GOD-AB12-CD34");
  });
});

describe("CAPABILITIES", () => {
  it.each([
    ["CAN_WRITE_CODE", "file_write"],
    ["CAN_RUN_COMMANDS", "command_execution"],
    ["CAN_SELF_IMPROVE", "autonomous_loops"],
    ["CAN_USE_PREMIUM_MODELS", "advanced_models"],
    ["autonomous_loop", "autonomous_loops"],
    ["parallel_swarm", "multi_agent"],
  ])("%s checks the %s feature", (capability, feature) => {
    hasFeature.mockReturnValue(true);
    const check = CAPABILITIES[capability as keyof typeof CAPABILITIES];
    expect(check()).toBe(true);
    expect(hasFeature).toHaveBeenCalledWith(feature);
  });

  it("returns false when the feature is locked", () => {
    hasFeature.mockReturnValue(false);
    expect(CAPABILITIES.CAN_RUN_COMMANDS()).toBe(false);
  });
});
