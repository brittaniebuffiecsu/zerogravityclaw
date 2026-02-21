// ── Skills Manager ─────────────────────────────────────────────────
// Parses and manages the SKILL.md ecosystem in .agent/skills/

import { readdirSync, readFileSync, existsSync, statSync } from "fs";
import { join } from "path";

const SKILLS_DIR = join(process.cwd(), ".agent", "skills");

export interface SkillEntry {
  id: string;
  name: string;
  description: string;
  path: string;
  modifiedAt: string;
  enabled: boolean; // Just for UI parity; actual enablement depends on whether the agent uses it, but we can track intent
}

/**
 * Scan the .agent/skills/ directory and parse SKILL.md files.
 */
export function getSkills(): SkillEntry[] {
  if (!existsSync(SKILLS_DIR)) {
    return [];
  }

  const skills: SkillEntry[] = [];
  const entries = readdirSync(SKILLS_DIR);

  for (const entry of entries) {
    const dirPath = join(SKILLS_DIR, entry);
    if (!statSync(dirPath).isDirectory()) continue;

    const skillPath = join(dirPath, "SKILL.md");
    if (!existsSync(skillPath)) continue;

    const content = readFileSync(skillPath, "utf-8");
    const stat = statSync(skillPath);

    // Basic frontmatter/markdown parsing
    // Try to extract # Header or title from description
    const lines = content.split("\n");
    let name = entry;
    let description = "Community-built skill capabilities.";

    for (let i = 0; i < lines.length && i < 20; i++) {
      const line = lines[i].trim();
      if (line.startsWith("# ")) {
        name = line.replace("# ", "").trim();
      } else if (line.startsWith("description: ")) {
        description = line.replace("description: ", "").trim();
      } else if (line.length > 10 && !line.startsWith("#") && !line.startsWith("-") && description === "Community-built skill capabilities.") {
        // Fallback description from first paragraph
        description = line.slice(0, 100) + (line.length > 100 ? "..." : "");
      }
    }

    skills.push({
      id: entry,
      name,
      description,
      path: skillPath,
      modifiedAt: stat.mtime.toISOString(),
      enabled: true // Default to true if it exists in the folder
    });
  }

  return skills;
}

/**
 * Read the content of a specific SKILL.md file.
 */
export function getSkillContent(id: string): string {
  const skillPath = join(SKILLS_DIR, id, "SKILL.md");
  if (existsSync(skillPath)) {
    return readFileSync(skillPath, "utf-8");
  }
  return "# Skill Not Found\n\nThe requested skill file does not exist.";
}
