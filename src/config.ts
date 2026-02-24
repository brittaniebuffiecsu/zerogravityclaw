import "dotenv/config";

// ── Required environment variables ──────────────────────────────
const REQUIRED_VARS = [
  "TELEGRAM_BOT_TOKEN",
  "GROQ_API_KEY",
  "ALLOWED_USER_IDS",
] as const;

function loadConfig() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    console.error("\n❌  Missing required environment variables:");
    missing.forEach((key) => console.error(`   • ${key}`));
    console.error("\n   Copy .env.example → .env and fill in your values.\n");
    process.exit(1);
  }

  const allowedUserIds = process.env.ALLOWED_USER_IDS!
    .split(",")
    .map((id) => Number(id.trim()))
    .filter((id) => !Number.isNaN(id) && id !== 0);

  const allowedUsernames = (process.env.ALLOWED_USERNAMES || "")
    .split(",")
    .map((u) => u.trim().replace(/^@/, ""))
    .filter(Boolean);

  if (allowedUserIds.length === 0 && allowedUsernames.length === 0) {
    console.error("❌  Whitelist error: Both ALLOWED_USER_IDS and ALLOWED_USERNAMES are empty.");
    process.exit(1);
  }

  return {
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN!,
    groqApiKey: process.env.GROQ_API_KEY!,
    allowedUserIds,
    allowedUsernames,

    /** Groq model to use (Llama 3.3 70B with tool use support) */
    model: process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile",

    /** Max agent loop iterations before forced stop */
    maxIterations: Number(process.env.MAX_ITERATIONS) || 10,
  } as const;
}

export const config = loadConfig();
export type Config = typeof config;
