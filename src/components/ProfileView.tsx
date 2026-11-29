import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  CalendarClock,
  Camera,
  Flag,
  Grid,
  Layers,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Send,
  Shield,
  Trash2,
  UserX,
} from 'lucide-react';
import { PostItem, ScheduledPostItem, UserProfile } from '../types/luxen';
import {
  canSendFollowRequestTo,
  canViewLocation,
  formatPresenceLabel,
  isAccountPrivateLocked,
} from '../utils/securityHelpers';
import { CreatorAvatar, PostVisual, VerifiedMark } from './VisualMedia';

interface ProfileViewProps {
  profile: UserProfile;
  currentUser?: UserProfile;
  isOwnProfile: boolean;
  isBlocked?: boolean;
  posts: PostItem[];
  savedPosts: PostItem[];
  scheduledPosts?: ScheduledPostItem[];
  onBack?: () => void;
  onToggleFollow: (userId: string) => void;
  onMessageUser: (userId: string) => void;
  onOpenEditProfile: () => void;
  onOpenSecurityPrivacy?: () => void;
  onLogout?: () => void;
  onBlockUser?: (userId: string) => void;
  onUnblockUser?: (userId: string) => void;
  onReportUser?: (user: UserProfile) => void;
  onSelectPost: (postId: string) => void;
  onPublishScheduledPost?: (scheduledPost: ScheduledPostItem) => void;
  onCancelScheduledPost?: (scheduledPostId: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  currentUser,
  isOwnProfile,
  isBlocked = false,
  posts,
  savedPosts,
  scheduledPosts = [],
  onBack,
  onToggleFollow,
  onMessageUser,
  onOpenEditProfile,
  onOpenSecurityPrivacy,
  onLogout,
  onBlockUser,
  onUnblockUser,
  onReportUser,
  onSelectPost,
  onPublishScheduledPost,
  onCancelScheduledPost,
}) => {
  const [activeTab, setActiveTab] = useState<'posts' | 'saved' | 'scheduled' | 'collections'>('posts');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const viewerId = currentUser?.id ?? (isOwnProfile ? profile.id : 'viewer');
  const userPosts = posts.filter((p) => p.authorId === profile.id);
  const isPrivateLocked = !isOwnProfile && isAccountPrivateLocked(profile, viewerId);

  const followCheck = canSendFollowRequestTo(
    currentUser ?? { id: viewerId, verified: false },
    profile,
    isBlocked
  );
  const isFollowRestricted =
    !isOwnProfile &&
    profile.followStatus !== 'active' &&
    profile.followStatus !== 'pending' &&
    !followCheck.allowed;

  const presence = formatPresenceLabel(profile, isOwnProfile);

  const collections = [
    {
      title: 'Travertine & Light',
      count: userPosts.filter((p) => p.category === 'Architecture').length || 2,
      subtitle: 'Milan · Zurich studies',
    },
    {
      title: 'Atelier & Form',
      count: userPosts.length || 1,
      subtitle: 'Curated seasonal notes',
    },
  ];

  const followLabel =
    profile.followStatus === 'pending'
      ? 'Requested'
      : profile.isFollowing
        ? 'Following'
        : isFollowRestricted
          ? 'Restricted'
          : 'Follow';

  const visibleLocation = canViewLocation(profile, viewerId)
    ? profile.location
    : 'Location Hidden';

  return (
    <div className="space-y-6 luxen-page-enter">
      {!isOwnProfile && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#CBD5E1] hover:text-[#7DD3FC] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      )}

      {/* Profile Header Card */}
      <section className="luxen-glass rounded-2xl overflow-visible">
        {/* Futuristic Electric-Blue & Purple Glass Cover */}
        <div className="relative h-28 sm:h-36 rounded-t-2xl bg-gradient-to-br from-[#0F1E4A] via-[#1B1240] to-[#060A1C] border-b border-sky-300/18 overflow-hidden">
          <svg
            viewBox="0 0 800 180"
            className="w-full h-full opacity-50"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="profileCoverLine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
            </defs>
            <line
              x1="0"
              y1="140"
              x2="800"
              y2="30"
              stroke="url(#profileCoverLine)"
              strokeWidth="1"
            />
            <line
              x1="0"
              y1="60"
              x2="800"
              y2="160"
              stroke="#38BDF8"
              strokeOpacity="0.35"
              strokeWidth="0.7"
            />
            <circle
              cx="640"
              cy="90"
              r="110"
              fill="none"
              stroke="#A855F7"
              strokeOpacity="0.35"
              strokeWidth="1.1"
            />
          </svg>
        </div>

        <div className="px-5 pb-6">
          <div className="-mt-11 flex items-end justify-between gap-3 flex-wrap">
            <div className="relative">
              <CreatorAvatar user={profile} size="xl" ring="prism" />
              {isOwnProfile && (
                <button
                  type="button"
                  onClick={onOpenEditProfile}
                  aria-label="Update profile photo"
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white border-2 border-[#050816] flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.45)] hover:scale-105 transition-transform"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-3 flex-wrap">
              {isOwnProfile ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenEditProfile}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0F1734] border border-[#38BDF8]/35 hover:border-[#A855F7]/60 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5 transition-all whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                  {onOpenSecurityPrivacy && (
                    <button
                      type="button"
                      onClick={onOpenSecurityPrivacy}
                      aria-label="Security and Privacy settings"
                      className="min-h-[42px] px-3 py-2 rounded-xl luxen-glass hover:border-[#38BDF8]/50 text-xs font-semibold text-[#CBD5E1] hover:text-[#F1F5FF] flex items-center gap-1.5 transition-all whitespace-nowrap"
                    >
                      <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Privacy</span>
                    </button>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      aria-label="Log out"
                      className="min-h-[42px] min-w-[42px] px-3 py-2 rounded-xl luxen-glass hover:border-rose-400/50 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5 transition-all"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Log Out</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  {isBlocked && onUnblockUser ? (
                    <button
                      type="button"
                      onClick={() => onUnblockUser(profile.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200 whitespace-nowrap"
                    >
                      Unblock @{profile.handle}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isFollowRestricted}
                        title={isFollowRestricted ? followCheck.reason : undefined}
                        onClick={() => onToggleFollow(profile.id)}
                        className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                          isFollowRestricted
                            ? 'bg-[#0B1126] text-[#64748B] border border-sky-300/12 cursor-not-allowed'
                            : profile.isFollowing || profile.followStatus === 'pending'
                              ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/35'
                              : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_16px_rgba(99,102,241,0.35)] hover:brightness-110'
                        }`}
                      >
                        {followLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMessageUser(profile.id)}
                        aria-label="Message creator"
                        className="min-h-[42px] min-w-[42px] px-3 py-2 rounded-xl bg-[#0F1734] border border-sky-300/20 hover:border-[#38BDF8]/50 text-[#F1F5FF] flex items-center justify-center transition-colors shrink-0"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {(onReportUser || onBlockUser) && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((o) => !o)}
                        aria-label="Account safety options"
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0F1734] border border-sky-300/20 hover:border-[#38BDF8]/50 text-[#CBD5E1] flex items-center justify-center"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      {moreMenuOpen && (
                        <div className="absolute right-0 top-12 z-20 w-44 luxen-glass-elevated rounded-xl p-1.5 shadow-[0_12px_36px_rgba(5,8,22,0.85)]">
                          {onReportUser && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                onReportUser(profile);
                              }}
                              className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-[#E2E8F0] hover:bg-white/[0.06] flex items-center gap-2"
                            >
                              <Flag className="w-3.5 h-3.5 text-rose-300" />
                              <span>Report User</span>
                            </button>
                          )}
                          {!isBlocked && onBlockUser && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                onBlockUser(profile.id);
                              }}
                              className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium text-rose-200 hover:bg-rose-500/10 flex items-center gap-2"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>Block @{profile.handle}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F1F5FF]">
                {profile.name}
              </h1>
              {profile.verified && <VerifiedMark className="w-4 h-4" />}
              {profile.isPrivate && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C084FC]">
                  <Lock className="w-3 h-3" />
                  Private
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8B9BB8]">
              <span>@{profile.handle}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#38BDF8] font-medium">{profile.role}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {visibleLocation}
              </span>
              {(presence.visible || (isOwnProfile && presence.label)) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      presence.isOnline
                        ? 'text-[#38BDF8] font-medium'
                        : 'text-[#8B9BB8]'
                    }
                  >
                    {presence.label}
                  </span>
                </>
              )}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] max-w-xl">
              {profile.bio}
            </p>

            {/* Tabular Stats Row */}
            <div className="mt-5 pt-4 border-t border-sky-300/12 grid grid-cols-3 gap-4 max-w-md">
              <div>
                <p className="text-lg font-semibold text-[#F1F5FF] tabular-nums">
                  {userPosts.length}
                </p>
                <p className="text-xs text-[#8B9BB8]">Posts</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-[#F1F5FF] tabular-nums">
                  {profile.followersCount.toLocaleString()}
                </p>
                <p className="text-xs text-[#8B9BB8]">Followers</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-[#F1F5FF] tabular-nums">
                  {profile.followingCount.toLocaleString()}
                </p>
                <p className="text-xs text-[#8B9BB8]">Following</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {isBlocked ? (
        <div className="luxen-glass rounded-2xl p-8 text-center space-y-3">
          <UserX className="w-8 h-8 text-rose-300 mx-auto" />
          <p className="font-display text-xl text-[#F1F5FF]">Account Blocked</p>
          <p className="text-sm text-[#8B9BB8] max-w-sm mx-auto">
            You blocked @{profile.handle}. Their editions and interactions are hidden.
          </p>
        </div>
      ) : isPrivateLocked ? (
        <div className="luxen-glass rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0F1734] border border-[#A855F7]/35 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5 text-[#C084FC]" />
          </div>
          <p className="font-display text-xl text-[#F1F5FF]">This Account is Private</p>
          <p className="text-sm text-[#8B9BB8] max-w-sm mx-auto">
            Follow @{profile.handle} to request access to their visual editions and collections.
          </p>
        </div>
      ) : (
        <>
          {/* Profile Gallery Tabs */}
          <div
            role="tablist"
            aria-label="Profile gallery"
            className="flex items-center gap-2 border-b border-sky-300/12 pb-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'posts'}
              onClick={() => setActiveTab('posts')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                activeTab === 'posts'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                  : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Posts</span>
            </button>

            {isOwnProfile && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'saved'}
                onClick={() => setActiveTab('saved')}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'saved'
                    ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                    : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved ({savedPosts.length})</span>
              </button>
            )}

            {isOwnProfile && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scheduled'}
                onClick={() => setActiveTab('scheduled')}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'scheduled'
                    ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                    : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF]'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Scheduled ({scheduledPosts.length})</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'collections'}
              onClick={() => setActiveTab('collections')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                activeTab === 'collections'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                  : 'luxen-glass text-[#CBD5E1] hover:text-[#F1F5FF]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Collections</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'scheduled' && isOwnProfile ? (
            scheduledPosts.length > 0 ? (
              <div className="space-y-3">
                {scheduledPosts.map((sp) => (
                  <div
                    key={sp.id}
                    className="luxen-glass rounded-2xl p-4 flex items-center gap-4"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-sky-300/15 bg-[#050816]">
                      <PostVisual
                        mediaType={sp.mediaType}
                        imageUrl={sp.imageUrl}
                        videoUrl={sp.videoUrl}
                        photoFilter={sp.photoFilter}
                        alt={sp.caption}
                        aspectRatio="1/1"
                        showVideoControls={false}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {new Date(sp.scheduledForMs).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>
                      <p className="text-sm text-[#F1F5FF] line-clamp-2">{sp.caption}</p>
                      <p className="text-[11px] text-[#8B9BB8]">
                        {sp.category} · {sp.location}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        {onPublishScheduledPost && (
                          <button
                            type="button"
                            onClick={() => onPublishScheduledPost(sp)}
                            className="min-h-[32px] px-3 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Send className="w-3 h-3" />
                            <span>Publish Now</span>
                          </button>
                        )}
                        {onCancelScheduledPost && (
                          <button
                            type="button"
                            onClick={() => onCancelScheduledPost(sp.id)}
                            className="min-h-[32px] px-3 rounded-lg bg-rose-500/12 border border-rose-400/30 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="luxen-glass rounded-2xl p-8 text-center">
                <p className="font-display text-xl text-[#F1F5FF]">No scheduled editions</p>
                <p className="mt-1 text-sm text-[#8B9BB8]">
                  Choose Schedule inside the New Edition composer to queue a post for a future date and time.
                </p>
              </div>
            )
          ) : activeTab === 'collections' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {collections.map((col) => (
                <div
                  key={col.title}
                  className="luxen-glass rounded-2xl p-5 flex items-center justify-between"
                >
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#F1F5FF]">
                      {col.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#8B9BB8]">{col.subtitle}</p>
                  </div>
                  <span className="text-sm font-semibold text-[#7DD3FC] tabular-nums">
                    {col.count} works
                  </span>
                </div>
              ))}
            </div>
          ) : (
            (() => {
              const list = activeTab === 'saved' ? savedPosts : userPosts;
              return list.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {list.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onSelectPost(post.id)}
                      className="group relative rounded-2xl overflow-hidden luxen-glass hover:border-[#38BDF8]/45 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <PostVisual
                        mediaType={post.mediaType}
                        imageUrl={post.imageUrl}
                        videoUrl={post.videoUrl}
                        plateId={post.plateId}
                        photoFilter={post.photoFilter}
                        alt={post.caption}
                        aspectRatio="1/1"
                        showVideoControls={false}
                        className="group-hover:[&_img]:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#050816]/90 to-transparent text-left">
                        <p className="text-[11px] font-medium text-[#F1F5FF] truncate">
                          {post.location}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="luxen-glass rounded-2xl p-8 text-center">
                  <p className="font-display text-xl text-[#F1F5FF]">
                    {activeTab === 'saved' ? 'No saved editions yet' : 'No posts published yet'}
                  </p>
                  <p className="mt-1 text-sm text-[#8B9BB8]">
                    {activeTab === 'saved'
                      ? 'Bookmark posts from Home or Discover to assemble your archive.'
                      : 'Use the New Post button to publish your first visual study.'}
                  </p>
                </div>
              );
            })()
          )}
        </>
      )}
    </div>
  );
};
