import { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { saveMemory } from "./save-memory.js";

export const reflectAndLearnDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "reflect_and_learn",
    description: "Reflect on a completed task, extract lessons learned, rules, or user preferences, and save them to long-term vector memory for future use.",
    parameters: {
      type: "object",
      properties: {
        taskSummary: { type: "string", description: "A brief summary of what was attempted/completed." },
        lessonsLearned: { type: "array", items: { type: "string" }, description: "An array of specific insights, rules, or preferences discovered during the task." }
      },
      required: ["taskSummary", "lessonsLearned"]
    }
  }
};

export async function reflectAndLearn(args: Record<string, unknown>): Promise<string> {
  const summary = String(args.taskSummary || "");
  const lessons = Array.isArray(args.lessonsLearned) ? args.lessonsLearned : [];

  if (!summary || lessons.length === 0) {
    return "Error: Both taskSummary and lessonsLearned must be provided.";
  }

  const memoryPromises = lessons.map((lesson: string) => {
    const memoryEntry = `[Reflection on Task: ${summary}] -> ${lesson}`;
    // Store in the existing vector memory database under a specific 'reflection' namespace or just general memory
    return saveMemory(memoryEntry);
  });

  try {
    await Promise.all(memoryPromises);
    return `✅ Successfully reflected and stored ${lessons.length} lessons into long-term memory.`;
  } catch (err: any) {
    return `Failed to save reflections: ${err.message}`;
  }
}
