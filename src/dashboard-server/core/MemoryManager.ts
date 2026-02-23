import fs from 'fs/promises';
import path from 'path';
import { Agent, Message, Task } from '../types.js';

interface MemoryData {
  agents: Agent[];
  messages: Message[];
  tasks: Task[];
  userPreferences: Record<string, unknown>;
}

export class MemoryManager {
  private dataDir: string;
  private memoryFile: string;
  private memory: MemoryData;

  constructor(dataDir: string = './data') {
    this.dataDir = dataDir;
    this.memoryFile = path.join(dataDir, 'memory.json');
    this.memory = { agents: [], messages: [], tasks: [], userPreferences: {} };
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.ensureDataDir();
    await this.loadMemory();
  }

  private async ensureDataDir(): Promise<void> {
    try { await fs.mkdir(this.dataDir, { recursive: true }); } catch {}
  }

  private async loadMemory(): Promise<void> {
    try {
      const data = await fs.readFile(this.memoryFile, 'utf-8');
      this.memory = JSON.parse(data);
    } catch { this.memory = { agents: [], messages: [], tasks: [], userPreferences: {} }; }
  }

  private async saveMemory(): Promise<void> {
    await fs.writeFile(this.memoryFile, JSON.stringify(this.memory, null, 2));
  }

  async saveAgent(agent: Agent): Promise<void> {
    const index = this.memory.agents.findIndex(a => a.id === agent.id);
    if (index >= 0) this.memory.agents[index] = agent;
    else this.memory.agents.push(agent);
    await this.saveMemory();
  }

  async deleteAgent(agentId: string): Promise<void> {
    this.memory.agents = this.memory.agents.filter(a => a.id !== agentId);
    await this.saveMemory();
  }

  getAgents(): Agent[] { return this.memory.agents; }
  getAgent(agentId: string): Agent | undefined { return this.memory.agents.find(a => a.id === agentId); }

  async saveMessage(message: Message): Promise<void> {
    this.memory.messages.push(message);
    if (this.memory.messages.length > 1000) this.memory.messages = this.memory.messages.slice(-1000);
    await this.saveMemory();
  }

  getMessages(agentId?: string, limit: number = 100): Message[] {
    let messages = this.memory.messages;
    if (agentId) messages = messages.filter(m => m.agentId === agentId);
    return messages.slice(-limit);
  }

  async saveTask(task: Task): Promise<void> {
    const index = this.memory.tasks.findIndex(t => t.id === task.id);
    if (index >= 0) this.memory.tasks[index] = task;
    else this.memory.tasks.push(task);
    await this.saveMemory();
  }

  getTasks(): Task[] { return this.memory.tasks; }
  getTask(taskId: string): Task | undefined { return this.memory.tasks.find(t => t.id === taskId); }

  async setUserPreference(key: string, value: unknown): Promise<void> {
    this.memory.userPreferences[key] = value;
    await this.saveMemory();
  }

  getUserPreference(key: string): unknown { return this.memory.userPreferences[key]; }
  getAllUserPreferences(): Record<string, unknown> { return { ...this.memory.userPreferences }; }

  async clear(): Promise<void> {
    this.memory = { agents: [], messages: [], tasks: [], userPreferences: {} };
    await this.saveMemory();
  }

  getStats(): { agents: number; messages: number; tasks: number; preferences: number } {
    return { agents: this.memory.agents.length, messages: this.memory.messages.length, tasks: this.memory.tasks.length, preferences: Object.keys(this.memory.userPreferences).length };
  }
}
