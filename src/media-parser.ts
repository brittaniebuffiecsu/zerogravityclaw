// ── Telegram Media Parser ────────────────────────────────────────
// ZeroClaw-inspired rich media reply system.
// Parses agent responses for media markers and sends appropriate
// Telegram media types (photo, document, video, audio, voice).

import { existsSync } from "fs";

export interface MediaMarker {
  type: "IMAGE" | "DOCUMENT" | "VIDEO" | "AUDIO" | "VOICE";
  source: string; // local path or HTTPS URL
  /** The text content with this marker stripped out */
  remainingText: string;
}

// Regex to match media markers: [TYPE:path_or_url]
const MEDIA_PATTERN = /\[(IMAGE|DOCUMENT|VIDEO|AUDIO|VOICE):([^\]]+)\]/g;

/**
 * Parse agent response text for media markers.
 * Returns array of media markers found plus the cleaned text.
 */
export function parseMediaMarkers(text: string): {
  markers: MediaMarker[];
  cleanText: string;
} {
  const markers: MediaMarker[] = [];
  let cleanText = text;

  let match: RegExpExecArray | null;
  const regex = new RegExp(MEDIA_PATTERN.source, "g");

  while ((match = regex.exec(text)) !== null) {
    const type = match[1] as MediaMarker["type"];
    const source = match[2].trim();

    markers.push({
      type,
      source,
      remainingText: "", // filled below
    });

    // Strip this marker from the clean text
    cleanText = cleanText.replace(match[0], "").trim();
  }

  // Set remaining text on all markers
  for (const marker of markers) {
    marker.remainingText = cleanText;
  }

  return { markers, cleanText };
}

/**
 * Check if a source is a URL or local file.
 */
export function isUrl(source: string): boolean {
  return source.startsWith("http://") || source.startsWith("https://");
}

/**
 * Validate that a local file source exists.
 */
export function validateSource(source: string): boolean {
  if (isUrl(source)) return true;
  return existsSync(source);
}

/**
 * Get the Telegram Bot API method name for a media type.
 */
export function getTelegramMethod(type: MediaMarker["type"]): string {
  switch (type) {
    case "IMAGE": return "sendPhoto";
    case "DOCUMENT": return "sendDocument";
    case "VIDEO": return "sendVideo";
    case "AUDIO": return "sendAudio";
    case "VOICE": return "sendVoice";
    default: return "sendMessage";
  }
}

/**
 * Get the Telegram payload field name for a media type.
 */
export function getTelegramField(type: MediaMarker["type"]): string {
  switch (type) {
    case "IMAGE": return "photo";
    case "DOCUMENT": return "document";
    case "VIDEO": return "video";
    case "AUDIO": return "audio";
    case "VOICE": return "voice";
    default: return "text";
  }
}
