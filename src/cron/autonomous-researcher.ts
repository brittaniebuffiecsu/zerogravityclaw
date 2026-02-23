// ── Autonomous Intelligence Researcher ───────────────────────────
// A cron job that runs twice a day to scrape the internet for the
// latest AI releases, open-source models, zero-API utilities, and
// OpenClaw features, outputting to a central CSV database.

import fetch from "node-fetch";
import * as cheerio from "cheerio";
import fs from "fs";
import path from "path";

const DATABASE_FILE = path.join(process.cwd(), "data", "intelligence", "AI_Trends_Database.csv");

interface IntelResult {
  source: string;
  title: string;
  url: string;
  description: string;
  score: number;
}

// ── 1. Initialize CSV Database ────────────────────────────────────

function initDatabase() {
  const dir = path.dirname(DATABASE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  if (!fs.existsSync(DATABASE_FILE)) {
    // Write CSV Headers
    fs.writeFileSync(
      DATABASE_FILE,
      "Timestamp,Source,Score,Title,URL,Description,Status\n",
      "utf-8"
    );
  }
}

function appendToDatabase(results: IntelResult[]) {
  if (results.length === 0) return;
  const timestamp = new Date().toISOString();
  let csvContent = "";
  
  for (const res of results) {
    // Clean strings for CSV safety
    const title = res.title.replace(/"/g, '""');
    const desc = res.description.replace(/"/g, '""');
    
    csvContent += `"${timestamp}","${res.source}",${res.score},"${title}","${res.url}","${desc}","Pending Review"\n`;
  }
  
  fs.appendFileSync(DATABASE_FILE, csvContent, "utf-8");
}

// ── 2. Zero-API Scrapers ──────────────────────────────────────────

/**
 * Scrape Reddit r/LocalLLaMA using their public JSON endpoint (no API key needed).
 */
async function scrapeReddit(subreddit: string, limit = 15): Promise<IntelResult[]> {
  try {
    const res = await fetch(`https://www.reddit.com/r/${subreddit}/hot.json?limit=${limit}`);
    const data = await res.json() as any;
    
    const results: IntelResult[] = [];
    for (const child of data.data.children) {
      const post = child.data;
      
      // Filter out low engagement posts
      if (post.score < 50) continue;
      
      results.push({
        source: `Reddit r/${subreddit}`,
        title: post.title,
        url: `https://reddit.com${post.permalink}`,
        description: post.selftext ? post.selftext.substring(0, 200) + "..." : "Link or Media post.",
        score: post.score
      });
    }
    return results;
  } catch (err) {
    console.error(`Failed to scrape Reddit r/${subreddit}:`, err);
    return [];
  }
}

/**
 * Scrape GitHub for recent OpenClaw or AI Agent repositories.
 */
async function scrapeGitHub(query: string): Promise<IntelResult[]> {
  try {
    // GitHub trending/search HTML scraping (fallback for zero-API)
    const encodedQuery = encodeURIComponent(query);
    const res = await fetch(`https://github.com/search?q=${encodedQuery}&type=repositories&s=updated&o=desc`);
    const html = await res.text();
    const $ = cheerio.load(html);
    
    const results: IntelResult[] = [];
    // Note: GitHub search DOM changes frequently; this is a basic heuristic
    $('.repo-list-item, [data-testid="results-list"] > div').each((i, el) => {
      if (i >= 5) return; // Top 5 recent
      
      const titleEl = $(el).find('a').first();
      const title = titleEl.text().trim();
      const url = "https://github.com" + titleEl.attr('href');
      const desc = $(el).find('p').first().text().trim() || "No description provided.";
      
      if (title && url !== "https://github.comundefined") {
        results.push({
          source: "GitHub Search",
          title,
          url,
          description: desc,
          score: 100 // Arbitrary high score for new agent code
        });
      }
    });
    
    return results;
  } catch (err) {
    console.error(`Failed to scrape GitHub for ${query}:`, err);
    return [];
  }
}

/**
 * Scrape HackerNews for top tech announcements
 */
async function scrapeHackerNews(): Promise<IntelResult[]> {
  try {
    const res = await fetch("https://hacker-news.firebaseio.com/v0/topstories.json");
    const topIds = await res.json() as number[];
    
    const results: IntelResult[] = [];
    const aiKeywords = ["ai", "llm", "agent", "model", "open source", "free tier", "api"];
    
    // Check the top 30 stories
    for (let i = 0; i < 30; i++) {
        const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${topIds[i]}.json`);
        const item = await itemRes.json() as any;
        
        if (!item || !item.title) continue;
        
        const titleLower = item.title.toLowerCase();
        const isAiRelated = aiKeywords.some(kw => titleLower.includes(kw));
        
        if (isAiRelated && item.score > 50) {
            results.push({
                source: "HackerNews",
                title: item.title,
                url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
                description: `HN Score: ${item.score}. Promising new tech announcement.`,
                score: item.score
            });
        }
    }
    return results;
  } catch (err) {
    console.error("Failed to scrape HackerNews:", err);
    return [];
  }
}

// ── 3. Main Execution Loop ────────────────────────────────────────

export async function runIntelligenceScrape() {
  console.log("🔍 [Researcher] Beginning automated web intelligence scrape...");
  initDatabase();
  
  let allResults: IntelResult[] = [];
  
  // 1. Reddit AI communities
  console.log(" -> Scraping r/LocalLLaMA...");
  allResults.push(...await scrapeReddit("LocalLLaMA"));
  
  console.log(" -> Scraping r/OpenAI...");
  allResults.push(...await scrapeReddit("OpenAI"));
  
  // 2. GitHub Agent Scrapes
  console.log(" -> Scraping GitHub for OpenClaw tweaks...");
  allResults.push(...await scrapeGitHub("openclaw OR zeroclaw toolkit agent"));
  
  console.log(" -> Scraping GitHub for new free LLM tools...");
  allResults.push(...await scrapeGitHub("free local LLM UI"));

  // 3. HackerNews
  console.log(" -> Scraping HackerNews AI announcements...");
  allResults.push(...await scrapeHackerNews());
  
  // Filter out duplicates based on URL
  const uniqueUrls = new Set<string>();
  const filteredResults = allResults.filter(res => {
      if (uniqueUrls.has(res.url)) return false;
      uniqueUrls.add(res.url);
      return true;
  });

  console.log(`✅ [Researcher] Found ${filteredResults.length} new viral/trending AI developments.`);
  appendToDatabase(filteredResults);
  
  // Return true if new items were found, so we know to trigger the AI analysis next
  return filteredResults.length > 0;
}

// If run directly from CLI
if (import.meta.url === `file://${process.argv[1]}`) {
    runIntelligenceScrape().then(() => {
        console.log("Scrape complete.");
        process.exit(0);
    });
}
