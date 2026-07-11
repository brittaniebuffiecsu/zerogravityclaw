import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Command, Send, Sparkles, User } from 'lucide-react';
import type { UseWebSocketReturn } from '../../hooks/useWebSocket';

interface ChatTabProps {
  ws: UseWebSocketReturn;
}

export const ChatTab: React.FC<ChatTabProps> = ({ ws }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, agents } = ws;

  const activeAgents = useMemo(() => agents.filter(agent => agent.status === 'active' || agent.status === 'busy').length, [agents]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage({ type: 'hermes_chat_send', data: { session_id: 'zgc-desktop', text: input } });
    setInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickPrompts = [
    'Optimize my Mac',
    'Summarize current task queue',
    'Search the web for AI news',
    'Open browser to example.com'
  ];

  return (
    <div className="h-full p-4 md:p-6 flex flex-col gap-4">
      <section className="glass-panel p-5 md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#06b6d4] to-[#0891b2] flex items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.35)]">
              <Sparkles className="w-6 h-6 text-[#020617]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#06b6d4] tracking-widest uppercase mb-1">Hermes Core</p>
              <h3 className="text-2xl font-bold text-gradient">Mission Chat</h3>
            </div>
          </div>
          <div className="glass-button px-3 py-2 text-sm text-[#06b6d4]">
            <Command className="w-4 h-4" />
            {activeAgents} active agents listening
          </div>
        </div>
      </section>

      <section className="glass-panel p-4 md:p-5 flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 animate-fade-in">
              <div className="w-16 h-16 rounded-2xl bg-[#06b6d4]/10 border border-[#06b6d4]/30 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-[#06b6d4]" />
              </div>
              <h4 className="text-xl font-semibold">Command Hermes</h4>
              <p className="text-[#94a3b8] mt-2 max-w-lg">Send a directive to coordinate research, browser automation, and local optimization via the Hermes Core.</p>
            </div>
          ) : (
            messages.map((msg, index) => (
              <article key={msg.id + index.toString()} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                <div className={`max-w-[86%] md:max-w-[72%] rounded-2xl p-4 border ${msg.role === 'user' ? 'bg-[#06b6d4]/10 border-[#06b6d4]/30' : 'bg-[#0f172a]/60 border-[rgba(255,255,255,0.08)]'}`}>
                  <div className="flex items-center gap-2 mb-2 text-[11px] uppercase tracking-wide text-[#94a3b8]">
                    {msg.role === 'user' ? <User className="w-3.5 h-3.5 text-[#06b6d4]" /> : <Bot className="w-3.5 h-3.5 text-[#06b6d4]" />}
                    {msg.role === 'user' ? 'Operator' : msg.agentName || 'Hermes'}
                  </div>
                  <p className="text-[15px] leading-relaxed text-[#f8fafc] whitespace-pre-wrap">{msg.content}</p>
                  <p className="text-[11px] text-[#64748b] mt-3">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                </div>
              </article>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="mt-4 border-t border-[rgba(255,255,255,0.08)] pt-4">
          <div className="flex flex-wrap gap-2 mb-3">
            {quickPrompts.map(prompt => (
              <button
                key={prompt}
                type="button"
                onClick={() => setInput(prompt)}
                className="glass-button text-[11px] py-1.5 px-3"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask Hermes..."
              className="glass-input w-full min-h-[56px] max-h-32 resize-none pr-12 text-[#f8fafc] placeholder-[#64748b]"
              rows={1}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className={`absolute right-2 bottom-2 p-2 rounded-xl transition-all ${
                input.trim() 
                  ? 'bg-[#06b6d4] text-black hover:bg-[#0891b2] shadow-[0_0_12px_rgba(6,182,212,0.4)]' 
                  : 'bg-[rgba(255,255,255,0.05)] text-[#64748b]'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
