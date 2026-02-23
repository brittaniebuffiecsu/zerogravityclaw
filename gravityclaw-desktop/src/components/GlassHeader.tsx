import React from 'react';
import { Sparkles, Wifi, WifiOff } from 'lucide-react';

interface GlassHeaderProps { connected: boolean; }

export const GlassHeader: React.FC<GlassHeaderProps> = ({ connected }) => (
  <header className="glass-header px-6 py-4 flex items-center justify-between">
    <div className="flex items-center gap-3">
      <div className="relative animate-float cursor-pointer">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-yellow-400 flex items-center justify-center shadow-[0_0_20px_rgba(255,105,180,0.4)] border border-white/20">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center border-2 border-[#0a0612] shadow-lg">
          <span className="text-[10px] font-bold">🪐</span>
        </div>
      </div>
      <div>
        <h1 className="text-2xl font-bold gradient-text tracking-tight">ZeroGravityClaw</h1>
        <p className="text-sm text-pink-300/70 font-medium">Mission Control & AI Core</p>
      </div>
    </div>
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full glass-badge ${connected ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
      {connected ? <><Wifi className="w-4 h-4 text-green-400" /><span className="text-xs text-green-400 font-medium">Connected</span></>
                 : <><WifiOff className="w-4 h-4 text-red-400" /><span className="text-xs text-red-400 font-medium">Disconnected</span></>}
    </div>
  </header>
);
