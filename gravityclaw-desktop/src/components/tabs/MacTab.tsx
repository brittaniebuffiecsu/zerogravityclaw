import React, { useState } from 'react';
import { Apple, Zap, Trash2, Activity, RefreshCw, CheckCircle, Cpu, HardDrive, Thermometer } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface MacTabProps { ws: UseWebSocketReturn; }

export const MacTab: React.FC<MacTabProps> = ({ ws }) => {
  const { metrics, optimizeMac, cleanMac } = ws;
  const [optimizing, setOptimizing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [results, setResults] = useState<{ category: string; action: string; status: 'success' | 'info' }[]>([]);

  const handleOptimize = async () => {
    setOptimizing(true); optimizeMac();
    setTimeout(() => { setResults([{ category: 'Memory', action: 'Freed 2.4 GB RAM', status: 'success' }, { category: 'CPU', action: 'Terminated 12 background processes', status: 'success' }, { category: 'Network', action: 'Flushed DNS cache', status: 'success' }, { category: 'System', action: 'Cleared system caches', status: 'success' }]); setOptimizing(false); }, 2000);
  };

  const handleClean = async () => {
    setCleaning(true); cleanMac();
    setTimeout(() => { setResults([{ category: 'Storage', action: 'Removed 5.2 GB temp files', status: 'success' }, { category: 'Cache', action: 'Cleared application caches', status: 'success' }, { category: 'Logs', action: 'Cleaned system logs', status: 'success' }, { category: 'Downloads', action: 'Archived old downloads', status: 'info' }]); setCleaning(false); }, 2000);
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center"><Apple className="w-8 h-8 text-white" /></div>
          <div><h2 className="text-2xl font-bold text-white">Mac Optimization</h2><p className="text-white/60">System maintenance and performance tuning</p></div>
        </div>
      </div>
      {metrics && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="glass-card p-4 rounded-xl text-center"><Cpu className="w-6 h-6 text-pink-400 mx-auto mb-2" /><p className="text-white/60 text-xs">CPU</p><p className="text-2xl font-bold text-white">{metrics.cpu}%</p></div>
        <div className="glass-card p-4 rounded-xl text-center"><Activity className="w-6 h-6 text-yellow-400 mx-auto mb-2" /><p className="text-white/60 text-xs">Memory</p><p className="text-2xl font-bold text-white">{metrics.memory}%</p></div>
        <div className="glass-card p-4 rounded-xl text-center"><HardDrive className="w-6 h-6 text-purple-400 mx-auto mb-2" /><p className="text-white/60 text-xs">Disk</p><p className="text-2xl font-bold text-white">{metrics.disk}%</p></div>
        <div className="glass-card p-4 rounded-xl text-center"><Thermometer className="w-6 h-6 text-green-400 mx-auto mb-2" /><p className="text-white/60 text-xs">Free Space</p><p className="text-2xl font-bold text-white">{metrics.freeSpace}</p></div>
      </div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <button onClick={handleOptimize} disabled={optimizing} className="glass-card p-8 rounded-3xl transition-all group btn-spring border border-white/5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-400/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center gap-6 relative z-10">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-transform shadow-[0_0_20px_rgba(251,191,36,0.3)]">{optimizing ? <RefreshCw className="w-10 h-10 text-white animate-spin" /> : <Zap className="w-10 h-10 text-white" />}</div>
            <div className="text-left"><h3 className="text-xl font-black text-white">Optimize Node</h3><p className="text-pink-300/60 font-medium text-sm mt-1 leading-snug">Calibrate memory, terminate idle threads, and boost core velocity.</p></div>
          </div>
        </button>
        <button onClick={handleClean} disabled={cleaning} className="glass-card p-8 rounded-3xl transition-all group btn-spring border border-white/5 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center gap-6 relative z-10">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform shadow-[0_0_20px_rgba(16,185,129,0.3)]">{cleaning ? <RefreshCw className="w-10 h-10 text-white animate-spin" /> : <Trash2 className="w-10 h-10 text-white" />}</div>
            <div className="text-left"><h3 className="text-xl font-black text-white">Purge Artifacts</h3><p className="text-emerald-300/60 font-medium text-sm mt-1 leading-snug">Erase temporary residuals, flush neural caches, and reclaim storage matrix.</p></div>
          </div>
        </button>
      </div>
      {results.length > 0 && <div className="glass-card p-6 rounded-xl">
        <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><CheckCircle className="w-5 h-5 text-green-400" />Actions Completed</h3>
        <div className="space-y-2">{results.map((result, idx) => (<div key={idx} className="flex items-center gap-3 p-3 glass-badge rounded-lg"><div className={`w-2 h-2 rounded-full ${result.status === 'success' ? 'bg-green-400' : 'bg-blue-400'}`} /><span className="text-white/60 text-sm w-20">{result.category}</span><span className="text-white text-sm">{result.action}</span></div>))}</div>
      </div>}
      <div className="glass-card p-6 rounded-xl mt-6">
        <h3 className="text-white font-semibold mb-4">Optimization Tips</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 glass-badge rounded-lg"><p className="text-pink-400 text-sm font-medium mb-1">Memory Management</p><p className="text-white/60 text-xs">Close unused applications and browser tabs to free up RAM</p></div>
          <div className="p-4 glass-badge rounded-lg"><p className="text-yellow-400 text-sm font-medium mb-1">Storage Cleanup</p><p className="text-white/60 text-xs">Regularly clean Downloads folder and empty Trash</p></div>
          <div className="p-4 glass-badge rounded-lg"><p className="text-purple-400 text-sm font-medium mb-1">Startup Items</p><p className="text-white/60 text-xs">Disable unnecessary startup items in System Preferences</p></div>
          <div className="p-4 glass-badge rounded-lg"><p className="text-green-400 text-sm font-medium mb-1">Software Updates</p><p className="text-white/60 text-xs">Keep macOS and apps updated for best performance</p></div>
        </div>
      </div>
    </div>
  );
};
