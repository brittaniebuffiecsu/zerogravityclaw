import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSettings = vi.fn(() => ({}) as any);

vi.mock("../dashboard/settings.js", () => ({
  getSettings: () => getSettings(),
}));

const {
  canUseTool,
  getAllowedToolNames,
  getBuildType,
  getFeatureLockReason,
  getToolFeature,
  hasFeature,
  resolveEntitlements,
  validateGodModeKey,
} = await import("../subscription.js");

const originalBuildType = process.env.BUILD_TYPE;

function useSettings(settings: Record<string, unknown>) {
  getSettings.mockReturnValue(settings as any);
}

beforeEach(() => {
  getSettings.mockReset();
  useSettings({});
});

afterEach(() => {
  if (originalBuildType === undefined) delete process.env.BUILD_TYPE;
  else process.env.BUILD_TYPE = originalBuildType;
});

describe("getBuildType", () => {
  it("defaults to the personal build", () => {
    delete process.env.BUILD_TYPE;
    expect(getBuildType()).toBe("personal");
  });

  it("recognizes the public build case-insensitively", () => {
    process.env.BUILD_TYPE = "PUBLIC";
    expect(getBuildType()).toBe("public");
  });

  it("treats an unknown value as personal", () => {
    process.env.BUILD_TYPE = "enterprise";
    expect(getBuildType()).toBe("personal");
  });
});

describe("validateGodModeKey", () => {
  it.each(["ZERO-GOD-AB12-CD34", "zero-god-ab12-cd34", "  ZERO-1234-5678-9ABC  "])(
    "accepts %s",
    (key) => {
      expect(validateGodModeKey(key)).toBe(true);
    },
  );

  it.each(["", "   ", "ZERO-GOD-AB1-CD34", "ZERO-GOD-AB12-CD34-EF56", "GOD-AB12-CD34", "random"])(
    "rejects %s",
    (key) => {
      expect(validateGodModeKey(key)).toBe(false);
    },
  );

  it("rejects non-string input", () => {
    expect(validateGodModeKey(undefined as unknown as string)).toBe(false);
    expect(validateGodModeKey(null as unknown as string)).toBe(false);
  });
});

describe("resolveEntitlements", () => {
  it("grants godmode on the personal build regardless of the configured plan", () => {
    process.env.BUILD_TYPE = "personal";
    useSettings({ subscription: { plan: "free" } });

    const snapshot = resolveEntitlements();
    expect(snapshot.plan).toBe("godmode");
    expect(snapshot.isGodMode).toBe(true);
    expect(snapshot.isPublicBuild).toBe(false);
    expect(snapshot.lockedFeatures).toEqual([]);
  });

  it("defaults the public build to the free plan", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({});

    const snapshot = resolveEntitlements();
    expect(snapshot.plan).toBe("free");
    expect(snapshot.planName).toBe("Free");
    expect(snapshot.featureFlags.chat).toBe(true);
    expect(snapshot.featureFlags.multi_agent).toBe(false);
  });

  it("honors a paid plan from settings on the public build", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "pro" } });

    const snapshot = resolveEntitlements();
    expect(snapshot.plan).toBe("pro");
    expect(snapshot.featureFlags.multi_agent).toBe(true);
    expect(snapshot.featureFlags.cloud_departments).toBe(false);
  });

  it("downgrades a godmode plan claim without a valid license key", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "godmode" } });

    const snapshot = resolveEntitlements();
    expect(snapshot.godModeKeyValid).toBe(false);
    expect(snapshot.plan).toBe("free");
  });

  it("upgrades to godmode when a valid license key is present", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ apiKeys: { licenseKey: "ZERO-GOD-AB12-CD34" }, subscription: { plan: "free" } });

    const snapshot = resolveEntitlements();
    expect(snapshot.godModeKeyValid).toBe(true);
    expect(snapshot.plan).toBe("godmode");
  });

  it("blocks App Store-unsafe features on the public build", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ apiKeys: { licenseKey: "ZERO-GOD-AB12-CD34" } });

    const snapshot = resolveEntitlements();
    expect(snapshot.appStoreCompliant).toBe(true);
    expect(snapshot.appStoreBlockedFeatures).toContain("command_execution");
    expect(snapshot.featureFlags.command_execution).toBe(false);
    expect(
      snapshot.lockedFeatures.find((row) => row.feature === "command_execution"),
    ).toMatchObject({ requiredPlan: "godmode" });
  });

  it("reports the cheapest plan that unlocks a locked feature", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "free" } });

    const snapshot = resolveEntitlements();
    const byFeature = Object.fromEntries(snapshot.lockedFeatures.map((r) => [r.feature, r.requiredPlan]));
    expect(byFeature.automations).toBe("starter");
    expect(byFeature.multi_agent).toBe("pro");
    expect(byFeature.cloud_departments).toBe("business");
    expect(byFeature.command_execution).toBe("godmode");
  });

  it("falls back to the default purchase URLs", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { godModePurchaseUrl: "   " } });

    const snapshot = resolveEntitlements();
    expect(snapshot.purchase.godModePurchaseUrl).toBe("https://zerogravityclaw.com/godmode");
    expect(snapshot.purchase.godModeDownloadUrl).toBe(
      "https://zerogravityclaw.com/downloads/godmode",
    );
  });

  it("uses configured purchase URLs when provided", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { godModePurchaseUrl: "https://buy.test/g" } });
    expect(resolveEntitlements().purchase.godModePurchaseUrl).toBe("https://buy.test/g");
  });

  it("returns copies of the plan catalog so callers cannot mutate it", () => {
    const first = resolveEntitlements();
    first.purchase.plans[0].features.push("cloud_departments");
    expect(resolveEntitlements().purchase.plans[0].features).not.toContain("cloud_departments");
  });

  it("includes a plausible system snapshot", () => {
    const { system } = resolveEntitlements();
    expect(system.cpuCount).toBeGreaterThanOrEqual(1);
    expect(system.freeMemGb).toBeGreaterThan(0);
    expect(typeof system.platform).toBe("string");
  });
});

