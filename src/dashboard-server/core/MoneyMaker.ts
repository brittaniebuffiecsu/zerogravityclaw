import fs from 'fs/promises';
import path from 'path';
import { MoneyStats } from '../types.js';

interface MoneyOpportunity { id: string; title: string; description: string; potentialSavings: number; category: string; difficulty: 'easy' | 'medium' | 'hard'; url?: string; }

interface MoneyWorkflow { id: string; name: string; description: string; estimatedEarnings: string; action: string; enabled: boolean; lastRun?: Date; }

export class MoneyMaker {
  private stats: MoneyStats;
  private opportunities: MoneyOpportunity[] = [];
  private workflows: MoneyWorkflow[] = [];
  private dataDir: string;

  constructor(dataDir: string = './data') {
    this.dataDir = dataDir;
    this.stats = { totalSaved: 0, opportunitiesFound: 0, freeAlternativesUsed: 0, automationHours: 0, lastUpdated: new Date() };
    this.initializeDefaultWorkflows();
  }

  private initializeDefaultWorkflows(): void {
    this.workflows = [
      { id: '1', name: 'Free API Aggregator', description: 'Find and catalog free API alternatives', estimatedEarnings: '$50-100/mo', action: 'aggregate_apis', enabled: true },
      { id: '2', name: 'Content Repurposer', description: 'Auto-repurpose content across platforms', estimatedEarnings: '$100-300/mo', action: 'repurpose_content', enabled: false },
      { id: '3', name: 'Research Assistant', description: 'Automated research and summarization', estimatedEarnings: '$200-500/mo', action: 'research', enabled: false },
      { id: '4', name: 'Code Generator', description: 'Generate boilerplate code for clients', estimatedEarnings: '$300-800/mo', action: 'generate_code', enabled: false },
    ];
  }

  async findOpportunities(): Promise<MoneyOpportunity[]> {
    this.opportunities = [
      { id: '1', title: 'Free Stock Photo API', description: 'Use Unsplash API instead of paid services', potentialSavings: 29, category: 'API', difficulty: 'easy', url: 'https://unsplash.com/developers' },
      { id: '2', title: 'Open Source Analytics', description: 'Replace Google Analytics 360 with Matomo', potentialSavings: 150, category: 'Software', difficulty: 'medium', url: 'https://matomo.org' },
      { id: '3', title: 'Self-hosted Email', description: 'Use Listmonk instead of Mailchimp', potentialSavings: 99, category: 'Email', difficulty: 'medium', url: 'https://listmonk.app' },
      { id: '4', title: 'Free LLM Models', description: 'Use Ollama with local models instead of APIs', potentialSavings: 200, category: 'AI', difficulty: 'easy', url: 'https://ollama.ai' },
      { id: '5', title: 'Open Source Database', description: 'Use PostgreSQL instead of managed databases', potentialSavings: 100, category: 'Database', difficulty: 'hard', url: 'https://postgresql.org' },
    ];
    this.stats.opportunitiesFound = this.opportunities.length;
    this.stats.lastUpdated = new Date();
    return this.opportunities;
  }

  getOpportunities(): MoneyOpportunity[] { return this.opportunities; }
  getWorkflows(): MoneyWorkflow[] { return this.workflows; }
  getStats(): MoneyStats { return { ...this.stats }; }

  async useFreeAlternative(savings: number): Promise<void> {
    this.stats.totalSaved += savings;
    this.stats.freeAlternativesUsed++;
    this.stats.lastUpdated = new Date();
  }

  async executeWorkflow(workflowId: string): Promise<string> {
    const workflow = this.workflows.find(w => w.id === workflowId);
    if (!workflow) throw new Error('Workflow not found');
    workflow.lastRun = new Date();
    this.stats.automationHours += 0.5;
    this.stats.lastUpdated = new Date();
    return `Executed workflow: ${workflow.name}`;
  }

  async trackAutomation(hours: number): Promise<void> {
    this.stats.automationHours += hours;
    this.stats.lastUpdated = new Date();
  }

  getTotalPotentialSavings(): number {
    return this.opportunities.reduce((total, opp) => total + opp.potentialSavings, 0);
  }
}
