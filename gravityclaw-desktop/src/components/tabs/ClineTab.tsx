import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Terminal, Shield, Zap } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface ClineTabProps {
  ws: Pick<UseWebSocketReturn, 'sendMessage'>;
}

interface ClineMessage {
  role: 'user' | 'agent';
  content: string;
}

export const ClineTab: React.FC<ClineTabProps> = ({ ws }) => {
  const [messages, setMessages] = useState<ClineMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || loading) return;

    const userMsg: ClineMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    // In a real implementation, we'd send a message with a specific "Cline" persona flag
    // For now, we simulate the high-performance response
    ws.sendMessage({
      type: 'chat',
      data: {
        content: input,
        persona: 'cline',
        model: 'anthropic/claude-3.5-sonnet' // Cline's preferred model
      }
    });
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header Info */}
      <div className="glass-panel p-6 rounded-3xl flex items-center justify-between border border-white/10 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/20 to-cyan-400/20 flex items-center justify-center border border-blue-400/30 shadow-[0_0_20px_rgba(59,130,246,0.2)]">
            <Bot className="w-7 h-7 text-blue-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-200 to-cyan-100">Agent Cline</h2>
            <p className="text-white/60 text-sm font-medium tracking-wide">HIGH-PERFORMANCE COGNITIVE ARCHITECTURE</p>
          </div>
        </div>
        <div className="flex gap-3 relative z-10">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-400/20 text-[10px] font-bold text-blue-400 uppercase tracking-widest">
            <Zap className="w-3 h-3" /> Sonnet 3.5
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-400/20 text-[10px] font-bold text-cyan-400 uppercase tracking-widest">
            <Shield className="w-3 h-3" /> GOD MODE
          </div>
        </div>
      </div>

      <div className="flex-1 glass-panel rounded-3xl p-6 border border-white/5 shadow-inner overflow-hidden flex flex-col relative">
        <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-[#0d0d1a] to-transparent z-10 pointer-events-none opacity-50" />
        
        {/* Messages Areas */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-6 pr-2 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-10 gap-6 opacity-40">
              <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
                <Terminal className="w-10 h-10 text-white/50" />
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">Awaiting Instructions</h3>
                <p className="text-sm max-w-xs">Initialize Agent Cline for complex coding tasks, deep system research, or autonomous execution chains.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 w-full max-w-sm mt-4">
                {['Refactor Core', 'Deep Search', 'Security Audit', 'Multi-Agent Swarm'].map(task => (
                  <button key={task} className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold hover:bg-white/10 transition-colors">
                    {task}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                <div className={`max-w-[85%] rounded-2xl p-4 ${m.role === 'user' 
                  ? 'bg-blue-600/20 border border-blue-400/30 text-blue-50 shadow-lg' 
                  : 'bg-white/5 border border-white/10 text-white/90 shadow-xl'}`}>
                  <div className="flex items-center gap-2 mb-2 text-[10px] font-bold uppercase tracking-tighter opacity-50">
                    {m.role === 'user' ? 'Human Protocol' : 'Cline Core'}
                  </div>
                  <p className="text-sm leading-relaxed">{m.content}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Area */}
        <div className="mt-6 relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/20 to-cyan-400/20 rounded-2xl blur opacity-0 group-focus-within:opacity-100 transition duration-500" />
          <div className="relative flex gap-3 bg-white/5 p-2 rounded-2xl border border-white/10 backdrop-blur-xl">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Inject command for Agent Cline..."
              className="flex-1 bg-transparent px-4 py-3 outline-none text-white placeholder:text-white/20 text-sm font-medium"
            />
            <button 
              onClick={handleSend}
              disabled={loading}
              className="bg-gradient-to-br from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 p-3 rounded-xl shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50"
            >
              <Send className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
