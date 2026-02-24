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
    sendMessage({ type: 'chat_message', data: { message: input } });
    setInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickPrompts = [
    'Summarize current task queue risk',
    'Create a 3-step optimization plan',
    'Draft a high-priority agent instruction',
    'Find cost-saving opportunities today'
  ];

  return (
    <div className="h-full p-4 md:p-6 flex flex-col gap-4">
      <section className="glass-card rounded-3xl p-5 md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-[0_0_16px_rgba(77,131,255,0.35)]">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="kicker-text">Conversation Core</p>
              <h3 className="text-2xl font-bold gradient-text">Mission Chat</h3>
            </div>
          </div>
          <div className="glass-badge rounded-xl px-3 py-2 inline-flex items-center gap-2 text-sm text-cyan-100">
            <Command className="w-4 h-4" />
            {activeAgents} active agents listening
          </div>
        </div>
      </section>

      <section className="glass-card rounded-3xl p-4 md:p-5 flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <div className="w-16 h-16 rounded-2xl bg-blue-500/15 border border-blue-300/30 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-cyan-200" />
              </div>
              <h4 className="text-xl font-semibold">Command ZeroGravityClaw</h4>
              <p className="text-white/60 mt-2 max-w-lg">Send a directive to coordinate research, scheduling, coding, and automation workflows across your active agent fleet.</p>
            </div>
          ) : (
            messages.map(msg => (
              <article key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[86%] md:max-w-[72%] rounded-2xl p-3.5 md:p-4 border ${msg.role === 'user' ? 'bg-blue-500/18 border-blue-300/35' : 'glass-badge'}`}>
                  <div className="flex items-center gap-2 mb-2 text-[11px] uppercase tracking-wide text-white/60">
                    {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                    {msg.role === 'user' ? 'Operator' : msg.agentName || 'Agent Core'}
                  </div>
                  <p className="text-sm leading-relaxed text-white/90">{msg.content}</p>
                  <p className="text-[11px] text-white/45 mt-2">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                </div>
              </article>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex flex-wrap gap-2 mb-3">
            {quickPrompts.map(prompt => (
              <button
                key={prompt}
                type="button"
                onClick={() => setInput(prompt)}
                className="ghost-button btn-spring rounded-full px-3 py-1.5 text-xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Describe what you want the system to do..."
              className="glow-input flex-1 rounded-2xl px-4 py-3 min-h-[54px] max-h-40 resize-y"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="primary-button btn-spring rounded-2xl px-5 py-3 font-semibold disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
