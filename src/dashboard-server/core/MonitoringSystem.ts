import { SystemMetrics } from '../types.js';
import { MacIntegration } from './MacIntegration.js';

export class MonitoringSystem {
  private metrics: SystemMetrics | null = null;
  private macIntegration: MacIntegration;
  private updateInterval: NodeJS.Timeout | null = null;
  private listeners: ((metrics: SystemMetrics) => void)[] = [];

  constructor(private updateFrequency: number = 5000) {
    this.macIntegration = new MacIntegration();
  }

  start(): void {
    this.updateMetrics();
    this.updateInterval = setInterval(() => this.updateMetrics(), this.updateFrequency);
  }

  stop(): void {
    if (this.updateInterval) { clearInterval(this.updateInterval); this.updateInterval = null; }
  }

  private async updateMetrics(): Promise<void> {
    try {
      this.metrics = await this.macIntegration.getSystemStatus();
      this.notifyListeners();
    } catch (error) { console.error('Failed to update metrics:', error); }
  }

  getMetrics(): SystemMetrics | null { return this.metrics; }

  onMetricsUpdate(listener: (metrics: SystemMetrics) => void): () => void {
    this.listeners.push(listener);
    return () => { const index = this.listeners.indexOf(listener); if (index >= 0) this.listeners.splice(index, 1); };
  }

  private notifyListeners(): void {
    if (this.metrics) this.listeners.forEach(listener => listener(this.metrics!));
  }

  async getHealthStatus(): Promise<{ healthy: boolean; issues: string[] }> {
    const issues: string[] = [];
    if (!this.metrics) return { healthy: false, issues: ['Metrics not available'] };
    if (this.metrics.cpu > 90) issues.push('High CPU usage');
    if (this.metrics.memory > 90) issues.push('High memory usage');
    if (this.metrics.disk > 95) issues.push('Critical disk space');
    return { healthy: issues.length === 0, issues };
  }

  getUptime(): string {
    if (!this.metrics) return 'Unknown';
    return this.metrics.uptime;
  }
}
