// ── Speech Module ────────────────────────────────────────────────
// STT via Groq Whisper (free) + TTS via Microsoft Edge TTS (free, no API key).

import Groq from "groq-sdk";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { config } from "./config.js";

const groq = new Groq({ apiKey: config.groqApiKey });

// ── Speech-to-Text (Groq Whisper) ────────────────────────────────

/**
 * Transcribe an audio buffer to text using Groq's Whisper API.
 * Accepts OGG/OGA audio (Telegram's voice format).
 */
export async function transcribeVoice(audioBuffer: Buffer): Promise<string> {
  // Groq's API expects a File-like object — use Uint8Array to avoid Buffer type issues
  const file = new File([new Uint8Array(audioBuffer)], "voice.ogg", { type: "audio/ogg" });

  const transcription = await groq.audio.transcriptions.create({
    file,
    model: "whisper-large-v3-turbo",
    language: "en",
  });

  return transcription.text.trim();
}

// ── Text-to-Speech (Microsoft Edge TTS / ElevenLabs) ─────────────

/**
 * Convert text to an audio buffer using ElevenLabs or Microsoft Edge TTS.
 * Returns a Buffer ready to send as a Telegram voice message.
 */
export async function synthesizeSpeech(text: string): Promise<Buffer> {
  const { getSettings } = await import("./dashboard/settings.js");
  const settings = getSettings();
  const elevenLabsKey = settings.apiKeys.elevenLabs;
  const voiceId = settings.personality.voice.elevenLabsVoiceId;

  // 1. ElevenLabs Integration
  if (elevenLabsKey && voiceId) {
    try {
      console.log(`[TTS] Using ElevenLabs Voice ID: ${voiceId}`);
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: {
          "Accept": "audio/mpeg",
          "xi-api-key": elevenLabsKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_monolingual_v1",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75
          }
        })
      });

      if (!response.ok) {
        throw new Error(`ElevenLabs API error: ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err) {
      console.error("[TTS] ElevenLabs failed, falling back to Edge TTS:", err);
      // Fall through to Edge TTS
    }
  }

  // 2. Fallback: Microsoft Edge TTS
  console.log("[TTS] Using free Edge TTS fallback.");
  const tts = new MsEdgeTTS();

  // Use a natural-sounding US English voice
  await tts.setMetadata(
    "en-US-AriaNeural",
    OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS,
  );

  const { audioStream } = tts.toStream(text);

  // Collect stream chunks into a single buffer
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    audioStream.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    audioStream.on("end", () => {
      resolve(Buffer.concat(chunks));
    });
    audioStream.on("error", (err: Error) => {
      reject(err);
    });
  });
}
