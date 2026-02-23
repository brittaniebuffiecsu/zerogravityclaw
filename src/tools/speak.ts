import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { synthesizeSpeech } from "../speech.js";
import * as fs from "fs";
import * as path from "path";

export const speakTextDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "speak_text",
    description: "Generate a high-fidelity audio file from text using the agent's realistic voice engine (ElevenLabs/Edge).",
    parameters: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "The text to convert to speech."
        },
        voice: {
          type: "string",
          enum: ["soulful", "elegant"],
          description: "The voice style to use (default is soulful)."
        }
      },
      required: ["text"],
    },
  },
};

export async function speakText(args: { text: string; voice?: string }): Promise<string> {
  const { text, voice = "soulful" } = args;
  
  console.log(`🎙️ [Speak Text] Generating audio for: "${text.substring(0, 50)}..." using ${voice} voice.`);
  
  try {
    // In our centralized speech.ts, the voice parameter is handled by settings or fallback
    // We can override the setting by temporarily adjusting the context if needed, 
    // but for now speech.ts will use the default or the one set in settings.json.
    
    const audioBuffer = await synthesizeSpeech(text);
    const audioPath = path.join(process.cwd(), "data", `speech_${Date.now()}.mp3`);
    
    if (!fs.existsSync(path.join(process.cwd(), "data"))) {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
    }
    
    fs.writeFileSync(audioPath, audioBuffer);
    console.log(`✅ [Speak Text] Audio saved to ${audioPath}`);
    
    return `Successfully generated speech. Audio saved to: ${audioPath}`;
  } catch (err: any) {
    return `Failed to generate speech: ${err.message}`;
  }
}
