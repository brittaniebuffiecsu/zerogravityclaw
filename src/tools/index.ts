// ── Tool Registry ────────────────────────────────────────────────
// Central registry of all available tools for the agent.

import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// ── Import tool definitions and handlers ─────────────────────────
import { definition as getCurrentTimeDefinition, execute as getCurrentTimeExecute } from "./get-current-time.js";
import { webSearchDefinition, webSearch, webScrapeDefinition, webScrape } from "./web-browse.js";
import {
  readFileDefinition, readLocalFile,
  writeFileDefinition, writeLocalFile,
  listDirectoryDefinition, listDirectory,
  runCommandDefinition, runLocalCommand,
} from "./mac-access.js";
import { memoryToolDefinition, memoryTool } from "./save-memory.js";
import { sendEmailDefinition, sendEmail } from "../channels/email.js";
import { browser_action } from "./browser.js";
import { macGuiControlDefinition, macGuiControl } from "./computer.js";
import { adjustBehaviorDefinition, adjustBehavior } from "./behavior.js";
import { knowledgeToolDefinition, knowledgeTool } from "./knowledge.js";
import { callSubordinateDefinition, callSubordinate } from "./subordinate.js";
import { createToolDefinition, createCustomTool } from "./create-tool.js";
import { sequentialThinkingDefinition, sequentialThinking } from "./sequential-thinking.js";
import { careerEngineDefinition, careerEngine } from "./career-engine.js";
import { socialEngineDefinition, socialEngine } from "./social-engine.js";
import { brainParserDefinition, brainParser } from "./brain-parser.js";
import { coreSchedulerDefinition, coreScheduler } from "./core-scheduler.js";
import { speakTextDefinition, speakText } from "./speak.js";
import { cloneVoiceDefinition, cloneVoice } from "./voice-clone.js";

// ── Tool Definitions (sent to LLM) ──────────────────────────────
export const toolDefinitions: ChatCompletionTool[] = [
  getCurrentTimeDefinition,
  webSearchDefinition,
  webScrapeDefinition,
  readFileDefinition,
  writeFileDefinition,
  listDirectoryDefinition,
  runCommandDefinition,
  memoryToolDefinition,
  sendEmailDefinition,
  browser_action as unknown as ChatCompletionTool,
  macGuiControlDefinition,
  adjustBehaviorDefinition,
  knowledgeToolDefinition,
  callSubordinateDefinition,
  createToolDefinition,
  sequentialThinkingDefinition,
  careerEngineDefinition,
  socialEngineDefinition,
  brainParserDefinition,
  coreSchedulerDefinition,
  speakTextDefinition,
  cloneVoiceDefinition,
];

// ── Tool Executor Map ────────────────────────────────────────────
type ToolHandler = (args: Record<string, unknown>) => string | Promise<string>;

const toolHandlers: Record<string, ToolHandler> = {
  get_current_time: (args) => getCurrentTimeExecute(args as { timezone?: string }),
  web_search: webSearch,
  web_scrape: webScrape,
  read_file: readLocalFile,
  write_file: writeLocalFile,
  list_directory: listDirectory,
  run_command: runLocalCommand,
  save_memory: memoryTool,
  memory_tool: memoryTool,
  send_email: sendEmail,
  browser_action: browser_action.execute,
  mac_gui_control: macGuiControl,
  adjust_behavior: adjustBehavior,
  knowledge_tool: knowledgeTool,
  call_subordinate: callSubordinate,
  create_custom_tool: createCustomTool,
  sequential_thinking: sequentialThinking,
  career_engine: (args) => careerEngine(args as { url: string; resumePath?: string }),
  social_engine: (args) => socialEngine(args as { platform: string; action: string; topic?: string }),
  brain_parser: (args) => brainParser(args as { urls: string[] }),
  core_scheduler: (args) => coreScheduler(args as { action: string }),
  speak_text: (args) => speakText(args as { text: string; voice?: string }),
  clone_voice: (args) => cloneVoice(args as { name: string; description?: string; sampleFilePaths: string[] }),
};

/**
 * Execute a tool by name with the given arguments.
 */
export async function executeTool(name: string, args: Record<string, unknown>): Promise<string> {
  const handler = toolHandlers[name];
  if (!handler) {
    return `Unknown tool: "${name}". Available tools: ${Object.keys(toolHandlers).join(", ")}`;
  }

  try {
    return await handler(args);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return `Tool "${name}" failed: ${message}`;
  }
}
