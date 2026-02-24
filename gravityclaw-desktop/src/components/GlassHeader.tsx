import React from 'react';
import { ArrowUpRight, RadioTower, Wifi, WifiOff } from 'lucide-react';

interface GlassHeaderProps {
  connected: boolean;
  activeTab: string;
  activeAgents: number;
  pendingTasks: number;
}

const tabLabel: Record<string, string> = {
  control: 'Control Center',
  dashboard: 'Dashboard',
  chat: 'Chat',
  agents: 'Agents',
  tasks: 'Tasks',
  mac: 'Mac',
  automations: 'Automations',
  money: 'Money',
  skills: 'Skills',
  cline: 'Cline',
  settings: 'Settings'
};

export const GlassHeader: React.FC<GlassHeaderProps> = ({ connected, activeTab, activeAgents, pendingTasks }) => (
  <header className="glass-header">
    <div className="zgc-header-main">
      <div className="zgc-header-title">
        <p className="kicker-text">Active Module</p>
        <h2>{tabLabel[activeTab] || 'Dashboard'}</h2>
        <p className="zgc-header-subtitle">Figma-inspired operator layout tuned for fast multi-agent control.</p>
      </div>

      <div className="zgc-header-stats">
        <div className="zgc-header-stat">
          <span>Fleet</span>
          <strong className="kpi-mono">{activeAgents.toString().padStart(2, '0')}</strong>
          <small>Active agents</small>
        </div>
        <div className="zgc-header-stat">
          <span>Queue</span>
          <strong className="kpi-mono">{pendingTasks.toString().padStart(2, '0')}</strong>
          <small>Pending tasks</small>
        </div>
        <button type="button" className="zgc-header-action">
          Open Mission Feed
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>
    </div>

    <div className={`zgc-connection-pill ${connected ? 'is-online' : 'is-offline'}`}>
      <RadioTower className="w-3.5 h-3.5" />
      {connected ? (
        <>
          <Wifi className="w-4 h-4" />
          <span>Connected to runtime stream</span>
        </>
      ) : (
        <>
          <WifiOff className="w-4 h-4" />
          <span>Realtime stream disconnected</span>
        </>
      )}
    </div>
  </header>
);
