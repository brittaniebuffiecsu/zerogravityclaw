import React from 'react';
import {
  Apple,
  Bot,
  Code2,
  Command,
  DollarSign,
  LayoutDashboard,
  MessageSquare,
  Puzzle,
  Settings,
  Sparkles,
  Workflow,
  ListTodo
} from 'lucide-react';

type TabType = 'control' | 'dashboard' | 'chat' | 'agents' | 'tasks' | 'mac' | 'automations' | 'money' | 'skills' | 'cline' | 'settings';

interface GlassNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  tabLocks?: Partial<Record<TabType, string>>;
}

const navItems = [
  { id: 'control' as TabType, label: 'Control', icon: Command, group: 'core' },
  { id: 'dashboard' as TabType, label: 'Dashboard', icon: LayoutDashboard, group: 'core' },
  { id: 'chat' as TabType, label: 'Chat', icon: MessageSquare, group: 'core' },
  { id: 'agents' as TabType, label: 'Agents', icon: Bot, group: 'core' },
  { id: 'tasks' as TabType, label: 'Tasks', icon: ListTodo, group: 'core' },
  { id: 'mac' as TabType, label: 'Mac', icon: Apple, group: 'core' },
  { id: 'money' as TabType, label: 'Money', icon: DollarSign, group: 'core' },
  { id: 'skills' as TabType, label: 'Skills', icon: Puzzle, group: 'core' },
  { id: 'settings' as TabType, label: 'Settings', icon: Settings, group: 'core' },
  { id: 'automations' as TabType, label: 'Auto', icon: Workflow, group: 'advanced' },
  { id: 'cline' as TabType, label: 'Cline', icon: Code2, group: 'advanced' }
];

const navGroups: Array<{ id: 'core' | 'advanced'; label: string; hint: string }> = [
  { id: 'core', label: 'Core Modules', hint: 'Daily operations and orchestration' },
  { id: 'advanced', label: 'Advanced', hint: 'Model control and deeper automation' }
];

export const GlassNav: React.FC<GlassNavProps> = ({ activeTab, onTabChange, tabLocks }) => (
  <nav className="glass-nav">
    <div className="zgc-nav-head">
      <p className="kicker-text">Agent Stack</p>
      <div className="zgc-nav-chip">
        <Sparkles className="w-3.5 h-3.5" />
        Figma-style layout
      </div>
    </div>

    <div className="zgc-nav-groups">
      {navGroups.map(group => (
        <section key={group.id} className="zgc-nav-group">
          <div className="zgc-nav-group-head">
            <h3>{group.label}</h3>
            <p>{group.hint}</p>
          </div>

          <div className="zgc-nav-list">
            {navItems
              .filter(item => item.group === group.id)
              .map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const lockReason = tabLocks?.[item.id];

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    disabled={Boolean(lockReason)}
                    title={lockReason || ''}
                    className={`zgc-nav-item ${isActive ? 'is-active' : ''} ${lockReason ? 'is-locked' : ''}`}
                  >
                    <span className="zgc-nav-icon-wrap">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="zgc-nav-label">{item.label}</span>
                    {lockReason ? <span className="zgc-nav-lock">Locked</span> : null}
                  </button>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  </nav>
);
