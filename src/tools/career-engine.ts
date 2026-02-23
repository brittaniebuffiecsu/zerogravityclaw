import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import puppeteer from "puppeteer";
import { chat } from "../llm.js";
import * as fs from "fs";

export const careerEngineDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "career_engine",
    description: "Launch the Autonomous Career Engine to scrape a job description and generate a tailored resume/application strategy.",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The URL of the job posting (LinkedIn, Indeed, etc.)"
        },
        resumePath: {
          type: "string",
          description: "Optional absolute path to the user's base resume (txt or md). If missing, uses a default memory prompt."
        }
      },
      required: ["url"],
    },
  },
};

export async function careerEngine(args: { url: string; resumePath?: string }): Promise<string> {
  const { url, resumePath } = args;
  
  let browser;
  let jobDescription = "";
  
  try {
    console.log(`[Career Engine] Launching headless browser to parse: ${url}`);
    browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });
    
    // Extract text from body
    jobDescription = await page.evaluate(() => document.body.innerText);
  } catch (err: any) {
    return `Career Engine failed to scrape URL: ${err.message}`;
  } finally {
    if (browser) await browser.close();
  }
  
  // Truncate if too huge
  if (jobDescription.length > 20000) {
    jobDescription = jobDescription.substring(0, 20000) + "... (truncated)";
  }
  
  let baseResume = "No base resume provided.";
  if (resumePath && fs.existsSync(resumePath)) {
    baseResume = fs.readFileSync(resumePath, "utf-8");
  } else {
    baseResume = "The user is a software engineer with TypeScript and Node.js experience, highly adaptable to new technologies. Please assume standard senior capabilities.";
  }

  const prompt = `You are the Autonomous Career Engine.
A job posting has been scraped. Your goal is to:
1. Extract the core requirements and keywords.
2. Tailor a narrative based on the user's base resume.
3. Suggest an exact cover letter or application message.

--- BASE RESUME / PROFILE ---
${baseResume}

--- JOB POSTING TEXT ---
${jobDescription}

Output a comprehensive, professional application strategy, a tailored cover letter, and a list of keywords the user should ensure are on their final PDF.`;

  console.log(`[Career Engine] Calling local LLM to analyze job...`);
  try {
    const response = await chat({
      messages: [{ role: "user", content: prompt }],
      maxTokens: 4000
    });
    
    const content = response.choices?.[0]?.message?.content || "No analysis generated.";
    console.log(`[Career Engine] Analysis complete!`);
    return `Career Engine completed analysis successfully.\n\n${content}`;
  } catch (err: any) {
    return `Career Engine failed during AI analysis: ${err.message}`;
  }
}
