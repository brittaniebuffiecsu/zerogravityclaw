import "dotenv/config";

const STRICT_ENV = process.env.GRAVITYCLAW_STRICT_ENV === "1";
const TELEGRAM_DISABLED = process.env.GRAVITYCLAW_DISABLE_TELEGRAM === "1";

function warnMissingEnvVars(missing: readonly string[]) {
  if (missing.length === 0) return;
  console.error("\n⚠️  Missing environment variables:");
  missing.forEach((key) => console.error(`   • ${key}`));
  console.error("\n   Running in degraded mode. Set GRAVITYCLAW_STRICT_ENV=1 to fail fast.\n");
}

function parseKeyList(raw: string): string[] {
  return String(raw || "")
    .split(/[,\n]/g)
    .map((value) => value.trim())
    .filter(Boolean);
}

function loadConfig() {
  const hasGroqSingleKey = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasGroqKeyPool = parseKeyList(String(process.env.GROQ_API_KEYS || "")).length > 0;
  const missing: string[] = [];

  if (!TELEGRAM_DISABLED && !process.env.TELEGRAM_BOT_TOKEN?.trim()) {
    missing.push("TELEGRAM_BOT_TOKEN");
  }
  if (!hasGroqSingleKey && !hasGroqKeyPool) {
    missing.push("GROQ_API_KEY or GROQ_API_KEYS");
  }

  warnMissingEnvVars(missing);

  if (STRICT_ENV && missing.length > 0) {
    process.exit(1);
  }

  const allowedIdsRaw = String(process.env.ALLOWED_USER_IDS || "").trim();
  const allowedUserIds = allowedIdsRaw
    .split(",")
    .map((id) => Number(id.trim()))
    .filter((id) => !Number.isNaN(id) && id !== 0);

  const allowedUsernames = (process.env.ALLOWED_USERNAMES || "")
    .split(",")
    .map((u) => u.trim().replace(/^@/, ""))
    .filter(Boolean);

  if (allowedUserIds.length === 0 && allowedUsernames.length === 0 && !TELEGRAM_DISABLED) {
    console.error("⚠️  Whitelist is empty. Telegram commands will reject all users until configured.");
    if (STRICT_ENV) {
      process.exit(1);
    }
  }

  return {
    telegramBotToken: String(process.env.TELEGRAM_BOT_TOKEN || "000000:disabled"),
    groqApiKey: String(process.env.GROQ_API_KEY || "gsk_disabled"),
    groqApiKeys: parseKeyList(String(process.env.GROQ_API_KEYS || "")),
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
