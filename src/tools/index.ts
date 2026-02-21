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
