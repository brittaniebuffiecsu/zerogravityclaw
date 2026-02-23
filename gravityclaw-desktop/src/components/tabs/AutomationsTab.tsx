import React, { useState } from 'react';
import { Workflow, Plus, Trash2, Play, Pause, Clock, Calendar, Zap } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface AutomationsTabProps { ws: UseWebSocketReturn; }

const triggerTypes = [
  { id: 'schedule', name: 'Scheduled', icon: Clock, description: 'Run at specific times' },
  { id: 'event', name: 'Event Based', icon: Zap, description: 'Trigger on system events' },
  { id: 'threshold', name: 'Threshold', icon: Calendar, description: 'Run when conditions met' },
];

const actionTypes = [
  { id: 'run_agent', name: 'Run Agent', description: 'Execute an AI agent task' },
  { id: 'send_notification', name: 'Send Notification', description: 'Send desktop notification' },
  { id: 'execute_script', name: 'Execute Script', description: 'Run a shell script' },
  { id: 'webhook', name: 'Webhook', description: 'Call external API' },
];

export const AutomationsTab: React.FC<AutomationsTabProps> = ({ ws }) => {
  const { automations, createAutomation, deleteAutomation } = ws;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAutomationName, setNewAutomationName] = useState('');
  const [selectedTrigger, setSelectedTrigger] = useState('schedule');
  const [selectedAction, setSelectedAction] = useState('run_agent');

  const handleCreate = () => { if (!newAutomationName.trim()) return; createAutomation(newAutomationName, selectedTrigger, selectedAction); setNewAutomationName(''); setShowCreateModal(false); };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-8">
        <div><h2 className="text-3xl font-black gradient-text">Neural Automations</h2><p className="text-pink-300/60 font-bold uppercase tracking-widest text-xs mt-1">Autonomous Workflow Designer</p></div>
        <button onClick={() => setShowCreateModal(true)} className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-black shadow-[0_0_15px_rgba(255,105,180,0.3)] hover:shadow-[0_0_25px_rgba(255,105,180,0.5)] transition-all flex items-center gap-2 btn-spring uppercase tracking-widest text-xs"><Plus className="w-5 h-5" />NEW ENGINE</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {automations.map((automation) => (
          <div key={automation.id} className="glass-card p-6 rounded-2xl fluid-hover border border-white/5 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-pink-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${automation.enabled ? 'bg-gradient-to-br from-green-500 to-emerald-500' : 'bg-white/10'}`}><Workflow className="w-5 h-5 text-white" /></div>
                <div><h3 className="text-white font-semibold">{automation.name}</h3><p className="text-white/50 text-xs">{automation.trigger} → {automation.action}</p></div>
              </div>
              <div className={`w-3 h-3 rounded-full ${automation.enabled ? 'bg-green-400' : 'bg-white/30'}`} />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-white/40 text-xs">Last run: {automation.lastRun ? new Date(automation.lastRun).toLocaleString() : 'Never'}</div>
              <div className="flex gap-2">
                <button className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-all">{automation.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}</button>
                <button onClick={() => deleteAutomation(automation.id)} className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
        ))}
        {automations.length === 0 && <div className="col-span-full glass-card p-12 rounded-xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center mx-auto mb-4"><Workflow className="w-10 h-10 text-pink-400" /></div>
          <h3 className="text-white font-semibold mb-2">No automations yet</h3>
          <p className="text-white/50 text-sm mb-4">Create your first automation workflow</p>
          <button onClick={() => setShowCreateModal(true)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 transition-all inline-flex items-center gap-2"><Plus className="w-4 h-4" />Create Automation</button>
        </div>}
      </div>
      {showCreateModal && <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="glass-card p-6 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
          <h3 className="text-xl font-bold text-white mb-4">Create New Automation</h3>
          <div className="space-y-4">
            <div><label className="text-white/60 text-sm mb-2 block">Automation Name</label><input type="text" value={newAutomationName} onChange={(e) => setNewAutomationName(e.target.value)} placeholder="e.g., Daily Report" className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-pink-400/50" /></div>
            <div><label className="text-white/60 text-sm mb-2 block">Trigger</label><div className="space-y-2">{triggerTypes.map((trigger) => (
              <button key={trigger.id} onClick={() => setSelectedTrigger(trigger.id)} className={`w-full p-3 rounded-lg border text-left transition-all flex items-center gap-3 ${selectedTrigger === trigger.id ? 'border-pink-400/50 bg-pink-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}><trigger.icon className="w-5 h-5 text-pink-400" /><div><p className="text-white text-sm">{trigger.name}</p><p className="text-white/40 text-xs">{trigger.description}</p></div></button>
            ))}</div></div>
            <div><label className="text-white/60 text-sm mb-2 block">Action</label><div className="space-y-2">{actionTypes.map((action) => (
              <button key={action.id} onClick={() => setSelectedAction(action.id)} className={`w-full p-3 rounded-lg border text-left transition-all ${selectedAction === action.id ? 'border-yellow-400/50 bg-yellow-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}><p className="text-white text-sm">{action.name}</p><p className="text-white/40 text-xs">{action.description}</p></button>
            ))}</div></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowCreateModal(false)} className="flex-1 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-all">Cancel</button>
            <button onClick={handleCreate} disabled={!newAutomationName.trim()} className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 disabled:opacity-50 transition-all">Create</button>
          </div>
        </div>
      </div>}
    </div>
  );
};
