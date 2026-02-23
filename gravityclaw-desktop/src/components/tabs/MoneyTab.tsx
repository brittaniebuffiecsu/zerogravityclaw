import React, { useState } from 'react';
import { DollarSign, TrendingUp, Search, Play, Gift, Zap, Clock, CheckCircle } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface MoneyTabProps { ws: UseWebSocketReturn; }

export const MoneyTab: React.FC<MoneyTabProps> = ({ ws }) => {
  const { moneyStats, findMoneyOpportunities, executeMoneyWorkflow } = ws;
  const [searching, setSearching] = useState(false);
  const [opportunities, setOpportunities] = useState<{ id: string; title: string; description: string; potential: string; difficulty: 'easy' | 'medium' | 'hard'; category: string }[]>([]);

  const workflows = [
    { id: '1', name: 'Free API Aggregator', description: 'Find and catalog free API alternatives', earnings: '$50-100/mo' },
    { id: '2', name: 'Content Repurposer', description: 'Auto-repurpose content across platforms', earnings: '$100-300/mo' },
    { id: '3', name: 'Research Assistant', description: 'Automated research and summarization', earnings: '$200-500/mo' },
    { id: '4', name: 'Code Generator', description: 'Generate boilerplate code for clients', earnings: '$300-800/mo' },
  ];

  const handleSearch = () => {
    setSearching(true); findMoneyOpportunities();
    setTimeout(() => { setOpportunities([
      { id: '1', title: 'Free Stock Photo API', description: 'Use Unsplash API instead of paid services', potential: '$29/mo saved', difficulty: 'easy', category: 'API' },
      { id: '2', title: 'Open Source Analytics', description: 'Replace Google Analytics 360 with Matomo', potential: '$150/mo saved', difficulty: 'medium', category: 'Software' },
      { id: '3', title: 'Self-hosted Email', description: 'Use Listmonk instead of Mailchimp', potential: '$99/mo saved', difficulty: 'medium', category: 'Email' },
    ]); setSearching(false); }, 2000);
  };

  const getDifficultyColor = (difficulty: string) => { switch (difficulty) { case 'easy': return 'text-green-400 bg-green-500/20'; case 'medium': return 'text-yellow-400 bg-yellow-500/20'; case 'hard': return 'text-red-400 bg-red-500/20'; default: return 'text-white/60 bg-white/10'; } };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center animate-float shadow-[0_0_20px_rgba(16,185,129,0.3)] border border-white/20"><DollarSign className="w-10 h-10 text-white" /></div>
          <div><h2 className="text-3xl font-black gradient-text">Wealth Engine</h2><p className="text-emerald-400/70 font-bold uppercase tracking-widest text-xs">Autonomous Revenue Ops</p></div>
        </div>
      </div>
      {moneyStats && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="glass-card p-5 rounded-2xl text-center fluid-hover border border-white/5"><Gift className="w-7 h-7 text-pink-400 mx-auto mb-3 animate-float" /><p className="text-white/40 text-[10px] font-black uppercase tracking-tighter">Total Saved</p><p className="text-3xl font-black text-emerald-400 mt-1">${moneyStats.totalSaved.toFixed(2)}</p></div>
        <div className="glass-card p-5 rounded-2xl text-center fluid-hover border border-white/5"><Search className="w-7 h-7 text-yellow-400 mx-auto mb-3" /><p className="text-white/40 text-[10px] font-black uppercase tracking-tighter">Opportunities</p><p className="text-3xl font-black text-yellow-400 mt-1">{moneyStats.opportunitiesFound}</p></div>
        <div className="glass-card p-5 rounded-2xl text-center fluid-hover border border-white/5"><Zap className="w-7 h-7 text-purple-400 mx-auto mb-3" /><p className="text-white/40 text-[10px] font-black uppercase tracking-tighter">Free Alternatives</p><p className="text-3xl font-black text-purple-400 mt-1">{moneyStats.freeAlternativesUsed}</p></div>
        <div className="glass-card p-5 rounded-2xl text-center fluid-hover border border-white/5"><Clock className="w-7 h-7 text-blue-400 mx-auto mb-3" /><p className="text-white/40 text-[10px] font-black uppercase tracking-tighter">Auto Hours</p><p className="text-3xl font-black text-blue-400 mt-1">{moneyStats.automationHours.toFixed(1)}h</p></div>
      </div>}
      <div className="glass-card p-8 rounded-3xl mb-8 group relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
        <div className="flex items-center justify-between mb-6 relative z-10">
          <div><h3 className="text-xl font-black text-white">Neural Wealth Scanner</h3><p className="text-pink-300/60 font-medium">Discover free alternatives to expensive subscription models</p></div>
          <button onClick={handleSearch} disabled={searching} className="px-6 py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-black shadow-[0_0_15px_rgba(255,105,180,0.3)] hover:shadow-[0_0_25px_rgba(255,105,180,0.5)] disabled:opacity-50 transition-all flex items-center gap-3 btn-spring uppercase tracking-widest text-xs">{searching ? <><TrendingUp className="w-5 h-5 animate-spin" />SCANNING...</> : <><Search className="w-5 h-5" />SCAN NETWORK</>}</button>
        </div>
        {opportunities.length > 0 && <div className="space-y-3">{opportunities.map((opp) => (
          <div key={opp.id} className="glass-badge p-4 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-4"><div className="w-10 h-10 rounded-lg bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center"><DollarSign className="w-5 h-5 text-green-400" /></div><div><p className="text-white font-medium">{opp.title}</p><p className="text-white/50 text-sm">{opp.description}</p></div></div>
            <div className="text-right"><p className="text-green-400 font-medium">{opp.potential}</p><span className={`px-2 py-0.5 rounded text-xs ${getDifficultyColor(opp.difficulty)}`}>{opp.difficulty}</span></div>
          </div>
        ))}</div>}
      </div>
      <div className="glass-card p-6 rounded-xl">
        <h3 className="text-white font-semibold mb-4">Money-Making Workflows</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{workflows.map((workflow) => (
          <div key={workflow.id} className="glass-badge p-4 rounded-lg">
            <div className="flex items-start justify-between mb-3"><div><p className="text-white font-medium">{workflow.name}</p><p className="text-white/50 text-sm">{workflow.description}</p></div><span className="px-2 py-1 rounded bg-green-500/20 text-green-400 text-xs">{workflow.earnings}</span></div>
            <button onClick={() => executeMoneyWorkflow(workflow.id)} className="w-full py-2 rounded-lg bg-gradient-to-r from-pink-500/20 to-yellow-400/20 hover:from-pink-500/30 hover:to-yellow-400/30 text-white text-sm transition-all flex items-center justify-center gap-2"><Play className="w-4 h-4" />Execute Workflow</button>
          </div>
        ))}</div>
      </div>
      <div className="glass-card p-6 rounded-xl mt-6 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-400/30">
        <div className="flex items-center gap-3 mb-3"><CheckCircle className="w-6 h-6 text-green-400" /><h3 className="text-white font-semibold">Zero Cost Philosophy</h3></div>
        <p className="text-white/60 text-sm">ZeroZeroGravityClaw always finds free alternatives to paid services. We aggregate 85+ free AI models from 15+ providers, use open-source tools, and leverage community resources to keep your costs at zero.</p>
      </div>
    </div>
  );
};
