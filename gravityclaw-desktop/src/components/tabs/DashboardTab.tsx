import React from 'react';
import { Bot, ListTodo, Workflow, DollarSign, Cpu, HardDrive, Wifi, TrendingUp, Zap, Clock } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface DashboardTabProps { ws: UseWebSocketReturn; }

const StatCard: React.FC<{ icon: React.ElementType; label: string; value: string | number; subtext?: string; color: string; trend?: string }> = 
({ icon: Icon, label, value, subtext, color, trend }) => (
  <div className="glass-card p-6 rounded-2xl fluid-hover">
    <div className="flex items-start justify-between">
      <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center shadow-lg border border-white/10`}><Icon className="w-6 h-6 text-white" /></div>
      {trend && <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-500/10 text-green-400 text-xs font-semibold border border-green-500/20"><TrendingUp className="w-3.5 h-3.5" />{trend}</div>}
    </div>
    <div className="mt-5">
      <p className="text-white/50 text-xs font-bold uppercase tracking-wider">{label}</p>
      <p className="text-3xl font-extrabold text-white mt-1">{value}</p>
      {subtext && <p className="text-white/40 text-xs mt-2 font-medium">{subtext}</p>}
    </div>
  </div>
);

const MetricBar: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className="space-y-2">
    <div className="flex justify-between text-sm"><span className="text-white/60">{label}</span><span className="text-white font-medium">{value}%</span></div>
    <div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${value}%` }} /></div>
  </div>
);

export const DashboardTab: React.FC<DashboardTabProps> = ({ ws }) => {
  const { agents, tasks, automations, skills, metrics, moneyStats } = ws;
  const activeAgents = agents.filter(a => a.status === 'active').length;
  const pendingTasks = tasks.filter(t => t.status === 'pending').length;
  const activeAutomations = automations.filter(a => a.enabled).length;
  const enabledSkills = skills.filter(s => s.enabled).length;

  return (
    <div className="p-6 space-y-6">
      <div className="glass-card p-8 rounded-[2rem] bg-gradient-to-r from-pink-500/5 to-purple-500/5 border border-white/10 relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-pink-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
        <div className="flex items-center gap-6 relative z-10">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shadow-[0_0_30px_rgba(255,105,180,0.4)] animate-float border border-white/20"><span className="text-4xl text-white">🪐</span></div>
          <div><h2 className="text-3xl font-black gradient-text">ZeroGravityClaw</h2><p className="text-pink-300/70 text-lg font-medium tracking-tight">Your autonomous AI core is online and optimal.</p></div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Bot} label="Active Agents" value={activeAgents} subtext={`of ${agents.length} total agents`} color="bg-gradient-to-br from-pink-500 to-pink-600" trend="+2 today" />
        <StatCard icon={ListTodo} label="Pending Tasks" value={pendingTasks} subtext={`of ${tasks.length} total tasks`} color="bg-gradient-to-br from-yellow-400 to-orange-400" />
        <StatCard icon={Workflow} label="Active Automations" value={activeAutomations} subtext={`of ${automations.length} automations`} color="bg-gradient-to-br from-purple-500 to-purple-600" />
        <StatCard icon={Bot} label="Enabled Skills" value={enabledSkills} subtext={`of ${skills.length} total skills`} color="bg-gradient-to-br from-green-500 to-emerald-500" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 rounded-xl">
          <div className="flex items-center gap-3 mb-6"><div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center"><Cpu className="w-4 h-4 text-white" /></div><h3 className="text-lg font-semibold text-white">System Metrics</h3></div>
          {metrics ? <div className="space-y-4">
            <MetricBar label="CPU Usage" value={metrics.cpu} color="bg-gradient-to-r from-pink-500 to-pink-400" />
            <MetricBar label="Memory Usage" value={metrics.memory} color="bg-gradient-to-r from-yellow-400 to-orange-400" />
            <MetricBar label="Disk Usage" value={metrics.disk} color="bg-gradient-to-r from-purple-500 to-purple-400" />
            <div className="pt-4 grid grid-cols-2 gap-4">
              <div className="glass-badge p-3 rounded-lg"><div className="flex items-center gap-2 text-white/60 text-xs mb-1"><HardDrive className="w-3 h-3" />Free Space</div><p className="text-white font-medium">{metrics.freeSpace}</p></div>
              <div className="glass-badge p-3 rounded-lg"><div className="flex items-center gap-2 text-white/60 text-xs mb-1"><Wifi className="w-3 h-3" />Network</div><p className="text-white font-medium">{metrics.network}</p></div>
            </div>
          </div> : <div className="text-center py-8 text-white/40"><p>Loading metrics...</p></div>}
        </div>
        <div className="glass-card p-6 rounded-xl">
          <div className="flex items-center gap-3 mb-6"><div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center"><DollarSign className="w-4 h-4 text-white" /></div><h3 className="text-lg font-semibold text-white">Money Maker</h3></div>
          {moneyStats ? <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="glass-badge p-4 rounded-lg text-center"><p className="text-white/60 text-xs mb-1">Total Saved</p><p className="text-2xl font-bold text-green-400">${moneyStats.totalSaved.toFixed(2)}</p></div>
              <div className="glass-badge p-4 rounded-lg text-center"><p className="text-white/60 text-xs mb-1">Opportunities</p><p className="text-2xl font-bold text-yellow-400">{moneyStats.opportunitiesFound}</p></div>
            </div>
            <div className="glass-badge p-4 rounded-lg"><div className="flex items-center gap-2 text-white/60 text-xs mb-2"><Zap className="w-3 h-3" />Free Alternatives Used</div><p className="text-xl font-semibold text-white">{moneyStats.freeAlternativesUsed}</p></div>
            <div className="glass-badge p-4 rounded-lg"><div className="flex items-center gap-2 text-white/60 text-xs mb-2"><Clock className="w-3 h-3" />Automation Hours</div><p className="text-xl font-semibold text-white">{moneyStats.automationHours.toFixed(1)}h</p></div>
          </div> : <div className="text-center py-8 text-white/40"><p>Loading money stats...</p></div>}
        </div>
      </div>
      <div className="glass-card p-6 rounded-xl">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
        <div className="space-y-3">
          {tasks.slice(0, 5).map((task) => (
            <div key={task.id} className="flex items-center gap-4 p-3 glass-badge rounded-lg">
              <div className={`w-2 h-2 rounded-full ${task.status === 'completed' ? 'bg-green-400' : task.status === 'running' ? 'bg-yellow-400' : task.status === 'failed' ? 'bg-red-400' : 'bg-white/40'}`} />
              <div className="flex-1"><p className="text-white text-sm">{task.description}</p><p className="text-white/40 text-xs">{new Date(task.createdAt).toLocaleString()}</p></div>
              <span className={`px-2 py-1 rounded text-xs ${task.status === 'completed' ? 'bg-green-500/20 text-green-400' : task.status === 'running' ? 'bg-yellow-500/20 text-yellow-400' : task.status === 'failed' ? 'bg-red-500/20 text-red-400' : 'bg-white/10 text-white/60'}`}>{task.status}</span>
            </div>
          ))}
          {tasks.length === 0 && <p className="text-white/40 text-center py-4">No recent activity</p>}
        </div>
      </div>
    </div>
  );
};
