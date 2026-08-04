import { spawn, ChildProcessWithoutNullStreams } from "child_process";
import { join } from "path";
import { homedir } from "os";
import { errorMessage, logError } from "./errors.js";

export interface TerminalSession {
  name: string;
  process: ChildProcessWithoutNullStreams;
  outputBuffer: string[];
  cwd: string;
  startedAt: string;
  status: "running" | "terminated";
}

class TerminalManager {
  private static instance: TerminalManager;
  private sessions: Map<string, TerminalSession> = new Map();
  private readonly MAX_BUFFER_LINES = 200;

  private constructor() {}

  public static getInstance(): TerminalManager {
    if (!TerminalManager.instance) {
      TerminalManager.instance = new TerminalManager();
    }
    return TerminalManager.instance;
  }

  public spawn(name: string, command: string = "/bin/zsh", cwd: string = homedir()): string {
    if (this.sessions.has(name) && this.sessions.get(name)?.status === "running") {
      return `Terminal session "${name}" is already running.`;
    }

    const child = spawn(command, [], {
      cwd,
      env: { ...process.env, TERM: "xterm-256color" },
    });

    const session: TerminalSession = {
      name,
      process: child,
      outputBuffer: [],
      cwd,
      startedAt: new Date().toISOString(),
      status: "running",
    };

    child.stdout.on("data", (data) => this.handleData(name, data));
    child.stderr.on("data", (data) => this.handleData(name, data));

    child.on("error", (error) => {
      logError("terminal-manager", `Session "${name}" failed: ${errorMessage(error)}`);
      const s = this.sessions.get(name);
      if (s && s.process === child) {
        s.status = "terminated";
        s.outputBuffer.push(`\n[Failed to run "${command}": ${errorMessage(error)}]`);
      }
    });

    child.on("close", (code) => {
      if (this.sessions.has(name)) {
        const s = this.sessions.get(name)!;
        s.status = "terminated";
        s.outputBuffer.push(`\n[Process terminated with code ${code}]`);
      }
    });

    this.sessions.set(name, session);
    return `Successfully spawned terminal session: "${name}"`;
  }

  private handleData(name: string, data: Buffer) {
    const session = this.sessions.get(name);
    if (!session) return;

    const lines = data.toString().split(/\r?\n/);
    session.outputBuffer.push(...lines);

    if (session.outputBuffer.length > this.MAX_BUFFER_LINES) {
      session.outputBuffer = session.outputBuffer.slice(session.outputBuffer.length - this.MAX_BUFFER_LINES);
    }
  }

  public sendInput(name: string, input: string): string {
    const session = this.sessions.get(name);
    if (!session || session.status === "terminated") {
      return `Error: Terminal session "${name}" is not running.`;
    }

    try {
      session.process.stdin.write(input.endsWith("\n") ? input : input + "\n");
    } catch (error) {
      logError("terminal-manager", `Failed to write to session "${name}": ${errorMessage(error)}`);
      return `Error: Failed to send input to session "${name}": ${errorMessage(error)}`;
    }
    return `Input sent to session "${name}".`;
  }

  public getOutput(name: string): string {
    const session = this.sessions.get(name);
    if (!session) return `Error: No terminal session named "${name}".`;

    return session.outputBuffer.join("\n");
  }

  public listSessions(): any[] {
    return Array.from(this.sessions.values()).map(s => ({
      name: s.name,
      status: s.status,
      startedAt: s.startedAt,
      cwd: s.cwd,
      bufferLength: s.outputBuffer.length
    }));
  }

  public terminate(name: string): string {
    const session = this.sessions.get(name);
    if (!session) return `Error: No terminal session named "${name}".`;

    session.process.kill();
    session.status = "terminated";
    return `Terminal session "${name}" terminated.`;
  }
}

export const terminalManager = TerminalManager.getInstance();
