import { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import fs from "fs/promises";
import path from "path";

export const replaceFileContentDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "replace_file_content",
    description: "Use this tool to edit an existing file. Replace a single contiguous block of text with new content.",
    parameters: {
      type: "object",
      properties: {
        targetFile: { type: "string", description: "The absolute path of the file to edit." },
        targetContent: { type: "string", description: "The exact string to be replaced. Must include whitespace exactly as it appears." },
        replacementContent: { type: "string", description: "The content to replace the target content with." },
      },
      required: ["targetFile", "targetContent", "replacementContent"]
    }
  }
};

export async function replaceFileContent(args: Record<string, unknown>): Promise<string> {
  const targetFile = String(args.targetFile || "");
  const targetContent = String(args.targetContent || "");
  const replacementContent = String(args.replacementContent || "");

  if (!targetFile || !targetContent) {
    return "Error: targetFile and targetContent are required.";
  }

  try {
    const fileContent = await fs.readFile(targetFile, "utf-8");
    if (!fileContent.includes(targetContent)) {
      return `Error: targetContent not found in ${targetFile}. Ensure exact match including whitespace.`;
    }

    const newContent = fileContent.replace(targetContent, replacementContent);
    await fs.writeFile(targetFile, newContent, "utf-8");

    return `Successfully replaced content in ${targetFile}.`;
  } catch (err: any) {
    return `Failed to read or write file ${targetFile}: ${err.message}`;
  }
}