describe("hasFeature / getFeatureLockReason", () => {
  it("resolves features against the active plan", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "starter" } });
    expect(hasFeature("automations")).toBe(true);
    expect(hasFeature("multi_agent")).toBe(false);
  });

  it("explains why a feature is locked", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "free" } });
    expect(getFeatureLockReason("multi_agent")).toBe("Upgrade required for this capability.");
  });

  it("explains App Store restrictions separately from upgrades", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ apiKeys: { licenseKey: "ZERO-GOD-AB12-CD34" } });
    expect(getFeatureLockReason("command_execution")).toContain("App Store-safe public mode");
  });

  it("falls back to a generic reason for an unlocked feature", () => {
    process.env.BUILD_TYPE = "personal";
    expect(getFeatureLockReason("chat")).toBe(
      "This feature is not available in the current tier.",
    );
  });
});

describe("tool gating", () => {
  it("maps known tools to features and unknown tools to null", () => {
    expect(getToolFeature("run_command")).toBe("command_execution");
    expect(getToolFeature("web_search")).toBe("knowledge_tools");
    expect(getToolFeature("not_a_real_tool")).toBeNull();
  });

  it("always allows tools that are not feature-gated", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "free" } });
    expect(canUseTool("not_a_real_tool")).toEqual({ allowed: true });
  });

  it("blocks a gated tool and reports the gating feature", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "free" } });

    const result = canUseTool("call_subordinate");
    expect(result.allowed).toBe(false);
    expect(result.feature).toBe("multi_agent");
    expect(result.reason).toBeTruthy();
  });

  it("filters a tool list down to the allowed tools", () => {
    process.env.BUILD_TYPE = "public";
    useSettings({ subscription: { plan: "free" } });

    expect(
      getAllowedToolNames(["get_current_time", "run_command", "call_subordinate", "mystery_tool"]),
    ).toEqual(["get_current_time", "mystery_tool"]);
  });

  it("allows every gated tool on the personal build", () => {
    process.env.BUILD_TYPE = "personal";
    expect(getAllowedToolNames(["run_command", "call_subordinate"])).toEqual([
      "run_command",
      "call_subordinate",
    ]);
  });
});
