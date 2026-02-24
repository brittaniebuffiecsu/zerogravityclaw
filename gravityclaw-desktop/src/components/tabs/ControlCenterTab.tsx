import React, { useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  Bell,
  Bot,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Coins,
  Command,
  Copy,
  DollarSign,
  Ellipsis,
  ExternalLink,
  Flame,
  Gift,
  Goal,
  Globe,
  Link2,
  LayoutGrid,
  Laptop,
  Mail,
  MailOpen,
  MessageSquare,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  ToggleLeft,
  ToggleRight,
  Video,
  Wallet,
  Workflow,
  Zap
} from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';
import type { Task } from '../../types';

type ProjectStatus = 'planning' | 'active' | 'blocked' | 'complete';
type ReminderChannel = 'desktop' | 'voice' | 'email' | 'sms';

type WorkspaceProject = {
  id: string;
  title: string;
  goal: string;
  owner: string;
  progress: number;
  status: ProjectStatus;
  priority: 1 | 2 | 3 | 4 | 5;
  nextMilestone: string;
};

type WorkspaceReminder = {
  id: string;
  title: string;
  time: string;
  channel: ReminderChannel;
  done: boolean;
};

type ChannelKey = 'chat' | 'voice' | 'video' | 'email' | 'sms' | 'telegram' | 'webhook';

type ChannelConfig = Record<ChannelKey, boolean>;

type PreferenceKey =
  | 'focusMode'
  | 'autoRefresh'
  | 'soundEffects'
  | 'dailyDigest'
  | 'smartRouting'
  | 'autoPrioritize'
  | 'moneyAlerts'
  | 'goalNudges';

type PreferenceConfig = Record<PreferenceKey, boolean>;

type TaskLane = 'pending' | 'running' | 'completed' | 'failed';

interface ControlCenterTabProps {
  ws: UseWebSocketReturn;
}

const defaultProjects: WorkspaceProject[] = [
  {
    id: 'proj-core',
    title: 'Mission Control UX Upgrade',
    goal: 'Ship a premium operator experience with faster decisions',
    owner: 'ZGC Core',
    progress: 72,
    status: 'active',
    priority: 5,
    nextMilestone: 'Finalize responsive polish + quality pass'
  },
  {
    id: 'proj-growth',
    title: 'Revenue Pipeline Expansion',
    goal: 'Launch two automation funnels that generate weekly leads',
    owner: 'Money Agent',
    progress: 46,
    status: 'active',
    priority: 4,
    nextMilestone: 'Deploy prospect enrichment workflow'
  },
  {
    id: 'proj-ops',
    title: 'Autonomous Ops Reliability',
    goal: 'Reduce failed task rate to under 3%',
    owner: 'Scheduler Agent',
    progress: 81,
    status: 'planning',
    priority: 3,
    nextMilestone: 'Add fallback retries + notification escalation'
  }
];

const defaultReminders: WorkspaceReminder[] = [
  { id: 'rem-1', title: 'Review high-priority task queue', time: '09:30', channel: 'desktop', done: false },
  { id: 'rem-2', title: 'Run agent performance retrospective', time: '13:00', channel: 'voice', done: false },
  { id: 'rem-3', title: 'Send daily revenue digest', time: '17:30', channel: 'email', done: false }
];

const defaultChannels: ChannelConfig = {
  chat: true,
  voice: true,
  video: false,
  email: true,
  sms: false,
  telegram: true,
  webhook: true
};

const defaultPrefs: PreferenceConfig = {
  focusMode: false,
  autoRefresh: true,
  soundEffects: false,
  dailyDigest: true,
  smartRouting: true,
  autoPrioritize: true,
  moneyAlerts: true,
  goalNudges: true
};

const laneLabel: Record<TaskLane, string> = {
  pending: 'Queued',
  running: 'Running',
  completed: 'Resolved',
  failed: 'Blocked'
};

const laneTone: Record<TaskLane, string> = {
  pending: 'text-blue-200 border-blue-300/35 bg-blue-500/12',
  running: 'text-orange-200 border-orange-300/35 bg-orange-500/12',
  completed: 'text-emerald-200 border-emerald-300/35 bg-emerald-500/12',
  failed: 'text-rose-200 border-rose-300/35 bg-rose-500/12'
};

const formatWhen = (value: string | Date | undefined): string => {
  if (!value) return 'n/a';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'n/a';
  return date.toLocaleString();
};

const formatShort = (value: string | undefined): string => {
  if (!value) return 'n/a';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'n/a';
  return date.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
};

const Toggle: React.FC<{ label: string; enabled: boolean; onToggle: () => void; note?: string }> = ({ label, enabled, onToggle, note }) => (
  <button
    type="button"
    onClick={onToggle}
    className="glass-badge w-full rounded-xl px-3 py-2.5 flex items-start justify-between gap-2 text-left hover:border-cyan-300/45 transition-colors"
  >
    <span>
      <span className="text-sm font-semibold text-white/90 block">{label}</span>
      {note ? <span className="text-xs text-white/55">{note}</span> : null}
    </span>
    {enabled ? <ToggleRight className="w-6 h-6 text-cyan-200 shrink-0" /> : <ToggleLeft className="w-6 h-6 text-white/45 shrink-0" />}
  </button>
);

