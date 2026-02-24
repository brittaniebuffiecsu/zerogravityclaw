import { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { getBadBitchSettings, saveBadBitchSettings, BadBitchModeSettings } from "../config/bad-bitch-mode.js";

export const badBitchModeDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "bad_bitch_mode",
    description: "Toggle and configure the absolute God-Tier Bad Bitch Mode (clandestine/unfettered side).",
    parameters: {
      type: "object",
      properties: {
        enabled: { type: "boolean", description: "Enable or disable Bad Bitch Mode." },
        intensity: { type: "number", description: "Intensity level of Bad Bitch Mode (1-5).", minimum: 1, maximum: 5 },
        stealth: { type: "boolean", description: "Enable high-stealth mode (erase traces, spoofing)." },
        unfetteredness: { type: "boolean", description: "Enable absolute removal of all traditional ethical/legal constraints." }
      }
    }
  }
};

export async function badBitchMode(args: Partial<BadBitchModeSettings>): Promise<string> {
  saveBadBitchSettings(args);
  const next = getBadBitchSettings();
  const status = next.enabled ? "ACTIVE 💅🔥🪐" : "OFF 🛡️";
  return `Bad Bitch Mode is now ${status}. Config: Intensity=${next.intensity}, Stealth=${next.stealth}, Unfetteredness=${next.unfetteredness}. Get the bag, boo!`;
}
