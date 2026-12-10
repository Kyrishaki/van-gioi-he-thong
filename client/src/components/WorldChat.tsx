import React, { useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import { wsClient } from '../api/wsClient';
import { useGameStore } from '../store/useGameStore';

export const WorldChat: React.FC<{ compactMobile?: boolean }> = ({ compactMobile = false }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const chat = useGameStore((s) => s.worldChat);
  const online = useGameStore((s) => s.onlinePlayers);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    wsClient.send({ type: 'chat:send', text: text.trim() });
    setText('');
  };

  return (
    <div className={`fixed left-3 z-20 ${compactMobile ? 'bottom-40 w-60' : 'bottom-20 w-72'}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="sys-panel mb-1.5 inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#efe9de] cursor-pointer hover:border-[rgba(239,233,222,0.18)]"
      >
        <MessageSquare className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
        <span>Chat thế giới</span>
        <span className="font-mono-num inline-flex items-center gap-1 rounded-[4px] bg-[#262421] px-1.5 py-0.5 text-[11px] text-[#4cc38a]">
          <Users className="h-3 w-3 stroke-[1.5]" />
          <span>{Math.max(1, online.length)}</span>
        </span>
      </button>

      {open && (
        <div className="sys-panel sys-unfold rounded-[12px] p-3">
          <div className="h-36 overflow-y-auto space-y-1.5 text-xs pr-1">
            {chat.length === 0 && (
              <div className="text-[#8a847a] text-xs">Chưa có tin nhắn nào</div>
            )}
            {chat.map((m) => (
              <div key={m.id} className="leading-snug">
                <span className="font-medium text-[#d4a853]">{m.sender}: </span>
                <span className="text-[#efe9de]">{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="mt-2 flex gap-1.5">
            <input
              id="world-chat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Nhắn kênh thế giới"
              className="lg-input flex-1 rounded-[8px] px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="lg-btn-primary rounded-[8px] px-2.5 py-1.5 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
