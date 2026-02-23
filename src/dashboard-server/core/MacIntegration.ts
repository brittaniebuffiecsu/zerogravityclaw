import { exec } from 'child_process';
import { promisify } from 'util';
import { SystemMetrics } from '../types.js';

const execAsync = promisify(exec);

export class MacIntegration {
  async getSystemStatus(): Promise<SystemMetrics> {
    const [cpu, memory, disk, network, uptime] = await Promise.all([
      this.getCPUUsage(),
      this.getMemoryUsage(),
      this.getDiskUsage(),
      this.getNetworkStatus(),
      this.getUptime(),
    ]);
    return { cpu, memory, disk, network, freeSpace: await this.getFreeSpace(), uptime, timestamp: new Date() };
  }

  private async getCPUUsage(): Promise<number> {
    try {
      const { stdout } = await execAsync("top -l 1 | grep 'CPU usage' | awk '{print $3}' | sed 's/%//'")
      return parseFloat(stdout.trim()) || 0;
    } catch { return 0; }
  }

  private async getMemoryUsage(): Promise<number> {
    try {
      const { stdout } = await execAsync("vm_stat | awk '/Pages active/ {print $3}' | sed 's/\\.//'");
      const activePages = parseInt(stdout.trim()) || 0;
      const { stdout: totalStdout } = await execAsync("sysctl -n hw.memsize");
      const totalMemory = parseInt(totalStdout.trim()) / (1024 * 1024);
      return Math.round((activePages * 4096 / (1024 * 1024) / totalMemory) * 100);
    } catch { return 0; }
  }

  private async getDiskUsage(): Promise<number> {
    try {
      const { stdout } = await execAsync("df -h / | tail -1 | awk '{print $5}' | sed 's/%//'");
      return parseInt(stdout.trim()) || 0;
    } catch { return 0; }
  }

  private async getNetworkStatus(): Promise<string> {
    try {
      const { stdout } = await execAsync("ifconfig | grep 'inet ' | head -1 | awk '{print $2}'");
      return stdout.trim() || 'Not connected';
    } catch { return 'Not connected'; }
  }

  private async getUptime(): Promise<string> {
    try {
      const { stdout } = await execAsync("uptime | awk '{print $3,$4}' | sed 's/,//'");
      return stdout.trim() || 'Unknown';
    } catch { return 'Unknown'; }
  }

  private async getFreeSpace(): Promise<string> {
    try {
      const { stdout } = await execAsync("df -h / | tail -1 | awk '{print $4}'");
      return stdout.trim() || 'Unknown';
    } catch { return 'Unknown'; }
  }

  async optimizeSystem(): Promise<string[]> {
    const results: string[] = [];
    try {
      await execAsync('purge');
      results.push('Memory purged successfully');
    } catch { results.push('Memory purge failed'); }
    try {
      await execAsync('sudo dscacheutil -flushcache');
      results.push('DNS cache flushed');
    } catch { results.push('DNS cache flush failed'); }
    try {
      const { stdout } = await execAsync("ps aux | grep -v grep | wc -l");
      results.push(`Active processes: ${stdout.trim()}`);
    } catch { }
    return results;
  }

  async cleanSystem(): Promise<string[]> {
    const results: string[] = [];
    const cleanupCommands = [
      { cmd: 'rm -rf ~/Library/Caches/*', desc: 'User caches cleared' },
      { cmd: 'rm -rf /Library/Caches/*', desc: 'System caches cleared' },
      { cmd: 'rm -rf ~/.Trash/*', desc: 'Trash emptied' },
    ];
    for (const { cmd, desc } of cleanupCommands) {
      try { await execAsync(cmd); results.push(desc); } catch { results.push(`Failed: ${desc}`); }
    }
    return results;
  }

  async analyzeIssues(): Promise<string[]> {
    const issues: string[] = [];
    const metrics = await this.getSystemStatus();
    if (metrics.cpu > 80) issues.push('High CPU usage detected');
    if (metrics.memory > 85) issues.push('High memory usage detected');
    if (metrics.disk > 90) issues.push('Low disk space');
    return issues.length > 0 ? issues : ['No major issues detected'];
  }

  async getInstalledApps(): Promise<string[]> {
    try {
      const { stdout } = await execAsync('ls /Applications | sed "s/\\.app$//"');
      return stdout.trim().split('\n').filter(app => app.length > 0);
    } catch { return []; }
  }
}
