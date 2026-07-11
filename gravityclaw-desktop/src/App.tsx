import React, { useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { DashboardTab } from './components/tabs/DashboardTab';
import { ControlCenterTab } from './components/tabs/ControlCenterTab';
import { ChatTab } from './components/tabs/ChatTab';
import { AgentsTab } from './components/tabs/AgentsTab';
import { TasksTab } from './components/tabs/TasksTab';
import { MacTab } from './components/tabs/MacTab';
import { AutomationsTab } from './components/tabs/AutomationsTab';
import { MoneyTab } from './components/tabs/MoneyTab';
import { SkillsTab } from './components/tabs/SkillsTab';
import { ClineTab } from './components/tabs/ClineTab';
import { SettingsTab } from './components/tabs/SettingsTab';
import { GlassHeader } from './components/GlassHeader';
import { GlassNav } from './components/GlassNav';
import './styles/glassmorphism.css';

type TabType = 'control' | 'dashboard' | 'chat' | 'agents' | 'tasks' | 'mac' | 'automations' | 'money' | 'skills' | 'cline' | 'settings';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('control');
  const ws = useWebSocket();
  const activeAgents = ws.agents.filter(agent => agent.status === 'active' || agent.status === 'busy').length;
  const pendingTasks = ws.tasks.filter(task => task.status === 'pending' || task.status === 'running').length;
  const runningAutomations = ws.automations.filter(automation => automation.enabled).length;
  const entitlements = ws.settings?.entitlements;

  const tabLocks = React.useMemo<Partial<Record<TabType, string>>>(() => {
    if (!entitlements) return {};

    const getReason = (feature: string, label: string): string | undefined => {
      if (entitlements.featureFlags?.[feature]) return undefined;
      const reason = entitlements.lockedFeatures?.find(item => item.feature === feature)?.reason || 'Upgrade required.';
      return `${label}: ${reason}`;
    };

    return {
      agents: getReason('multi_agent', 'Agents'),
      mac: getReason('desktop_automation', 'Mac Controls'),
      automations: getReason('automations', 'Automations'),
      skills: getReason('skill_control', 'Skills'),
      cline: getReason('advanced_models', 'Cline')
    };
  }, [entitlements]);

  React.useEffect(() => {
    if (tabLocks[activeTab]) {
      setActiveTab('settings');
    }
  }, [activeTab, tabLocks]);

  const renderTab = () => {
    switch (activeTab) {
      case 'control': return <ControlCenterTab ws={ws} />;
      case 'dashboard': return <DashboardTab ws={ws} />;
      case 'chat': return <ChatTab ws={ws} />;
      case 'agents': return <AgentsTab ws={ws} />;
      case 'tasks': return <TasksTab ws={ws} />;
      case 'mac': return <MacTab ws={ws} />;
      case 'automations': return <AutomationsTab ws={ws} />;
      case 'money': return <MoneyTab ws={ws} />;
      case 'skills': return <SkillsTab ws={ws} />;
      case 'cline': return <ClineTab ws={ws} />;
      case 'settings': return <SettingsTab ws={ws} />;
      default: return <DashboardTab ws={ws} />;
    }
  };

  return (
    <div className="zgc-app mesh-bg">
      <div className="zgc-shell flex h-full">
        <aside className="zgc-sidebar w-72 glass-panel m-4 flex flex-col border border-[rgba(6,182,212,0.15)] shadow-[0_0_20px_rgba(6,182,212,0.05)]">
          <section className="p-6 border-b border-[rgba(255,255,255,0.05)]">
            <p className="text-xs font-semibold text-[#06b6d4] tracking-widest uppercase mb-1">AI Agent Studio</p>
            <h1 className="text-2xl font-bold text-gradient mb-2">ZeroGravityClaw</h1>
            <p className="text-sm text-[#94a3b8] leading-relaxed mb-6">Adaptive command stack for planning, execution, and autonomous operations.</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#0f172a]/60 rounded-xl p-3 flex flex-col items-center justify-center border border-[rgba(255,255,255,0.05)]">
                <span className="text-[10px] uppercase text-[#64748b] font-semibold mb-1">Agents</span>
                <strong className="text-lg font-mono text-[#f8fafc]">{activeAgents.toString().padStart(2, '0')}</strong>
              </div>
              <div className="bg-[#0f172a]/60 rounded-xl p-3 flex flex-col items-center justify-center border border-[rgba(255,255,255,0.05)]">
                <span className="text-[10px] uppercase text-[#64748b] font-semibold mb-1">Queue</span>
                <strong className="text-lg font-mono text-[#f8fafc]">{pendingTasks.toString().padStart(2, '0')}</strong>
              </div>
              <div className="bg-[#0f172a]/60 rounded-xl p-3 flex flex-col items-center justify-center border border-[rgba(255,255,255,0.05)]">
                <span className="text-[10px] uppercase text-[#64748b] font-semibold mb-1">Flows</span>
                <strong className="text-lg font-mono text-[#f8fafc]">{runningAutomations.toString().padStart(2, '0')}</strong>
              </div>
            </div>
          </section>
          <div className="flex-1 overflow-y-auto p-4">
            <GlassNav activeTab={activeTab} onTabChange={setActiveTab} tabLocks={tabLocks} />
          </div>
        </aside>

        <section className="flex-1 flex flex-col m-4 ml-0 glass-panel border border-[rgba(255,255,255,0.05)]">
          <GlassHeader connected={ws.connected} activeTab={activeTab} activeAgents={activeAgents} pendingTasks={pendingTasks} />
          <main className="flex-1 overflow-y-auto">
            <div className="h-full">{renderTab()}</div>
          </main>
        </section>
      </div>
    </div>
  );
};

export default App;
