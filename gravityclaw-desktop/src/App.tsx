import React, { useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket';
import { DashboardTab } from './components/tabs/DashboardTab';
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

type TabType = 'dashboard' | 'chat' | 'agents' | 'tasks' | 'mac' | 'automations' | 'money' | 'skills' | 'cline' | 'settings';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const ws = useWebSocket();

  const renderTab = () => {
    switch (activeTab) {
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
    <div className="min-h-screen mesh-bg text-white overflow-hidden relative">
      {/* Mesh gradients are handled by mesh-bg class in CSS */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-pink-500/10 blur-[120px] animate-pulse-glow" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-yellow-400/10 blur-[120px] animate-pulse-glow" style={{ animationDelay: '1.5s' }} />
        <div className="absolute top-[30%] left-[40%] w-[30%] h-[30%] rounded-full bg-purple-500/10 blur-[100px] animate-pulse-glow" style={{ animationDelay: '3s' }} />
      </div>
      <div className="relative z-10 flex flex-col h-screen">
        <GlassHeader connected={ws.connected} />
        <GlassNav activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 overflow-hidden p-4 pt-6 z-10 relative">
          <div className="h-full overflow-y-auto rounded-3xl pb-20">{renderTab()}</div>
        </main>
      </div>
    </div>
  );
};

export default App;
