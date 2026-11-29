import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Plus,
  Search,
  Send,
  ShieldAlert,
  UserX,
  X,
} from 'lucide-react';
import { ChatMessage, MessageThread, UserProfile } from '../types/luxen';
import { canSendMessageTo, formatPresenceLabel } from '../utils/securityHelpers';
import { CreatorAvatar, VerifiedMark } from './VisualMedia';

interface MessagesViewProps {
  threads: MessageThread[];
  users: Record<string, UserProfile>;
  currentUserId: string;
  activeThreadId: string | null;
  blockedUserIds?: Set<string>;
  onSelectThread: (threadId: string | null) => void;
  onSendMessage: (threadId: string, text: string) => void;
  onStartConversation?: (userId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onBlockUser?: (userId: string) => void;
  onUnblockUser?: (userId: string) => void;
  onReportUser?: (user: UserProfile) => void;
  onReportMessage?: (message: ChatMessage, threadId: string, sender: UserProfile) => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  threads,
  users,
  currentUserId,
  activeThreadId,
  blockedUserIds,
  onSelectThread,
  onSendMessage,
  onStartConversation,
  onOpenAuthor,
  onBlockUser,
  onUnblockUser,
  onReportUser,
  onReportMessage,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [draft, setDraft] = useState('');
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activeParticipant = activeThread ? users[activeThread.participantId] : null;
  const isParticipantBlocked = activeParticipant
    ? Boolean(blockedUserIds?.has(activeParticipant.id))
    : false;
  const dmCheck = activeParticipant
    ? canSendMessageTo({ id: currentUserId }, activeParticipant, isParticipantBlocked)
    : { allowed: true };
  const isMessagesRestricted = !isParticipantBlocked && !dmCheck.allowed;
  const activePresence = activeParticipant
    ? formatPresenceLabel(activeParticipant, activeParticipant.id === currentUserId)
    : { visible: false, isOnline: false, label: '' };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length]);

  const filteredThreads = threads.filter((thread) => {
    const participant = users[thread.participantId];
    if (!participant) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return (
      participant.name.toLowerCase().includes(q) ||
      participant.handle.toLowerCase().includes(q)
    );
  });

  const availableRecipients = Object.values(users).filter(
    (u) => u.id !== currentUserId && !blockedUserIds?.has(u.id)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim() || isParticipantBlocked || isMessagesRestricted) return;
    onSendMessage(activeThread.id, draft.trim());
    setDraft('');
  };

  return (
    <div className="luxen-glass rounded-2xl overflow-hidden min-h-[540px] lg:h-[calc(100vh-72px)] flex luxen-page-enter">
      {/* Thread List Pane */}
      <div
        className={`w-full md:w-80 shrink-0 border-r border-sky-300/12 flex flex-col ${
          activeThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-sky-300/12">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-2xl font-semibold text-[#F1F5FF]">Messages</h1>
            {onStartConversation && (
              <button
                type="button"
                onClick={() => setShowNewChatPicker((v) => !v)}
                aria-label="Start new conversation"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#0F1734] border border-[#38BDF8]/30 text-[#7DD3FC] hover:border-[#A855F7]/60 flex items-center justify-center transition-colors"
              >
                {showNewChatPicker ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            )}
          </div>

          {showNewChatPicker && onStartConversation ? (
            <div className="mt-3 p-2.5 rounded-xl bg-[#050816]/90 border border-sky-300/15 space-y-1.5 max-h-48 overflow-y-auto">
              <p className="text-[11px] font-medium text-[#8B9BB8] px-1">
                Start Private Salon
              </p>
              {availableRecipients.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setShowNewChatPicker(false);
                    onStartConversation(member.id);
                  }}
                  className="w-full p-2 rounded-lg hover:bg-white/[0.05] flex items-center gap-2.5 text-left"
                >
                  <CreatorAvatar user={member} size="xs" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F1F5FF] truncate">
                      {member.name}
                    </p>
                    <p className="text-[11px] text-[#8B9BB8] truncate">@{member.handle}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 relative">
              <Search className="w-4 h-4 text-[#8B9BB8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter conversations..."
                aria-label="Filter conversations"
                className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#050816]/80 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-sky-300/8">
          {filteredThreads.map((thread) => {
            const participant = users[thread.participantId];
            if (!participant) return null;
            const lastMsg = thread.messages[thread.messages.length - 1];
            const isSelected = thread.id === activeThreadId;

            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => onSelectThread(thread.id)}
                className={`w-full min-h-[72px] p-3.5 flex items-center gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8] ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#38BDF8]/12 to-[#A855F7]/12'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                <CreatorAvatar
                  user={participant}
                  size="md"
                  ring={thread.unreadCount > 0 ? 'prism' : 'none'}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F1F5FF] truncate flex items-center gap-1">
                      {participant.name}
                      {participant.verified && <VerifiedMark />}
                    </span>
                    <span className="text-[11px] text-[#8B9BB8] shrink-0">
                      {thread.lastActive}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p
                      className={`text-xs truncate ${
                        thread.unreadCount > 0
                          ? 'text-[#F1F5FF] font-medium'
                          : 'text-[#8B9BB8]'
                      }`}
                    >
                      {lastMsg?.senderId === currentUserId ? 'You: ' : ''}
                      {lastMsg?.text || 'Start a conversation'}
                    </p>
                    {thread.unreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0">
                        {thread.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Conversation Pane */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          activeThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeThread && activeParticipant ? (
          <>
            {/* Conversation Header */}
            <div className="px-4 py-3 border-b border-sky-300/12 flex items-center justify-between gap-3 bg-[#080E23]/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectThread(null)}
                  aria-label="Back to messages"
                  className="md:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#CBD5E1] hover:text-[#7DD3FC]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuthor(activeParticipant.id)}
                  className="flex items-center gap-3 min-w-0 text-left group"
                >
                  <CreatorAvatar user={activeParticipant} size="sm" ring="prism" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F1F5FF] group-hover:text-[#7DD3FC] truncate flex items-center gap-1">
                      {activeParticipant.name}
                      {activeParticipant.verified && <VerifiedMark />}
                    </p>
                    <p className="text-xs text-[#8B9BB8] truncate">
                      {activePresence.visible ? (
                        <span className={activePresence.isOnline ? 'text-[#38BDF8] font-medium' : ''}>
                          {activePresence.label}
                        </span>
                      ) : (
                        activeParticipant.role
                      )}
                      {activeParticipant.showLocation !== false
                        ? ` · ${activeParticipant.location}`
                        : ''}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onReportUser && (
                  <button
                    type="button"
                    onClick={() => onReportUser(activeParticipant)}
                    aria-label="Report user"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8B9BB8] hover:text-rose-300 hover:bg-white/[0.04]"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                )}
                {!isParticipantBlocked && onBlockUser && (
                  <button
                    type="button"
                    onClick={() => onBlockUser(activeParticipant.id)}
                    aria-label="Block user"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8B9BB8] hover:text-rose-300 hover:bg-rose-500/10"
                  >
                    <UserX className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Messages Timeline */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#050816]/65">
              {activeThread.messages.map((msg) => {
                const isMine = msg.senderId === currentUserId;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group`}
                  >
                    <div className={`flex items-end gap-1.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div
                        className={`max-w-[82%] sm:max-w-[72%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                          isMine
                            ? 'bg-gradient-to-br from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white font-medium rounded-br-sm shadow-[0_4px_18px_rgba(99,102,241,0.3)]'
                            : 'bg-[#0F1734]/90 text-[#F1F5FF] border border-sky-300/15 rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      {!isMine && onReportMessage && (
                        <button
                          type="button"
                          onClick={() => onReportMessage(msg, activeThread.id, activeParticipant)}
                          aria-label="Report message"
                          title="Report message"
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-rose-300 hover:bg-white/[0.04] transition-opacity"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <span className="mt-1 px-1 text-[10px] text-[#64748B] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer or Privacy/Block Guard */}
            {isParticipantBlocked ? (
              <div className="p-4 border-t border-sky-300/12 bg-[#080E23]/90 flex items-center justify-between gap-3">
                <p className="text-xs text-rose-200 flex items-center gap-2">
                  <UserX className="w-4 h-4 shrink-0" />
                  <span>You blocked @{activeParticipant.handle}.</span>
                </p>
                {onUnblockUser && (
                  <button
                    type="button"
                    onClick={() => onUnblockUser(activeParticipant.id)}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#0F1734] border border-[#38BDF8]/35 text-xs font-semibold text-[#7DD3FC]"
                  >
                    Unblock
                  </button>
                )}
              </div>
            ) : isMessagesRestricted ? (
              <div className="p-4 border-t border-sky-300/12 bg-[#080E23]/90 text-center">
                <p className="text-xs text-[#8B9BB8] flex items-center justify-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#C084FC]" />
                  <span>
                    {dmCheck.reason ||
                      `@${activeParticipant.handle} has restricted incoming messages.`}
                  </span>
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="p-3 border-t border-sky-300/12 bg-[#080E23]/80 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activeParticipant.name}...`}
                  aria-label="Message input"
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white font-semibold flex items-center justify-center shadow-[0_0_16px_rgba(99,102,241,0.35)] hover:brightness-110 disabled:opacity-40 transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-2xl text-[#F1F5FF]">Private Salon</p>
            <p className="mt-1 text-sm text-[#8B9BB8] max-w-xs">
              Select a conversation to exchange notes on exhibitions, commissions, and editions.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
