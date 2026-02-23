import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AgentOrchestrator, VoiceSynthesizer, MacIntegration, SkillsManager,
  TaskManager, ModelRouter, MemoryManager, MonitoringSystem, AutomationEngine, MoneyMaker
} from './core/index.js';
import { updateSettings, getSettings } from '../dashboard/settings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function setupKimiDashboard(app: express.Express, server: import('http').Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.use(cors());
  app.use(express.json());

  const memory = new MemoryManager();
  const modelRouter = new ModelRouter();
  const taskManager = new TaskManager();
  const monitoring = new MonitoringSystem();
  const voice = new VoiceSynthesizer();
  const automation = new AutomationEngine();
  const macIntegration = new MacIntegration();
  const moneyMaker = new MoneyMaker();
  const skills = new SkillsManager();
  const orchestrator = new AgentOrchestrator(memory, taskManager, modelRouter, monitoring, 15);

  monitoring.start();

  app.get('/api/agents', (req, res) => res.json(orchestrator.getAllAgents()));
  app.post('/api/agents', (req, res) => {
    try { const agent = orchestrator.createAgent(req.body.name, req.body.agent_type, req.body.system_prompt); res.json(agent); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.delete('/api/agents/:id', (req, res) => { orchestrator.deleteAgent(req.params.id); res.json({ success: true }); });

  app.get('/api/tasks', (req, res) => res.json(taskManager.getAllTasks()));
  app.post('/api/tasks', (req, res) => { const task = taskManager.createTask(req.body.description, req.body.priority, req.body.agent_id); res.json(task); });

  app.get('/api/skills', (req, res) => res.json(skills.getAllSkills()));
  app.post('/api/skills/:id/toggle', (req, res) => { const enabled = skills.toggleSkill(req.params.id); res.json({ enabled }); });

  app.get('/api/metrics', (req, res) => res.json(monitoring.getMetrics()));
  app.get('/api/money/stats', (req, res) => res.json(moneyMaker.getStats()));
  app.get('/api/money/opportunities', (req, res) => res.json(moneyMaker.getOpportunities()));
  app.get('/api/voices', (req, res) => res.json(voice.getVoices()));

  wss.on('connection', (ws: WebSocket) => {
    console.log('WebSocket client connected');
    
    ws.on('message', async (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        switch (data.type) {
          case 'get_agents': ws.send(JSON.stringify({ type: 'agents', data: orchestrator.getAllAgents() })); break;
          case 'get_tasks': ws.send(JSON.stringify({ type: 'tasks', data: taskManager.getAllTasks() })); break;
          case 'get_automations': ws.send(JSON.stringify({ type: 'automations', data: automation.getAllAutomations() })); break;
          case 'get_skills': ws.send(JSON.stringify({ type: 'skills', data: skills.getAllSkills() })); break;
          case 'get_metrics': ws.send(JSON.stringify({ type: 'metrics', data: monitoring.getMetrics() })); break;
          case 'get_money_stats': ws.send(JSON.stringify({ type: 'money_stats', data: moneyMaker.getStats() })); break;
          case 'get_settings': ws.send(JSON.stringify({ type: 'settings', data: getSettings() })); break;
          case 'update_settings':
            const newSettings = updateSettings(data.data);
            ws.send(JSON.stringify({ type: 'settings_updated', data: newSettings }));
            break;
          case 'create_agent':
            try { const agent = orchestrator.createAgent(data.data.name, data.data.agent_type, data.data.system_prompt); ws.send(JSON.stringify({ type: 'agent_created', data: agent })); }
            catch (error) { ws.send(JSON.stringify({ type: 'error', data: (error as Error).message })); }
            break;
          case 'delete_agent': orchestrator.deleteAgent(data.data.agent_id); ws.send(JSON.stringify({ type: 'agent_deleted', data: { id: data.data.agent_id } })); break;
          case 'create_task':
            const task = taskManager.createTask(data.data.description, data.data.priority);
            ws.send(JSON.stringify({ type: 'task_created', data: task }));
            break;
          case 'cancel_task': await taskManager.cancelTask(data.data.task_id); ws.send(JSON.stringify({ type: 'task_cancelled', data: { id: data.data.task_id } })); break;
          case 'toggle_skill':
            const enabled = await skills.toggleSkill(data.data.skill_id);
            ws.send(JSON.stringify({ type: 'skill_toggled', data: { id: data.data.skill_id, enabled } }));
            break;
          case 'create_automation':
            const auto = automation.createAutomation(data.data.name, data.data.trigger, data.data.action);
            ws.send(JSON.stringify({ type: 'automation_created', data: auto }));
            break;
          case 'delete_automation': automation.deleteAutomation(data.data.automation_id); ws.send(JSON.stringify({ type: 'automation_deleted', data: { id: data.data.automation_id } })); break;
          case 'optimize_mac':
            try {
              const optResults = await macIntegration.optimizeSystem();
              ws.send(JSON.stringify({ type: 'mac_optimized', data: { results: optResults } }));
            } catch (error) {
              console.warn("⚠️ Kimi optimizer failed. Falling back to legacy mac optimizer...");
              const { generateAndRunMacro } = await import('../mac-optimizer.js');
              const { output } = await generateAndRunMacro("Optimize system performance by clearing caches and memory");
              ws.send(JSON.stringify({ type: 'mac_optimized', data: { results: output } }));
            }
            break;
          case 'clean_mac':
            try {
              const cleanResults = await macIntegration.cleanSystem();
              ws.send(JSON.stringify({ type: 'mac_cleaned', data: { results: cleanResults } }));
            } catch (error) {
              console.warn("⚠️ Kimi cleaner failed. Falling back to legacy mac optimizer...");
              const { generateAndRunMacro } = await import('../mac-optimizer.js');
              const { output } = await generateAndRunMacro("Clean up system junk and caches");
              ws.send(JSON.stringify({ type: 'mac_cleaned', data: { results: output } }));
            }
            break;
          case 'find_money_opportunities':
            const opps = await moneyMaker.findOpportunities();
            ws.send(JSON.stringify({ type: 'money_opportunities', data: opps }));
            break;
          case 'execute_money_workflow':
            const result = await moneyMaker.executeWorkflow(data.data.workflow_id);
            ws.send(JSON.stringify({ type: 'workflow_executed', data: { result } }));
            break;
          case 'chat_message':
            try {
              const response = await orchestrator.routeMessage(data.data.message, {
                persona: (data as any).persona,
                model: (data as any).model
              });
              ws.send(JSON.stringify({ type: 'agent_message', data: { agent_id: response.agentId, agent_name: orchestrator.getAgent(response.agentId)?.name, message: response.response } }));
            } catch (error) { 
              console.warn("⚠️ Kimi chat router failed. Falling back to legacy ZeroZeroGravityClaw agent...");
              const { runAgent } = await import('../agent.js');
              const legacyFallback = await runAgent(data.data.message);
              ws.send(JSON.stringify({ type: 'agent_message', data: { agent_id: 'legacy-fallback', agent_name: 'ZeroZeroGravityClaw (Fallback)', message: legacyFallback } }));
            }
            break;
        }
      } catch (error) { console.error('WebSocket error:', error); ws.send(JSON.stringify({ type: 'error', data: 'Invalid message format' })); }
    });
  
    ws.on('close', () => console.log('WebSocket client disconnected'));
  });

  console.log(`🔌 Kimi WebSocket mounted on /ws`);
}
