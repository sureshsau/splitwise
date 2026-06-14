'use client';
// app/(dashboard)/dashboard/groups/[groupId]/chat/page.js
import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { setMessages, addMessage } from '@/store/slices/chatSlice';
import api from '@/lib/api';
import { sendMessage, emitTyping, getSocket } from '@/lib/socket';
import { Avatar } from '@/components/ui/Avatar';
import { formatRelativeTime } from '@/lib/utils';
import { Send, Paperclip, Smile, Reply, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ChatPage() {
  const { groupId } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const messages = useSelector((s) => s.chat.messagesByRoom[groupId] || []);
  const typingUsers = useSelector((s) => s.chat.typingUsers[groupId] || []);
  const [input, setInput] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef(null);
  const typingTimeout = useRef(null);

  // Load history
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/groups/${groupId}/chat/messages?limit=50`);
        dispatch(setMessages({ groupId, messages: data.data || [] }));
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    if (groupId) load();
  }, [groupId, dispatch]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    sendMessage(groupId, text, replyTo ? { replyToId: replyTo.id } : {});
    setInput('');
    setReplyTo(null);
    emitTyping(groupId, false);
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    emitTyping(groupId, true);
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => emitTyping(groupId, false), 2000);
  };

  const groupedMessages = messages.reduce((acc, msg) => {
    const date = new Date(msg.createdAt).toDateString();
    if (!acc[date]) acc[date] = [];
    acc[date].push(msg);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="h-[600px] flex items-center justify-center">
        <div className="flex gap-1">
          {[0,1,2].map((i) => (
            <div key={i} className="w-2 h-2 rounded-full bg-primary animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-13rem)] rounded-2xl border border-border bg-card overflow-hidden">
      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-16">
            <div className="text-5xl mb-3">💬</div>
            <p className="font-semibold text-lg">Start the conversation!</p>
            <p className="text-muted-foreground text-sm mt-1">Say hello to your group members</p>
          </div>
        )}

        {Object.entries(groupedMessages).map(([date, msgs]) => (
          <div key={date}>
            {/* Date separator */}
            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground px-3 py-1 rounded-full bg-muted border border-border">
                {new Date(date).toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric' })}
              </span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {msgs.map((msg, i) => {
              const isMine = msg.senderId === user?.id || msg.sender?.id === user?.id;
              const showAvatar = !isMine && (i === 0 || msgs[i - 1]?.senderId !== msg.senderId);

              return (
                <div key={msg.id} className={cn('flex gap-2 group mb-2', isMine ? 'flex-row-reverse' : 'flex-row')}>
                  {/* Avatar */}
                  {!isMine && (
                    <div className="w-8 flex-shrink-0 mt-auto">
                      {showAvatar && <Avatar name={msg.sender?.name} size="sm" />}
                    </div>
                  )}

                  <div className={cn('max-w-xs lg:max-w-md', isMine ? 'items-end' : 'items-start')}>
                    {/* Sender name */}
                    {!isMine && showAvatar && (
                      <p className="text-xs text-muted-foreground mb-1 ml-1">{msg.sender?.name}</p>
                    )}

                    {/* Reply preview */}
                    {msg.replyTo && (
                      <div className={cn(
                        'text-xs px-3 py-1.5 rounded-lg mb-1 border-l-2 border-primary',
                        'bg-muted text-muted-foreground max-w-full truncate'
                      )}>
                        <span className="font-medium">{msg.replyTo.sender?.name}: </span>
                        {msg.replyTo.content}
                      </div>
                    )}

                    {/* Bubble */}
                    <div className={cn(
                      'px-4 py-2.5 rounded-2xl text-sm',
                      isMine
                        ? 'gradient-brand text-white rounded-tr-sm'
                        : 'bg-muted text-foreground rounded-tl-sm border border-border'
                    )}>
                      {msg.content}
                    </div>

                    {/* Time + read */}
                    <div className={cn('flex items-center gap-1 mt-0.5', isMine ? 'flex-row-reverse' : 'flex-row')}>
                      <span className="text-xs text-muted-foreground">{formatRelativeTime(msg.createdAt)}</span>
                      {isMine && <CheckCheck className="w-3 h-3 text-primary" />}
                    </div>
                  </div>

                  {/* Reply button */}
                  <button
                    onClick={() => setReplyTo(msg)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-accent transition-all self-center"
                  >
                    <Reply className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                </div>
              );
            })}
          </div>
        ))}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex gap-1 bg-muted px-4 py-2.5 rounded-2xl rounded-tl-sm border border-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-2 h-2 rounded-full bg-muted-foreground animate-bounce"
                  style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
            <span className="text-xs text-muted-foreground">
              {typingUsers.map((u) => u.name).join(', ')} typing...
            </span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="px-4 py-2 border-t border-border bg-muted/50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            <Reply className="w-4 h-4 text-primary" />
            <span className="text-muted-foreground">Replying to <span className="font-medium text-foreground">{replyTo.sender?.name}</span>:</span>
            <span className="text-muted-foreground truncate max-w-40">{replyTo.content}</span>
          </div>
          <button onClick={() => setReplyTo(null)} className="text-muted-foreground hover:text-foreground text-lg leading-none">×</button>
        </div>
      )}

      {/* Input area */}
      <form onSubmit={handleSend} className="p-4 border-t border-border flex items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-muted rounded-2xl px-4 py-2.5 border border-border focus-within:border-primary transition-colors">
          <input
            value={input}
            onChange={handleInputChange}
            placeholder="Type a message..."
            className="flex-1 bg-transparent text-sm outline-none text-foreground placeholder:text-muted-foreground"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
          />
          <button type="button" className="text-muted-foreground hover:text-foreground transition-colors">
            <Smile className="w-5 h-5" />
          </button>
        </div>
        <button
          type="submit"
          disabled={!input.trim()}
          className="w-10 h-10 rounded-2xl gradient-brand flex items-center justify-center text-white shadow-lg shadow-primary/30 disabled:opacity-50 transition-opacity"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
