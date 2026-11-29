import { DiscoverCategory, PostItem } from '../types/luxen';

export type PostCategory = Exclude<DiscoverCategory, 'All'>;

export interface PopularCategoryMetric {
  category: PostCategory;
  postCount: number;
  livePostCount: number;
  totalLikes: number;
  totalComments: number;
  engagementScore: number;
  sharePercent: number;
  topPostId?: string;
}

export interface TrendingTopicMetric {
  id: string;
  label: string;
  searchQuery: string;
  category: PostCategory;
  postCount: number;
  livePostCount: number;
  totalLikes: number;
  totalComments: number;
  engagementScore: number;
  topPostId?: string;
}

export interface FirestoreAggregateStats {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  syncedAtMs: number;
}

const ALL_CATEGORIES: PostCategory[] = [
  'Architecture',
  'Horology',
  'Atelier',
  'Gastronomy',
  'Automotive',
];

const CURATED_TOPIC_RULES: {
  id: string;
  label: string;
  searchQuery: string;
  keywords: string[];
}[] = [
  {
    id: 'topic_travertine',
    label: '#TravertineLight',
    searchQuery: 'travertine',
    keywords: ['travertine', 'limestone', 'marble', 'colonnade', 'staircase', 'stone'],
  },
  {
    id: 'topic_tourbillon',
    label: '#OpenTourbillon',
    searchQuery: 'tourbillon',
    keywords: ['tourbillon', 'calibre', 'horology', 'bridges', 'chamfering', 'titanium', 'bezel'],
  },
  {
    id: 'topic_couture',
    label: '#ObsidianTailoring',
    searchQuery: 'wool',
    keywords: ['tailoring', 'overcoat', 'cashmere', 'wool', 'drape', 'lapel', 'atelier', 'couture'],
  },
  {
    id: 'topic_kintsugi',
    label: '#KintsugiCraft',
    searchQuery: 'ceramic',
    keywords: ['kintsugi', 'ceramic', 'tea', 'urushi', 'lacquer', 'kyoto', 'cedar'],
  },
  {
    id: 'topic_riviera',
    label: '#RivieraGT',
    searchQuery: 'coastal',
    keywords: ['grand touring', 'coachwork', 'coastal', 'cap ferrat', 'monaco', 'coupe'],
  },
  {
    id: 'topic_milan',
    label: '#MilanStudios',
    searchQuery: 'milan',
    keywords: ['milan', 'brera', 'milanese', 'zurich'],
  },
  {
    id: 'topic_noir',
    label: '#MonochromeFilm',
    searchQuery: 'noir',
    keywords: ['noir', 'monochrome', 'silver', 'shadow', 'leica', 'film'],
  },
];

export function computePostEngagementScore(post: PostItem): number {
  const commentCount = Math.max(post.comments.length, 0);
  const saveBonus = post.isSaved ? 2 : 0;
  // Weight live Firestore user-created posts slightly when comparing equal engagement
  const liveBonus = post.isShowcase ? 0 : 10;
  return post.likesCount + commentCount * 3 + saveBonus + liveBonus;
}

export function formatCompactMetric(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return value.toLocaleString();
}

export function computePopularCategories(posts: PostItem[]): PopularCategoryMetric[] {
  const buckets = new Map<
    PostCategory,
    {
      postCount: number;
      livePostCount: number;
      totalLikes: number;
      totalComments: number;
      engagementScore: number;
      topPostScore: number;
      topPostId?: string;
    }
  >();

  ALL_CATEGORIES.forEach((category) => {
    buckets.set(category, {
      postCount: 0,
      livePostCount: 0,
      totalLikes: 0,
      totalComments: 0,
      engagementScore: 0,
      topPostScore: -1,
      topPostId: undefined,
    });
  });

  posts.forEach((post) => {
    const bucket = buckets.get(post.category);
    if (!bucket) return;

    const score = computePostEngagementScore(post);
    bucket.postCount += 1;
    if (!post.isShowcase) {
      bucket.livePostCount += 1;
    }
    bucket.totalLikes += post.likesCount;
    bucket.totalComments += post.comments.length;
    bucket.engagementScore += score;

    if (score > bucket.topPostScore) {
      bucket.topPostScore = score;
      bucket.topPostId = post.id;
    }
  });

  const ranked = ALL_CATEGORIES.map((category) => {
    const data = buckets.get(category)!;
    return {
      category,
      postCount: data.postCount,
      livePostCount: data.livePostCount,
      totalLikes: data.totalLikes,
      totalComments: data.totalComments,
      engagementScore: data.engagementScore,
      sharePercent: 0,
      topPostId: data.topPostId,
    };
  }).sort((a, b) => {
    if (b.engagementScore !== a.engagementScore) {
      return b.engagementScore - a.engagementScore;
    }
    return b.postCount - a.postCount;
  });

  const maxScore = Math.max(ranked[0]?.engagementScore || 1, 1);
  return ranked.map((item) => ({
    ...item,
    sharePercent:
      item.engagementScore > 0
        ? Math.max(12, Math.round((item.engagementScore / maxScore) * 100))
        : 0,
  }));
}

