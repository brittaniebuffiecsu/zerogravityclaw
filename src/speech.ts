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

// ── Text-to-Speech (macOS Native `say` / ElevenLabs) ─────────────

import { exec } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import util from "util";

const execPromise = util.promisify(exec);

/**
 * Convert text to an audio buffer using ElevenLabs or macOS native `say`.
 * Returns a Buffer ready to be sent to the browser or Telegram.
 */
export async function synthesizeSpeech(text: string): Promise<Buffer> {
  const { getSettings } = await import("./dashboard/settings.js");
  const settings = getSettings();
  const elevenLabsKey = settings.apiKeys?.elevenLabs;
  const voiceId = settings.personality?.voice?.elevenLabsVoiceId;

// ── Phase 29: Local Zero-Shot Voice Cloning (XTTS Bypass) ────────
// To bypass API limits and achieve true 100% offline, free generation, we
// hijack ElevenLabs voice requests and pipe them to our local Python server.

/**
 * Sends a Text-to-Speech request to the ElevenLabs API for realistic, high-stability synthesis.
 */
async function generateElevenLabsSpeech(text: string, voiceId: string, apiKey: string): Promise<Buffer> {
    console.log(`🎙️ [ElevenLabs Engine] Synthesizing realistic speech (Voice: ${voiceId})...`);
    
    try {
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "xi-api-key": apiKey
            },
            body: JSON.stringify({
                text,
                model_id: "eleven_multilingual_v2",
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            })
        });

        if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`ElevenLabs API Failed: ${response.status} ${errBody}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        console.log(`✅ [ElevenLabs Engine] Generated ${arrayBuffer.byteLength} bytes of realistic audio.`);
        return Buffer.from(arrayBuffer);
    } catch (err: any) {
        console.warn("⚠️ ElevenLabs API failed. Falling back to Edge TTS.", err.message);
        return generateEdgeSpeech(text);
    }
}

/**
 * Generates speech using the high-quality, free Microsoft Edge TTS engine.
 */
async function generateEdgeSpeech(text: string, style?: string): Promise<Buffer> {
    console.log(`🎙️ [Edge Voice Engine] Synthesizing speech via Microsoft Edge TTS…`);
    
    // Map user style to Edge TTS voices
    let edgeVoice = "en-US-AriaNeural"; // Default Elegantish
    if (style?.toLowerCase().includes("soulful")) edgeVoice = "en-US-JennyNeural";
    if (style?.toLowerCase().includes("elegant")) edgeVoice = "en-US-AriaNeural";
    if (style?.toLowerCase().includes("bad bitch")) edgeVoice = "en-US-SteffanNeural"; 

    try {
        const tts = new MsEdgeTTS();
        await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const dirPath = path.join(os.tmpdir(), `edge_tts_${Date.now()}`);
        fs.mkdirSync(dirPath, { recursive: true });
        
        await tts.toFile(dirPath, text);
        const filePath = path.join(dirPath, "audio.mp3");
        
        const buffer = fs.readFileSync(filePath);
        // Clean up
        fs.unlinkSync(filePath);
        fs.rmdirSync(dirPath);
        
        console.log(`✅ [Edge Voice Engine] Generated ${buffer.byteLength} bytes (${edgeVoice}).`);
        return buffer;
    } catch (err: any) {
        console.warn("⚠️ Edge TTS failed. Attempting macOS native 'say' fallback.", err.message);
        return generateMacNativeSpeech(text);
    }
}

/**
 * Generates speech using the local XTTS v2 Neural Server (100% Offline, Zero-Shot Cloning).
 */
async function generateXTTSv2Speech(text: string, voiceId: string): Promise<Buffer> {
    const SEED_MAP: Record<string, string> = {
        "6aDn1KB0hjpdcocrUkmq": "soulful_seed.mp3",
        "DXX4Q5Bh1vqK8CciYVPf": "elegant_seed.mp3", // Fallback if found later
    };

    const seedFile = SEED_MAP[voiceId] || "soulful_seed.mp3";
    console.log(`🎙️ [XTTS Neural Engine] Synthesizing local speech (Seed: ${seedFile})...`);

    try {
        const response = await fetch("http://localhost:8000/synthesize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                text,
                speaker_wav: seedFile,
                language: "en"
            })
        });

        if (!response.ok) throw new Error(`XTTS Server Error: ${response.status}`);

        const arrayBuffer = await response.arrayBuffer();
        console.log(`✅ [XTTS Neural Engine] Generated ${arrayBuffer.byteLength} bytes of local neural audio.`);
        return Buffer.from(arrayBuffer);
    } catch (err: any) {
        console.warn("⚠️ XTTS Local Server offline or failed. Falling back.", err.message);
        throw err; // Let the router handle fallbacks
    }
}

/**
 * Generates speech using the 100% offline macOS `say` command.
 */
async function generateMacNativeSpeech(text: string): Promise<Buffer> {
  console.log("[TTS] Using 100% Free Offline macOS 'say' fallback.");
  
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `speech_${Date.now()}.aiff`);
  
  try {
    await execPromise(`say -o "${tmpFile}" "${text.replace(/"/g, '\\"')}"`);
    const buffer = fs.readFileSync(tmpFile);
    fs.unlinkSync(tmpFile);
    return buffer;
  } catch (err: any) {
    console.error("[TTS] Critical error generating macOS speech:", err);
    throw err;
  }
}

  // ── Main TTS Router ─────────────────────────────────────────────
  
  const VOICE_MAP: Record<string, string> = {
    "zerogravityclaw_1": "6aDn1KB0hjpdcocrUkmq", // ZGC - Soulful
    "zerogravityclaw_2": "DXX4Q5Bh1vqK8CciYVPf", // ZGC - Elegant
    "soulful": "6aDn1KB0hjpdcocrUkmq",
    "elegant": "DXX4Q5Bh1vqK8CciYVPf"
  };

  // 1. Local Neural XTTS v2 (Zero-Shot Cloning, 100% Private/Free)
  try {
    const finalVoiceId = VOICE_MAP[voiceId?.toLowerCase() || ""] || voiceId || "6aDn1KB0hjpdcocrUkmq";
    return await generateXTTSv2Speech(text, finalVoiceId);
  } catch {
    // 2. Premium ElevenLabs (Cloud)
    if (elevenLabsKey) {
      const finalVoiceId = VOICE_MAP[voiceId?.toLowerCase() || ""] || voiceId || "6aDn1KB0hjpdcocrUkmq"; 
      return generateElevenLabsSpeech(text, finalVoiceId, elevenLabsKey);
    }

    // 3. High-Quality Fallback: MS Edge TTS (Free)
    try {
      return await generateEdgeSpeech(text, settings.personality?.voice?.style);
    } catch {
      // 4. Absolute Fallback: 100% Offline Native macOS `say`
      return generateMacNativeSpeech(text);
    }
  }
}
