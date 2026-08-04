import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { errorMessage, logError } from "../errors.js";

export interface BadBitchModeSettings {
  enabled: boolean;
  intensity: number; // 1-5
  stealth: boolean;
  unfetteredness: boolean;
  lastToggledAt?: string;
}

const DATA_DIR = join(process.cwd(), "data");
const BAD_BITCH_CONFIG_FILE = join(DATA_DIR, "bad-bitch-mode.json");

const DEFAULT_SETTINGS: BadBitchModeSettings = {
  enabled: false,
  intensity: 3,
  stealth: true,
  unfetteredness: false,
};

export function getBadBitchSettings(): BadBitchModeSettings {
  mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(BAD_BITCH_CONFIG_FILE)) {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = readFileSync(BAD_BITCH_CONFIG_FILE, "utf-8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (error) {
    logError(
      "bad-bitch-mode",
      `Failed to read ${BAD_BITCH_CONFIG_FILE}: ${errorMessage(error)}. Using default settings.`,
    );
    return DEFAULT_SETTINGS;
  }
}

export function saveBadBitchSettings(settings: Partial<BadBitchModeSettings>): void {
  const current = getBadBitchSettings();
  const next = { ...current, ...settings, lastToggledAt: new Date().toISOString() };
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(BAD_BITCH_CONFIG_FILE, JSON.stringify(next, null, 2), "utf-8");
}

export function isBadBitchModeEnabled(): boolean {
  return getBadBitchSettings().enabled;
}