export function computeTrendingTopics(posts: PostItem[]): TrendingTopicMetric[] {
  const topicMap = new Map<
    string,
    {
      id: string;
      label: string;
      searchQuery: string;
      categoryCounts: Record<PostCategory, number>;
      postIds: Set<string>;
      livePostCount: number;
      totalLikes: number;
      totalComments: number;
      engagementScore: number;
      topPostScore: number;
      topPostId?: string;
    }
  >();

  const ensureTopic = (
    id: string,
    label: string,
    searchQuery: string,
    defaultCategory: PostCategory
  ) => {
    let entry = topicMap.get(id);
    if (!entry) {
      entry = {
        id,
        label,
        searchQuery,
        categoryCounts: {
          Architecture: 0,
          Horology: 0,
          Atelier: 0,
          Gastronomy: 0,
          Automotive: 0,
        },
        postIds: new Set<string>(),
        livePostCount: 0,
        totalLikes: 0,
        totalComments: 0,
        engagementScore: 0,
        topPostScore: -1,
        topPostId: undefined,
      };
      entry.categoryCounts[defaultCategory] = 0;
      topicMap.set(id, entry);
    }
    return entry;
  };

  const recordPostForTopic = (
    id: string,
    label: string,
    searchQuery: string,
    post: PostItem,
    score: number
  ) => {
    const entry = ensureTopic(id, label, searchQuery, post.category);
    if (entry.postIds.has(post.id)) return;
    entry.postIds.add(post.id);
    if (!post.isShowcase) {
      entry.livePostCount += 1;
    }
    entry.categoryCounts[post.category] = (entry.categoryCounts[post.category] || 0) + 1;
    entry.totalLikes += post.likesCount;
    entry.totalComments += post.comments.length;
    entry.engagementScore += score;

    if (score > entry.topPostScore) {
      entry.topPostScore = score;
      entry.topPostId = post.id;
    }
  };

  posts.forEach((post) => {
    const score = computePostEngagementScore(post);
    const haystack = `${post.caption} ${post.location}`.toLowerCase();

    // 1. Extract explicit #hashtags from captions (supports dynamic Firestore user posts)
    const hashtagMatches = post.caption.match(/#[a-zA-Z0-9_]{2,28}/g) || [];
    hashtagMatches.forEach((tag) => {
      const clean = tag.slice(1);
      const id = `tag_${clean.toLowerCase()}`;
      const label = `#${clean}`;
      recordPostForTopic(id, label, clean.toLowerCase(), post, score + 15);
    });

    // 2. Match curated editorial topics & cities across caption/location
    CURATED_TOPIC_RULES.forEach((rule) => {
      if (rule.keywords.some((kw) => haystack.includes(kw))) {
        recordPostForTopic(rule.id, rule.label, rule.searchQuery, post, score);
      }
    });
  });

  return Array.from(topicMap.values())
    .map((entry) => {
      const topCategory = (Object.entries(entry.categoryCounts).sort(
        (a, b) => b[1] - a[1]
      )[0]?.[0] || 'Architecture') as PostCategory;

      return {
        id: entry.id,
        label: entry.label,
        searchQuery: entry.searchQuery,
        category: topCategory,
        postCount: entry.postIds.size,
        livePostCount: entry.livePostCount,
        totalLikes: entry.totalLikes,
        totalComments: entry.totalComments,
        engagementScore: entry.engagementScore,
        topPostId: entry.topPostId,
      };
    })
    .filter((item) => item.postCount > 0)
    .sort((a, b) => {
      // Prioritize topics backed by live Firestore posts when engagement is meaningful
      if (b.engagementScore !== a.engagementScore) {
        return b.engagementScore - a.engagementScore;
      }
      return b.postCount - a.postCount;
    });
}
