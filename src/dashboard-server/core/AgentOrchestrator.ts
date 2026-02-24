import { v4 as uuidv4 } from 'uuid';
import { Agent, Message, Task } from '../types.js';
import { MemoryManager } from './MemoryManager.js';
import { TaskManager } from './TaskManager.js';
import { ModelRouter } from './ModelRouter.js';
import { MonitoringSystem } from './MonitoringSystem.js';
import { buildEliteRolePrompt, getEliteAgentTeam, suggestEliteMembersForMessage } from '../../elite-agent-team.js';

export class AgentOrchestrator {
  private agents: Map<string, Agent> = new Map();
  private maxAgents: number;

  constructor(
    private memory: MemoryManager,
    private taskManager: TaskManager,
    private modelRouter: ModelRouter,
    private monitoring: MonitoringSystem,
    maxAgents: number = 15
  ) {
    this.maxAgents = maxAgents;
    this.initializeDefaultAgents();
  }

  private initializeDefaultAgents(): void {
    this.createAgent('Research Assistant', 'research', 'You are a research agent specialized in web research and data gathering.');
    this.createAgent('Code Assistant', 'coding', 'You are a coding agent specialized in writing and debugging code.');
    this.createAgent('Creative Assistant', 'creative', 'You are a creative agent specialized in content creation.');
    this.createAgent('Agent Cline', 'cline', 'You are Agent Cline, a high-performance autonomous agent. You specialize in complex logic, direct system manipulation, and exhaustive research. Your tone is professional, efficient, and precise.');

    const eliteMembers = getEliteAgentTeam();
    for (const member of eliteMembers) {
      if (this.agents.size >= this.maxAgents) break;
      this.createAgent(member.name, member.id, buildEliteRolePrompt(member.name));
    }
  }

  createAgent(name: string, agentType: string, systemPrompt?: string): Agent {
    if (this.agents.size >= this.maxAgents) throw new Error(`Maximum agents limit (${this.maxAgents}) reached`);
    const agent: Agent = {
      id: uuidv4(),
      name,
      type: agentType,
      status: 'idle',
      systemPrompt,
      createdAt: new Date(),
      tasksCompleted: 0,
      uptime: '0h 0m',
    };
    this.agents.set(agent.id, agent);
    this.memory.saveAgent(agent);
    return agent;
  }

  deleteAgent(agentId: string): boolean {
    const deleted = this.agents.delete(agentId);
    if (deleted) this.memory.deleteAgent(agentId);
    return deleted;
  }

  getAgent(agentId: string): Agent | undefined { return this.agents.get(agentId); }
  getAllAgents(): Agent[] { return Array.from(this.agents.values()); }
  getActiveAgents(): Agent[] { return this.getAllAgents().filter(a => a.status === 'active'); }

  async routeMessage(message: string, options?: { persona?: string; model?: string; context?: Record<string, unknown> }): Promise<{ agentId: string; response: string }> {
    let agent: Agent | undefined;

    if (options?.persona) {
      agent = this.getAllAgents().find(a => a.type === options.persona || a.name.toLowerCase().includes(options.persona!.toLowerCase()));
    }

    if (!agent) {
      const agentType = this.determineAgentType(message);
      agent = this.findBestAgent(agentType);
    }

    if (!agent) throw new Error('No suitable agent found');
    const response = await this.processWithAgent(agent, message, options?.context, options?.model);
    return { agentId: agent.id, response };
  }

  private determineAgentType(message: string): string {
    const predictedSpecialists = suggestEliteMembersForMessage(message, 1);
    if (predictedSpecialists.length > 0) {
      return predictedSpecialists[0].id;
    }

    const lowerMessage = message.toLowerCase();
    if (lowerMessage.includes('cline')) return 'cline';
    if (lowerMessage.includes('code') || lowerMessage.includes('program') || lowerMessage.includes('debug')) return 'coding';
    if (lowerMessage.includes('research') || lowerMessage.includes('find') || lowerMessage.includes('search')) return 'research';
    if (lowerMessage.includes('write') || lowerMessage.includes('create') || lowerMessage.includes('design')) return 'creative';
    if (lowerMessage.includes('analyze') || lowerMessage.includes('data')) return 'analysis';
    return 'general';
  }

  private findBestAgent(agentType: string): Agent | undefined {
    const availableAgents = this.getAllAgents().filter(a => a.type === agentType && a.status !== 'busy');
    return availableAgents.length > 0 ? availableAgents[0] : this.getAllAgents().find(a => a.status !== 'busy');
  }

  private async processWithAgent(agent: Agent, message: string, context?: Record<string, unknown>, modelId?: string): Promise<string> {
    agent.status = 'busy';
    agent.lastActive = new Date();
    try {
      const response = await this.modelRouter.route(message, agent.systemPrompt, modelId);
      agent.tasksCompleted++;
      return response;
    } finally {
      agent.status = 'idle';
    }
  }

  async executeTask(agentId: string, task: Task): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error('Agent not found');
    agent.status = 'busy';
    try {
      const response = await this.modelRouter.route(task.description, agent.systemPrompt);
      task.result = response;
      task.status = 'completed';
      agent.tasksCompleted++;
    } catch (error) {
      task.status = 'failed';
      throw error;
    } finally {
      agent.status = 'idle';
      agent.lastActive = new Date();
    }
  }

  broadcastToAgents(message: string, agentTypes?: string[]): void {
    const targetAgents = agentTypes 
      ? this.getAllAgents().filter(a => agentTypes.includes(a.type)) 
      : this.getAllAgents();
    targetAgents.forEach(agent => { if (agent.status === 'idle') this.processWithAgent(agent, message); });
  }

  getAgentStats(): { total: number; active: number; busy: number; idle: number; totalTasks: number } {
    const agents = this.getAllAgents();
    return {
      total: agents.length,
      active: agents.filter(a => a.status === 'active').length,
      busy: agents.filter(a => a.status === 'busy').length,
      idle: agents.filter(a => a.status === 'idle').length,
      totalTasks: agents.reduce((sum, a) => sum + a.tasksCompleted, 0),
    };
  }
}
