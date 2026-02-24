import { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";
import { terminalManager } from "../terminal-manager.js";

export const terminalSpawnDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "terminal_spawn",
    description: "Start a named, asynchronous persistent terminal session. Ideal for long-running processes or parallel shell work.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Unique name for the terminal session (e.g., 'build', 'monitor')." },
        command: { type: "string", description: "Optional command to start (defaults to zsh)." },
        cwd: { type: "string", description: "Optional working directory." }
      },
      required: ["name"]
    }
  }
};

export const terminalInputDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "terminal_input",
    description: "Send text input (commands) to an active named terminal session.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Name of the active terminal session." },
        input: { type: "string", description: "The command or text to send." }
      },
      required: ["name", "input"]
    }
  }
};

export const terminalReadDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "terminal_read",
    description: "Read the latest output buffer from a named terminal session.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Name of the terminal session." }
      },
      required: ["name"]
    }
  }
};

export const terminalListDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "terminal_list",
    description: "List all active and terminated terminal sessions.",
    parameters: {
      type: "object",
      properties: {}
    }
  }
};

export async function terminalSpawn(args: any): Promise<string> {
  return terminalManager.spawn(args.name, args.command, args.cwd);
}

export async function terminalInput(args: any): Promise<string> {
  return terminalManager.sendInput(args.name, args.input);
}

export async function terminalRead(args: any): Promise<string> {
  const output = terminalManager.getOutput(args.name);
  return `💻 [Terminal Out: ${args.name}]\n\n${output}`;
}

export async function terminalList(): Promise<string> {
  const sessions = terminalManager.listSessions();
  if (sessions.length === 0) return "No active terminal sessions.";
  
  return sessions.map(s => `- ${s.name} (${s.status}) [started: ${s.startedAt}]`).join("\n");
}
