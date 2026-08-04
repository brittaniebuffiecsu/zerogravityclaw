// ── Text Utilities ───────────────────────────────────────────────

/**
 * Split text into chunks no longer than `maxLength`, preferring newline
 * boundaries and falling back to spaces before cutting mid-word.
 */
export function splitMessage(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    let splitIndex = remaining.lastIndexOf("\n", maxLength);
    if (splitIndex === -1 || splitIndex < maxLength / 2) {
      splitIndex = remaining.lastIndexOf(" ", maxLength);
    }
    if (splitIndex === -1 || splitIndex < maxLength / 2) {
      splitIndex = maxLength;
    }

    chunks.push(remaining.slice(0, splitIndex).trim());
    remaining = remaining.slice(splitIndex).trimStart();
  }

  return chunks;
}

/** Strip inline markers and Markdown emphasis that sound wrong when spoken. */
export function stripMarkdownForSpeech(text: string): string {
  return text.replace(/\[[A-Z]+:[^\]]+\]/g, "").replace(/\*\*/g, "").replace(/\*/g, "");
}
