import React from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  HardDrive,
  Rocket,
  TrendingUp,
  Wifi,
  Zap
} from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface DashboardTabProps {
  ws: UseWebSocketReturn;
}

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  tone: 'primary' | 'cyan' | 'amber' | 'emerald';
  subtext: string;
}

const toneClass: Record<StatCardProps['tone'], string> = {
  primary: 'from-blue-500/25 to-indigo-500/15 border-blue-300/30 text-blue-100',
  cyan: 'from-cyan-500/20 to-sky-500/12 border-cyan-300/30 text-cyan-100',
  amber: 'from-orange-400/18 to-yellow-400/10 border-orange-300/30 text-orange-100',
  emerald: 'from-emerald-500/20 to-teal-400/10 border-emerald-300/30 text-emerald-100'
};

const StatCard: React.FC<StatCardProps> = ({ icon: Icon, label, value, tone, subtext }) => (
  <article className={`glass-card fluid-hover p-5 rounded-2xl stagger-in bg-gradient-to-br ${toneClass[tone]}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="glass-badge p-2.5 rounded-xl">
        <Icon className="w-5 h-5" />
      </div>
      <span className="kicker-text">Live</span>
    </div>
    <p className="kicker-text mt-4">{label}</p>
    <p className="kpi-mono text-3xl font-bold mt-1">{value}</p>
    <p className="text-sm text-white/60 mt-2">{subtext}</p>
  </article>
);

export const DashboardTab: React.FC<DashboardTabProps> = ({ ws }) => {
  const { agents, tasks, automations, skills, metrics, moneyStats } = ws;

  const activeAgents = agents.filter(agent => agent.status === 'active' || agent.status === 'busy').length;
  const queuedTasks = tasks.filter(task => task.status === 'pending' || task.status === 'running').length;
  const activeAutomations = automations.filter(automation => automation.enabled).length;
  const completedTasksToday = tasks.filter(task => task.status === 'completed').length;

  const recentTasks = [...tasks]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const topSkills = skills.filter(skill => skill.enabled).slice(0, 5);

  return (
    <div className="p-4 md:p-6 space-y-5 md:space-y-6">
      <section className="glass-card rounded-3xl p-6 md:p-8 overflow-hidden relative">
        <div className="absolute -top-20 right-0 w-64 h-64 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-10 w-72 h-72 rounded-full bg-cyan-400/12 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="kicker-text">Mission Control</p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold gradient-text">ZeroGravityClaw Operational Matrix</h2>
            <p className="mt-3 text-white/70 leading-relaxed">
              Autonomous agents, task execution, and system telemetry are synchronized in one control surface. Monitor throughput,
              queue health, and optimization readiness in real time.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 w-full lg:w-auto">
            <button className="primary-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold">Launch Sweep</button>
            <button className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold">Refresh Matrix</button>
            <button className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold">Sync Agents</button>
            <button className="ghost-button btn-spring rounded-xl px-4 py-3 text-sm font-semibold">Open Logs</button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Bot} label="Agent Fleet" value={activeAgents} tone="primary" subtext={`${agents.length} registered nodes`} />
        <StatCard icon={Rocket} label="Task Throughput" value={queuedTasks} tone="amber" subtext={`${completedTasksToday} completed total`} />
        <StatCard icon={Zap} label="Automation Core" value={activeAutomations} tone="cyan" subtext={`${automations.length} workflows installed`} />
        <StatCard
          icon={TrendingUp}
          label="Economic Lift"
          value={moneyStats ? `$${moneyStats.totalSaved.toFixed(0)}` : '$0'}
          tone="emerald"
          subtext={`${moneyStats?.opportunitiesFound || 0} opportunities tracked`}
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-4 md:gap-5">
        <article className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h3 className="text-xl font-bold">System Telemetry</h3>
            <span className="kicker-text">Realtime</span>
          </div>

          {metrics ? (
            <div className="space-y-4">
              {[
                { label: 'CPU Utilization', value: metrics.cpu, color: 'from-blue-500 to-cyan-400' },
                { label: 'Memory Pressure', value: metrics.memory, color: 'from-orange-400 to-yellow-300' },
                { label: 'Disk Usage', value: metrics.disk, color: 'from-violet-500 to-indigo-400' }
              ].map(metric => (
                <div key={metric.label} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/70">{metric.label}</span>
                    <span className="kpi-mono text-white">{metric.value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className={`h-full rounded-full bg-gradient-to-r ${metric.color}`} style={{ width: `${Math.min(metric.value, 100)}%` }} />
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                <div className="glass-badge rounded-xl p-3">
                  <div className="flex items-center gap-2 text-xs text-white/60 mb-1">
                    <HardDrive className="w-3.5 h-3.5" /> Free Space
                  </div>
                  <p className="font-semibold">{metrics.freeSpace}</p>
                </div>
                <div className="glass-badge rounded-xl p-3">
                  <div className="flex items-center gap-2 text-xs text-white/60 mb-1">
                    <Wifi className="w-3.5 h-3.5" /> Network
                  </div>
                  <p className="font-semibold">{metrics.network}</p>
                </div>
                <div className="glass-badge rounded-xl p-3">
                  <div className="flex items-center gap-2 text-xs text-white/60 mb-1">
                    <Cpu className="w-3.5 h-3.5" /> Uptime
                  </div>
                  <p className="font-semibold">{metrics.uptime}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-badge rounded-xl p-6 text-white/60">Telemetry handshake in progress...</div>
          )}
        </article>

        <article className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h3 className="text-xl font-bold">Enabled Skill Modules</h3>
            <span className="kicker-text">{topSkills.length} active</span>
          </div>

          <div className="space-y-2">
            {topSkills.length > 0 ? (
              topSkills.map(skill => (
                <div key={skill.id} className="glass-badge rounded-xl px-3 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">{skill.name}</p>
                    <p className="text-xs text-white/55">{skill.category} module</p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                </div>
              ))
            ) : (
              <div className="glass-badge rounded-xl p-4 text-sm text-white/60">No skill modules enabled yet.</div>
            )}
          </div>
        </article>
      </section>

      <section className="glass-card rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold">Execution Stream</h3>
          <div className="inline-flex items-center gap-2 text-xs text-white/60">
            <Activity className="w-3.5 h-3.5" />
            Last {recentTasks.length} tasks
          </div>
        </div>

        <div className="space-y-2">
          {recentTasks.length > 0 ? (
            recentTasks.map(task => (
              <div key={task.id} className="glass-badge rounded-xl p-3.5 flex items-center gap-3">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    task.status === 'completed'
                      ? 'bg-emerald-300'
                      : task.status === 'failed'
                      ? 'bg-rose-300'
                      : task.status === 'running'
                      ? 'bg-orange-300'
                      : 'bg-blue-300'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{task.description}</p>
                  <p className="text-xs text-white/55 mt-1">{new Date(task.createdAt).toLocaleString()}</p>
                </div>
                <span className="text-xs uppercase tracking-wide text-white/70">{task.status}</span>
              </div>
            ))
          ) : (
            <div className="glass-badge rounded-xl p-5 text-sm text-white/60">No activity yet. Create your first task to start the stream.</div>
          )}
        </div>
      </section>
    </div>
  );
};
