import { join } from "path";
import { readJsonFile, writeJsonFile } from "../utils/json-store.js";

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
  const saved = readJsonFile<Partial<BadBitchModeSettings>>(BAD_BITCH_CONFIG_FILE, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveBadBitchSettings(settings: Partial<BadBitchModeSettings>): void {
  const current = getBadBitchSettings();
  writeJsonFile(BAD_BITCH_CONFIG_FILE, { ...current, ...settings, lastToggledAt: new Date().toISOString() });
}

export function isBadBitchModeEnabled(): boolean {
  return getBadBitchSettings().enabled;
}
