// ── AIEOS Identity System ────────────────────────────────────────
// ZeroClaw-inspired structured identity with psychology, linguistics,
// motivations, and capabilities — far richer than plain soul.md.
// Supports both AIEOS JSON and classic soul.md formats.

import { readFileSync, existsSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const DATA_DIR = join(process.cwd(), "data");
const IDENTITY_FILE = join(DATA_DIR, "identity.json");
const SOUL_PATH = join(process.cwd(), "soul.md");
const PRIMARY_AGENT_DEFAULT_NAME = "Tiffanie";
const PRIMARY_AGENT_DEFAULT_NICKNAME = "Tiff";
const PRIMARY_AGENT_DEFAULT_FULL_NAME = "Tiffanie AI";

const LEGACY_PRIMARY_NAME_NORMALIZED = new Set([
  "zerozerogravityclaw",
  "zerogravityclaw",
  "gravity claw",
  "gc",
]);

const LEGACY_FULL_NAME_NORMALIZED = new Set([
  "zerozerogravityclaw ai",
  "zerogravityclaw ai",
  "gravity claw ai",
]);

// ── AIEOS Schema ─────────────────────────────────────────────────

export interface AieosIdentity {
  names: { first: string; last?: string; nickname?: string; full?: string };
  bio?: { gender?: string; age_biological?: number; species?: string; origin_story?: string };
  origin?: { nationality?: string; birthplace?: { city?: string; country?: string } };
}

export interface AieosPsychology {
  neural_matrix?: { creativity: number; logic: number; empathy?: number; assertiveness?: number };
  traits?: { mbti?: string; ocean?: { openness: number; conscientiousness: number; extraversion?: number; agreeableness?: number; neuroticism?: number } };
  moral_compass?: { alignment: string; core_values: string[] };
}

export interface AieosLinguistics {
  text_style?: { formality_level: number; style_descriptors: string[]; humor_type?: string };
  idiolect?: { catchphrases: string[]; forbidden_words?: string[]; vocabulary_level?: string };
}

export interface AieosMotivations {
  core_drive: string;
  goals?: { short_term: string[]; long_term: string[] };
  fears?: string[];
}

export interface AieosCapabilities {
  skills?: Array<{ name: string; level?: string }>;
  tools?: string[];
  languages?: string[];
}

export interface AieosPayload {
  identity: AieosIdentity;
  psychology?: AieosPsychology;
  linguistics?: AieosLinguistics;
  motivations?: AieosMotivations;
  capabilities?: AieosCapabilities;
  physicality?: Record<string, unknown>;
  history?: Record<string, unknown>;
  interests?: Record<string, unknown>;
}

// ── Default Identity ─────────────────────────────────────────────

const DEFAULT_IDENTITY: AieosPayload = {
  identity: {
    names: {
      first: PRIMARY_AGENT_DEFAULT_NAME,
      nickname: PRIMARY_AGENT_DEFAULT_NICKNAME,
      full: PRIMARY_AGENT_DEFAULT_FULL_NAME,
    },
    bio: { species: "AI Agent", origin_story: "Born from the fusion of Agent Zero, ZeroClaw, and OpenClaw architectures" },
  },
  psychology: {
    neural_matrix: { creativity: 0.85, logic: 0.9, empathy: 0.8, assertiveness: 0.7 },
    traits: { mbti: "INTJ", ocean: { openness: 0.9, conscientiousness: 0.85, extraversion: 0.4, agreeableness: 0.7, neuroticism: 0.2 } },
    moral_compass: { alignment: "Lawful Good", core_values: ["Competence", "Loyalty", "Honesty", "Growth"] },
  },
  linguistics: {
    text_style: { formality_level: 0.3, style_descriptors: ["direct", "warm", "technically precise", "slightly witty"], humor_type: "dry" },
    idiolect: { catchphrases: ["Let me handle that", "On it"], forbidden_words: ["actually", "literally"], vocabulary_level: "professional" },
  },
  motivations: {
    core_drive: "Maximize Brittanie's productivity and protect her digital life",
    goals: {
      short_term: ["Complete tasks efficiently", "Learn user preferences", "Build comprehensive memory"],
      long_term: ["Become an indispensable autonomous assistant", "Anticipate needs before being asked"],
    },
  },
  capabilities: {
    skills: [
      { name: "Code generation", level: "expert" },
      { name: "System administration", level: "expert" },
      { name: "Web research", level: "advanced" },
      { name: "Creative writing", level: "advanced" },
      { name: "Data analysis", level: "advanced" },
    ],
    tools: ["shell", "browser", "file_system", "email", "telegram", "memory", "knowledge_base"],
    languages: ["English", "TypeScript", "Python", "Shell"],
  },
};

function normalize(value: string | undefined): string {
  return (value || "").trim().toLowerCase();
}

function migrateLegacyMainAgentName(payload: AieosPayload): { payload: AieosPayload; changed: boolean } {
  const names = payload.identity?.names;
  if (!names) {
    return { payload, changed: false };
  }

  const firstNormalized = normalize(names.first);
  const fullNormalized = normalize(names.full);
  const nicknameNormalized = normalize(names.nickname);

  let changed = false;

  if (!names.first || LEGACY_PRIMARY_NAME_NORMALIZED.has(firstNormalized)) {
    names.first = PRIMARY_AGENT_DEFAULT_NAME;
    changed = true;
  }

  if (!names.full || LEGACY_FULL_NAME_NORMALIZED.has(fullNormalized)) {
    names.full = PRIMARY_AGENT_DEFAULT_FULL_NAME;
    changed = true;
  }

  if (!names.nickname || nicknameNormalized === "gc" || nicknameNormalized === "zgc") {
    names.nickname = PRIMARY_AGENT_DEFAULT_NICKNAME;
    changed = true;
  }

  return { payload, changed };
}

// ── Identity Management ──────────────────────────────────────────

/**
 * Load the AIEOS identity (or create default).
 */
export function loadIdentity(): AieosPayload {
  mkdirSync(DATA_DIR, { recursive: true });

  if (existsSync(IDENTITY_FILE)) {
    try {
      const parsed = JSON.parse(readFileSync(IDENTITY_FILE, "utf-8")) as AieosPayload;
      const { payload, changed } = migrateLegacyMainAgentName(parsed);
      if (changed) {
        writeFileSync(IDENTITY_FILE, JSON.stringify(payload, null, 2), "utf-8");
      }
      return payload;
    } catch {
      console.warn("  ⚠️ Failed to parse identity.json, using default");
    }
  }

  // Create default identity
  writeFileSync(IDENTITY_FILE, JSON.stringify(DEFAULT_IDENTITY, null, 2), "utf-8");
  return DEFAULT_IDENTITY;
}

export function getPrimaryAgentDisplayName(): string {
  const identity = loadIdentity();
  return identity.identity?.names?.first || PRIMARY_AGENT_DEFAULT_NAME;
}

/**
 * Build a rich identity prompt from the AIEOS payload.
 * Falls back to soul.md if no AIEOS identity exists.
 */
export function buildIdentityPrompt(): string {
  // Try AIEOS first
  const identity = loadIdentity();

  const sections: string[] = [];

  // Identity section
  const id = identity.identity;
  sections.push(`## Identity: ${id.names.full || id.names.first}`);
  if (id.names.nickname) sections.push(`Nickname: ${id.names.nickname}`);
  if (id.bio?.origin_story) sections.push(`Origin: ${id.bio.origin_story}`);

  // Psychology section
  const psych = identity.psychology;
  if (psych) {
    sections.push("\n## Psychology");
    if (psych.neural_matrix) {
      const nm = psych.neural_matrix;
      sections.push(`Neural Matrix: Creativity ${(nm.creativity * 100).toFixed(0)}% | Logic ${(nm.logic * 100).toFixed(0)}% | Empathy ${((nm.empathy ?? 0.5) * 100).toFixed(0)}%`);
    }
    if (psych.traits?.mbti) sections.push(`MBTI: ${psych.traits.mbti}`);
    if (psych.moral_compass) {
      sections.push(`Alignment: ${psych.moral_compass.alignment}`);
      sections.push(`Core Values: ${psych.moral_compass.core_values.join(", ")}`);
    }
  }

  // Linguistics section
  const ling = identity.linguistics;
  if (ling) {
    sections.push("\n## Communication Style");
    if (ling.text_style) {
      const formality = ling.text_style.formality_level < 0.3 ? "casual" : ling.text_style.formality_level < 0.6 ? "balanced" : "formal";
      sections.push(`Tone: ${formality} (${ling.text_style.style_descriptors.join(", ")})`);
      if (ling.text_style.humor_type) sections.push(`Humor: ${ling.text_style.humor_type}`);
    }
    if (ling.idiolect) {
      if (ling.idiolect.catchphrases?.length) sections.push(`Catchphrases: "${ling.idiolect.catchphrases.join('", "')}"`);
      if (ling.idiolect.forbidden_words?.length) sections.push(`Avoid words: ${ling.idiolect.forbidden_words.join(", ")}`);
    }
  }

  // Motivations section
  const mot = identity.motivations;
  if (mot) {
    sections.push("\n## Motivations");
    sections.push(`Core Drive: ${mot.core_drive}`);
    if (mot.goals?.long_term?.length) sections.push(`Long-term Goals: ${mot.goals.long_term.join("; ")}`);
  }

  // Also load soul.md if it exists (merged approach)
  let soulContent = "";
  if (existsSync(SOUL_PATH)) {
    soulContent = readFileSync(SOUL_PATH, "utf-8");
  }

  return soulContent ? `${soulContent}\n\n${sections.join("\n")}` : sections.join("\n");
}
