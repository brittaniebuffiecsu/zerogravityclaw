import React, { useState } from 'react';
import { Settings, Key, Volume2, Bell, Shield, Database, Save } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';
import type { Settings as AppSettings } from '../../types';

interface SettingsTabProps { ws: UseWebSocketReturn; }

const sections = [
  { id: 'general', name: 'General Controls', icon: Settings },
  { id: 'api', name: 'Identity & Auth', icon: Key },
  { id: 'voice', name: 'Neural Voice', icon: Volume2 },
  { id: 'notifications', name: 'Intelligence Ops', icon: Bell },
  { id: 'privacy', name: 'Secure Sandbox', icon: Shield },
  { id: 'storage', name: 'Memory Matrix', icon: Database },
  { id: 'activation', name: 'Quantum Overdrive', icon: Key },
];

const voiceOptions = [
  { id: 'zerogravityclaw_1', name: 'ZGC - Soulful', description: 'Warm, soulful African American female voice' },
  { id: 'zerogravityclaw_2', name: 'ZGC - Elegant', description: 'Elegant, sophisticated African American female voice' },
];

const EMPTY_API_KEYS: AppSettings['apiKeys'] = {
  groq: '',
  telegram: '',
  openRouter: '',
  openai: '',
  anthropic: '',
  gemini: '',
  perplexity: '',
  huggingFace: '',
  moonshot: '',
  github: '',
  elevenLabs: '',
  licenseKey: '',
};

