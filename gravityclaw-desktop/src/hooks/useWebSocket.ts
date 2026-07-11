import { useState, useEffect, useRef, useCallback } from 'react';
import type {
  WebSocketMessage,
  Agent,
  Task,
  Automation,
  Skill,
  SystemMetrics,
  MoneyStats,
  Settings,
  PersonalHub,
  ConnectorType,
  PublicUrlState
} from '../types';

const DASHBOARD_API_BASE = 'http://localhost:3333';

export interface UseWebSocketReturn {
  connected: boolean;
  agents: Agent[];
  tasks: Task[];
  automations: Automation[];
  skills: Skill[];
  metrics: SystemMetrics | null;
  moneyStats: MoneyStats | null;
  settings: Settings | null;
  personalHub: PersonalHub | null;
  publicUrlState: PublicUrlState | null;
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
  saveConnector: (connector: { id?: string; name: string; type: ConnectorType; enabled?: boolean; config?: Record<string, string> }) => void;
  toggleConnector: (connectorId: string, enabled: boolean) => void;
  deleteConnector: (connectorId: string) => void;
  syncPersonalHub: () => void;
  submitMoodCheckIn: (score: number, note?: string) => void;
  setMacAppConnected: (appId: string, connected: boolean) => void;
  refreshMacApps: () => void;
  runPersonalWorkflow: (workflowId: string, message?: string) => void;
  launchPublicUrl: () => Promise<PublicUrlState>;
  copyPublicUrl: () => Promise<PublicUrlState>;
  stopPublicUrl: () => Promise<PublicUrlState>;
  refreshPublicUrlState: () => Promise<PublicUrlState | null>;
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
  const [personalHub, setPersonalHub] = useState<PersonalHub | null>(null);
  const [publicUrlState, setPublicUrlState] = useState<PublicUrlState | null>(null);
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
      ws.send(JSON.stringify({ type: 'get_personal_hub' }));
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
        case 'personal_hub': setPersonalHub(data.data); break;
        case 'personal_hub_updated': setPersonalHub(data.data); break;
        case 'agent_message':
          setMessages(prev => [...prev, { id: Date.now().toString(), role: 'agent', content: data.data.message, timestamp: new Date(), agentName: data.data.agent_name }]);
          break;
        case 'personal_workflow_result':
          setMessages(prev => [
            ...prev,
            {
              id: Date.now().toString(),
              role: 'agent',
              content: `${data.data.message}${data.data.command ? `\n${data.data.command}` : ''}`,
              timestamp: new Date(),
              agentName: 'Workflow Engine'
            }
          ]);
          break;
        case 'hermes_notification':
        case 'hermes_chat_result':
          if (data.data?.role && data.data?.content) {
            setMessages(prev => [
              ...prev,
              {
                id: Date.now().toString() + Math.random(),
                role: data.data.role === 'assistant' ? 'agent' : 'user',
                content: typeof data.data.content === 'string' ? data.data.content : JSON.stringify(data.data.content),
                timestamp: new Date(),
                agentName: 'Hermes'
              }
            ]);
          } else if (data.type === 'hermes_notification' && data.data?.message) {
            setMessages(prev => [
              ...prev,
              {
                id: Date.now().toString() + Math.random(),
                role: 'agent',
                content: data.data.message,
                timestamp: new Date(),
                agentName: 'Hermes'
              }
            ]);
          }
          break;
        case 'error': {
          const errorText =
            typeof data.data === 'string'
              ? data.data
              : (data.data?.error || 'Request failed');
          setMessages(prev => [
            ...prev,
            {
              id: Date.now().toString(),
              role: 'agent',
              content: `Error: ${errorText}`,
              timestamp: new Date(),
              agentName: 'System'
            }
          ]);
          break;
        }
        case 'task_update': setTasks(prev => prev.map(t => t.id === data.data.id ? data.data : t)); break;
      }
    };
    ws.onclose = () => {
      setConnected(false);
      reconnectTimeoutRef.current = setTimeout(() => reconnectRef.current(), 3000);
    };
    wsRef.current = ws;
  }, []);
  useEffect(() => {
    reconnectRef.current = connect;
  }, [connect]);

  useEffect(() => { connect(); return () => { if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current); wsRef.current?.close(); }; }, [connect]);

  const sendMessage = useCallback((message: Omit<WebSocketMessage, 'timestamp'>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(message));
  }, []);

  const parsePublicUrlState = useCallback((payload: unknown): PublicUrlState => {
    const source = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
    const nested = source.status && typeof source.status === 'object' ? source.status as Record<string, unknown> : {};

    const url = typeof source.url === 'string'
      ? source.url
      : typeof nested.url === 'string'
        ? nested.url
        : '';

    const providerRaw = typeof source.provider === 'string'
      ? source.provider
      : typeof nested.provider === 'string'
        ? nested.provider
        : 'none';

    const provider = providerRaw === 'cloudflare'
      || providerRaw === 'localtunnel'
      || providerRaw === 'unknown'
      || providerRaw === 'none'
      ? providerRaw
      : 'unknown';

    const running = typeof source.running === 'boolean'
      ? source.running
      : typeof nested.running === 'boolean'
        ? nested.running
        : false;

    const pidRaw = typeof source.pid === 'number'
      ? source.pid
      : typeof nested.pid === 'number'
        ? nested.pid
        : null;

    const pid = typeof pidRaw === 'number' && Number.isInteger(pidRaw) && pidRaw > 0 ? pidRaw : null;

    const clipboardCopied = typeof source.clipboardCopied === 'boolean'
      ? source.clipboardCopied
      : typeof source.copied === 'boolean'
        ? source.copied
        : undefined;

    const output = typeof source.output === 'string' ? source.output : undefined;

    return {
      url,
      provider,
      running,
      pid,
      clipboardCopied,
      output
    };
  }, []);

  const refreshPublicUrlState = useCallback(async (): Promise<PublicUrlState | null> => {
    try {
      const response = await fetch(`${DASHBOARD_API_BASE}/api/public-url`);
      if (!response.ok) return null;

      const payload: unknown = await response.json();
      const state = parsePublicUrlState(payload);
      setPublicUrlState(state);
      return state;
    } catch {
      return null;
    }
  }, [parsePublicUrlState]);

  const runPublicUrlAction = useCallback(async (path: string, method: 'POST' | 'DELETE'): Promise<PublicUrlState> => {
    const response = await fetch(`${DASHBOARD_API_BASE}${path}`, { method });
    const payload: unknown = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorData = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
      const message = typeof errorData.error === 'string'
        ? errorData.error
        : `Public URL request failed (${response.status})`;
      throw new Error(message);
    }

    const state = parsePublicUrlState(payload);
    setPublicUrlState(state);
    return state;
  }, [parsePublicUrlState]);

  const launchPublicUrl = useCallback(async (): Promise<PublicUrlState> => {
    return runPublicUrlAction('/api/public-url/launch', 'POST');
  }, [runPublicUrlAction]);

  const copyPublicUrl = useCallback(async (): Promise<PublicUrlState> => {
    return runPublicUrlAction('/api/public-url/copy', 'POST');
  }, [runPublicUrlAction]);

  const stopPublicUrl = useCallback(async (): Promise<PublicUrlState> => {
    return runPublicUrlAction('/api/public-url', 'DELETE');
  }, [runPublicUrlAction]);

  return {
    connected, agents, tasks, automations, skills, metrics, moneyStats, settings, personalHub, publicUrlState, messages,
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
    saveConnector: (connector) => sendMessage({ type: 'upsert_connector', data: connector }),
    toggleConnector: (connectorId, enabled) => sendMessage({ type: 'toggle_connector', data: { connector_id: connectorId, enabled } }),
    deleteConnector: (connectorId) => sendMessage({ type: 'delete_connector', data: { connector_id: connectorId } }),
    syncPersonalHub: () => sendMessage({ type: 'sync_personal_hub', data: {} }),
    submitMoodCheckIn: (score, note) => sendMessage({ type: 'mood_checkin', data: { score, note } }),
    setMacAppConnected: (appId, connected) => sendMessage({ type: 'set_mac_app_connected', data: { app_id: appId, connected } }),
    refreshMacApps: () => sendMessage({ type: 'refresh_mac_apps', data: {} }),
    runPersonalWorkflow: (workflowId, message) => sendMessage({ type: 'run_personal_workflow', data: { workflow_id: workflowId, message } }),
    launchPublicUrl,
    copyPublicUrl,
    stopPublicUrl,
    refreshPublicUrlState,
    refreshData: () => {
      sendMessage({ type: 'get_agents' });
      sendMessage({ type: 'get_tasks' });
      sendMessage({ type: 'get_automations' });
      sendMessage({ type: 'get_skills' });
      sendMessage({ type: 'get_metrics' });
      sendMessage({ type: 'get_money_stats' });
      sendMessage({ type: 'get_settings' });
      sendMessage({ type: 'get_personal_hub' });
      void refreshPublicUrlState();
    }
  };
};
