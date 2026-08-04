import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Skill } from '../types.js';
import { errorMessage, logError } from '../../errors.js';
import { isMissingFileError, quarantineCorruptFile } from '../../data-store.js';

const defaultSkills: Omit<Skill, 'id'>[] = [
  { name: 'Web Search', description: 'Search the web for information', category: 'native', enabled: true, version: '1.0.0' },
  { name: 'Code Execution', description: 'Execute code in various languages', category: 'native', enabled: true, version: '1.0.0' },
  { name: 'File Operations', description: 'Read, write, and manage files', category: 'native', enabled: true, version: '1.0.0' },
  { name: 'Data Analysis', description: 'Analyze and visualize data', category: 'native', enabled: true, version: '1.0.0' },
  { name: 'Image Processing', description: 'Process and analyze images', category: 'native', enabled: false, version: '1.0.0' },
  { name: 'API Integration', description: 'Connect to external APIs', category: 'developer', enabled: true, version: '1.0.0' },
  { name: 'Database Operations', description: 'Interact with databases', category: 'developer', enabled: true, version: '1.0.0' },
  { name: 'Git Operations', description: 'Git version control operations', category: 'developer', enabled: true, version: '1.0.0' },
  { name: 'Docker Management', description: 'Manage Docker containers', category: 'developer', enabled: false, version: '1.0.0' },
  { name: 'Testing Framework', description: 'Run tests and generate reports', category: 'developer', enabled: true, version: '1.0.0' },
  { name: 'Social Media', description: 'Post and manage social media', category: 'community', enabled: false, version: '1.0.0' },
  { name: 'Email Management', description: 'Send and receive emails', category: 'community', enabled: true, version: '1.0.0' },
  { name: 'Calendar Operations', description: 'Manage calendar events', category: 'community', enabled: true, version: '1.0.0' },
  { name: 'Task Management', description: 'Create and manage tasks', category: 'community', enabled: true, version: '1.0.0' },
  { name: 'Note Taking', description: 'Create and organize notes', category: 'community', enabled: true, version: '1.0.0' },
  { name: 'System Monitor', description: 'Monitor system resources', category: 'system', enabled: true, version: '1.0.0' },
  { name: 'Process Manager', description: 'Manage running processes', category: 'system', enabled: true, version: '1.0.0' },
  { name: 'Network Tools', description: 'Network diagnostics and tools', category: 'system', enabled: true, version: '1.0.0' },
  { name: 'Backup Manager', description: 'Create and restore backups', category: 'system', enabled: false, version: '1.0.0' },
  { name: 'Security Scanner', description: 'Scan for security issues', category: 'system', enabled: true, version: '1.0.0' },
];

export class SkillsManager {
  private skills: Map<string, Skill> = new Map();
  private dataDir: string;
  private skillsFile: string;
  private ready: Promise<void>;

  constructor(dataDir: string = './data') {
    this.dataDir = dataDir;
    this.skillsFile = path.join(dataDir, 'skills.json');
    this.ready = this.initialize();
    this.ready.catch((error) => logError('SkillsManager', `Initialization failed: ${errorMessage(error)}`));
  }

  /** Resolves once persisted skills have been loaded. */
  whenReady(): Promise<void> {
    return this.ready.catch(() => undefined);
  }

  private async initialize(): Promise<void> {
    await this.ensureDataDir();
    await this.loadSkills();
    if (this.skills.size === 0) await this.initializeDefaultSkills();
  }

  private async ensureDataDir(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  private async loadSkills(): Promise<void> {
    try {
      const data = await fs.readFile(this.skillsFile, 'utf-8');
      const skills: Skill[] = JSON.parse(data);
      skills.forEach(skill => this.skills.set(skill.id, skill));
    } catch (error) {
      if (isMissingFileError(error)) return;
      logError('SkillsManager', `Failed to read ${this.skillsFile}: ${errorMessage(error)}`);
      quarantineCorruptFile('SkillsManager', this.skillsFile);
    }
  }

  private async saveSkills(): Promise<void> {
    await this.whenReady();
    await this.persistSkills();
  }

  private async persistSkills(): Promise<void> {
    const skills = Array.from(this.skills.values());
    await fs.writeFile(this.skillsFile, JSON.stringify(skills, null, 2));
  }

  private async initializeDefaultSkills(): Promise<void> {
    defaultSkills.forEach(skill => {
      const id = uuidv4();
      this.skills.set(id, { ...skill, id });
    });
    await this.persistSkills();
  }

  getSkill(skillId: string): Skill | undefined { return this.skills.get(skillId); }
  getAllSkills(): Skill[] { return Array.from(this.skills.values()); }
  
  getSkillsByCategory(category: string): Skill[] {
    return this.getAllSkills().filter(s => s.category === category);
  }

  getEnabledSkills(): Skill[] { return this.getAllSkills().filter(s => s.enabled); }

  async toggleSkill(skillId: string): Promise<boolean> {
    const skill = this.skills.get(skillId);
    if (!skill) return false;
    skill.enabled = !skill.enabled;
    await this.saveSkills();
    return skill.enabled;
  }

  async enableSkill(skillId: string): Promise<void> {
    const skill = this.skills.get(skillId);
    if (skill) { skill.enabled = true; await this.saveSkills(); }
  }

  async disableSkill(skillId: string): Promise<void> {
    const skill = this.skills.get(skillId);
    if (skill) { skill.enabled = false; await this.saveSkills(); }
  }

  async addSkill(skill: Omit<Skill, 'id'>): Promise<Skill> {
    const id = uuidv4();
    const newSkill: Skill = { ...skill, id };
    this.skills.set(id, newSkill);
    await this.saveSkills();
    return newSkill;
  }

  async removeSkill(skillId: string): Promise<boolean> {
    const deleted = this.skills.delete(skillId);
    if (deleted) await this.saveSkills();
    return deleted;
  }

  async updateSkill(skillId: string, updates: Partial<Skill>): Promise<Skill | undefined> {
    const skill = this.skills.get(skillId);
    if (!skill) return undefined;
    Object.assign(skill, updates);
    await this.saveSkills();
    return skill;
  }

  getStats(): { total: number; enabled: number; byCategory: Record<string, number> } {
    const all = this.getAllSkills();
    const byCategory: Record<string, number> = {};
    all.forEach(s => { byCategory[s.category] = (byCategory[s.category] || 0) + 1; });
    return { total: all.length, enabled: all.filter(s => s.enabled).length, byCategory };
  }
}