export const SettingsTab: React.FC<SettingsTabProps> = ({ ws }) => {
  const [activeSection, setActiveSection] = useState('general');
  const [saved, setSaved] = useState(false);
  
  const licenseKey = ws.settings?.apiKeys?.licenseKey || '';
  const isActivated = licenseKey.startsWith('ZERO-GOD-');

  // Local overrides only if needed, otherwise use ws.settings
  const [localLicenseKey, setLocalLicenseKey] = useState('');

  // Settings state (local for UI, sync with ws.settings if needed)
  const [maxAgents, setMaxAgents] = useState(15);
  const [maxTasks, setMaxTasks] = useState(15);
  const [selectedVoice, setSelectedVoice] = useState('zerogravityclaw_1');
  const [desktopNotifications, setDesktopNotifications] = useState(true);
  const [soundEffects, setSoundEffects] = useState(true);
  const [autoOptimize, setAutoOptimize] = useState(true);

  React.useEffect(() => {
    if (licenseKey) setLocalLicenseKey(licenseKey);
  }, [licenseKey]);

  const handleSave = () => {
    const apiKeys: AppSettings['apiKeys'] = {
      ...EMPTY_API_KEYS,
      ...ws.settings?.apiKeys,
      licenseKey: localLicenseKey || licenseKey
    };

    ws.updateSettings({
      apiKeys
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleActivate = () => {
    if (localLicenseKey.startsWith('ZERO-GOD-')) {
      handleSave();
    } else {
      alert("Invalid license key format. Use ZERO-GOD-XXXX-XXXX");
    }
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'general': return <div className="space-y-6">
        <div><label className="text-white/60 text-sm mb-2 block">Maximum Agents</label><input type="number" value={maxAgents} onChange={(e) => setMaxAgents(Number(e.target.value))} min={1} max={15} className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-pink-400/50" /><p className="text-white/40 text-xs mt-1">Maximum number of concurrent agents (1-15)</p></div>
        <div><label className="text-white/60 text-sm mb-2 block">Maximum Tasks</label><input type="number" value={maxTasks} onChange={(e) => setMaxTasks(Number(e.target.value))} min={1} max={15} className="w-full px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-pink-400/50" /><p className="text-white/40 text-xs mt-1">Maximum number of concurrent tasks (1-15)</p></div>
        <div className="flex items-center justify-between p-4 glass-badge rounded-lg"><div><p className="text-white font-medium">Auto-optimize Mac</p><p className="text-white/50 text-sm">Automatically optimize system when idle</p></div><button onClick={() => setAutoOptimize(!autoOptimize)} className={`w-12 h-6 rounded-full transition-all ${autoOptimize ? 'bg-pink-500' : 'bg-white/20'}`}><div className={`w-5 h-5 rounded-full bg-white transition-all ${autoOptimize ? 'translate-x-6' : 'translate-x-0.5'}`} /></button></div>
      </div>;
      case 'api': return <div className="space-y-6">
        {['ElevenLabs API Key', 'Groq API Key', 'Gemini API Key', 'OpenRouter API Key'].map((name) => (
          <div key={name}><label className="text-white/60 text-sm mb-2 block font-medium">{name}</label><input type="password" placeholder={`Enter your ${name}`} className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/20 glow-input transition-all" /></div>
        ))}
      </div>;
      case 'voice': return <div className="space-y-6">
        <div><label className="text-white/60 text-sm mb-2 block">Default Voice</label><div className="space-y-2">{voiceOptions.map((voice) => (
          <button key={voice.id} onClick={() => setSelectedVoice(voice.id)} className={`w-full p-4 rounded-lg border text-left transition-all ${selectedVoice === voice.id ? 'border-pink-400/50 bg-pink-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}><p className="text-white font-medium">{voice.name}</p><p className="text-white/50 text-sm">{voice.description}</p></button>
        ))}</div></div>
        <div className="flex items-center justify-between p-4 glass-badge rounded-lg"><div><p className="text-white font-medium">Sound Effects</p><p className="text-white/50 text-sm">Play sounds for agent actions</p></div><button onClick={() => setSoundEffects(!soundEffects)} className={`w-12 h-6 rounded-full transition-all ${soundEffects ? 'bg-pink-500' : 'bg-white/20'}`}><div className={`w-5 h-5 rounded-full bg-white transition-all ${soundEffects ? 'translate-x-6' : 'translate-x-0.5'}`} /></button></div>
      </div>;
      case 'notifications': return <div className="space-y-4">
        <div className="flex items-center justify-between p-4 glass-badge rounded-lg"><div><p className="text-white font-medium">Desktop Notifications</p><p className="text-white/50 text-sm">Show notifications for important events</p></div><button onClick={() => setDesktopNotifications(!desktopNotifications)} className={`w-12 h-6 rounded-full transition-all ${desktopNotifications ? 'bg-pink-500' : 'bg-white/20'}`}><div className={`w-5 h-5 rounded-full bg-white transition-all ${desktopNotifications ? 'translate-x-6' : 'translate-x-0.5'}`} /></button></div>
        {['Task Completed', 'Agent Messages', 'System Alerts', 'Money Opportunities'].map((name) => (
          <div key={name} className="flex items-center justify-between p-4 glass-badge rounded-lg"><div><p className="text-white font-medium">{name}</p><p className="text-white/50 text-sm">Notification for {name.toLowerCase()}</p></div><button className="w-12 h-6 rounded-full bg-pink-500"><div className="w-5 h-5 rounded-full bg-white translate-x-6" /></button></div>
        ))}
      </div>;
      case 'privacy': return <div className="space-y-4">
        {[{ name: 'Local Processing Only', enabled: true }, { name: 'Encrypt Conversations', enabled: true }, { name: 'Auto-delete History', enabled: false }, { name: 'Anonymous Analytics', enabled: false }].map((item) => (
          <div key={item.name} className="flex items-center justify-between p-4 glass-badge rounded-lg"><div><p className="text-white font-medium">{item.name}</p><p className="text-white/50 text-sm">{item.name} setting</p></div><button className={`w-12 h-6 rounded-full transition-all ${item.enabled ? 'bg-pink-500' : 'bg-white/20'}`}><div className={`w-5 h-5 rounded-full bg-white transition-all ${item.enabled ? 'translate-x-6' : 'translate-x-0.5'}`} /></button></div>
        ))}
      </div>;
      case 'storage': return <div className="space-y-6">
        <div className="glass-badge p-4 rounded-lg"><div className="flex items-center justify-between mb-2"><span className="text-white/60">Memory Usage</span><span className="text-white">245 MB</span></div><div className="h-2 bg-white/10 rounded-full overflow-hidden"><div className="h-full w-[25%] bg-gradient-to-r from-pink-500 to-yellow-400 rounded-full" /></div></div>
        <div className="glass-badge p-4 rounded-lg"><div className="flex items-center justify-between mb-2"><span className="text-white/60">Conversation History</span><span className="text-white">1,247 messages</span></div><button className="text-pink-400 text-sm hover:underline">Clear History</button></div>
        <div className="glass-badge p-4 rounded-lg"><div className="flex items-center justify-between mb-2"><span className="text-white/60">Cached Data</span><span className="text-white">56 MB</span></div><button className="text-pink-400 text-sm hover:underline">Clear Cache</button></div>
        <button className="w-full py-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all flex items-center justify-center gap-2">Reset All Data</button>
      </div>;
      case 'activation': return <div className="space-y-6">
        <div className="glass-card p-6 rounded-2xl bg-gradient-to-br from-pink-500/5 to-purple-500/5 border border-white/10">
          <h4 className="text-xl font-black gradient-text mb-2">Unleash Quantum Overdrive</h4>
          <p className="text-pink-300/60 text-sm mb-6 leading-relaxed font-medium">Quantum Overdrive grants unrestricted neural access, parallel agent threading, and stealth browsing protocols. Enter your primary node key below.</p>
          <div className="flex gap-3">
            <input 
              type="text" 
              value={localLicenseKey}
              onChange={(e) => setLocalLicenseKey(e.target.value)}
              placeholder="ZERO-XXXX-XXXX-XXXX" 
              className="flex-1 px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 glow-input transition-all font-mono tracking-widest" 
            />
            <button 
              onClick={handleActivate}
              className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-black shadow-[0_0_15px_rgba(255,105,180,0.3)] hover:shadow-[0_0_25px_rgba(255,105,180,0.5)] transition-all btn-spring"
            >
              ACTIVATE
            </button>
          </div>
          {isActivated && (
            <p className="text-green-400 text-xs mt-4 font-bold flex items-center gap-2 animate-pulse">
              ✓ Quantum Overdrive Neural Connection Established
            </p>
          )}
        </div>
      </div>;
      default: return null;
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-full">
      <div className="w-full md:w-72 shrink-0">
        <div className="glass-card p-3 rounded-2xl space-y-1">{sections.map((section) => (
          <button key={section.id} onClick={() => setActiveSection(section.id)} className={`w-full px-5 py-4 rounded-xl text-left transition-all flex items-center gap-4 btn-spring ${activeSection === section.id ? 'active-glow text-white' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}><section.icon className={`w-5 h-5 ${activeSection === section.id ? 'text-pink-400' : 'text-white/40'}`} />{section.name}</button>
        ))}</div>
      </div>
      <div className="flex-1">
        <div className="glass-card p-8 rounded-3xl min-h-[500px]">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-2xl font-black gradient-text">{sections.find(s => s.id === activeSection)?.name}</h3>
            <button onClick={handleSave} className={`px-6 py-2.5 rounded-2xl flex items-center gap-2 font-bold transition-all btn-spring ${saved ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-gradient-to-r from-pink-500 to-yellow-400 text-white shadow-[0_0_15px_rgba(255,105,180,0.3)]'}`}>{saved ? <><Save className="w-4 h-4" />SAVED</> : <><Save className="w-4 h-4" />SAVE CHANGES</>}</button>
          </div>
          {renderSection()}
        </div>
      </div>
    </div>
  );
};
