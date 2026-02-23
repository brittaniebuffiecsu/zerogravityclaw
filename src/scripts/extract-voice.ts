// ── ElevenLabs Reference Voice Extractor ─────────────────────────
// This script hits the ElevenLabs API exactly *once* to generate a
// perfect 15-second conversational reference audio clip of your
// custom agent voice.
//
// This reference clip is then used by the local Coqui XTTS server
// to clone the voice infinitely offline for free.

import fs from "fs";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

const VOICES_DIR = path.join(process.cwd(), "data", "voices");

// The ideal reference text for zero-shot cloning (covers wide phonemes, natural cadence)
const REFERENCE_TEXT = "Hi there, I'm ZeroZeroGravityClaw. I'm so glad we finally get to connect like this. I've been organizing the data you asked for, and I think we have a solid execution plan moving forward. Let me know when you're ready to authorize the next steps. I am here to assist you with everything you need, humanly and effectively.";

export async function extractReferenceVoice(voiceId: string, voiceName: string) {
    console.log(`🎙️ [XTTS Extractor] Extracting reference for "${voiceName}" (${voiceId})...`);
    
    const outputFile = path.join(VOICES_DIR, `${voiceName.toLowerCase().replace(/\s+/g, '_')}_ref.wav`);

    if (!fs.existsSync(VOICES_DIR)) {
        fs.mkdirSync(VOICES_DIR, { recursive: true });
    }

    if (fs.existsSync(outputFile)) {
        console.log(`⚠️ Reference audio already exists at ${outputFile}`);
        return;
    }

    let elevenLabsKey = "";
    // voiceId is now a parameter

    try {
        // Attempt to read from dashboard settings first
        const { getSettings } = await import("../dashboard/settings.js");
        const settings = getSettings();
        elevenLabsKey = settings.apiKeys.elevenLabs || "";
        voiceId = settings.personality.voice.elevenLabsVoiceId || "";
    } catch {
        // Fallback to env or hardcoded ID if settings fail
        elevenLabsKey = process.env.ELEVENLABS_API_KEY || "";
        voiceId = "6aDn1KB0hjpdcocrUkmq"; 
    }

    if (!elevenLabsKey) {
        console.error("❌ ERROR: No ElevenLabs API key found in Dashboard Settings or ENV.");
        console.error("Please add your key so we can extract the base clone profile.");
        process.exit(1);
    }

    if (!voiceId) {
        return; // Skip if no ID
    }

    console.log(` -> Fetching voice profile for ID: ${voiceId}`);
    console.log(" -> Generating optimal 15-second phoneme reference clip...");

    try {
        // We request mp3_44100_128 as it provides the highest quality feature extraction for XTTS
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
            method: "POST",
            headers: {
                "Accept": "audio/mpeg",
                "xi-api-key": elevenLabsKey,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                text: REFERENCE_TEXT,
                model_id: "eleven_monolingual_v1",
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.8
                }
            })
        });

        if (!response.ok) {
            throw new Error(`ElevenLabs API failed: ${response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        fs.writeFileSync(outputFile, buffer);
        console.log(`✅ SUCCESS! Custom agent voice perfectly cloned and saved to: ${outputFile}`);
        console.log("You can now safely run the local XTTS server for unlimited offline synthesis.");

    } catch (err: any) {
        console.error("❌ ERROR: Failed to extract reference voice.", err.message);
    }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
    (async () => {
        await extractReferenceVoice("6aDn1KB0hjpdcocrUkmq", "Soulful");
        await extractReferenceVoice("DXX4Q5Bh1vqK8CciYVPf", "Elegant");
    })();
}
