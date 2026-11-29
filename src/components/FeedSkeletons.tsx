import React from 'react';

export const PostCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="luxen-glass rounded-2xl overflow-hidden"
  >
    {/* Header */}
    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-9 h-9 rounded-full luxen-skeleton shrink-0" />
        <div className="space-y-2 flex-1 max-w-[180px]">
          <div className="h-3.5 w-28 rounded-md luxen-skeleton" />
          <div className="h-2.5 w-36 rounded-md luxen-skeleton" />
        </div>
      </div>
      <div className="h-8 w-20 rounded-lg luxen-skeleton shrink-0" />
    </div>

    {/* Visual Frame */}
    <div className="w-full aspect-[4/3] luxen-skeleton" />

    {/* Action Row & Caption */}
    <div className="px-4 pt-3.5 pb-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-6 w-14 rounded-lg luxen-skeleton" />
          <div className="h-6 w-12 rounded-lg luxen-skeleton" />
          <div className="h-6 w-8 rounded-lg luxen-skeleton" />
        </div>
        <div className="h-6 w-6 rounded-lg luxen-skeleton" />
      </div>

      <div className="h-3 w-32 rounded-md luxen-skeleton" />

      <div className="space-y-2 pt-1">
        <div className="h-3.5 w-full rounded-md luxen-skeleton" />
        <div className="h-3.5 w-4/5 rounded-md luxen-skeleton" />
      </div>
    </div>
  </div>
);

export const StoriesStripSkeleton: React.FC = () => (
  <div aria-hidden="true" className="flex items-center gap-4 overflow-hidden pb-2 pt-1">
    {[0, 1, 2, 3, 4].map((idx) => (
      <div key={idx} className="flex flex-col items-center gap-2 shrink-0 w-[72px]">
        <div className="w-14 h-14 rounded-full luxen-skeleton border border-sky-400/20" />
        <div className="h-2.5 w-12 rounded-md luxen-skeleton" />
      </div>
    ))}
  </div>
);

export const HomeFeedSkeleton: React.FC<{ includeStories?: boolean; count?: number }> = ({
  includeStories = false,
  count = 2,
}) => (
  <div role="status" aria-label="Loading Home feed" className="space-y-6">
    {includeStories && <StoriesStripSkeleton />}
    {Array.from({ length: count }).map((_, idx) => (
      <PostCardSkeleton key={idx} />
    ))}
    <span className="sr-only">Loading posts...</span>
  </div>
);

export const DiscoverCreatorsSkeleton: React.FC = () => (
  <div aria-hidden="true" className="flex gap-3 overflow-hidden pb-2">
    {[0, 1, 2, 3].map((idx) => (
      <div
        key={idx}
        className="w-48 shrink-0 luxen-glass rounded-2xl p-4 space-y-3"
      >
        <div className="w-11 h-11 rounded-full luxen-skeleton" />
        <div className="space-y-2">
          <div className="h-3.5 w-28 rounded-md luxen-skeleton" />
          <div className="h-2.5 w-24 rounded-md luxen-skeleton" />
          <div className="h-2.5 w-20 rounded-md luxen-skeleton" />
        </div>
        <div className="h-9 w-full rounded-lg luxen-skeleton" />
      </div>
    ))}
  </div>
);

export const DiscoverGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div
    role="status"
    aria-label="Loading Discover editions"
    className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        aria-hidden="true"
        className="rounded-2xl overflow-hidden luxen-glass"
      >
        <div className="w-full aspect-[3/4] luxen-skeleton relative">
          <div className="absolute inset-x-3 bottom-3 space-y-1.5">
            <div className="h-3 w-24 rounded bg-[#050816]/70" />
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-16 rounded bg-[#050816]/70" />
              <div className="h-2.5 w-12 rounded bg-[#050816]/70" />
            </div>
          </div>
        </div>
      </div>
    ))}
    <span className="sr-only">Loading editions...</span>
  </div>
);
