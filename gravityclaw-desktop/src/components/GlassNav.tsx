import React from 'react';
import { LayoutDashboard, MessageSquare, Bot, ListTodo, Apple, Workflow, DollarSign, Puzzle, Settings } from 'lucide-react';

type TabType = 'dashboard' | 'chat' | 'agents' | 'tasks' | 'mac' | 'automations' | 'money' | 'skills' | 'cline' | 'settings';

interface GlassNavProps { activeTab: TabType; onTabChange: (tab: TabType) => void; }

const navItems = [
  { id: 'dashboard' as TabType, label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat' as TabType, label: 'Chat', icon: MessageSquare },
  { id: 'agents' as TabType, label: 'Agents', icon: Bot },
  { id: 'tasks' as TabType, label: 'Tasks', icon: ListTodo },
  { id: 'mac' as TabType, label: 'Mac', icon: Apple },
  { id: 'automations' as TabType, label: 'Auto', icon: Workflow },
  { id: 'money' as TabType, label: 'Money', icon: DollarSign },
  { id: 'skills' as TabType, label: 'Skills', icon: Puzzle },
  { id: 'cline' as TabType, label: 'Cline', icon: Bot },
  { id: 'settings' as TabType, label: 'Settings', icon: Settings },
];

export const GlassNav: React.FC<GlassNavProps> = ({ activeTab, onTabChange }) => (
  <nav className="glass-nav px-4 py-2 mx-4 rounded-xl">
    <div className="flex items-center justify-between gap-1 overflow-x-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button key={item.id} onClick={() => onTabChange(item.id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all duration-300 whitespace-nowrap btn-spring ${isActive ? 'bg-gradient-to-r from-pink-500/30 to-yellow-400/30 border border-pink-400/50 shadow-[0_0_15px_rgba(255,105,180,0.3)]' : 'hover:bg-white/10 hover:shadow-[0_0_10px_rgba(255,105,180,0.1)] border border-transparent'}`}>
            <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-pink-400' : 'text-white/60 group-hover:text-white/80'}`} />
            <span className={`text-sm font-medium transition-colors ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white/80'}`}>{item.label}</span>
          </button>
        );
      })}
    </div>
  </nav>
);
