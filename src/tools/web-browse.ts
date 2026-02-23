// ── Web Browsing Tools ───────────────────────────────────────────
// Fetch web pages and extract content — free, no API key needed.

import * as cheerio from "cheerio";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// ── Tool: web_search ─────────────────────────────────────────────

export const webSearchDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "web_search",
    description: "Fetch a web page and extract its readable text content. Use this to read articles, documentation, or any public web page.",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The full URL to fetch (including https://)",
        },
      },
      required: ["url"],
    },
  },
};

export async function webSearch(args: Record<string, unknown>): Promise<string> {
  const url = String(args.url ?? "");
  if (!url) return "Error: No URL provided.";

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "ZeroGravityClaw/1.0 (Personal AI Agent)",
        "Accept": "text/html,application/xhtml+xml,text/plain",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return `Error: HTTP ${response.status} ${response.statusText}`;
    }

    const contentType = response.headers.get("content-type") ?? "";

    // If it's JSON, return it directly
    if (contentType.includes("application/json")) {
      const json = await response.json();
      return JSON.stringify(json, null, 2).slice(0, 8000);
    }

    // If it's plain text, return it directly
    if (contentType.includes("text/plain")) {
      const text = await response.text();
      return text.slice(0, 8000);
    }

    // Parse HTML and extract readable text
    const html = await response.text();
    const $ = cheerio.load(html);

    // Remove noisy elements
    $("script, style, nav, footer, header, aside, iframe, noscript, svg").remove();

    // Get page title
    const title = $("title").text().trim();

    // Get main content (try common selectors)
    let content = "";
    const mainSelectors = ["main", "article", '[role="main"]', ".content", "#content", ".post", ".entry"];
    for (const sel of mainSelectors) {
      const el = $(sel);
      if (el.length && el.text().trim().length > 200) {
        content = el.text();
        break;
      }
    }

    // Fallback to body
    if (!content) {
      content = $("body").text();
    }

    // Clean up whitespace
    content = content.replace(/\s+/g, " ").trim();

    // Truncate if very long
    if (content.length > 6000) {
      content = content.slice(0, 6000) + "… (truncated)";
    }

    return `📄 **${title}**\n\n${content}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return `Error fetching URL: ${msg}`;
  }
}

// ── Tool: web_scrape ─────────────────────────────────────────────

export const webScrapeDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "web_scrape",
    description: "Fetch a web page and extract specific elements using CSS selectors. Useful for getting headlines, prices, lists, or any structured data from a page.",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The full URL to fetch (including https://)",
        },
        selector: {
          type: "string",
          description: "CSS selector to target specific elements (e.g., 'h1', '.title', '#main a', 'table tr')",
        },
        attribute: {
          type: "string",
          description: "Optional: extract a specific attribute instead of text (e.g., 'href', 'src')",
        },
        limit: {
          type: "number",
          description: "Maximum number of elements to return (default: 20)",
        },
      },
      required: ["url", "selector"],
    },
  },
};

export async function webScrape(args: Record<string, unknown>): Promise<string> {
  const url = String(args.url ?? "");
  const selector = String(args.selector ?? "");
  const attribute = args.attribute ? String(args.attribute) : null;
  const limit = Number(args.limit) || 20;

  if (!url) return "Error: No URL provided.";
  if (!selector) return "Error: No CSS selector provided.";

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "ZeroGravityClaw/1.0 (Personal AI Agent)",
        "Accept": "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return `Error: HTTP ${response.status} ${response.statusText}`;
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const elements = $(selector).slice(0, limit);
    const results: string[] = [];

    elements.each((_i, el) => {
      if (attribute) {
        const val = $(el).attr(attribute);
        if (val) results.push(val);
      } else {
        const text = $(el).text().replace(/\s+/g, " ").trim();
        if (text) results.push(text);
      }
    });

    if (results.length === 0) {
      return `No elements found matching selector "${selector}" on ${url}`;
    }

    return `Found ${results.length} element(s) matching "${selector}":\n\n${results.map((r, i) => `${i + 1}. ${r}`).join("\n")}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return `Error scraping URL: ${msg}`;
  }
}
