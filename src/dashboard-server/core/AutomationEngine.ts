import { v4 as uuidv4 } from 'uuid';
import cron from 'node-cron';
import { Automation } from '../types.js';

interface AutomationRule { id: string; name: string; trigger: string; action: string; enabled: boolean; lastRun?: Date; nextRun?: Date; config?: Record<string, unknown>; }

export class AutomationEngine {
  private automations: Map<string, AutomationRule> = new Map();
  private scheduledTasks: Map<string, cron.ScheduledTask> = new Map();

  constructor() { this.initializeDefaultAutomations(); }

  private initializeDefaultAutomations(): void {
    this.createAutomation('Daily System Check', '0 9 * * *', 'optimize_mac', { enabled: false });
    this.createAutomation('Weekly Cleanup', '0 0 * * 0', 'clean_mac', { enabled: false });
  }

  createAutomation(name: string, trigger: string, action: string, config?: Record<string, unknown>): AutomationRule {
    const id = uuidv4();
    const automation: AutomationRule = { id, name, trigger, action, enabled: (config?.enabled as boolean) ?? true, config };
    this.automations.set(id, automation);
    if (automation.enabled) this.scheduleAutomation(automation);
    return automation;
  }

  deleteAutomation(automationId: string): boolean {
    this.unscheduleAutomation(automationId);
    return this.automations.delete(automationId);
  }

  getAutomation(automationId: string): AutomationRule | undefined { return this.automations.get(automationId); }
  getAllAutomations(): AutomationRule[] { return Array.from(this.automations.values()); }

  enableAutomation(automationId: string): void {
    const automation = this.automations.get(automationId);
    if (automation) { automation.enabled = true; this.scheduleAutomation(automation); }
  }

  disableAutomation(automationId: string): void {
    const automation = this.automations.get(automationId);
    if (automation) { automation.enabled = false; this.unscheduleAutomation(automationId); }
  }

  private scheduleAutomation(automation: AutomationRule): void {
    this.unscheduleAutomation(automation.id);
    if (!automation.enabled) return;
    if (cron.validate(automation.trigger)) {
      const task = cron.schedule(automation.trigger, () => this.executeAutomation(automation.id));
      this.scheduledTasks.set(automation.id, task);
    }
  }

  private unscheduleAutomation(automationId: string): void {
    const task = this.scheduledTasks.get(automationId);
    if (task) { task.stop(); this.scheduledTasks.delete(automationId); }
  }

  async executeAutomation(automationId: string): Promise<void> {
    const automation = this.automations.get(automationId);
    if (!automation || !automation.enabled) return;
    automation.lastRun = new Date();
    console.log(`Executing automation: ${automation.name}`);
  }

  async runAllAutomations(): Promise<void> {
    for (const automation of this.automations.values()) {
      if (automation.enabled) await this.executeAutomation(automation.id);
    }
  }

  getStats(): { total: number; enabled: number; scheduled: number } {
    const all = this.getAllAutomations();
    return { total: all.length, enabled: all.filter(a => a.enabled).length, scheduled: this.scheduledTasks.size };
  }
}
