import React, { useState } from 'react';
import {
  Check,
  Heart,
  MessageCircle,
  MessageSquare,
  UserPlus,
  X,
} from 'lucide-react';
import {
  NotificationItem,
  NotificationType,
  PostItem,
  UserProfile,
} from '../types/luxen';
import { CreatorAvatar, PostVisual } from './VisualMedia';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  users: Record<string, UserProfile>;
  posts: PostItem[];
  onMarkAllRead: () => void;
  onMarkRead: (notificationId: string) => void;
  onToggleFollow: (userId: string) => void;
  onRespondFollowRequest?: (
    requesterId: string,
    notificationId: string,
    accept: boolean
  ) => void;
  onOpenPost: (postId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenMessageThread?: (threadId: string | undefined, actorId: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  users,
  posts,
  onMarkAllRead,
  onMarkRead,
  onToggleFollow,
  onRespondFollowRequest,
  onOpenPost,
  onOpenAuthor,
  onOpenMessageThread,
}) => {
  const [filter, setFilter] = useState<'all' | 'like' | 'comment' | 'follow' | 'message'>('all');

  const filtered =
    filter === 'all'
      ? notifications
      : filter === 'follow'
        ? notifications.filter((n) => n.type === 'follow' || n.type === 'follow_request')
        : notifications.filter((n) => n.type === filter);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getIcon = (type: NotificationType) => {
    if (type === 'like')
      return <Heart className="w-3.5 h-3.5 text-[#C084FC] fill-[#A855F7]" />;
    if (type === 'comment') return <MessageCircle className="w-3.5 h-3.5 text-[#38BDF8]" />;
    if (type === 'message') return <MessageSquare className="w-3.5 h-3.5 text-[#A855F7]" />;
    return <UserPlus className="w-3.5 h-3.5 text-[#7DD3FC]" />;
  };

  return (
    <div className="space-y-5 luxen-page-enter">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F1F5FF] tracking-tight">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#8B9BB8] tabular-nums">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="min-h-[40px] px-3.5 py-2 rounded-xl luxen-glass hover:border-[#38BDF8]/45 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Notification filter"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'like', label: 'Likes' },
            { id: 'comment', label: 'Comments' },
            { id: 'follow', label: 'Followers' },
            { id: 'message', label: 'Messages' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_16px_rgba(99,102,241,0.35)]'
                  : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Notifications List */}
      <div className="luxen-glass rounded-2xl divide-y divide-sky-300/10 overflow-hidden">
        {filtered.length > 0 ? (
          filtered.map((item) => {
            const actor = users[item.actorId];
            const relatedPost = item.postId
              ? posts.find((p) => p.id === item.postId)
              : undefined;
            if (!actor) return null;

            return (
              <div
                key={item.id}
                onClick={() => {
                  onMarkRead(item.id);
                  if (item.type === 'message' && onOpenMessageThread) {
                    onOpenMessageThread(item.threadId, actor.id);
                  }
                }}
                className={`p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  !item.isRead
                    ? 'bg-gradient-to-r from-[#38BDF8]/8 to-[#A855F7]/8'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAuthor(actor.id);
                    }}
                    className="relative shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-full"
                  >
                    <CreatorAvatar
                      user={actor}
                      size="md"
                      ring={!item.isRead ? 'prism' : 'none'}
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#050816] border border-sky-300/25 flex items-center justify-center">
                      {getIcon(item.type)}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[#E2E8F0] leading-snug">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAuthor(actor.id);
                        }}
                        className="font-semibold text-[#F1F5FF] hover:text-[#7DD3FC] mr-1"
                      >
                        {actor.name}
                      </button>
                      <span className="text-[#8B9BB8]">{item.message}</span>
                    </p>

                    {item.excerpt && (
                      <p className="mt-1 text-xs text-[#CBD5E1] italic line-clamp-2">
                        {item.excerpt}
                      </p>
                    )}

                    <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                      <span>{item.createdAt}</span>
                      {!item.isRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#38BDF8] font-medium">Unread</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Contextual Right Action */}
                <div className="shrink-0">
                  {item.type === 'follow_request' && onRespondFollowRequest ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRespondFollowRequest(actor.id, item.id, true);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-xs font-semibold"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRespondFollowRequest(actor.id, item.id, false);
                        }}
                        aria-label="Decline follow request"
                        className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0F1734] border border-sky-300/20 text-[#8B9BB8] hover:text-rose-300 flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : item.type === 'follow' ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(item.id);
                        onToggleFollow(actor.id);
                      }}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                        actor.isFollowing || actor.followStatus === 'pending'
                          ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/30'
                          : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.3)] hover:brightness-110'
                      }`}
                    >
                      {actor.followStatus === 'pending'
                        ? 'Requested'
                        : actor.isFollowing
                          ? 'Following'
                          : 'Follow Back'}
                    </button>
                  ) : item.type === 'message' && onOpenMessageThread ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(item.id);
                        onOpenMessageThread(item.threadId, actor.id);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F1734] border border-[#38BDF8]/30 text-xs font-semibold text-[#7DD3FC]"
                    >
                      Reply
                    </button>
                  ) : relatedPost ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(item.id);
                        onOpenPost(relatedPost.id);
                      }}
                      aria-label="Open referenced post"
                      className="w-12 h-12 rounded-xl overflow-hidden border border-sky-300/20 hover:border-[#38BDF8]/60 transition-colors"
                    >
                      <PostVisual
                        mediaType={relatedPost.mediaType}
                        imageUrl={relatedPost.imageUrl}
                        videoUrl={relatedPost.videoUrl}
                        plateId={relatedPost.plateId}
                        photoFilter={relatedPost.photoFilter}
                        alt={relatedPost.caption}
                        aspectRatio="1/1"
                        showVideoControls={false}
                      />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center">
            <p className="font-display text-xl text-[#F1F5FF]">No notifications here</p>
            <p className="mt-1 text-sm text-[#8B9BB8]">
              Likes, comments, new followers, and messages will appear in real time.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
