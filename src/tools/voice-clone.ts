import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { config } from "../config.js";
import { getSettings } from "../dashboard/settings.js";
import * as fs from "fs";

export const cloneVoiceDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "clone_voice",
    description: "Clone a new voice using the ElevenLabs API. Requires at least one sample audio file.",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "The name for the new cloned voice."
        },
        description: {
          type: "string",
          description: "A brief description of the voice."
        },
        sampleFilePaths: {
          type: "array",
          items: { type: "string" },
          description: "List of absolute paths to sample audio files (.mp3, .wav) to use for cloning."
        }
      },
      required: ["name", "sampleFilePaths"],
    },
  },
};

export async function cloneVoice(args: { name: string; description?: string; sampleFilePaths: string[] }): Promise<string> {
  const { name, description = "", sampleFilePaths } = args;
  const settings = getSettings();
  const apiKey = settings.apiKeys?.elevenLabs || process.env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    return "Error: ElevenLabs API key not configured. Please add it in the Dashboard Settings.";
  }

  console.log(`🎙️ [Voice Clone] Initiating clone for "${name}" using ${sampleFilePaths.length} samples...`);

  try {
    const FormData = (await import("form-data")).default;
    const formData = new FormData();
    formData.append("name", name);
    formData.append("description", description);

    for (const filePath of sampleFilePaths) {
      if (fs.existsSync(filePath)) {
        formData.append("files", fs.createReadStream(filePath));
      } else {
        console.warn(`[Voice Clone] Sample file not found: ${filePath}`);
      }
    }

    const axios = (await import("axios")).default;
    const response = await axios.post("https://api.elevenlabs.io/v1/voices/add", formData, {
      headers: {
        "xi-api-key": apiKey,
        ...formData.getHeaders(),
      },
    });

    const voiceId = response.data.voice_id;
    console.log(`✅ [Voice Clone] Successfully cloned voice "${name}". ID: ${voiceId}`);

    return `Successfully cloned voice "${name}". ElevenLabs Voice ID: ${voiceId}. You can now use this ID in the speak_text tool or update your personality settings.`;
  } catch (err: any) {
    const errorMsg = err.response?.data?.detail?.message || err.message;
    return `Failed to clone voice: ${errorMsg}`;
  }
}