export const ControlCenterTab: React.FC<ControlCenterTabProps> = ({ ws }) => {
  const [quickTask, setQuickTask] = useState('');
  const [quickPriority, setQuickPriority] = useState(3);
  const [quickAgentName, setQuickAgentName] = useState('');
  const [quickAgentType, setQuickAgentType] = useState('research');
  const [quickPrompt, setQuickPrompt] = useState('Prepare today\'s top 3 priorities and execute the first one.');

  const [projects, setProjects] = useState<WorkspaceProject[]>(defaultProjects);
  const [projectDraft, setProjectDraft] = useState('');
  const [projectGoalDraft, setProjectGoalDraft] = useState('');

  const [reminders, setReminders] = useState<WorkspaceReminder[]>(defaultReminders);
  const [reminderDraft, setReminderDraft] = useState('');
  const [reminderTime, setReminderTime] = useState('08:45');
  const [reminderChannel, setReminderChannel] = useState<ReminderChannel>('desktop');

  const [channels, setChannels] = useState<ChannelConfig>(defaultChannels);
  const [prefs, setPrefs] = useState<PreferenceConfig>(defaultPrefs);

  const [selectedLane, setSelectedLane] = useState<TaskLane>('pending');
  const [moodCheckScore, setMoodCheckScore] = useState(65);
  const [moodCheckNote, setMoodCheckNote] = useState('');
  const [connectorDrafts, setConnectorDrafts] = useState<Record<string, Record<string, string>>>({});
  const [publicUrlBusy, setPublicUrlBusy] = useState(false);
  const [publicUrlNotice, setPublicUrlNotice] = useState('');
  const [publicUrlError, setPublicUrlError] = useState('');

  const activeAgents = ws.agents.filter(agent => agent.status === 'active' || agent.status === 'busy');
  const pendingTasks = ws.tasks.filter(task => task.status === 'pending' || task.status === 'running');
  const highPriorityTasks = ws.tasks.filter(task => task.priority >= 4 && (task.status === 'pending' || task.status === 'running'));
  const publicUrlState = ws.publicUrlState;
  const personalHub = ws.personalHub;

  const connectorTemplateMap = useMemo(() => {
    return new Map((personalHub?.connectorCatalog || []).map(template => [template.type, template]));
  }, [personalHub?.connectorCatalog]);

  const upcomingCalendar = personalHub?.calendarEvents || [];
  const reviewEmails = personalHub?.reviewEmails || [];
  const newsItems = personalHub?.news || [];
  const freebies = personalHub?.freebies || [];
  const macApps = personalHub?.macApps || [];
  const appRecommendations = personalHub?.appRecommendations || [];

  const getConnectorValue = (connectorId: string, key: string, fallback: string): string => {
    return connectorDrafts[connectorId]?.[key] ?? fallback;
  };

  const setConnectorValue = (connectorId: string, key: string, value: string): void => {
    setConnectorDrafts(prev => ({
      ...prev,
      [connectorId]: {
        ...(prev[connectorId] || {}),
        [key]: value
      }
    }));
  };

  const commitConnectorValue = (connector: NonNullable<typeof personalHub>['connectors'][number], key: string, value: string): void => {
    const current = connector.config || {};
    ws.saveConnector({
      id: connector.id,
      name: connector.name,
      type: connector.type,
      enabled: connector.enabled,
      config: { ...current, [key]: value }
    });
  };

  const tasksByLane = useMemo(() => {
    const lanes: Record<TaskLane, Task[]> = {
      pending: [],
      running: [],
      completed: [],
      failed: []
    };

    for (const task of ws.tasks) {
      if (task.status === 'pending') lanes.pending.push(task);
      if (task.status === 'running') lanes.running.push(task);
      if (task.status === 'completed') lanes.completed.push(task);
      if (task.status === 'failed') lanes.failed.push(task);
    }

    return lanes;
  }, [ws.tasks]);

  const activityFeed = useMemo(() => {
    const taskEvents = ws.tasks.flatMap(task => {
      const events = [
        {
          id: `task-created-${task.id}`,
          type: 'created',
          label: `Task created: ${task.description}`,
          at: new Date(task.createdAt).getTime(),
          meta: `Priority P${task.priority}`
        }
      ];

      if (task.status === 'completed' && task.completedAt) {
        events.push({
          id: `task-resolved-${task.id}`,
          type: 'resolved',
          label: `Task resolved: ${task.description}`,
          at: new Date(task.completedAt).getTime(),
          meta: 'Completed'
        });
      }

      if (task.status === 'failed') {
        events.push({
          id: `task-failed-${task.id}`,
          type: 'alert',
          label: `Task blocked: ${task.description}`,
          at: new Date(task.createdAt).getTime(),
          meta: 'Needs intervention'
        });
      }

      return events;
    });

    const messageEvents = ws.messages.map(message => ({
      id: `msg-${message.id}`,
      type: message.role === 'agent' ? 'agent' : 'human',
      label: message.role === 'agent' ? `${message.agentName || 'Agent'} replied` : 'You sent a command',
      at: new Date(message.timestamp).getTime(),
      meta: message.content.slice(0, 80)
    }));

    return [...taskEvents, ...messageEvents]
      .sort((a, b) => b.at - a.at)
      .slice(0, 14);
  }, [ws.messages, ws.tasks]);

  const nextReminder = reminders.find(reminder => !reminder.done);
  const projectCompletion = Math.round(projects.reduce((acc, project) => acc + project.progress, 0) / (projects.length || 1));

  const handleCreateTask = (): void => {
    if (!quickTask.trim()) return;
    ws.createTask(quickTask.trim(), quickPriority);
    setQuickTask('');
  };

  const handleCreateAgent = (): void => {
    if (!quickAgentName.trim()) return;
    ws.createAgent(quickAgentName.trim(), quickAgentType, `Goal: ${quickPrompt}`);
    setQuickAgentName('');
  };

  const handleSendQuickPrompt = (): void => {
    if (!quickPrompt.trim()) return;
    ws.sendMessage({ type: 'chat_message', data: { message: quickPrompt.trim() } });
  };

  const handleAddProject = (): void => {
    if (!projectDraft.trim() || !projectGoalDraft.trim()) return;
    const newProject: WorkspaceProject = {
      id: `proj-${Date.now()}`,
      title: projectDraft.trim(),
      goal: projectGoalDraft.trim(),
      owner: 'You + ZGC',
      progress: 5,
      status: 'planning',
      priority: 3,
      nextMilestone: 'Define first deliverable'
    };
    setProjects(prev => [newProject, ...prev]);
    setProjectDraft('');
    setProjectGoalDraft('');
  };

  const handleAddReminder = (): void => {
    if (!reminderDraft.trim()) return;
    const reminder: WorkspaceReminder = {
      id: `rem-${Date.now()}`,
      title: reminderDraft.trim(),
      time: reminderTime,
      channel: reminderChannel,
      done: false
    };
    setReminders(prev => [...prev, reminder]);
    setReminderDraft('');
  };

  const toggleReminder = (id: string): void => {
    setReminders(prev => prev.map(reminder => (reminder.id === id ? { ...reminder, done: !reminder.done } : reminder)));
  };

  const toggleChannel = (channel: ChannelKey): void => {
    setChannels(prev => ({ ...prev, [channel]: !prev[channel] }));
  };

  const togglePreference = (preference: PreferenceKey): void => {
    setPrefs(prev => ({ ...prev, [preference]: !prev[preference] }));
  };

  const handleMoodCheckIn = (): void => {
    ws.submitMoodCheckIn(moodCheckScore, moodCheckNote.trim());
    setMoodCheckNote('');
  };

  const handleLaunchPublicUrl = async (): Promise<void> => {
    setPublicUrlBusy(true);
    setPublicUrlError('');
    setPublicUrlNotice('');
    try {
      const result = await ws.launchPublicUrl();
      if (result.url && !result.clipboardCopied && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.url).catch(() => undefined);
      }
      setPublicUrlNotice(`Public URL ready: ${result.url}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to launch public URL.';
      setPublicUrlError(message);
    } finally {
      setPublicUrlBusy(false);
    }
  };

  const handleRefreshPublicUrl = async (): Promise<void> => {
    setPublicUrlBusy(true);
    setPublicUrlError('');
    try {
      await ws.refreshPublicUrlState();
      setPublicUrlNotice('Public URL status refreshed.');
    } catch {
      setPublicUrlError('Could not refresh public URL status.');
    } finally {
      setPublicUrlBusy(false);
    }
  };

  const handleCopyPublicUrl = async (): Promise<void> => {
    setPublicUrlBusy(true);
    setPublicUrlError('');
    setPublicUrlNotice('');
    try {
      const result = await ws.copyPublicUrl();
      if (result.url && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.url).catch(() => undefined);
      }
      setPublicUrlNotice(result.url ? `Copied: ${result.url}` : 'Public URL copied.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to copy public URL.';
      setPublicUrlError(message);
    } finally {
      setPublicUrlBusy(false);
    }
  };

  const handleStopPublicUrl = async (): Promise<void> => {
    setPublicUrlBusy(true);
    setPublicUrlError('');
    setPublicUrlNotice('');
    try {
      await ws.stopPublicUrl();
      setPublicUrlNotice('Public tunnel stopped.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to stop public tunnel.';
      setPublicUrlError(message);
    } finally {
      setPublicUrlBusy(false);
    }
  };

  const getConnectorTone = (status: string): string => {
    if (status === 'connected') return 'text-emerald-200 border-emerald-300/35 bg-emerald-500/12';
    if (status === 'error') return 'text-rose-200 border-rose-300/35 bg-rose-500/12';
    if (status === 'needs_config') return 'text-orange-200 border-orange-300/35 bg-orange-500/12';
    return 'text-white/70 border-white/20 bg-white/5';
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <section className="glass-card rounded-3xl p-6 md:p-8">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-3xl">
            <p className="kicker-text">Unified Command Center</p>
            <h2 className="gradient-text text-3xl md:text-4xl font-extrabold mt-2">Plan, execute, monitor, optimize, and scale with ZGC</h2>
            <p className="text-white/72 mt-3 leading-relaxed">
              This workspace unifies your operators, agent fleet, priorities, reminders, revenue actions, and communication channels.
              Every panel is designed to make decisions faster and keep momentum high.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 w-full xl:w-auto">
            <button type="button" onClick={ws.refreshData} className="primary-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4" /> Sync State
            </button>
            <button type="button" onClick={ws.optimizeMac} className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2">
              <Zap className="w-4 h-4" /> Optimize Mac
            </button>
            <button type="button" onClick={ws.findMoneyOpportunities} className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2">
              <DollarSign className="w-4 h-4" /> Find Revenue
            </button>
            <button type="button" onClick={ws.cleanMac} className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Clean System
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="glass-card rounded-2xl p-4">
          <p className="kicker-text">Agent Fleet Active</p>
          <p className="kpi-mono text-3xl font-bold mt-2">{activeAgents.length}</p>
          <p className="text-xs text-white/60 mt-1">{ws.agents.length} total registered agents</p>
        </article>
        <article className="glass-card rounded-2xl p-4">
          <p className="kicker-text">Priority Queue</p>
          <p className="kpi-mono text-3xl font-bold mt-2">{highPriorityTasks.length}</p>
          <p className="text-xs text-white/60 mt-1">high-impact tasks need focus</p>
        </article>
        <article className="glass-card rounded-2xl p-4">
          <p className="kicker-text">Projects Progress</p>
          <p className="kpi-mono text-3xl font-bold mt-2">{projectCompletion}%</p>
          <p className="text-xs text-white/60 mt-1">across {projects.length} active projects</p>
        </article>
        <article className="glass-card rounded-2xl p-4">
          <p className="kicker-text">Money Performance</p>
          <p className="kpi-mono text-3xl font-bold mt-2">${Math.round(ws.moneyStats?.totalSaved || 0)}</p>
          <p className="text-xs text-white/60 mt-1">{ws.moneyStats?.opportunitiesFound || 0} opportunities found</p>
        </article>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-4 gap-4">
        <article className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold inline-flex items-center gap-2"><CalendarDays className="w-4 h-4 text-cyan-200" /> Calendar</h3>
            <button type="button" onClick={ws.syncPersonalHub} className="ghost-button rounded-lg px-2.5 py-1 text-xs inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Sync</button>
          </div>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {upcomingCalendar.length > 0 ? (
              upcomingCalendar.slice(0, 6).map(event => (
                <div key={event.id} className="glass-badge rounded-lg p-2.5">
                  <p className="text-sm text-white/90">{event.title}</p>
                  <p className="text-xs text-white/55 mt-1">{formatShort(event.startsAt)} {event.location ? `• ${event.location}` : ''}</p>
                </div>
              ))
            ) : (
              <div className="glass-badge rounded-lg p-3 text-xs text-white/60">Connect a calendar ICS feed or push events through Zapier webhooks.</div>
            )}
          </div>
        </article>

        <article className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold inline-flex items-center gap-2"><MailOpen className="w-4 h-4 text-orange-200" /> Email Review Queue</h3>
            <span className="kicker-text">{reviewEmails.filter(email => email.importance >= 4).length} urgent</span>
          </div>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {reviewEmails.length > 0 ? (
              reviewEmails.slice(0, 6).map(email => (
                <div key={email.id} className="glass-badge rounded-lg p-2.5">
                  <p className="text-sm text-white/90">{email.subject}</p>
                  <p className="text-xs text-white/55 mt-1">{email.reason} • P{email.importance}</p>
                </div>
              ))
            ) : (
              <div className="glass-badge rounded-lg p-3 text-xs text-white/60">Connect an Atom/RSS email feed or send `email_candidate` events via webhook.</div>
            )}
          </div>
        </article>

        <article className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold inline-flex items-center gap-2"><Newspaper className="w-4 h-4 text-blue-200" /> Personalized News</h3>
            <span className="kicker-text">{newsItems.length} picks</span>
          </div>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {newsItems.length > 0 ? (
              newsItems.slice(0, 6).map(item => (
                <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="glass-badge rounded-lg p-2.5 block hover:border-cyan-300/45 transition-colors">
                  <p className="text-sm text-white/90">{item.title}</p>
                  <p className="text-xs text-white/55 mt-1">{item.source} • relevance {item.relevance}</p>
                </a>
              ))
            ) : (
              <div className="glass-badge rounded-lg p-3 text-xs text-white/60">Add RSS feeds in Integrations to personalize your news stream.</div>
            )}
          </div>
        </article>

        <article className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold inline-flex items-center gap-2"><Gift className="w-4 h-4 text-pink-200" /> Freebies & Promos</h3>
            <span className="kicker-text">{freebies.length} finds</span>
          </div>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {freebies.length > 0 ? (
              freebies.slice(0, 6).map(item => (
                <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="glass-badge rounded-lg p-2.5 block hover:border-cyan-300/45 transition-colors">
                  <p className="text-sm text-white/90">{item.title}</p>
                  <p className="text-xs text-white/55 mt-1">{item.provider} • score {item.score}</p>
                </a>
              ))
            ) : (
              <div className="glass-badge rounded-lg p-3 text-xs text-white/60">Enable freebies/deals feed for free tools, credits, and promo opportunities.</div>
            )}
          </div>
        </article>
      </section>

      <section className="grid grid-cols-1 2xl:grid-cols-[1.45fr_1fr] gap-4">
        <div className="space-y-4">
          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold inline-flex items-center gap-2"><Bot className="w-5 h-5 text-cyan-200" /> Agent Monitoring</h3>
              <span className="kicker-text">what agents are doing now</span>
            </div>
            <div className="space-y-2">
              {ws.agents.length > 0 ? (
                ws.agents.map(agent => {
                  const assigned = ws.tasks.filter(task => task.agentId === agent.id && (task.status === 'pending' || task.status === 'running'));
                  const statusTone =
                    agent.status === 'active'
                      ? 'text-emerald-200 bg-emerald-500/12 border-emerald-300/35'
                      : agent.status === 'busy'
                      ? 'text-orange-200 bg-orange-500/12 border-orange-300/35'
                      : 'text-white/70 bg-white/5 border-white/15';

                  return (
                    <div key={agent.id} className="glass-badge rounded-xl p-3 grid grid-cols-1 md:grid-cols-[1.2fr_1fr_auto] gap-3 items-center">
                      <div>
                        <p className="font-semibold text-white/90">{agent.name}</p>
                        <p className="text-xs text-white/55">{agent.type} agent • uptime {agent.uptime}</p>
                      </div>
                      <div>
                        <p className="text-xs text-white/55">Current load</p>
                        <p className="text-sm text-white/85">{assigned.length} assigned tasks • {agent.tasksCompleted} resolved</p>
                      </div>
                      <span className={`inline-flex justify-center px-2.5 py-1 rounded-full border text-xs font-medium ${statusTone}`}>{agent.status}</span>
                    </div>
                  );
                })
              ) : (
                <div className="glass-badge rounded-xl p-4 text-sm text-white/60">No agents available. Create one from the Quick Actions panel.</div>
              )}
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold inline-flex items-center gap-2"><LayoutGrid className="w-5 h-5 text-blue-200" /> Task Monitoring & Management</h3>
              <div className="flex gap-1.5">
                {(Object.keys(laneLabel) as TaskLane[]).map(lane => (
                  <button
                    key={lane}
                    type="button"
                    onClick={() => setSelectedLane(lane)}
                    className={`btn-spring rounded-full px-3 py-1 text-xs border ${selectedLane === lane ? laneTone[lane] : 'ghost-button text-white/70'}`}
                  >
                    {laneLabel[lane]} ({tasksByLane[lane].length})
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {tasksByLane[selectedLane].length > 0 ? (
                tasksByLane[selectedLane].map(task => (
                  <div key={task.id} className="glass-badge rounded-xl p-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-white/90">{task.description}</p>
                      <p className="text-xs text-white/55 mt-1">
                        Priority P{task.priority} • Created {formatWhen(task.createdAt)} {task.completedAt ? `• Resolved ${formatWhen(task.completedAt)}` : ''}
                      </p>
                    </div>
                    <span className={`px-2 py-1 rounded border text-xs ${laneTone[selectedLane]}`}>P{task.priority}</span>
                  </div>
                ))
              ) : (
                <div className="glass-badge rounded-xl p-4 text-sm text-white/60">No tasks in this lane.</div>
              )}
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold inline-flex items-center gap-2"><Goal className="w-5 h-5 text-purple-200" /> Goals, Projects & Priorities</h3>
              <span className="kicker-text">aligned execution</span>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 mb-4">
              <input
                value={projectDraft}
                onChange={event => setProjectDraft(event.target.value)}
                className="glow-input rounded-xl px-3 py-2.5 text-sm"
                placeholder="Project title"
              />
              <input
                value={projectGoalDraft}
                onChange={event => setProjectGoalDraft(event.target.value)}
                className="glow-input rounded-xl px-3 py-2.5 text-sm"
                placeholder="Outcome / goal"
              />
              <button type="button" onClick={handleAddProject} className="primary-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 xl:col-span-2">
                <Plus className="w-4 h-4" /> Add Project
              </button>
            </div>
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {projects.map(project => (
                <div key={project.id} className="glass-badge rounded-xl p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white/90">{project.title}</p>
                      <p className="text-xs text-white/58 mt-1">{project.goal}</p>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full border border-white/20 text-white/75">P{project.priority}</span>
                  </div>
                  <div className="mt-2">
                    <div className="flex items-center justify-between text-xs text-white/60 mb-1">
                      <span>{project.owner}</span>
                      <span>{project.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-cyan-300" style={{ width: `${project.progress}%` }} />
                    </div>
                  </div>
                  <p className="text-xs text-white/58 mt-2">Next milestone: {project.nextMilestone}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold inline-flex items-center gap-2"><Activity className="w-5 h-5 text-emerald-200" /> Workstream Changelog</h3>
              <span className="kicker-text">created • changed • resolved</span>
            </div>
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {activityFeed.length > 0 ? (
                activityFeed.map(item => {
                  const tone =
                    item.type === 'resolved'
                      ? 'text-emerald-200 border-emerald-300/35 bg-emerald-500/12'
                      : item.type === 'alert'
                      ? 'text-rose-200 border-rose-300/35 bg-rose-500/12'
                      : item.type === 'agent'
                      ? 'text-cyan-200 border-cyan-300/35 bg-cyan-500/12'
                      : 'text-blue-200 border-blue-300/35 bg-blue-500/12';

                  return (
                    <div key={item.id} className="glass-badge rounded-xl p-3 flex items-start gap-3">
                      <span className={`w-8 h-8 rounded-full border inline-flex items-center justify-center ${tone}`}>
                        {item.type === 'resolved' ? <CheckCircle2 className="w-4 h-4" /> : item.type === 'alert' ? <Flame className="w-4 h-4" /> : item.type === 'agent' ? <Bot className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-white/90">{item.label}</p>
                        <p className="text-xs text-white/55 mt-1">{item.meta} • {new Date(item.at).toLocaleString()}</p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="glass-badge rounded-xl p-4 text-sm text-white/60">Activity feed will appear after tasks/messages stream in.</div>
              )}
            </div>
          </article>
        </div>

        <div className="space-y-4">
          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold inline-flex items-center gap-2"><Brain className="w-4 h-4 text-fuchsia-200" /> Mood + Productivity AI</h3>
              <button type="button" onClick={ws.syncPersonalHub} className="ghost-button rounded-lg px-2.5 py-1 text-xs inline-flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Sync</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="glass-badge rounded-xl p-3">
                <p className="text-xs text-white/60">Mood score</p>
                <p className="kpi-mono text-xl font-semibold">{personalHub?.mood.score ?? '--'}</p>
                <p className="text-xs text-white/55 mt-1">{personalHub?.mood.label ?? 'baseline'}</p>
              </div>
              <div className="glass-badge rounded-xl p-3">
                <p className="text-xs text-white/60">Productivity</p>
                <p className="kpi-mono text-xl font-semibold">{personalHub?.productivity.score ?? '--'}</p>
                <p className="text-xs text-white/55 mt-1">{personalHub?.productivity.focusMinutes ?? 0} focus min</p>
              </div>
            </div>
            <p className="text-xs text-white/60 mt-3">{personalHub?.mood.recommendedApproach || 'Run sync to calculate adaptive approach.'}</p>
            <div className="mt-3 space-y-2">
              <input
                type="range"
                min={0}
                max={100}
                value={moodCheckScore}
                onChange={event => setMoodCheckScore(Number(event.target.value))}
                className="w-full accent-cyan-300"
              />
              <div className="flex items-center justify-between text-xs text-white/55">
                <span>Manual mood check-in</span>
                <span>{moodCheckScore}</span>
              </div>
              <textarea
                value={moodCheckNote}
                onChange={event => setMoodCheckNote(event.target.value)}
                className="glow-input rounded-xl w-full min-h-[64px] px-3 py-2 text-sm"
                placeholder="Optional note about focus, stress, or blockers"
              />
              <button type="button" onClick={handleMoodCheckIn} className="primary-button btn-spring rounded-xl px-4 py-2 text-sm font-semibold inline-flex items-center justify-center gap-2 w-full">
                <Brain className="w-4 h-4" /> Save Mood Check-in
              </button>
            </div>
            {(personalHub?.productivity.recommendations || []).length > 0 ? (
              <div className="mt-3 space-y-1.5">
                {personalHub?.productivity.recommendations.slice(0, 3).map((item, idx) => (
                  <div key={`${item}-${idx}`} className="glass-badge rounded-lg px-2.5 py-2 text-xs text-white/70">{item}</div>
                ))}
              </div>
            ) : null}
          </article>

          <article className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold inline-flex items-center gap-2"><Link2 className="w-4 h-4 text-cyan-200" /> Integrations + Mac Apps</h3>
              <div className="flex gap-1.5">
                <button type="button" onClick={ws.syncPersonalHub} className="ghost-button rounded-lg px-2.5 py-1 text-xs">Sync Hub</button>
                <button type="button" onClick={ws.refreshMacApps} className="ghost-button rounded-lg px-2.5 py-1 text-xs">Refresh Apps</button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="glass-badge rounded-xl p-2.5">
                <p className="text-xs text-white/60">Connectors</p>
                <p className="kpi-mono text-lg">{personalHub?.integrationHealth.total || 0}</p>
              </div>
              <div className="glass-badge rounded-xl p-2.5">
                <p className="text-xs text-white/60">Connected</p>
                <p className="kpi-mono text-lg">{personalHub?.integrationHealth.connected || 0}</p>
              </div>
              <div className="glass-badge rounded-xl p-2.5">
                <p className="text-xs text-white/60">Healthy</p>
                <p className="kpi-mono text-lg">{personalHub?.integrationHealth.healthy || 0}</p>
              </div>
            </div>

            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {(personalHub?.connectors || []).map(connector => {
                const template = connectorTemplateMap.get(connector.type);
                return (
                  <div key={connector.id} className="glass-badge rounded-xl p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white/90">{connector.name}</p>
                        <p className="text-xs text-white/55">{connector.type.replaceAll('_', ' ')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => ws.toggleConnector(connector.id, !connector.enabled)}
                        className={`rounded-full border px-2 py-1 text-[11px] ${getConnectorTone(connector.status)}`}
                      >
                        {connector.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                    {template?.fields.map(field => (
                      <div key={`${connector.id}-${field.key}`} className="mt-2">
                        <p className="text-[11px] text-white/50 mb-1">{field.label}</p>
                        <input
                          type={field.type === 'password' ? 'password' : 'text'}
                          value={getConnectorValue(connector.id, field.key, connector.config[field.key] || '')}
                          onChange={event => setConnectorValue(connector.id, field.key, event.target.value)}
                          onBlur={event => commitConnectorValue(connector, field.key, event.target.value)}
                          className="glow-input rounded-lg w-full px-2.5 py-1.5 text-xs"
                          placeholder={field.placeholder || ''}
                        />
                      </div>
                    ))}
                    {connector.lastError ? <p className="text-[11px] text-rose-200 mt-1.5">{connector.lastError}</p> : null}
                  </div>
                );
              })}
            </div>

            {(personalHub?.webhookEndpoints || []).length > 0 ? (
              <div className="mt-3 space-y-1.5">
                {(personalHub?.webhookEndpoints || []).slice(0, 3).map(endpoint => (
                  <div key={endpoint.connectorId} className="glass-badge rounded-lg px-2.5 py-2">
                    <p className="text-xs text-white/85">{endpoint.name}</p>
                    <p className="text-[11px] text-white/55 break-all">{endpoint.url}</p>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-3">
              <p className="text-xs text-white/60 mb-2 inline-flex items-center gap-1"><Laptop className="w-3.5 h-3.5" /> Discovered Mac Apps ({macApps.length})</p>
              <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                {macApps.length > 0 ? (
                  macApps.slice(0, 12).map(app => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => ws.setMacAppConnected(app.id, !app.connected)}
                      className="glass-badge rounded-lg w-full px-2.5 py-2 flex items-center justify-between text-left"
                    >
                      <span>
                        <span className="text-xs font-semibold text-white/88 block">{app.name}</span>
                        <span className="text-[11px] text-white/55">{app.workflows[0] || 'Workflow suggestions pending'}</span>
                      </span>
                      {app.connected ? <Check className="w-4 h-4 text-emerald-200" /> : <Plus className="w-4 h-4 text-white/45" />}
                    </button>
                  ))
                ) : (
                  <div className="glass-badge rounded-lg p-2.5 text-xs text-white/60">No apps discovered yet. Refresh apps to sync local installations.</div>
                )}
              </div>
            </div>

            {(appRecommendations || []).length > 0 ? (
              <div className="mt-3 space-y-1.5">
                {appRecommendations.slice(0, 3).map(rec => (
                  <div key={`${rec.appName}-${rec.suggestedWorkflow}`} className="glass-badge rounded-lg px-2.5 py-2">
                    <p className="text-xs text-white/88">{rec.appName} • {rec.priority}</p>
                    <p className="text-[11px] text-white/55 mt-1">{rec.suggestedWorkflow}</p>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-3 space-y-2">
              <button type="button" onClick={() => ws.runPersonalWorkflow('notes_daily_digest')} className="ghost-button btn-spring rounded-xl px-3 py-2 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Run Apple Notes Digest</span>
                <Ellipsis className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => ws.runPersonalWorkflow('notion_daily_digest')} className="ghost-button btn-spring rounded-xl px-3 py-2 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Link2 className="w-4 h-4" /> Run Notion Digest</span>
                <Ellipsis className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => ws.runPersonalWorkflow('albert_quick_capture', quickPrompt || 'Quick launcher capture')} className="ghost-button btn-spring rounded-xl px-3 py-2 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Laptop className="w-4 h-4" /> Generate Albert Command</span>
                <Ellipsis className="w-4 h-4" />
              </button>
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Globe className="w-4 h-4 text-cyan-200" /> Public Access (Cloudflare)</h3>
            <p className="text-xs text-white/60">
              One click launches local services, starts a public tunnel, and copies the URL.
            </p>

            <div className="mt-3 space-y-2">
              <div className="glass-badge rounded-xl p-3">
                <p className="text-xs text-white/60">Status</p>
                <p className="text-sm text-white/90 mt-1">
                  {publicUrlState?.running ? 'Running' : 'Stopped'}
                  {publicUrlState?.provider ? ` • ${publicUrlState.provider}` : ''}
                </p>
                <p className="text-[11px] text-white/55 mt-1">
                  {publicUrlState?.pid ? `PID ${publicUrlState.pid}` : 'No tunnel PID'}
                </p>
              </div>

              {publicUrlState?.url ? (
                <div className="glass-badge rounded-xl p-3">
                  <p className="text-xs text-white/60 mb-1">Current URL</p>
                  <p className="text-xs text-cyan-100 break-all">{publicUrlState.url}</p>
                </div>
              ) : (
                <div className="glass-badge rounded-xl p-3 text-xs text-white/60">
                  Launch once to generate a public URL.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={publicUrlBusy} onClick={handleLaunchPublicUrl} className="primary-button btn-spring rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <Globe className="w-3.5 h-3.5" /> Launch + Copy
                </button>
                <button type="button" disabled={publicUrlBusy} onClick={handleRefreshPublicUrl} className="ghost-button btn-spring rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
                <button type="button" disabled={publicUrlBusy || !publicUrlState?.url} onClick={handleCopyPublicUrl} className="ghost-button btn-spring rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <Copy className="w-3.5 h-3.5" /> Copy URL
                </button>
                <button
                  type="button"
                  disabled={!publicUrlState?.url}
                  onClick={() => {
                    if (publicUrlState?.url) window.open(publicUrlState.url, '_blank', 'noopener,noreferrer');
                  }}
                  className="ghost-button btn-spring rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open
                </button>
              </div>

              <button type="button" disabled={publicUrlBusy || !publicUrlState?.running} onClick={handleStopPublicUrl} className="ghost-button btn-spring rounded-xl px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 w-full disabled:opacity-50">
                Stop Tunnel
              </button>
            </div>

            {publicUrlNotice ? <p className="mt-3 text-xs text-emerald-200">{publicUrlNotice}</p> : null}
            {publicUrlError ? <p className="mt-2 text-xs text-rose-200">{publicUrlError}</p> : null}
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Command className="w-4 h-4 text-cyan-200" /> Communication with ZGC</h3>
            <textarea
              value={quickPrompt}
              onChange={event => setQuickPrompt(event.target.value)}
              className="glow-input rounded-xl w-full min-h-[96px] px-3 py-2.5 text-sm"
              placeholder="Ask ZGC to plan, execute, or summarize..."
            />
            <button type="button" onClick={handleSendQuickPrompt} className="primary-button btn-spring mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2">
              <Send className="w-4 h-4" /> Send to Mission Chat
            </button>
            <div className="mt-3 space-y-2">
              <Toggle label="Chat channel" note="Desktop command stream" enabled={channels.chat} onToggle={() => toggleChannel('chat')} />
              <Toggle label="Voice channel" note="Hands-free briefings" enabled={channels.voice} onToggle={() => toggleChannel('voice')} />
              <Toggle label="Video channel" note="Face-to-face reviews" enabled={channels.video} onToggle={() => toggleChannel('video')} />
              <Toggle label="Email digest" note="Daily summary and reports" enabled={channels.email} onToggle={() => toggleChannel('email')} />
              <Toggle label="SMS alerts" note="Critical escalations" enabled={channels.sms} onToggle={() => toggleChannel('sms')} />
              <Toggle label="Telegram relay" note="Mobile command bridge" enabled={channels.telegram} onToggle={() => toggleChannel('telegram')} />
              <Toggle label="Webhook integrations" note="Trigger external automations" enabled={channels.webhook} onToggle={() => toggleChannel('webhook')} />
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Rocket className="w-4 h-4 text-blue-200" /> Quick Actions</h3>
            <div className="space-y-2">
              <input
                value={quickTask}
                onChange={event => setQuickTask(event.target.value)}
                className="glow-input rounded-xl w-full px-3 py-2.5 text-sm"
                placeholder="Create a task"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3, 4, 5].map(priority => (
                  <button
                    key={priority}
                    type="button"
                    onClick={() => setQuickPriority(priority)}
                    className={`btn-spring rounded-lg px-2 py-1.5 text-xs border ${quickPriority === priority ? 'primary-button' : 'ghost-button'}`}
                  >
                    P{priority}
                  </button>
                ))}
              </div>
              <button type="button" onClick={handleCreateTask} className="primary-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 w-full">
                <Plus className="w-4 h-4" /> Add Task
              </button>
            </div>
            <div className="space-y-2 mt-4">
              <input
                value={quickAgentName}
                onChange={event => setQuickAgentName(event.target.value)}
                className="glow-input rounded-xl w-full px-3 py-2.5 text-sm"
                placeholder="Create an agent"
              />
              <select value={quickAgentType} onChange={event => setQuickAgentType(event.target.value)} className="glow-input rounded-xl w-full px-3 py-2.5 text-sm">
                <option value="research">Research Agent</option>
                <option value="coding">Coding Agent</option>
                <option value="analysis">Analysis Agent</option>
                <option value="social">Social Agent</option>
                <option value="automation">Automation Agent</option>
              </select>
              <button type="button" onClick={handleCreateAgent} className="ghost-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 w-full">
                <Bot className="w-4 h-4" /> Create Agent
              </button>
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><CalendarCheck className="w-4 h-4 text-emerald-200" /> Schedule & Reminders</h3>
            <div className="space-y-2">
              <input
                value={reminderDraft}
                onChange={event => setReminderDraft(event.target.value)}
                className="glow-input rounded-xl w-full px-3 py-2.5 text-sm"
                placeholder="Reminder title"
              />
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={reminderTime} onChange={event => setReminderTime(event.target.value)} className="glow-input rounded-xl px-3 py-2.5 text-sm" />
                <select value={reminderChannel} onChange={event => setReminderChannel(event.target.value as ReminderChannel)} className="glow-input rounded-xl px-3 py-2.5 text-sm">
                  <option value="desktop">Desktop</option>
                  <option value="voice">Voice</option>
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                </select>
              </div>
              <button type="button" onClick={handleAddReminder} className="primary-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 w-full">
                <Bell className="w-4 h-4" /> Add Reminder
              </button>
            </div>
            <div className="space-y-2 mt-3 max-h-[220px] overflow-y-auto pr-1">
              {reminders.map(reminder => (
                <button
                  key={reminder.id}
                  type="button"
                  onClick={() => toggleReminder(reminder.id)}
                  className="glass-badge rounded-xl w-full px-3 py-2.5 flex items-center justify-between text-left"
                >
                  <span>
                    <span className={`text-sm font-medium block ${reminder.done ? 'line-through text-white/45' : 'text-white/88'}`}>{reminder.title}</span>
                    <span className="text-xs text-white/55">{reminder.time} via {reminder.channel}</span>
                  </span>
                  {reminder.done ? <Check className="w-4 h-4 text-emerald-200" /> : <Clock3 className="w-4 h-4 text-white/55" />}
                </button>
              ))}
            </div>
            {nextReminder ? <p className="text-xs text-white/60 mt-2">Next reminder: {nextReminder.title} at {nextReminder.time}</p> : null}
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Wallet className="w-4 h-4 text-yellow-200" /> Money & Productivity Ops</h3>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="glass-badge rounded-xl p-3">
                <p className="text-xs text-white/60">Total saved</p>
                <p className="kpi-mono text-xl font-semibold">${(ws.moneyStats?.totalSaved || 0).toFixed(2)}</p>
              </div>
              <div className="glass-badge rounded-xl p-3">
                <p className="text-xs text-white/60">Opportunities</p>
                <p className="kpi-mono text-xl font-semibold">{ws.moneyStats?.opportunitiesFound || 0}</p>
              </div>
            </div>
            <div className="space-y-2">
              <button type="button" onClick={ws.findMoneyOpportunities} className="ghost-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Coins className="w-4 h-4" /> Scan money opportunities</span>
                <Ellipsis className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => ws.executeMoneyWorkflow('1')} className="ghost-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Workflow className="w-4 h-4" /> Run workflow: Free API aggregator</span>
                <Ellipsis className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => ws.executeMoneyWorkflow('2')} className="ghost-button btn-spring rounded-xl px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-between w-full">
                <span className="inline-flex items-center gap-2"><Target className="w-4 h-4" /> Run workflow: Content repurposer</span>
                <Ellipsis className="w-4 h-4" />
              </button>
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Settings2 className="w-4 h-4 text-violet-200" /> Preferences & Customization</h3>
            <div className="space-y-2">
              <Toggle label="Focus mode" note="Hide low-priority noise" enabled={prefs.focusMode} onToggle={() => togglePreference('focusMode')} />
              <Toggle label="Auto refresh" note="Keep operational data current" enabled={prefs.autoRefresh} onToggle={() => togglePreference('autoRefresh')} />
              <Toggle label="Sound effects" note="Audio cues for major events" enabled={prefs.soundEffects} onToggle={() => togglePreference('soundEffects')} />
              <Toggle label="Daily digest" note="Morning summary with priorities" enabled={prefs.dailyDigest} onToggle={() => togglePreference('dailyDigest')} />
              <Toggle label="Smart routing" note="Route tasks to best-fit agent" enabled={prefs.smartRouting} onToggle={() => togglePreference('smartRouting')} />
              <Toggle label="Auto-prioritize" note="Escalate urgent and valuable work" enabled={prefs.autoPrioritize} onToggle={() => togglePreference('autoPrioritize')} />
              <Toggle label="Money alerts" note="Push opportunities and savings" enabled={prefs.moneyAlerts} onToggle={() => togglePreference('moneyAlerts')} />
              <Toggle label="Goal nudges" note="Reminder nudges for project momentum" enabled={prefs.goalNudges} onToggle={() => togglePreference('goalNudges')} />
            </div>
          </article>

          <article className="glass-card rounded-3xl p-5">
            <h3 className="text-lg font-bold inline-flex items-center gap-2 mb-3"><Radio className="w-4 h-4 text-cyan-200" /> Success Snapshot</h3>
            <div className="space-y-2 text-sm text-white/78">
              <div className="glass-badge rounded-xl p-3 flex items-center justify-between"><span className="inline-flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Messages exchanged</span><span className="kpi-mono">{ws.messages.length}</span></div>
              <div className="glass-badge rounded-xl p-3 flex items-center justify-between"><span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Active channels</span><span className="kpi-mono">{Object.values(channels).filter(Boolean).length}</span></div>
              <div className="glass-badge rounded-xl p-3 flex items-center justify-between"><span className="inline-flex items-center gap-2"><Video className="w-4 h-4" /> Running tasks</span><span className="kpi-mono">{pendingTasks.length}</span></div>
              <div className="glass-badge rounded-xl p-3 flex items-center justify-between"><span className="inline-flex items-center gap-2"><Rocket className="w-4 h-4" /> Active goals</span><span className="kpi-mono">{projects.filter(project => project.status !== 'complete').length}</span></div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
};
