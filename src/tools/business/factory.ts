import { chat } from "../../llm.js";
import { logActivity } from "../../dashboard/activity-log.js";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

export async function generateBusinessContent(topic: string, platform: string): Promise<string> {
  console.log(`[Content Factory] Generating content for ${platform} about ${topic}...`);

  const prompt = `Create high-quality, engaging content for ${platform} about: ${topic}.
  The tone should be professional yet punchy and geared towards growth.
  
  Platforms specific requirements:
  - blog (Medium/Substack): 800+ words, SEO friendly, catchy title.
  - social (Twitter/LinkedIn): A thread or long-form post with high engagement hooks.
  - github: A README.md for a project related to this topic.
  - forum: A helpful, authoritative post for Reddit or niche communities.
  
  Output the content in Markdown format.`;

  try {
    const response = await chat({
      messages: [{ role: "user", content: prompt }],
      systemPrompt: "You are the ZGC Content Factory. you create viral, high-conversion business and tech content."
    });

    const content = response.choices[0]?.message?.content || "";

    const contentDir = join(process.cwd(), "business/content");
    mkdirSync(contentDir, { recursive: true });
    const filename = `${platform}_${Date.now()}.md`;
    writeFileSync(join(contentDir, filename), content);

    logActivity("system", "internal", `Content Factory generated a ${platform} post about "${topic}".`);

    return `I've cooked up a fresh ${platform} piece for "${topic}"! You can find it in business/content/${filename}. It's fire. 🔥`;

  } catch (err: any) {
    console.error("[Content Factory] Generation failed:", err);
    return `Content generation failed, bestie: ${err.message}`;
  }
}
