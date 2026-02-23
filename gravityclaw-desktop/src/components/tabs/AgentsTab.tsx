import React, { useState } from 'react';
import { Bot, Plus, Trash2, MessageSquare, Settings } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface AgentsTabProps { ws: UseWebSocketReturn; }

const agentTypes = [
  { id: 'research', name: 'Research Agent', icon: '🔍', description: 'Web research and data gathering' },
  { id: 'coding', name: 'Coding Agent', icon: '💻', description: 'Code writing and debugging' },
  { id: 'creative', name: 'Creative Agent', icon: '✨', description: 'Content creation and design' },
  { id: 'analysis', name: 'Analysis Agent', icon: '📊', description: 'Data analysis and insights' },
  { id: 'social', name: 'Social Gravity Well', icon: '💬', description: 'LinkedIn/Twitter engagement & posting' },
  { id: 'system', name: 'System Agent', icon: '⚙️', description: 'System operations and maintenance' },
  { id: 'career_engine', name: 'Career Engine', icon: '👔', description: 'Auto-apply to jobs & resume tuning' },
  { id: 'brain_parser', name: 'Brain Parser', icon: '🧠', description: 'Reads tabs/bookmarks for audio briefing' },
  { id: 'core_scheduler', name: 'Core Scheduler', icon: '⏰', description: 'Proactive daemon for task reminders' },
];

export const AgentsTab: React.FC<AgentsTabProps> = ({ ws }) => {
  const { agents, createAgent, deleteAgent } = ws;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAgentName, setNewAgentName] = useState('');
  const [selectedType, setSelectedType] = useState('research');
  const [systemPrompt, setSystemPrompt] = useState('');

  const handleCreate = () => {
    if (!newAgentName.trim()) return;
    createAgent(newAgentName, selectedType, systemPrompt || undefined);
    setNewAgentName(''); setSystemPrompt(''); setShowCreateModal(false);
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div><h2 className="text-2xl font-bold text-white">AI Agents</h2><p className="text-white/60">Manage your autonomous agents ({agents.length}/15)</p></div>
        <button onClick={() => setShowCreateModal(true)} disabled={agents.length >= 15} className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"><Plus className="w-4 h-4" />Create Agent</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {agents.map((agent) => (
          <div key={agent.id} className="glass-card p-5 rounded-xl hover:scale-[1.02] transition-transform duration-300">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center text-2xl">{agentTypes.find(t => t.id === agent.type)?.icon || '🤖'}</div>
                <div><h3 className="text-white font-semibold">{agent.name}</h3><p className="text-white/50 text-xs">{agentTypes.find(t => t.id === agent.type)?.name || agent.type}</p></div>
              </div>
              <div className={`w-3 h-3 rounded-full ${agent.status === 'active' ? 'bg-green-400 animate-pulse' : agent.status === 'busy' ? 'bg-yellow-400' : 'bg-white/30'}`} />
            </div>
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-sm"><span className="text-white/50">Status</span><span className={`font-medium ${agent.status === 'active' ? 'text-green-400' : agent.status === 'busy' ? 'text-yellow-400' : 'text-white/60'}`}>{agent.status}</span></div>
              <div className="flex justify-between text-sm"><span className="text-white/50">Tasks</span><span className="text-white font-medium">{agent.tasksCompleted}</span></div>
              <div className="flex justify-between text-sm"><span className="text-white/50">Uptime</span><span className="text-white font-medium">{agent.uptime}</span></div>
            </div>
            <div className="flex gap-2">
              <button className="flex-1 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-sm transition-all flex items-center justify-center gap-1"><MessageSquare className="w-4 h-4" />Chat</button>
              <button className="flex-1 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-sm transition-all flex items-center justify-center gap-1"><Settings className="w-4 h-4" />Config</button>
              <button onClick={() => deleteAgent(agent.id)} className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm transition-all"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
        {agents.length === 0 && <div className="col-span-full glass-card p-12 rounded-xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center mx-auto mb-4"><Bot className="w-10 h-10 text-pink-400" /></div>
          <h3 className="text-white font-semibold mb-2">No agents yet</h3>
          <p className="text-white/50 text-sm mb-4">Create your first AI agent to get started</p>
          <button onClick={() => setShowCreateModal(true)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 transition-all inline-flex items-center gap-2"><Plus className="w-4 h-4" />Create Agent</button>
        </div>}
      </div>
      {showCreateModal && <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="glass-card p-6 rounded-2xl max-w-md w-full">
          <h3 className="text-xl font-bold text-white mb-4">Create New Agent</h3>
          <div className="space-y-4">
            <div><label className="text-white/60 text-sm mb-2 block">Agent Name</label><input type="text" value={newAgentName} onChange={(e) => setNewAgentName(e.target.value)} placeholder="e.g., Research Bot" className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-pink-400/50" /></div>
            <div><label className="text-white/60 text-sm mb-2 block">Agent Type</label><div className="grid grid-cols-2 gap-2">{agentTypes.map((type) => (
              <button key={type.id} onClick={() => setSelectedType(type.id)} className={`p-3 rounded-lg border text-left transition-all ${selectedType === type.id ? 'border-pink-400/50 bg-pink-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}><span className="text-xl mr-2">{type.icon}</span><span className="text-white text-sm">{type.name}</span></button>
            ))}</div></div>
            <div><label className="text-white/60 text-sm mb-2 block">System Prompt (optional)</label><textarea value={systemPrompt} onChange={(e) => setSystemPrompt(e.target.value)} placeholder="Custom instructions for this agent..." rows={3} className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-pink-400/50 resize-none" /></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowCreateModal(false)} className="flex-1 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-all">Cancel</button>
            <button onClick={handleCreate} disabled={!newAgentName.trim()} className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 disabled:opacity-50 transition-all">Create</button>
          </div>
        </div>
      </div>}
    </div>
  );
};
