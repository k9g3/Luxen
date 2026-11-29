export type NavTab = 'home' | 'discover' | 'messages' | 'notifications' | 'profile';

export type DiscoverCategory =
  | 'All'
  | 'Architecture'
  | 'Horology'
  | 'Atelier'
  | 'Gastronomy'
  | 'Automotive';

export type EditorialPlateId =
  | 'arch_archway'
  | 'horology_compass'
  | 'atelier_drape'
  | 'monolith_stairs';

export type PhotoFilterId =
  | 'original'
  | 'leica_noir'
  | 'silver_gelatin'
  | 'kodak_gold'
  | 'portra_dusk'
  | 'cinestill_amber';

export type MessagePrivacyOption = 'everyone' | 'following' | 'nobody';
export type FollowRequestPrivacyOption = 'everyone' | 'verified' | 'nobody';

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  role: string;
  location: string;
  bio: string;
  avatarUrl?: string;
  initials: string;
  monogramTone: 'violet' | 'electric' | 'indigo' | 'cyan' | 'midnight';
  verified: boolean;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  followsMe?: boolean;
  followStatus?: 'none' | 'pending' | 'active';
  isPrivate?: boolean;
  showLocation?: boolean;
  allowMessagesFrom?: MessagePrivacyOption;
  allowFollowRequestsFrom?: FollowRequestPrivacyOption;
  showOnlineStatus?: boolean;
  isOnline?: boolean;
  lastActiveAtMs?: number;
  isSuspended?: boolean;
  isRealUser?: boolean;
}

export interface PrivateAccountInfo {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface CommentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  caption: string;
  location: string;
  category: Exclude<DiscoverCategory, 'All'>;
  createdAt: string;
  createdAtMs?: number;
  mediaType?: 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  plateId?: EditorialPlateId;
  photoFilter?: PhotoFilterId;
  aspectRatio: '4/3' | '1/1' | '3/4' | '4/5' | '16/9';
  likesCount: number;
  isLiked: boolean;
  isSaved: boolean;
  isPrivateAuthor?: boolean;
  reportCount?: number;
  isHidden?: boolean;
  isShowcase?: boolean;
  comments: CommentItem[];
}

export interface ScheduledPostItem {
  id: string;
  authorId: string;
  caption: string;
  location: string;
  category: Exclude<DiscoverCategory, 'All'>;
  mediaType: 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  photoFilter: PhotoFilterId;
  aspectRatio: '4/3' | '1/1' | '3/4' | '4/5' | '16/9';
  isPrivateAuthor: boolean;
  scheduledForMs: number;
  status: 'scheduled' | 'published' | 'cancelled';
  publishedPostId?: string;
  createdAtMs?: number;
}

export interface StoryItem {
  id: string;
  authorId: string;
  title: string;
  subtitle: string;
  createdAt: string;
  imageUrl?: string;
  plateId?: EditorialPlateId;
  viewed: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
}

export interface MessageThread {
  id: string;
  participantId: string;
  unreadCount: number;
  lastActive: string;
  updatedAtMs?: number;
  isLive?: boolean;
  messages: ChatMessage[];
}

export type NotificationType = 'like' | 'comment' | 'follow' | 'follow_request' | 'message';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  actorId: string;
  postId?: string;
  threadId?: string;
  message: string;
  excerpt?: string;
  createdAt: string;
  createdAtMs?: number;
  isRead: boolean;
  isLive?: boolean;
}

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate'
  | 'impersonation'
  | 'misinformation';

export type ReportTargetType = 'post' | 'user' | 'message';

export interface ReportPayload {
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string;
  threadId?: string;
  messageExcerpt?: string;
  reason: ReportReason;
  details: string;
  alsoBlockUser?: boolean;
}

export interface ModerationReportItem {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId: string;
  threadId?: string;
  messageExcerpt?: string;
  reason: ReportReason;
  details: string;
  status: 'open' | 'reviewed';
  moderationNote?: string;
  createdAt: string;
  createdAtMs?: number;
}
