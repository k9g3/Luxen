import React from 'react';
import { ArrowUpRight, Flame, TrendingUp } from 'lucide-react';
import { DiscoverCategory, PostItem, UserProfile } from '../types/luxen';
import {
  FirestoreAggregateStats,
  formatCompactMetric,
  PopularCategoryMetric,
  TrendingTopicMetric,
} from '../utils/engagement';
import { CreatorAvatar, VerifiedMark } from './VisualMedia';

interface RightRailProps {
  creators: UserProfile[];
  popularCategories: PopularCategoryMetric[];
  trendingTopics: TrendingTopicMetric[];
  topPost?: PostItem;
  topPostAuthor?: UserProfile;
  firestoreAggregate?: FirestoreAggregateStats | null;
  onToggleFollow: (userId: string) => void;
  onOpenAuthor: (userId: string) => void;
  onSelectCategory: (category: DiscoverCategory) => void;
  onSelectTopic: (searchQuery: string) => void;
  onOpenPost: (postId: string) => void;
}

export const RightRail: React.FC<RightRailProps> = ({
  creators,
  popularCategories,
  trendingTopics,
  topPost,
  topPostAuthor,
  firestoreAggregate,
  onToggleFollow,
  onOpenAuthor,
  onSelectCategory,
  onSelectTopic,
  onOpenPost,
}) => {
  const totalAggregatedLikes = popularCategories.reduce((sum, c) => sum + c.totalLikes, 0);
  const totalLiveFirestorePosts = popularCategories.reduce(
    (sum, c) => sum + c.livePostCount,
    0
  );
  const serverPostCount = firestoreAggregate?.totalPosts ?? totalLiveFirestorePosts;

  return (
    <aside className="hidden xl:block w-80 shrink-0 sticky top-0 h-screen overflow-y-auto no-scrollbar py-7 px-5 border-l border-sky-300/12 bg-[#060A1C]/55 backdrop-blur-xl space-y-7">
      {/* Suggested Creators */}
      <section aria-label="Curators to follow">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-semibold text-[#F1F5FF]">Curated Creators</h2>
          <span className="text-xs text-[#8B9BB8]">Directory</span>
        </div>

        <div className="space-y-3.5">
          {creators.slice(0, 4).map((creator) => (
            <div key={creator.id} className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onOpenAuthor(creator.id)}
                className="flex items-center gap-3 min-w-0 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
              >
                <CreatorAvatar user={creator} size="sm" ring="prism" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F1F5FF] group-hover:text-[#7DD3FC] truncate flex items-center gap-1">
                    {creator.name}
                    {creator.verified && <VerifiedMark />}
                  </p>
                  <p className="text-xs text-[#8B9BB8] truncate">{creator.role}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onToggleFollow(creator.id)}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                  creator.isFollowing || creator.followStatus === 'pending'
                    ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/30 hover:border-[#A855F7]/45'
                    : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.3)] hover:brightness-110'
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
      </section>

      {/* Trending Topics (Aggregated from Firestore & Society Engagement) */}
      <section aria-label="Trending topics" className="pt-6 border-t border-sky-300/12">
        <div className="flex items-center justify-between mb-3 gap-2">
          <h2 className="font-display text-xl font-semibold text-[#F1F5FF] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#38BDF8]" />
            <span>Trending Topics</span>
          </h2>
          {topPost && (
            <button
              type="button"
              onClick={() => onOpenPost(topPost.id)}
              className="text-xs font-medium text-[#7DD3FC] hover:text-[#C084FC] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
            >
              Top edition
            </button>
          )}
        </div>

        {trendingTopics.length > 0 ? (
          <div className="divide-y divide-sky-300/10">
            {trendingTopics.slice(0, 4).map((topic, index) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.searchQuery)}
                className="w-full py-2.5 min-h-[44px] flex items-center justify-between gap-3 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#64748B] tabular-nums w-4 shrink-0">
                      0{index + 1}
                    </span>
                    <p className="text-sm font-semibold text-[#E2E8F0] group-hover:text-[#7DD3FC] transition-colors truncate">
                      {topic.label}
                    </p>
                  </div>
                  <p className="mt-0.5 pl-6 text-xs text-[#8B9BB8] tabular-nums truncate">
                    <span>{topic.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {topic.postCount} {topic.postCount === 1 ? 'work' : 'works'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{formatCompactMetric(topic.totalLikes)} likes</span>
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#64748B] group-hover:text-[#C084FC] transition-colors shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#8B9BB8] py-2">
            Publish or engage with editions to surface trending topics.
          </p>
        )}

        {topPost && topPostAuthor && (
          <button
            type="button"
            onClick={() => onOpenPost(topPost.id)}
            className="mt-3 w-full rounded-xl luxen-glass px-3.5 py-2.5 text-left hover:border-[#38BDF8]/40 transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#7DD3FC]">
              <span className="font-semibold flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#C084FC]" />
                <span>Most engaged edition</span>
              </span>
              <span className="tabular-nums text-[#8B9BB8]">
                {formatCompactMetric(topPost.likesCount)} likes · {topPost.comments.length} comments
              </span>
            </div>
            <p className="mt-1 text-xs text-[#E2E8F0] group-hover:text-white line-clamp-1">
              {topPost.caption}
            </p>
            <p className="mt-0.5 text-[11px] text-[#8B9BB8] truncate">
              {topPostAuthor.name} · {topPost.category}
            </p>
          </button>
        )}
      </section>

      {/* Popular Categories Ranked by Aggregated Engagement */}
      <section aria-label="Popular categories" className="pt-6 border-t border-sky-300/12">
        <div className="flex items-center justify-between mb-3 gap-2">
          <h2 className="font-display text-xl font-semibold text-[#F1F5FF]">
            Popular Categories
          </h2>
          <span className="text-xs text-[#8B9BB8] tabular-nums whitespace-nowrap shrink-0">
            {formatCompactMetric(totalAggregatedLikes)} likes
          </span>
        </div>

        <div className="divide-y divide-sky-300/10">
          {popularCategories.map((item, index) => (
            <button
              key={item.category}
              type="button"
              onClick={() => onSelectCategory(item.category)}
              className="w-full py-3 min-h-[44px] text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-semibold text-[#64748B] tabular-nums w-4 shrink-0">
                    0{index + 1}
                  </span>
                  <p className="text-sm font-medium text-[#E2E8F0] group-hover:text-[#7DD3FC] transition-colors truncate">
                    {item.category}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#64748B] group-hover:text-[#C084FC] transition-colors shrink-0" />
              </div>

              <div className="mt-1 pl-6 flex items-center justify-between gap-2 text-xs text-[#8B9BB8] tabular-nums">
                <span className="truncate">
                  {item.postCount} {item.postCount === 1 ? 'work' : 'works'}
                  <span aria-hidden="true"> · </span>
                  {formatCompactMetric(item.totalLikes)} likes
                  <span aria-hidden="true"> · </span>
                  {item.totalComments} {item.totalComments === 1 ? 'comment' : 'comments'}
                </span>
              </div>

              <div className="mt-2 pl-6">
                <div className="h-1 w-full rounded-full bg-[#0F1734] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6366F1] to-[#A855F7] transition-all duration-300"
                    style={{ width: `${item.sharePercent}%` }}
                  />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <footer className="pt-4 border-t border-sky-300/12 text-xs text-[#64748B] space-y-1">
        <p>LUXEN Society · Curated Visual Journal</p>
        <p className="tabular-nums text-[11px] text-[#64748B]/90">
          {serverPostCount} {serverPostCount === 1 ? 'community edition' : 'community editions'} indexed in Firestore
        </p>
      </footer>
    </aside>
  );
};
