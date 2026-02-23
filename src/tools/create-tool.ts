import fs from "fs";
import path from "path";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// ── Dynamic Tool Creation (Manus & Agent Zero Fusion) ─────────────

export const createToolDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "create_custom_tool",
    description: "Write and save a new TypeScript tool directly into your own codebase. Use this when you are missing a capability that you can build yourself.",
    parameters: {
      type: "object",
      properties: {
        toolName: { type: "string", description: "The internal snake_case name of the tool (e.g. 'download_youtube')." },
        fileName: { type: "string", description: "The filename to save as in src/tools (e.g. 'download-youtube.ts')." },
        codeContent: { type: "string", description: "The raw TypeScript code for the tool, exporting a definition and execute function." }
      },
      required: ["toolName", "fileName", "codeContent"]
    }
  }
};

export async function createCustomTool(args: any): Promise<string> {
  const { toolName, fileName, codeContent } = args;
  try {
    const filePath = path.join(process.cwd(), "src", "tools", fileName);
    fs.writeFileSync(filePath, codeContent);
    
    // Note: Due to Node environment static imports, generating a file dynamically requires 
    // a server restart for the tool registry to pick it up, unless we implement Hot Module Replacement.
    return `Success! Wrote custom tool "${toolName}" to ${filePath}. NOTE: You MUST ask the user to restart the dashboard server to compile and activate this tool.`;
  } catch (error: any) {
    return `Failed to create tool: ${error.message}`;
  }
}
