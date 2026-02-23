import { useState, useEffect, useRef, useCallback } from 'react';
import type { WebSocketMessage, Agent, Task, Automation, Skill, SystemMetrics, MoneyStats, Settings } from '../types';

export interface UseWebSocketReturn {
  connected: boolean;
  agents: Agent[];
  tasks: Task[];
  automations: Automation[];
  skills: Skill[];
  metrics: SystemMetrics | null;
  moneyStats: MoneyStats | null;
  settings: Settings | null;
  messages: { id: string; role: 'user' | 'agent'; content: string; timestamp: Date; agentName?: string }[];
  sendMessage: (message: Omit<WebSocketMessage, 'timestamp'>) => void;
  createAgent: (name: string, agentType: string, systemPrompt?: string) => void;
  deleteAgent: (agentId: string) => void;
  createTask: (description: string, priority?: number) => void;
  cancelTask: (taskId: string) => void;
  toggleSkill: (skillId: string) => void;
  createAutomation: (name: string, trigger: string, action: string) => void;
  deleteAutomation: (automationId: string) => void;
  optimizeMac: () => void;
  cleanMac: () => void;
  findMoneyOpportunities: () => void;
  executeMoneyWorkflow: (workflowId: string) => void;
  updateSettings: (settings: Partial<Settings>) => void;
  refreshData: () => void;
}

export const useWebSocket = (): UseWebSocketReturn => {
  const [connected, setConnected] = useState(false);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [moneyStats, setMoneyStats] = useState<MoneyStats | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [messages, setMessages] = useState<{ id: string; role: 'user' | 'agent'; content: string; timestamp: Date; agentName?: string }[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectRef = useRef<() => void>(() => {});

  const connect = useCallback(() => {
    const ws = new WebSocket('ws://localhost:3333/ws');
    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({ type: 'get_agents' }));
      ws.send(JSON.stringify({ type: 'get_tasks' }));
      ws.send(JSON.stringify({ type: 'get_automations' }));
      ws.send(JSON.stringify({ type: 'get_skills' }));
      ws.send(JSON.stringify({ type: 'get_metrics' }));
      ws.send(JSON.stringify({ type: 'get_money_stats' }));
      ws.send(JSON.stringify({ type: 'get_settings' }));
    };
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      switch (data.type) {
        case 'agents': setAgents(data.data); break;
        case 'tasks': setTasks(data.data); break;
        case 'automations': setAutomations(data.data); break;
        case 'skills': setSkills(data.data); break;
        case 'metrics': setMetrics(data.data); break;
        case 'money_stats': setMoneyStats(data.data); break;
        case 'settings': setSettings(data.data); break;
        case 'settings_updated': setSettings(data.data); break;
        case 'agent_message':
          setMessages(prev => [...prev, { id: Date.now().toString(), role: 'agent', content: data.data.message, timestamp: new Date(), agentName: data.data.agent_name }]);
          break;
        case 'task_update': setTasks(prev => prev.map(t => t.id === data.data.id ? data.data : t)); break;
      }
    };
    ws.onclose = () => {
      setConnected(false);
      reconnectTimeoutRef.current = setTimeout(() => reconnectRef.current(), 3000);
    };
    wsRef.current = ws;
  }, []);
  reconnectRef.current = connect;

  useEffect(() => { connect(); return () => { if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current); wsRef.current?.close(); }; }, [connect]);

  const sendMessage = useCallback((message: Omit<WebSocketMessage, 'timestamp'>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(message));
  }, []);

  return {
    connected, agents, tasks, automations, skills, metrics, moneyStats, settings, messages,
    sendMessage,
    createAgent: (name, agentType, systemPrompt) => sendMessage({ type: 'create_agent', data: { name, agent_type: agentType, system_prompt: systemPrompt } }),
    deleteAgent: (agentId) => sendMessage({ type: 'delete_agent', data: { agent_id: agentId } }),
    createTask: (description, priority = 3) => sendMessage({ type: 'create_task', data: { description, priority } }),
    cancelTask: (taskId) => sendMessage({ type: 'cancel_task', data: { task_id: taskId } }),
    toggleSkill: (skillId) => sendMessage({ type: 'toggle_skill', data: { skill_id: skillId } }),
    createAutomation: (name, trigger, action) => sendMessage({ type: 'create_automation', data: { name, trigger, action } }),
    deleteAutomation: (automationId) => sendMessage({ type: 'delete_automation', data: { automation_id: automationId } }),
    optimizeMac: () => sendMessage({ type: 'optimize_mac', data: {} }),
    cleanMac: () => sendMessage({ type: 'clean_mac', data: {} }),
    findMoneyOpportunities: () => sendMessage({ type: 'find_money_opportunities', data: {} }),
    executeMoneyWorkflow: (workflowId) => sendMessage({ type: 'execute_money_workflow', data: { workflow_id: workflowId } }),
    updateSettings: (newSettings) => sendMessage({ type: 'update_settings', data: newSettings }),
    refreshData: () => { sendMessage({ type: 'get_agents' }); sendMessage({ type: 'get_tasks' }); sendMessage({ type: 'get_automations' }); sendMessage({ type: 'get_skills' }); sendMessage({ type: 'get_metrics' }); sendMessage({ type: 'get_money_stats' }); sendMessage({ type: 'get_settings' }); }
  };
};
