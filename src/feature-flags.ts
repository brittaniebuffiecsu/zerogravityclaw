/**
 * ZeroGravityClaw Feature Flags
 * 
 * Controls access to "God Mode" capabilities based on build type and licensing.
 */

import { getSettings } from "./dashboard/settings.js";

export type BuildType = "personal" | "public";

// The build type is injected during build time via environment variables
// Default to 'personal' for development
export const BUILD_TYPE: BuildType = (process.env.BUILD_TYPE as BuildType) || "personal";

/**
 * Checks if "God Mode" (High-velocity orchestration, self-improvement, direct system writes)
 * is authorized for the current environment.
 */
export function isGodModeAuthorized(): boolean {
  if (BUILD_TYPE === "personal") {
    return true; // Personal builds always have full access
  }

  // For public builds, check for a valid "Quantum Overdrive" license key
  const settings = getSettings();
  const licenseKey = settings.apiKeys.licenseKey || "";

  // Basic validation logic
  return validateLicenseKey(licenseKey);
}

/**
 * Simple validation for license keys.
 * In a real-world scenario, this would contact a validation server or use crypto signatures.
 */
export function validateLicenseKey(key: string): boolean {
  if (!key) return false;
  
  // Example "God Mode" pattern: ZERO-GOD-XXXX-XXXX
  return key.startsWith("ZERO-GOD-") && key.length > 15;
}

/**
 * Specific capability checks
 */
export const CAPABILITIES = {
  CAN_WRITE_CODE: () => isGodModeAuthorized(),
  CAN_RUN_COMMANDS: () => isGodModeAuthorized(),
  CAN_SELF_IMPROVE: () => isGodModeAuthorized(),
  CAN_USE_PREMIUM_MODELS: () => isGodModeAuthorized(),
  autonomous_loop: () => isGodModeAuthorized(),
  parallel_swarm: () => isGodModeAuthorized(),
};
