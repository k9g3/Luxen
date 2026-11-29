import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart, MessageCircle, RefreshCw, Search, X } from 'lucide-react';
import { DiscoverCategory, PostItem, UserProfile } from '../types/luxen';
import { computePostEngagementScore } from '../utils/engagement';
import { DiscoverCreatorsSkeleton, DiscoverGridSkeleton } from './FeedSkeletons';
import { CreatorAvatar, PostVisual, VerifiedMark } from './VisualMedia';

interface DiscoverViewProps {
  posts: PostItem[];
  users: Record<string, UserProfile>;
  currentUserId: string;
  initialCategory?: DiscoverCategory;
  initialSearchQuery?: string;
  initialSort?: 'recent' | 'top';
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  hasMorePosts: boolean;
  onRefreshFeed: () => void;
  onLoadMore: () => void;
  onSelectPost: (postId: string) => void;
  onToggleFollow: (userId: string) => void;
  onOpenAuthor: (userId: string) => void;
}

const CATEGORIES: DiscoverCategory[] = [
  'All',
  'Architecture',
  'Horology',
  'Atelier',
  'Gastronomy',
  'Automotive',
];

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  posts,
  users,
  currentUserId,
  initialCategory = 'All',
  initialSearchQuery = '',
  initialSort = 'recent',
  isInitialLoading,
  isRefreshing,
  isLoadingMore,
  hasMorePosts,
  onRefreshFeed,
  onLoadMore,
  onSelectPost,
  onToggleFollow,
  onOpenAuthor,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedCategory, setSelectedCategory] = useState<DiscoverCategory>(initialCategory);
  const [sortMode, setSortMode] = useState<'recent' | 'top'>(initialSort);
  const [isFiltering, setIsFiltering] = useState(false);
  const filterTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (filterTimerRef.current) window.clearTimeout(filterTimerRef.current);
    };
  }, []);

  const handleCategoryChange = (category: DiscoverCategory) => {
    if (category === selectedCategory) return;
    setSelectedCategory(category);
    setIsFiltering(true);
    if (filterTimerRef.current) window.clearTimeout(filterTimerRef.current);
    filterTimerRef.current = window.setTimeout(() => {
      setIsFiltering(false);
    }, 380);
  };

  const creators = useMemo(
    () => Object.values(users).filter((u) => u.id !== currentUserId),
    [users, currentUserId]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCreators = useMemo(() => {
    if (!normalizedQuery) return creators;
    return creators.filter(
      (u) =>
        u.name.toLowerCase().includes(normalizedQuery) ||
        u.handle.toLowerCase().includes(normalizedQuery) ||
        u.role.toLowerCase().includes(normalizedQuery) ||
        u.location.toLowerCase().includes(normalizedQuery)
    );
  }, [creators, normalizedQuery]);

  const filteredPosts = useMemo(() => {
    const matched = posts.filter((post) => {
      const matchesCategory =
        selectedCategory === 'All' || post.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      const author = users[post.authorId];
      return (
        post.caption.toLowerCase().includes(normalizedQuery) ||
        post.location.toLowerCase().includes(normalizedQuery) ||
        post.category.toLowerCase().includes(normalizedQuery) ||
        (author?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
        (author?.handle.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });

    if (sortMode === 'top') {
      return [...matched].sort(
        (a, b) => computePostEngagementScore(b) - computePostEngagementScore(a)
      );
    }
    return matched;
  }, [posts, selectedCategory, normalizedQuery, users, sortMode]);

  const showGridSkeleton = isInitialLoading || isRefreshing || isFiltering;

  return (
    <div className="space-y-6 luxen-page-enter">
      {/* Header & Refresh */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F1F5FF] tracking-tight">
            Discover
          </h1>
          <p className="mt-1 text-sm text-[#8B9BB8]">
            Curated photography, ateliers, and design houses across the society.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshFeed}
          disabled={showGridSkeleton}
          aria-label="Refresh Discover gallery"
          className="min-h-[40px] px-3.5 py-2 rounded-xl luxen-glass hover:border-[#38BDF8]/40 text-xs font-medium text-[#CBD5E1] hover:text-[#7DD3FC] flex items-center gap-1.5 transition-all disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#38BDF8]' : ''}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Glass Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#8B9BB8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search creators, cities, or editions..."
          aria-label="Search Discover"
          className="w-full min-h-[46px] pl-11 pr-10 rounded-xl bg-[#0B1126]/80 backdrop-blur-md border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8] focus:shadow-[0_0_16px_rgba(56,189,248,0.16)] transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Category filter"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleCategoryChange(category)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                active
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_16px_rgba(99,102,241,0.35)]'
                  : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF] hover:border-[#38BDF8]/35'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Featured Curators Strip */}
      <section aria-label="Featured creators">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[#F1F5FF]">Featured Curators</h2>
          {!isInitialLoading && !isRefreshing && (
            <span className="text-xs text-[#8B9BB8] tabular-nums">
              {filteredCreators.length} profiles
            </span>
          )}
        </div>

        {isInitialLoading || isRefreshing ? (
          <DiscoverCreatorsSkeleton />
        ) : filteredCreators.length > 0 ? (
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {filteredCreators.map((creator) => (
              <div
                key={creator.id}
                className="w-48 shrink-0 luxen-glass rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-[#38BDF8]/30 transition-all"
              >
                <button
                  type="button"
                  onClick={() => onOpenAuthor(creator.id)}
                  className="text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
                >
                  <CreatorAvatar user={creator} size="md" ring="prism" />
                  <div className="mt-3 flex items-center gap-1">
                    <p className="text-sm font-semibold text-[#F1F5FF] group-hover:text-[#7DD3FC] truncate">
                      {creator.name}
                    </p>
                    {creator.verified && <VerifiedMark />}
                  </div>
                  <p className="text-xs text-[#8B9BB8] truncate mt-0.5">{creator.role}</p>
                  <p className="text-[11px] text-[#64748B] truncate mt-0.5">{creator.location}</p>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFollow(creator.id)}
                  className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    creator.isFollowing || creator.followStatus === 'pending'
                      ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/30 hover:border-[#A855F7]/45'
                      : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.3)] hover:brightness-110'
                  }`}
                >
                  {creator.followStatus === 'pending'
                    ? 'Requested'
                    : creator.isFollowing
                      ? 'Following'
                      : 'Follow'}
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Visual Gallery Grid */}
      <section aria-label="Curated gallery">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-[#F1F5FF]">Visual Editions</h2>
            {!showGridSkeleton && (
              <span className="text-xs text-[#8B9BB8] tabular-nums">
                {filteredPosts.length} {filteredPosts.length === 1 ? 'work' : 'works'}
              </span>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Sort editions"
            className="inline-flex items-center gap-1 p-1 rounded-xl luxen-glass"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sortMode === 'recent'}
              onClick={() => setSortMode('recent')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                sortMode === 'recent'
                  ? 'bg-[#121B3A] text-[#7DD3FC] border border-[#38BDF8]/30'
                  : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
              }`}
            >
              Recent
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sortMode === 'top'}
              onClick={() => setSortMode('top')}
              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                sortMode === 'top'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                  : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Top Engagement
            </button>
          </div>
        </div>

        {showGridSkeleton ? (
          <DiscoverGridSkeleton count={6} />
        ) : filteredPosts.length > 0 ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {filteredPosts.map((post) => {
                const author = users[post.authorId];
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onSelectPost(post.id)}
                    className="group relative rounded-2xl overflow-hidden luxen-glass text-left hover:border-[#38BDF8]/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    <PostVisual
                      mediaType={post.mediaType}
                      imageUrl={post.imageUrl}
                      videoUrl={post.videoUrl}
                      plateId={post.plateId}
                      photoFilter={post.photoFilter}
                      alt={post.caption}
                      aspectRatio="3/4"
                      showVideoControls={false}
                      className="group-hover:[&_img]:scale-105"
                    />

                    {/* Measured Contrast Scrim */}
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#050816]/95 via-[#050816]/55 to-transparent">
                      <p className="text-xs font-semibold text-[#F1F5FF] truncate">
                        {author?.name}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#CBD5E1]">
                        <span className="truncate mr-2 text-[#7DD3FC]">{post.category}</span>
                        <span className="flex items-center gap-2.5 shrink-0 tabular-nums">
                          <span className="flex items-center gap-1">
                            <Heart className="w-3 h-3 text-[#C084FC]" />
                            {post.likesCount.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageCircle className="w-3 h-3 text-[#7DD3FC]" />
                            {post.comments.length}
                          </span>
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {isLoadingMore && <DiscoverGridSkeleton count={3} />}

            <div className="flex justify-center">
              {hasMorePosts ? (
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isLoadingMore}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl luxen-glass border-[#38BDF8]/30 hover:border-[#A855F7]/50 hover:shadow-[0_0_20px_rgba(56,189,248,0.2)] text-xs font-semibold text-[#7DD3FC] transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  {isLoadingMore ? 'Fetching works...' : 'Load more works'}
                </button>
              ) : (
                <p className="text-xs text-[#64748B] py-2">
                  All curated editions displayed
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="luxen-glass rounded-2xl p-8 text-center">
            <p className="font-display text-xl text-[#F1F5FF]">No matching editions</p>
            <p className="mt-1 text-sm text-[#8B9BB8]">
              Try clearing your filter or searching another studio or city.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
