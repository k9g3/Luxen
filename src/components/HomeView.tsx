import React, { useEffect, useRef, useState } from 'react';
import { Compass, RefreshCw } from 'lucide-react';
import { PostItem, StoryItem, UserProfile } from '../types/luxen';
import {
  HomeFeedSkeleton,
  PostCardSkeleton,
  StoriesStripSkeleton,
} from './FeedSkeletons';
import { PostCard } from './PostCard';
import { CreatorAvatar } from './VisualMedia';

interface HomeViewProps {
  posts: PostItem[];
  users: Record<string, UserProfile>;
  stories: StoryItem[];
  currentUserId: string;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  hasMorePosts: boolean;
  onRefreshFeed: () => void;
  onLoadMore: () => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onToggleFollow: (userId: string) => void;
  onOpenComments: (postId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onOpenStory: (storyId: string) => void;
  onSharePost: (post: PostItem) => void;
  onNavigateDiscover: () => void;
  onReportPost?: (post: PostItem) => void;
  onBlockUser?: (userId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  posts,
  users,
  stories,
  currentUserId,
  isInitialLoading,
  isRefreshing,
  isLoadingMore,
  hasMorePosts,
  onRefreshFeed,
  onLoadMore,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onOpenComments,
  onOpenAuthor,
  onOpenStory,
  onSharePost,
  onNavigateDiscover,
  onReportPost,
  onBlockUser,
}) => {
  const [feedMode, setFeedMode] = useState<'forYou' | 'following'>('forYou');
  const [isSwitchingMode, setIsSwitchingMode] = useState(false);
  const switchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    };
  }, []);

  const handleFeedModeChange = (nextMode: 'forYou' | 'following') => {
    if (nextMode === feedMode) return;
    setFeedMode(nextMode);
    setIsSwitchingMode(true);
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    switchTimerRef.current = window.setTimeout(() => {
      setIsSwitchingMode(false);
    }, 420);
  };

  const visiblePosts =
    feedMode === 'forYou'
      ? posts
      : posts.filter(
          (p) => p.authorId === currentUserId || users[p.authorId]?.isFollowing
        );

  const showFeedSkeleton = isInitialLoading || isRefreshing || isSwitchingMode;

  return (
    <div className="space-y-6 luxen-page-enter">
      {/* Stories / Studio Spotlights */}
      <section aria-label="Studio spotlights" className="pt-1">
        {isInitialLoading ? (
          <StoriesStripSkeleton />
        ) : (
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2">
            {stories.map((story) => {
              const author = users[story.authorId];
              if (!author) return null;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onOpenStory(story.id)}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[72px] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-xl p-1"
                >
                  <CreatorAvatar
                    user={author}
                    size="lg"
                    ring={story.viewed ? 'muted' : 'prism'}
                    className="transition-transform duration-200 group-hover:scale-[1.04]"
                  />
                  <span className="text-[11px] font-medium text-[#CBD5E1] group-hover:text-[#7DD3FC] truncate w-full text-center">
                    {story.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Feed Filter Switcher & Refresh Trigger */}
      <div className="flex items-center justify-between border-b border-sky-300/12 pb-3 gap-3">
        <div
          role="tablist"
          aria-label="Feed filter"
          className="inline-flex items-center gap-1 p-1 rounded-xl luxen-glass"
        >
          <button
            type="button"
            role="tab"
            aria-selected={feedMode === 'forYou'}
            onClick={() => handleFeedModeChange('forYou')}
            className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              feedMode === 'forYou'
                ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
            }`}
          >
            For You
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={feedMode === 'following'}
            onClick={() => handleFeedModeChange('following')}
            className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
              feedMode === 'following'
                ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
            }`}
          >
            Following
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-xs text-[#8B9BB8] tabular-nums">
            {visiblePosts.length} {visiblePosts.length === 1 ? 'edition' : 'editions'}
          </span>
          <button
            type="button"
            onClick={onRefreshFeed}
            disabled={showFeedSkeleton}
            aria-label="Refresh feed"
            className="min-h-[36px] px-3 py-1.5 rounded-lg luxen-glass hover:border-[#38BDF8]/40 text-xs font-medium text-[#CBD5E1] hover:text-[#7DD3FC] flex items-center gap-1.5 transition-all disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#38BDF8]' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feed Stream or Skeleton */}
      {showFeedSkeleton ? (
        <HomeFeedSkeleton count={2} />
      ) : visiblePosts.length > 0 ? (
        <div className="space-y-6">
          {visiblePosts.map((post) => {
            const author = users[post.authorId];
            if (!author) return null;
            return (
              <PostCard
                key={post.id}
                post={post}
                author={author}
                isOwnPost={post.authorId === currentUserId}
                onToggleLike={onToggleLike}
                onToggleSave={onToggleSave}
                onToggleFollow={onToggleFollow}
                onOpenComments={onOpenComments}
                onOpenAuthor={onOpenAuthor}
                onSharePost={onSharePost}
                onReportPost={onReportPost}
                onBlockUser={onBlockUser}
              />
            );
          })}

          {isLoadingMore && <PostCardSkeleton />}

          <div className="pt-2 flex justify-center">
            {hasMorePosts ? (
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                className="min-h-[44px] px-6 py-2.5 rounded-xl luxen-glass border-[#38BDF8]/30 hover:border-[#A855F7]/50 hover:shadow-[0_0_20px_rgba(56,189,248,0.2)] text-xs font-semibold text-[#7DD3FC] transition-all disabled:opacity-50 whitespace-nowrap"
              >
                {isLoadingMore ? 'Fetching editions...' : 'Load more editions'}
              </button>
            ) : (
              <p className="text-xs text-[#64748B] py-2">
                All current editions loaded
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="luxen-glass rounded-2xl p-8 text-center">
          <Compass className="w-8 h-8 text-[#38BDF8] mx-auto mb-3" />
          <h2 className="font-display text-2xl font-semibold text-[#F1F5FF]">
            Your following stream is quiet
          </h2>
          <p className="mt-2 text-sm text-[#8B9BB8] max-w-sm mx-auto">
            Follow architects, horologists, and ateliers in Discover to curate a personal edition here.
          </p>
          <button
            type="button"
            onClick={onNavigateDiscover}
            className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold shadow-[0_0_20px_rgba(99,102,241,0.35)] hover:brightness-110 transition-all"
          >
            Explore Discover
          </button>
        </div>
      )}
    </div>
  );
};
