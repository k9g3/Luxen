import React, { useState } from 'react';
import {
  Bookmark,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  UserX,
} from 'lucide-react';
import { PostItem, UserProfile } from '../types/luxen';
import { CreatorAvatar, PostVisual, VerifiedMark } from './VisualMedia';

interface PostCardProps {
  post: PostItem;
  author: UserProfile;
  isOwnPost: boolean;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onToggleFollow: (userId: string) => void;
  onOpenComments: (postId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onSharePost: (post: PostItem) => void;
  onReportPost?: (post: PostItem) => void;
  onBlockUser?: (userId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  author,
  isOwnPost,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onOpenComments,
  onOpenAuthor,
  onSharePost,
  onReportPost,
  onBlockUser,
}) => {
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleDoubleTap = () => {
    if (!post.isLiked) {
      onToggleLike(post.id);
    }
    setShowHeartBurst(true);
    window.setTimeout(() => setShowHeartBurst(false), 650);
  };

  const latestComment = post.comments[post.comments.length - 1];
  const followLabel =
    author.followStatus === 'pending'
      ? 'Requested'
      : author.isFollowing
        ? 'Following'
        : 'Follow';

  return (
    <article className="luxen-glass rounded-2xl overflow-hidden transition-all duration-200 hover:border-sky-300/25 shadow-[0_12px_36px_rgba(3,7,20,0.45)]">
      {/* Author Header */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenAuthor(author.id)}
          className="flex items-center gap-3 min-w-0 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
        >
          <CreatorAvatar user={author} size="sm" ring="prism" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#F1F5FF] group-hover:text-[#7DD3FC] transition-colors truncate">
                {author.name}
              </span>
              {author.verified && <VerifiedMark />}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#8B9BB8] truncate">
              <span className="truncate">{post.location}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{post.createdAt}</span>
            </div>
          </div>
        </button>

        {!isOwnPost && (
          <div className="relative flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFollow(author.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                author.isFollowing || author.followStatus === 'pending'
                  ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/30 hover:border-[#A855F7]/45'
                  : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_16px_rgba(99,102,241,0.35)] hover:brightness-110'
              }`}
            >
              {followLabel}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Post options"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8B9BB8] hover:text-[#F1F5FF] hover:bg-white/[0.04]"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-10 z-20 w-44 luxen-glass-elevated rounded-xl p-1.5 shadow-[0_12px_36px_rgba(5,8,22,0.85)]">
                {onReportPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onReportPost(post);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#E2E8F0] hover:bg-white/[0.06] flex items-center gap-2"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-300" />
                    <span>Report Post</span>
                  </button>
                )}
                {onBlockUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onBlockUser(author.id);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-rose-200 hover:bg-rose-500/10 flex items-center gap-2"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Block @{author.handle}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Visual Canvas */}
      <div
        onDoubleClick={handleDoubleTap}
        className="relative cursor-pointer select-none"
        title="Double-tap to like"
      >
        <PostVisual
          mediaType={post.mediaType}
          imageUrl={post.imageUrl}
          videoUrl={post.videoUrl}
          plateId={post.plateId}
          photoFilter={post.photoFilter}
          alt={post.caption}
          aspectRatio={post.aspectRatio}
        />
        {showHeartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-[#050816]/25">
            <Heart className="w-16 h-16 text-[#C084FC] fill-[#A855F7] drop-shadow-[0_0_24px_rgba(168,85,247,0.85)] animate-ping" />
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-4 pt-3 pb-4">
        <div className="flex items-center justify-between -ml-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleLike(post.id)}
              aria-label={post.isLiked ? 'Unlike post' : 'Like post'}
              className="min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 rounded-xl text-sm font-medium transition-colors hover:bg-sky-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Heart
                className={`w-5 h-5 transition-transform active:scale-125 ${
                  post.isLiked
                    ? 'text-[#C084FC] fill-[#A855F7] drop-shadow-[0_0_10px_rgba(168,85,247,0.55)]'
                    : 'text-[#CBD5E1]'
                }`}
              />
              <span
                className={`tabular-nums text-xs ${
                  post.isLiked ? 'text-[#C084FC]' : 'text-[#CBD5E1]'
                }`}
              >
                {post.likesCount.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenComments(post.id)}
              aria-label="Open comments"
              className="min-h-[44px] min-w-[44px] px-2.5 flex items-center gap-1.5 rounded-xl text-sm font-medium text-[#CBD5E1] hover:text-[#7DD3FC] hover:bg-sky-400/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <MessageCircle className="w-5 h-5" />
              <span className="tabular-nums text-xs">{post.comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onSharePost(post)}
              aria-label="Share post"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#CBD5E1] hover:text-[#7DD3FC] hover:bg-sky-400/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Share2 className="w-[18px] h-[18px]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(post.id)}
            aria-label={post.isSaved ? 'Remove bookmark' : 'Save post'}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl hover:bg-sky-400/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Bookmark
              className={`w-5 h-5 transition-colors ${
                post.isSaved
                  ? 'text-[#38BDF8] fill-[#38BDF8] drop-shadow-[0_0_8px_rgba(56,189,248,0.45)]'
                  : 'text-[#CBD5E1]'
              }`}
            />
          </button>
        </div>

        {/* Clean Unboxed Metadata Line */}
        <div className="mt-1 flex items-center gap-2 text-xs text-[#8B9BB8]">
          <span className="text-[#38BDF8] font-medium">{post.category}</span>
          <span aria-hidden="true">·</span>
          <span>@{author.handle}</span>
        </div>

        {/* Caption */}
        <p className="mt-2 text-[14.5px] leading-relaxed text-[#E2E8F0]">{post.caption}</p>

        {/* Inline Latest Comment Preview */}
        {latestComment && (
          <button
            type="button"
            onClick={() => onOpenComments(post.id)}
            className="mt-3 pt-2.5 border-t border-sky-300/10 w-full text-left text-xs text-[#8B9BB8] hover:text-[#CBD5E1] transition-colors flex items-baseline gap-1.5"
          >
            <span className="font-semibold text-[#7DD3FC] shrink-0">
              {latestComment.authorName}
            </span>
            <span className="truncate">{latestComment.text}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenComments(post.id)}
          className="mt-2 text-xs font-medium text-[#8B9BB8] hover:text-[#7DD3FC] transition-colors"
        >
          {post.comments.length > 0
            ? `View all ${post.comments.length} ${post.comments.length === 1 ? 'comment' : 'comments'}`
            : 'Add a comment'}
        </button>
      </div>
    </article>
  );
};
