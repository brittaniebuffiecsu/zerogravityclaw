// ── Intelligence Scanner ─────────────────────────────────────────
// Self-learning trend monitor — keeps ZeroZeroGravityClaw's knowledge
// base updated on AI, tech, business, productivity, market trends,
// mental health tech, viral content, and user-specific intel.

import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "fs";
import { join } from "path";

const INTEL_DIR = join(process.cwd(), "data", "intelligence");

// ── Intelligence Categories ──────────────────────────────────────

export interface IntelCategory {
  id: string;
  name: string;
  description: string;
  searchQueries: string[];
  lastScanTimestamp: number;
  scanIntervalMs: number;
  entryCount: number;
}

export const INTEL_CATEGORIES: IntelCategory[] = [
  {
    id: "ai-tech",
    name: "AI & Technology Trends",
    description: "Latest AI models, frameworks, tools, breakthroughs, and industry news",
    searchQueries: [
      "latest AI agent frameworks 2025",
      "new open source AI models released this week",
      "autonomous AI agent breakthroughs",
      "AI coding tools latest releases",
      "local LLM inference optimization",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 12 * 60 * 60 * 1000, // 12 hours
    entryCount: 0,
  },
  {
    id: "web-ui-design",
    name: "Web Design & UI Trends",
    description: "Modern web design, UI/UX patterns, CSS innovations, design systems",
    searchQueries: [
      "web design trends 2025",
      "modern dashboard UI design patterns",
      "glassmorphism neomorphism design trends",
      "mobile-first responsive design best practices",
      "AI-powered UI design tools",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 24 * 60 * 60 * 1000, // 24 hours
    entryCount: 0,
  },
  {
    id: "no-code-tools",
    name: "Zero-Code & Low-Code Tools",
    description: "No-code platforms, automation tools, AI builders, app creators",
    searchQueries: [
      "best no-code AI agent builders 2025",
      "no-code automation tools for productivity",
      "AI-powered app builders no coding required",
      "Zapier alternatives autonomous workflows",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 24 * 60 * 60 * 1000,
    entryCount: 0,
  },
  {
    id: "productivity-money",
    name: "Productivity & Side Gigs",
    description: "Productivity tools, money-making opportunities, side gig ideas, passive income",
    searchQueries: [
      "best AI side hustle ideas 2025",
      "passive income with AI automation",
      "productivity tools for solopreneurs",
      "AI freelancing opportunities trending",
      "make money with AI agents",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 12 * 60 * 60 * 1000,
    entryCount: 0,
  },
  {
    id: "market-sales",
    name: "Market & Sales Trends",
    description: "Consumer trends, unsaturated niches, pain points, viral products, business opportunities",
    searchQueries: [
      "unsaturated business niches 2025",
      "overlooked customer pain points for startups",
      "viral products trending this month",
      "vulnerable customer segments needing solutions",
      "emerging market opportunities small business",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 12 * 60 * 60 * 1000,
    entryCount: 0,
  },
  {
    id: "branding",
    name: "Branding & Marketing",
    description: "Personal branding, digital marketing, social media strategy, content creation",
    searchQueries: [
      "personal branding strategies 2025",
      "AI content creation tools trending",
      "viral content formula social media",
      "digital marketing automation AI",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 24 * 60 * 60 * 1000,
    entryCount: 0,
  },
  {
    id: "mental-health",
    name: "Mental Health & Wellness Tech",
    description: "Mental health apps, journaling therapies, writing therapy methods, wellness AI tools",
    searchQueries: [
      "AI therapy tools mental health 2025",
      "journaling therapy techniques for depression anxiety",
      "writing therapy methods evidence-based",
      "mental health chatbot apps latest",
      "mindfulness meditation AI tools",
      "emotional regulation techniques tech",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 24 * 60 * 60 * 1000,
    entryCount: 0,
  },
  {
    id: "business-news",
    name: "Business News & Tech",
    description: "Latest business news, startup funding, tech industry, emerging technologies",
    searchQueries: [
      "tech industry news this week",
      "startup funding rounds latest",
      "emerging technology business applications",
      "AI company acquisitions 2025",
    ],
    lastScanTimestamp: 0,
    scanIntervalMs: 6 * 60 * 60 * 1000, // 6 hours
    entryCount: 0,
  },
  {
    id: "user-profile",
    name: "User Profile & Projects",
    description: "Information about the user, their needs, projects, preferences, and goals",
    searchQueries: [],
    lastScanTimestamp: 0,
    scanIntervalMs: 0, // Updated manually
    entryCount: 0,
  },
];

// ── Intelligence Entry ───────────────────────────────────────────

export interface IntelEntry {
  id: string;
  categoryId: string;
  title: string;
  content: string;
  source: string;
  timestamp: number;
  relevanceScore: number;
  tags: string[];
  actionable: boolean;
  actionSuggestion?: string;
}

// ── Intelligence Database ────────────────────────────────────────

class IntelligenceDB {
  private entries: Map<string, IntelEntry[]> = new Map();
  private loaded = false;

  private ensureDir(): void {
    mkdirSync(INTEL_DIR, { recursive: true });
  }

  private getFilePath(categoryId: string): string {
    return join(INTEL_DIR, `${categoryId}.json`);
  }

  private loadCategory(categoryId: string): IntelEntry[] {
    if (this.entries.has(categoryId)) return this.entries.get(categoryId)!;

    this.ensureDir();
    const fp = this.getFilePath(categoryId);
    if (existsSync(fp)) {
      try {
        const data: IntelEntry[] = JSON.parse(readFileSync(fp, "utf-8"));
        this.entries.set(categoryId, data);
        return data;
      } catch {
        this.entries.set(categoryId, []);
        return [];
      }
    }
    this.entries.set(categoryId, []);
    return [];
  }

  private saveCategory(categoryId: string): void {
    this.ensureDir();
    const data = this.entries.get(categoryId) || [];
    writeFileSync(this.getFilePath(categoryId), JSON.stringify(data, null, 2), "utf-8");
  }

  /** Add an intelligence entry */
  addEntry(entry: IntelEntry): void {
    const existing = this.loadCategory(entry.categoryId);
    // Deduplicate by title
    const idx = existing.findIndex((e) => e.title === entry.title);
    if (idx >= 0) {
      existing[idx] = entry; // Update
    } else {
      existing.push(entry);
    }
    this.entries.set(entry.categoryId, existing);
    this.saveCategory(entry.categoryId);
  }

  /** Query entries by category */
  getByCategory(categoryId: string, limit = 20): IntelEntry[] {
    const entries = this.loadCategory(categoryId);
    return entries
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /** Search across all categories */
  search(query: string, limit = 20): IntelEntry[] {
    const results: IntelEntry[] = [];
    const q = query.toLowerCase();

    for (const cat of INTEL_CATEGORIES) {
      const entries = this.loadCategory(cat.id);
      for (const entry of entries) {
        if (
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          entry.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          results.push(entry);
        }
      }
    }

    return results
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);
  }

  /** Get stats */
  getStats(): { totalEntries: number; categoryCounts: Record<string, number> } {
    let totalEntries = 0;
    const categoryCounts: Record<string, number> = {};

    for (const cat of INTEL_CATEGORIES) {
      const entries = this.loadCategory(cat.id);
      categoryCounts[cat.id] = entries.length;
      totalEntries += entries.length;
    }

    return { totalEntries, categoryCounts };
  }

  /** Get all categories */
  getCategories(): IntelCategory[] {
    return [...INTEL_CATEGORIES];
  }

  /** Add user profile information */
  addUserInfo(key: string, value: string): void {
    this.addEntry({
      id: `user-${Date.now()}`,
      categoryId: "user-profile",
      title: key,
      content: value,
      source: "user-input",
      timestamp: Date.now(),
      relevanceScore: 1.0,
      tags: ["user", "profile"],
      actionable: false,
    });
  }

  /** Generate a prompt that instruments the agent with current intel */
  buildIntelPrompt(): string {
    const sections: string[] = [];
    sections.push("## 🧠 Intelligence Database (Self-Learning Knowledge)\n");

    for (const cat of INTEL_CATEGORIES) {
      const recent = this.getByCategory(cat.id, 5);
      if (recent.length === 0) continue;

      sections.push(`### ${cat.name}`);
      for (const entry of recent) {
        const date = new Date(entry.timestamp).toLocaleDateString();
        sections.push(`- **${entry.title}** (${date}): ${entry.content.slice(0, 200)}…`);
        if (entry.actionable && entry.actionSuggestion) {
          sections.push(`  💡 Action: ${entry.actionSuggestion}`);
        }
      }
      sections.push("");
    }

    return sections.join("\n");
  }
}

// Singleton
export const intelligenceDB = new IntelligenceDB();
