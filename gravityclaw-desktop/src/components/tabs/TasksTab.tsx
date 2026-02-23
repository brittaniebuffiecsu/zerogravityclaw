import React, { useState } from 'react';
import { ListTodo, Plus, X, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface TasksTabProps { ws: UseWebSocketReturn; }

export const TasksTab: React.FC<TasksTabProps> = ({ ws }) => {
  const { tasks, createTask, cancelTask } = ws;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [priority, setPriority] = useState(3);
  const [filter, setFilter] = useState<'all' | 'pending' | 'running' | 'completed' | 'failed'>('all');

  const handleCreate = () => { if (!newTaskDesc.trim()) return; createTask(newTaskDesc, priority); setNewTaskDesc(''); setPriority(3); setShowCreateModal(false); };
  const filteredTasks = filter === 'all' ? tasks : tasks.filter(t => t.status === filter);
  const getPriorityColor = (p: number) => p >= 4 ? 'text-red-400 bg-red-500/20' : p === 3 ? 'text-yellow-400 bg-yellow-500/20' : 'text-green-400 bg-green-500/20';
  const getStatusIcon = (status: string) => { switch (status) { case 'completed': return <CheckCircle className="w-4 h-4 text-green-400" />; case 'running': return <Clock className="w-4 h-4 text-yellow-400" />; case 'failed': return <AlertCircle className="w-4 h-4 text-red-400" />; default: return <Clock className="w-4 h-4 text-white/40" />; } };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div><h2 className="text-2xl font-bold text-white">Task Queue</h2><p className="text-white/60">Manage and monitor tasks ({tasks.length}/15 concurrent)</p></div>
        <button onClick={() => setShowCreateModal(true)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 transition-all flex items-center gap-2"><Plus className="w-4 h-4" />New Task</button>
      </div>
      <div className="flex gap-2 mb-6 overflow-x-auto">
        {(['all', 'pending', 'running', 'completed', 'failed'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === f ? 'bg-gradient-to-r from-pink-500 to-yellow-400 text-white' : 'bg-white/5 text-white/60 hover:bg-white/10'}`}>
            {f.charAt(0).toUpperCase() + f.slice(1)}{f !== 'all' && <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs">{tasks.filter(t => t.status === f).length}</span>}
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {filteredTasks.map((task) => (
          <div key={task.id} className="glass-card p-5 rounded-2xl flex items-center gap-5 fluid-hover border border-white/5 group relative overflow-hidden">
            <div className={`absolute inset-0 bg-gradient-to-r ${task.status === 'completed' ? 'from-green-500/5' : task.status === 'failed' ? 'from-red-500/5' : 'from-yellow-500/5'} to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none`}/><div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center relative z-10 shadow-inner">{getStatusIcon(task.status)}</div>
            <div className="flex-1">
              <p className="text-white font-medium">{task.description}</p>
              <div className="flex items-center gap-3 mt-1">
                <span className={`px-2 py-0.5 rounded text-xs ${getPriorityColor(task.priority)}`}>P{task.priority}</span>
                <span className="text-white/40 text-xs">{new Date(task.createdAt).toLocaleString()}</span>
                {task.agentId && <span className="text-pink-400 text-xs">Assigned to agent</span>}
              </div>
            </div>
            {task.status === 'pending' && <button onClick={() => cancelTask(task.id)} className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all"><X className="w-4 h-4" /></button>}
          </div>
        ))}
        {filteredTasks.length === 0 && <div className="glass-card p-12 rounded-xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center mx-auto mb-4"><ListTodo className="w-10 h-10 text-pink-400" /></div>
          <h3 className="text-white font-semibold mb-2">No tasks found</h3>
          <p className="text-white/50 text-sm">{filter === 'all' ? 'Create your first task to get started' : `No ${filter} tasks`}</p>
        </div>}
      </div>
      {showCreateModal && <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="glass-card p-6 rounded-2xl max-w-md w-full">
          <h3 className="text-xl font-bold text-white mb-4">Create New Task</h3>
          <div className="space-y-4">
            <div><label className="text-white/60 text-sm mb-2 block">Task Description</label><textarea value={newTaskDesc} onChange={(e) => setNewTaskDesc(e.target.value)} placeholder="Describe what you want the agent to do..." rows={3} className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-pink-400/50 resize-none" /></div>
            <div><label className="text-white/60 text-sm mb-2 block">Priority</label><div className="flex gap-2">{[1, 2, 3, 4, 5].map((p) => (
              <button key={p} onClick={() => setPriority(p)} className={`flex-1 py-2 rounded-lg border transition-all ${priority === p ? 'border-pink-400/50 bg-pink-500/20 text-pink-400' : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10'}`}>P{p}</button>
            ))}</div></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setShowCreateModal(false)} className="flex-1 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-all">Cancel</button>
            <button onClick={handleCreate} disabled={!newTaskDesc.trim()} className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-medium hover:opacity-90 disabled:opacity-50 transition-all">Create Task</button>
          </div>
        </div>
      </div>}
    </div>
  );
};
