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
      <div className="zgc-shell">
        <aside className="zgc-sidebar">
          <section className="zgc-brand-panel">
            <p className="kicker-text">AI Agent Studio</p>
            <h1 className="gradient-text">ZeroGravityClaw</h1>
            <p className="zgc-brand-copy">Adaptive command stack for planning, execution, and autonomous operations.</p>
            <div className="zgc-mini-metrics">
              <div className="zgc-mini-metric">
                <span>Agents</span>
                <strong className="kpi-mono">{activeAgents.toString().padStart(2, '0')}</strong>
              </div>
              <div className="zgc-mini-metric">
                <span>Queue</span>
                <strong className="kpi-mono">{pendingTasks.toString().padStart(2, '0')}</strong>
              </div>
              <div className="zgc-mini-metric">
                <span>Flows</span>
                <strong className="kpi-mono">{runningAutomations.toString().padStart(2, '0')}</strong>
              </div>
            </div>
          </section>
          <GlassNav activeTab={activeTab} onTabChange={setActiveTab} tabLocks={tabLocks} />
        </aside>

        <section className="zgc-workspace">
          <GlassHeader connected={ws.connected} activeTab={activeTab} activeAgents={activeAgents} pendingTasks={pendingTasks} />
          <main className="zgc-main">
            <div className="zgc-main-scroll">{renderTab()}</div>
          </main>
        </section>
      </div>
    </div>
  );
};

export default App;
