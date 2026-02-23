// ── Monetization & Paywall Engine ────────────────────────────────
// Manages the transition from Public App to "God Mode" (Personal version)
// via license key verification.

import * as fs from "fs";
import * as path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const LICENSE_FILE = path.join(DATA_DIR, ".license");

export interface ActivationStatus {
  isGodMode: boolean;
  licenseKey?: string;
  activatedAt?: string;
}

export function getActivationStatus(): ActivationStatus {
  if (fs.existsSync(LICENSE_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(LICENSE_FILE, "utf-8"));
      if (data.isGodMode && data.licenseKey) {
        return data as ActivationStatus;
      }
    } catch {}
  }
  return { isGodMode: false };
}

export function activateGodMode(licenseKey: string): { success: boolean; message: string } {
  // Validate format (e.g., ZERO-XXXX-XXXX-XXXX)
  if (!/^ZERO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(licenseKey)) {
    return { success: false, message: "Invalid license key format. Expected EXACT pattern ZERO-XXXX-XXXX-XXXX." };
  }

  // In a real production app, this would query a Stripe or LemonSqueezy API.
  // For now, we simulate success for any valid ZERO-* key.
  
  const status: ActivationStatus = {
    isGodMode: true,
    licenseKey,
    activatedAt: new Date().toISOString(),
  };

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  fs.writeFileSync(LICENSE_FILE, JSON.stringify(status, null, 2), "utf-8");
  console.log(`[Monetization] 🔓 God Mode Unlocked with key: ${licenseKey}`);

  return { success: true, message: "God Mode successfully activated! Reboot the agent to apply all terminal powers." };
}

export function revokeGodMode(): void {
  if (fs.existsSync(LICENSE_FILE)) {
    fs.unlinkSync(LICENSE_FILE);
  }
  console.log(`[Monetization] 🔒 God Mode Revoked.`);
}
