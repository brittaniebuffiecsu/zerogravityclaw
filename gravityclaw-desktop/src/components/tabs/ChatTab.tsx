import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface ChatTabProps { ws: UseWebSocketReturn; }

export const ChatTab: React.FC<ChatTabProps> = ({ ws }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, agents } = ws;

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage({ type: 'chat_message', data: { message: input } });
    setInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } };

  return (
    <div className="flex flex-col h-full">
      <div className="glass-header p-5 flex items-center justify-between shrink-0 border-b border-white/5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-yellow-400 flex items-center justify-center animate-float shadow-[0_0_15px_rgba(255,105,180,0.3)] border border-white/20"><Sparkles className="w-6 h-6 text-white" /></div>
          <div><h3 className="text-xl font-black gradient-text">Mission Core Chat</h3><p className="text-pink-300/60 font-bold">{agents.filter(a => a.status === 'active').length} AGENTS ONLINE</p></div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? <div className="flex flex-col items-center justify-center h-full text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-pink-500/20 to-yellow-400/20 flex items-center justify-center mb-4"><Bot className="w-10 h-10 text-pink-400" /></div>
          <h3 className="text-white font-semibold mb-2">Start a conversation</h3>
          <p className="text-white/50 text-sm max-w-md">Send a message to interact with your AI agents. They can help with research, task automation, coding, and more.</p>
        </div> : messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-gradient-to-br from-blue-500 to-blue-600' : 'bg-gradient-to-br from-pink-500 to-yellow-400'}`}>
              {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
            </div>
            <div className={`max-w-[70%] ${msg.role === 'user' ? 'text-right' : ''}`}>
              <div className={`inline-block p-3 rounded-2xl text-left ${msg.role === 'user' ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white' : 'glass-card text-white'}`}><p className="text-sm">{msg.content}</p></div>
              <p className="text-white/40 text-xs mt-1">{msg.agentName && <span className="text-pink-400">{msg.agentName} • </span>}{new Date(msg.timestamp).toLocaleTimeString()}</p>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <div className="glass-header p-5 shrink-0 border-t border-white/5">
        <div className="flex gap-4">
          <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyPress={handleKeyPress} placeholder="Command ZeroGravityClaw..." className="flex-1 px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 glow-input transition-all" />
          <button onClick={handleSend} disabled={!input.trim()} className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-yellow-400 text-white font-bold shadow-[0_0_15px_rgba(255,105,180,0.3)] hover:shadow-[0_0_25px_rgba(255,105,180,0.5)] disabled:opacity-50 transition-all flex items-center gap-2 btn-spring"><Send className="w-5 h-5" />Send</button>
        </div>
      </div>
    </div>
  );
};
