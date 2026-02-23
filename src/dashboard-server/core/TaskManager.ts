import { v4 as uuidv4 } from 'uuid';
import { Task } from '../types.js';

export class TaskManager {
  private tasks: Map<string, Task> = new Map();
  private maxConcurrent: number;
  private runningTasks: Set<string> = new Set();

  constructor(maxConcurrent: number = 15) { this.maxConcurrent = maxConcurrent; }

  createTask(description: string, priority: number = 3, agentId?: string): Task {
    const task: Task = {
      id: uuidv4(),
      description,
      status: 'pending',
      priority,
      agentId,
      createdAt: new Date(),
    };
    this.tasks.set(task.id, task);
    this.processQueue();
    return task;
  }

  getTask(taskId: string): Task | undefined { return this.tasks.get(taskId); }
  getAllTasks(): Task[] { return Array.from(this.tasks.values()); }
  
  getTasksByStatus(status: Task['status']): Task[] {
    return this.getAllTasks().filter(t => t.status === status);
  }

  getPendingTasks(): Task[] { return this.getTasksByStatus('pending').sort((a, b) => b.priority - a.priority); }
  getRunningTasks(): Task[] { return this.getTasksByStatus('running'); }
  getCompletedTasks(): Task[] { return this.getTasksByStatus('completed'); }

  async cancelTask(taskId: string): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task || task.status === 'completed' || task.status === 'failed') return false;
    task.status = 'cancelled';
    this.runningTasks.delete(taskId);
    return true;
  }

  async executeTask(taskId: string, executor: (task: Task) => Promise<void>): Promise<void> {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'pending') return;
    if (this.runningTasks.size >= this.maxConcurrent) return;
    task.status = 'running';
    this.runningTasks.add(taskId);
    try {
      await executor(task);
      if ((task.status as string) !== 'cancelled') {
        task.status = 'completed';
        task.completedAt = new Date();
      }
    } catch (error) {
      task.status = 'failed';
      throw error;
    } finally {
      this.runningTasks.delete(taskId);
      this.processQueue();
    }
  }

  private processQueue(): void {
    const pending = this.getPendingTasks();
    const available = this.maxConcurrent - this.runningTasks.size;
    pending.slice(0, available).forEach(task => { });
  }

  clearCompleted(): number {
    let count = 0;
    for (const [id, task] of this.tasks) {
      if (task.status === 'completed' || task.status === 'cancelled') {
        this.tasks.delete(id);
        count++;
      }
    }
    return count;
  }

  getStats(): { total: number; pending: number; running: number; completed: number; failed: number; cancelled: number } {
    const all = this.getAllTasks();
    return {
      total: all.length,
      pending: all.filter(t => t.status === 'pending').length,
      running: all.filter(t => t.status === 'running').length,
      completed: all.filter(t => t.status === 'completed').length,
      failed: all.filter(t => t.status === 'failed').length,
      cancelled: all.filter(t => t.status === 'cancelled').length,
    };
  }
}
