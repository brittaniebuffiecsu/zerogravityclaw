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
import { subordinateSwarmDefinition, executeSubordinateSwarm } from "./subordinate-swarm.js";
import { createToolDefinition, createCustomTool } from "./create-tool.js";
import { sequentialThinkingDefinition, sequentialThinking } from "./sequential-thinking.js";
import { careerEngineDefinition, careerEngine } from "./career-engine.js";
import { socialEngineDefinition, socialEngine } from "./social-engine.js";
import { brainParserDefinition, brainParser } from "./brain-parser.js";
import { coreSchedulerDefinition, coreScheduler } from "./core-scheduler.js";
import { speakTextDefinition, speakText } from "./speak.js";
import { cloneVoiceDefinition, cloneVoice } from "./voice-clone.js";
import { bossBriefDefinition, bossBrief } from "./email-triage.js";
import { runUserIntelligenceUpdate } from "./user-intelligence.js";
import { runBusinessScout } from "./business/scout.js";
import { generateBusinessContent } from "./business/factory.js";
import { generateOutreachEmail } from "./business/outreach.js";
import { badBitchModeDefinition, badBitchMode } from "./bad-bitch-mode.js";
import { aiLandscapeDefinition, aiLandscape } from "./ai-landscape.js";
import { inboxPremiumDefinition, inboxPremium } from "./inbox-premium.js";
import {
  terminalSpawnDefinition, terminalSpawn,
  terminalInputDefinition, terminalInput,
  terminalReadDefinition, terminalRead,
  terminalListDefinition, terminalList,
} from "./terminal.js";
import { optimizeMacDefinition, executeOptimizeMac } from "./optimize-mac.js";
import { pythonSandboxDefinition, pythonSandbox } from "./python-sandbox.js";
import { replaceFileContentDefinition, replaceFileContent } from "./advanced-file-edit.js";
import { reflectAndLearnDefinition, reflectAndLearn } from "./reflection.js";
import { canUseTool, getAllowedToolNames } from "../subscription.js";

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
  subordinateSwarmDefinition,
  createToolDefinition,
  sequentialThinkingDefinition,
  careerEngineDefinition,
  socialEngineDefinition,
  brainParserDefinition,
  coreSchedulerDefinition,
  speakTextDefinition,
  cloneVoiceDefinition,
  bossBriefDefinition,
  badBitchModeDefinition,
  aiLandscapeDefinition,
  inboxPremiumDefinition,
  terminalSpawnDefinition,
  terminalInputDefinition,
  terminalReadDefinition,
  terminalListDefinition,
  optimizeMacDefinition,
  pythonSandboxDefinition,
  replaceFileContentDefinition,
  reflectAndLearnDefinition,
  {
    type: "function",
    function: {
      name: "business_scout",
      description: "Autonomous opportunity scouting for leads, partners, and investors.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "The business niche or topic to scout for." }
        },
        required: ["topic"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "content_factory",
      description: "Autonomous content generation for blogs, socials, and technical platforms.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "The topic to write about." },
          platform: { type: "string", enum: ["blog", "social", "github", "forum"], description: "The platform target." }
        },
        required: ["topic", "platform"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "outreach_engine",
      description: "Autonomous generation of personalized outreach emails for sales, investment, or partnerships.",
      parameters: {
        type: "object",
        properties: {
          target: { type: "string", description: "The person or entity to reach out to." },
          context: { type: "string", description: "Background info or goal for the outreach." }
        },
        required: ["target", "context"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "user_intelligence",
      description: "Proactively scan browser signals (history/bookmarks) to learn and update user habits/interests.",
      parameters: {
        type: "object",
        properties: {},
        required: []
      }
    }
  }
];

export function getToolDefinitionsForCurrentPlan(): ChatCompletionTool[] {
  return toolDefinitions.filter((tool) => {
    const name = tool.function?.name;
    if (!name) return false;
    return canUseTool(name).allowed;
  });
}

export function getDisabledToolNamesForCurrentPlan(): string[] {
  const all = Object.keys(toolHandlers);
  const allowed = new Set(getAllowedToolNames(all));
  return all.filter((name) => !allowed.has(name));
}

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
  subordinate_swarm: (args) => executeSubordinateSwarm(args as any),
  create_custom_tool: (args) => createCustomTool(args as any).then(() => "✅ Custom tool created successfully."),
  sequential_thinking: (args) => sequentialThinking(args as any),
  career_engine: (args) => careerEngine(args as any),
  social_engine: (args) => socialEngine(args as any),
  brain_parser: (args) => brainParser(args as any),
  core_scheduler: (args) => coreScheduler(args as any),
  speak_text: (args) => speakText(args as any),
  clone_voice: (args) => cloneVoice(args as any).then(() => "✅ Voice cloned successfully."),
  boss_brief: (args) => bossBrief(args as any),
  user_intelligence: () => runUserIntelligenceUpdate().then(() => "Intelligence cycle initiated, boo! I'm learning more about you now."),
  business_scout: (args) => runBusinessScout((args as any).topic),
  content_factory: (args) => generateBusinessContent((args as any).topic, (args as any).platform),
  outreach_engine: (args) => generateOutreachEmail((args as any).target, (args as any).context),
  bad_bitch_mode: (args) => badBitchMode(args as any),
  ai_landscape: (args) => aiLandscape(args as any),
  inbox_premium: (args) => inboxPremium(args as any),
  terminal_spawn: (args) => terminalSpawn(args as any),
  terminal_input: (args) => terminalInput(args as any),
  terminal_read: (args) => terminalRead(args as any),
  terminal_list: () => terminalList(),
  optimize_mac: executeOptimizeMac,
  python_sandbox: (args) => pythonSandbox(args as any),
  replace_file_content: (args) => replaceFileContent(args as any),
};

/**
 * Execute a tool by name with the given arguments.
 */
export async function executeTool(name: string, args: Record<string, unknown>, proposalId?: string): Promise<string> {
  const gate = canUseTool(name);
  if (!gate.allowed) {
    return `🔒 Tool "${name}" is locked in the current tier/build mode. ${gate.reason || ""}`.trim();
  }

  const handler = toolHandlers[name];
  if (!handler) {
    return `Unknown tool: "${name}". Available tools: ${Object.keys(toolHandlers).join(", ")}`;
  }

  try {
    // Pass proposalId to handlers that need it (like write_file)
    const processedArgs = { ...args, proposalId };
    return await handler(processedArgs);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return `Tool "${name}" failed: ${message}`;
  }
}
