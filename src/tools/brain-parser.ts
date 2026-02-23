import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import puppeteer from "puppeteer";
import { chat } from "../llm.js";
import { vectorMemory } from "../vector-memory.js";
import { synthesizeSpeech } from "../speech.js";
import * as fs from "fs";
import * as path from "path";

export const brainParserDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "brain_parser",
    description: "Launch the Brain Dump Reader to scrape URLs (bookmarks, tabs), summarize them, store in vector memory, and generate an audio briefing.",
    parameters: {
      type: "object",
      properties: {
        urls: {
          type: "array",
          items: { type: "string" },
          description: "List of URLs to parse and summarize."
        }
      },
      required: ["urls"],
    },
  },
};

export async function brainParser(args: { urls: string[] }): Promise<string> {
  const { urls } = args;
  
  if (!urls || urls.length === 0) {
    return "Brain Parser requires at least one URL.";
  }

  console.log(`[Brain Parser] Initiating scrape for ${urls.length} URLs...`);
  
  let browser;
  const summaries: string[] = [];
  
  try {
    browser = await puppeteer.launch({ headless: true });
    
    for (const url of urls) {
      console.log(`[Brain Parser] Scraping: ${url}`);
      try {
        const page = await browser.newPage();
        await page.goto(url, { waitUntil: "networkidle2", timeout: 20000 });
        const text = await page.evaluate(() => document.body.innerText);
        await page.close();
        
        let safeText = text.substring(0, 10000); // truncate for LLM
        
        // Summarize
        const prompt = `Summarize the following web page content into a concise paragraph highlighting the main value or insights. URL: ${url}\nContent:\n${safeText}`;
        const res = await chat({
          messages: [{ role: "user", content: prompt }],
          maxTokens: 500
        });
        
        const summary = res.choices?.[0]?.message?.content?.trim() || "No summary generated.";
        summaries.push(`URL: ${url}\nSummary:\n${summary}`);
        
        // Save to Vector DB
        await vectorMemory.addMemory(summary, "facts");
        console.log(`[Brain Parser] Saved summary to vector memory.`);
      } catch (err: any) {
        console.warn(`[Brain Parser] Failed to process ${url}: ${err.message}`);
        summaries.push(`URL: ${url}\nError: Could not scrape page.`);
      }
    }
  } catch (err: any) {
    return `Brain Parser failed: ${err.message}`;
  } finally {
    if (browser) await browser.close();
  }

  // Generate Audio Briefing
  console.log(`[Brain Parser] Generating Daily Audio Briefing...`);
  const briefingText = `Welcome to your brain dump briefing. Today we processed ${urls.length} links. Here are the highlights. ` + summaries.join(" ... Next item: ");
  
  try {
    const audioBuffer = await synthesizeSpeech(briefingText);
    const audioPath = path.join(process.cwd(), "data", `briefing_${Date.now()}.aiff`);
    if (!fs.existsSync(path.join(process.cwd(), "data"))) {
      fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
    }
    fs.writeFileSync(audioPath, audioBuffer);
    console.log(`[Brain Parser] Audio briefing saved to ${audioPath}`);
    
    return `Brain Parser completed successfully. Summaries stored in Vector DB. Audio briefing saved to ${audioPath}\n\nSummaries:\n${summaries.join("\n\n")}`;
  } catch (err: any) {
    return `Brain Parser processed text but failed to generate audio: ${err.message}\n\nSummaries:\n${summaries.join("\n\n")}`;
  }
}
