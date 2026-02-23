import React, { useState } from 'react';
import { Puzzle, Search, ToggleLeft, ToggleRight, Code, Wrench, Users, Cpu } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface SkillsTabProps { ws: UseWebSocketReturn; }

const categories = [
  { id: 'all', name: 'All Skills', icon: Puzzle },
  { id: 'native', name: 'Native', icon: Cpu },
  { id: 'developer', name: 'Developer', icon: Code },
  { id: 'community', name: 'Community', icon: Users },
  { id: 'system', name: 'System', icon: Wrench },
];

export const SkillsTab: React.FC<SkillsTabProps> = ({ ws }) => {
  const { skills, toggleSkill } = ws;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const filteredSkills = skills.filter(skill => {
    const matchesSearch = skill.name.toLowerCase().includes(searchTerm.toLowerCase()) || skill.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || skill.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const enabledCount = skills.filter(s => s.enabled).length;
  const getCategoryIcon = (category: string) => { switch (category) { case 'native': return <Cpu className="w-4 h-4" />; case 'developer': return <Code className="w-4 h-4" />; case 'community': return <Users className="w-4 h-4" />; case 'system': return <Wrench className="w-4 h-4" />; default: return <Puzzle className="w-4 h-4" />; } };
  const getCategoryColor = (category: string) => { switch (category) { case 'native': return 'text-pink-400 bg-pink-500/20'; case 'developer': return 'text-yellow-400 bg-yellow-500/20'; case 'community': return 'text-purple-400 bg-purple-500/20'; case 'system': return 'text-green-400 bg-green-500/20'; default: return 'text-white/60 bg-white/10'; } };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-8">
        <div><h2 className="text-3xl font-black gradient-text">Skills Registry</h2><p className="text-pink-300/60 font-bold uppercase tracking-widest text-xs mt-1">{enabledCount} OF {skills.length} MODULES OPERATIONAL</p></div>
      </div>
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1 group"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40 active-glow" /><input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Query neural skills..." className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 glow-input transition-all" /></div>
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">{categories.map((cat) => (
          <button key={cat.id} onClick={() => setSelectedCategory(cat.id)} className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all flex items-center gap-2 btn-spring ${selectedCategory === cat.id ? 'bg-gradient-to-r from-pink-500 to-yellow-400 text-white shadow-[0_0_15px_rgba(255,105,180,0.3)]' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/60'}`}><cat.icon className="w-4 h-4" />{cat.name}</button>
        ))}</div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSkills.map((skill) => (
          <div key={skill.id} className={`glass-card p-5 rounded-xl transition-all ${skill.enabled ? 'border-pink-400/30' : ''}`}>
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getCategoryColor(skill.category)}`}>{getCategoryIcon(skill.category)}</div>
              <button onClick={() => toggleSkill(skill.id)} className="text-white/60 hover:text-white transition-all">{skill.enabled ? <ToggleRight className="w-8 h-8 text-pink-400" /> : <ToggleLeft className="w-8 h-8" />}</button>
            </div>
            <h3 className="text-white font-semibold mb-1">{skill.name}</h3>
            <p className="text-white/50 text-sm mb-3">{skill.description}</p>
            <div className="flex items-center gap-2"><span className={`px-2 py-0.5 rounded text-xs ${getCategoryColor(skill.category)}`}>{skill.category}</span>{skill.version && <span className="px-2 py-0.5 rounded text-xs bg-white/10 text-white/40">v{skill.version}</span>}</div>
          </div>
        ))}
        {filteredSkills.length === 0 && <div className="col-span-full glass-card p-12 rounded-xl text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center mx-auto mb-4"><Puzzle className="w-10 h-10 text-pink-400" /></div>
          <h3 className="text-white font-semibold mb-2">No skills found</h3>
          <p className="text-white/50 text-sm">Try adjusting your search or filters</p>
        </div>}
      </div>
      <div className="glass-card p-4 rounded-xl mt-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div><p className="text-2xl font-bold text-pink-400">{skills.filter(s => s.category === 'native').length}</p><p className="text-white/50 text-xs">Native Skills</p></div>
          <div><p className="text-2xl font-bold text-yellow-400">{skills.filter(s => s.category === 'developer').length}</p><p className="text-white/50 text-xs">Developer Skills</p></div>
          <div><p className="text-2xl font-bold text-purple-400">{skills.filter(s => s.category === 'community').length}</p><p className="text-white/50 text-xs">Community Skills</p></div>
          <div><p className="text-2xl font-bold text-green-400">{skills.filter(s => s.category === 'system').length}</p><p className="text-white/50 text-xs">System Skills</p></div>
        </div>
      </div>
    </div>
  );
};
