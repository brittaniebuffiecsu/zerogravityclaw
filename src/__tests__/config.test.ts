import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// config.ts builds its export once at import time, so each case re-imports it
// with a fresh module registry and a controlled environment.
async function loadConfig(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) {
    vi.stubEnv(key, value);
  }
  return (await import("../config.js")).config;
}

const BASE_ENV: Record<string, string | undefined> = {
  GRAVITYCLAW_DISABLE_TELEGRAM: "1",
  GRAVITYCLAW_STRICT_ENV: undefined,
  GROQ_API_KEY: "gsk_test",
  GROQ_API_KEYS: undefined,
  GROQ_MODEL: undefined,
  MAX_ITERATIONS: undefined,
  ALLOWED_USER_IDS: undefined,
  ALLOWED_USERNAMES: undefined,
  TELEGRAM_BOT_TOKEN: undefined,
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("config defaults", () => {
  it("falls back to placeholder credentials and default model settings", async () => {
    const config = await loadConfig(BASE_ENV);
    expect(config.telegramBotToken).toBe("000000:disabled");
    expect(config.model).toBe("llama-3.3-70b-versatile");
    expect(config.maxIterations).toBe(10);
    expect(config.groqApiKeys).toEqual([]);
  });

  it("honors explicit model and iteration overrides", async () => {
    const config = await loadConfig({ ...BASE_ENV, GROQ_MODEL: "custom", MAX_ITERATIONS: "42" });
    expect(config.model).toBe("custom");
    expect(config.maxIterations).toBe(42);
  });

  it("ignores a non-numeric iteration limit", async () => {
    const config = await loadConfig({ ...BASE_ENV, MAX_ITERATIONS: "many" });
    expect(config.maxIterations).toBe(10);
  });
});

describe("groq key pool parsing", () => {
  it("splits on commas and newlines and drops blanks", async () => {
    const config = await loadConfig({ ...BASE_ENV, GROQ_API_KEYS: " a , b \n c ,, \n" });
    expect(config.groqApiKeys).toEqual(["a", "b", "c"]);
  });

  it("accepts a key pool as a substitute for the single key", async () => {
    const config = await loadConfig({ ...BASE_ENV, GROQ_API_KEY: undefined, GROQ_API_KEYS: "pool-key" });
    expect(config.groqApiKeys).toEqual(["pool-key"]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("warns when no groq credential is configured", async () => {
    await loadConfig({ ...BASE_ENV, GROQ_API_KEY: undefined, GROQ_API_KEYS: undefined });
    const output = vi.mocked(console.error).mock.calls.flat().join("\n");
    expect(output).toContain("GROQ_API_KEY or GROQ_API_KEYS");
  });
});

describe("telegram whitelist parsing", () => {
  it("parses numeric user ids and drops invalid or zero entries", async () => {
    const config = await loadConfig({ ...BASE_ENV, ALLOWED_USER_IDS: " 123 , abc, 0 ,456" });
    expect(config.allowedUserIds).toEqual([123, 456]);
  });

  it("strips the @ prefix from usernames", async () => {
    const config = await loadConfig({ ...BASE_ENV, ALLOWED_USERNAMES: "@britt, someone ,," });
    expect(config.allowedUsernames).toEqual(["britt", "someone"]);
  });

  it("warns about a missing bot token when telegram is enabled", async () => {
    await loadConfig({
      ...BASE_ENV,
      GRAVITYCLAW_DISABLE_TELEGRAM: undefined,
      ALLOWED_USER_IDS: "123",
    });
    const output = vi.mocked(console.error).mock.calls.flat().join("\n");
    expect(output).toContain("TELEGRAM_BOT_TOKEN");
  });

  it("warns about an empty whitelist when telegram is enabled", async () => {
    await loadConfig({
      ...BASE_ENV,
      GRAVITYCLAW_DISABLE_TELEGRAM: undefined,
      TELEGRAM_BOT_TOKEN: "token",
    });
    const output = vi.mocked(console.error).mock.calls.flat().join("\n");
    expect(output).toContain("Whitelist is empty");
  });

  it("stays quiet when telegram is disabled and groq is configured", async () => {
    await loadConfig(BASE_ENV);
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe("strict env mode", () => {
  it("exits the process when a required variable is missing", async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    await loadConfig({ ...BASE_ENV, GRAVITYCLAW_STRICT_ENV: "1", GROQ_API_KEY: undefined });
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("does not exit when everything required is present", async () => {
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    await loadConfig({ ...BASE_ENV, GRAVITYCLAW_STRICT_ENV: "1" });
    expect(exit).not.toHaveBeenCalled();
  });
});
