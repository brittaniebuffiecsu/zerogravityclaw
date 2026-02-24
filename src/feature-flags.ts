import { getBuildType, hasFeature, resolveEntitlements, validateGodModeKey } from "./subscription.js";

export type BuildType = "personal" | "public";
export const BUILD_TYPE: BuildType = getBuildType();

/**
 * Checks if "God Mode" (High-velocity orchestration, self-improvement, direct system writes)
 * is authorized for the current environment.
 */
export function isGodModeAuthorized(): boolean {
  return resolveEntitlements().isGodMode;
}

/**
 * Simple validation for license keys.
 * In a real-world scenario, this would contact a validation server or use crypto signatures.
 */
export function validateLicenseKey(key: string): boolean {
  return validateGodModeKey(key);
}

/**
 * Specific capability checks
 */
export const CAPABILITIES = {
  CAN_WRITE_CODE: () => hasFeature("file_write"),
  CAN_RUN_COMMANDS: () => hasFeature("command_execution"),
  CAN_SELF_IMPROVE: () => hasFeature("autonomous_loops"),
  CAN_USE_PREMIUM_MODELS: () => hasFeature("advanced_models"),
  autonomous_loop: () => hasFeature("autonomous_loops"),
  parallel_swarm: () => hasFeature("multi_agent"),
};
