import { execSync } from "child_process";
import { existsSync, readFileSync, copyFileSync, writeFileSync } from "fs";
import { join } from "path";
import { logActivity } from "../dashboard/activity-log.js";
import { chat } from "../llm.js";
import { vectorMemory } from "../vector-memory.js";
import { loadIdentity } from "../identity.js";
import { errorMessage, logError, logWarning } from "../errors.js";

export async function runUserIntelligenceUpdate(): Promise<void> {
  console.log(`[User Intelligence] Initiating proactive signal scan...`);
  
  try {
    const profiles = await locateChromeProfiles();
    const allSignals: string[] = [];

    for (const profilePath of profiles) {
      const signals = await extractSignalsFromProfile(profilePath);
      allSignals.push(...signals);
    }

    if (allSignals.length === 0) {
      console.log(`[User Intelligence] No significant new signals found.`);
      return;
    }

    // Synthesize interests
    const synthesis = await synthesizeUserInterests(allSignals);
    
    // Persist to memory and profile
    await persistIntelligence(synthesis);

    logActivity("system", "internal", "Proactive habit learning cycle completed. Updated user profile with new insights.");

  } catch (error) {
    logError("user-intelligence", `Learning cycle failed: ${errorMessage(error)}`);
    logActivity("error", "internal", `Proactive habit learning cycle failed: ${errorMessage(error)}`);
  }
}

async function locateChromeProfiles(): Promise<string[]> {
  const basePaths = [
    join(process.env.HOME || "", "Library/Application Support/Google/Chrome"),
    join(process.env.HOME || "", "Library/Application Support/Google/Chrome Beta")
  ];

  const found: string[] = [];
  for (const base of basePaths) {
    if (!existsSync(base)) continue;
    try {
      const dirs = execSync(`ls -d "${base}"/*/ 2>/dev/null`, { encoding: "utf-8" }).split("\n");
      for (const d of dirs) {
        if (existsSync(join(d.trim(), "History"))) {
          found.push(d.trim());
        }
      }
    } catch (error) {
      logWarning("user-intelligence", `Could not list Chrome profiles in ${base}: ${errorMessage(error)}`);
    }
  }
  return found;
}

async function extractSignalsFromProfile(profilePath: string): Promise<string[]> {
  const signals: string[] = [];
  
  // 1. Bookmarks (JSON)
  const bookmarkPath = join(profilePath, "Bookmarks");
  if (existsSync(bookmarkPath)) {
    try {
      const data = JSON.parse(readFileSync(bookmarkPath, "utf-8"));
      // Simple recursive search for recent or relevant bookmarks
      const findUrls = (obj: any) => {
        if (obj.type === "url") signals.push(`${obj.name} (${obj.url})`);
        if (obj.children) obj.children.forEach(findUrls);
      };
      findUrls(data.roots.bookmark_bar);
      findUrls(data.roots.other);
    } catch (error) {
      logWarning("user-intelligence", `Could not read bookmarks at ${bookmarkPath}: ${errorMessage(error)}`);
    }
  }

  // 2. History (SQLite) - Simple query for most visited or recent
  const historyPath = join(profilePath, "History");
  const tempPath = `/tmp/zgc_hist_${Math.random().toString(36).substring(7)}`;
  if (existsSync(historyPath)) {
    try {
      copyFileSync(historyPath, tempPath);
      const query = `SELECT title || ' (' || url || ')' FROM urls ORDER BY last_visit_time DESC LIMIT 50;`;
      const output = execSync(`sqlite3 "${tempPath}" "${query}"`, { encoding: "utf-8" });
      signals.push(...output.split("\n").filter(l => l.trim() !== ""));
    } catch (error) {
      // History is commonly locked while Chrome is running.
      logWarning("user-intelligence", `Could not read history at ${historyPath}: ${errorMessage(error)}`);
    } finally {
      try {
        execSync(`rm "${tempPath}"`);
      } catch (error) {
        logWarning("user-intelligence", `Could not remove temp copy ${tempPath}: ${errorMessage(error)}`);
      }
    }
  }

  return signals.slice(0, 100); // Sample limit
}

async function synthesizeUserInterests(signals: string[]): Promise<{ interests: string[], needs: string[], summary: string }> {
  const prompt = `Analyze these digital signals (bookmarks and history) from the user's browser:
  
  SIGNALS:
  ${signals.join("\n").slice(0, 4000)}
  
  Identify:
  1. Top 3-5 specific "Interests" (e.g., "Local LLM development", "Credit repair business").
  2. Potential "Needs or Preferences" (e.g., "Wants to minimize API costs", "Prefers dark-themed tools").
  3. A concise summary for ZGC's partnership logic.
  
  Output ONLY as JSON:
  {
    "interests": [],
    "needs": [],
    "summary": ""
  }`;

  const response = await chat({
    messages: [{ role: "user", content: prompt }],
    systemPrompt: "You are a User Intelligence Engine. You distill technical and behavioral signals into actionable partnership data."
  });

  try {
    const raw = response.choices[0]?.message?.content || "";
    const clean = raw.substring(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    return JSON.parse(clean);
  } catch (error) {
    logWarning("user-intelligence", `Could not parse synthesis response: ${errorMessage(error)}`);
    return { interests: [], needs: [], summary: "Quiet browsing period observe." };
  }
}

async function persistIntelligence(data: { interests: string[], needs: string[], summary: string }): Promise<void> {
  // 1. Vector Memory for Long-term recall
  await vectorMemory.addMemory(`User Interest Profile Summary: ${data.summary}`, "facts");
  for (const int of data.interests) {
    await vectorMemory.addMemory(`User Interest: ${int}`, "facts");
  }

  // 2. Identity update
  const identity = loadIdentity();
  
  // Merge interests and needs
  const currentInterests = new Set((identity as any).interests || []);
  data.interests.forEach(i => currentInterests.add(i));
  
  const currentPreferences = new Set((identity as any).preferences || []);
  data.needs.forEach(p => currentPreferences.add(p));

  (identity as any).interests = Array.from(currentInterests);
  (identity as any).preferences = Array.from(currentPreferences);
  (identity as any).lastIntelligenceUpdate = new Date().toISOString();

  const IDENTITY_FILE = join(process.cwd(), "data", "identity.json");
  writeFileSync(IDENTITY_FILE, JSON.stringify(identity, null, 2), "utf-8");
}
