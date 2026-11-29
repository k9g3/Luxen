import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { AuthView } from './components/AuthView';
import { BottomNav } from './components/BottomNav';
import { DiscoverView } from './components/DiscoverView';
import { HomeView } from './components/HomeView';
import {
  CameraCaptureModal,
  MediaSourceSheet,
  SelectedMediaPayload,
} from './components/MediaCaptureModals';
import { MessagesView } from './components/MessagesView';
import {
  CommentsModal,
  CreatePostModal,
  EditProfileModal,
  PostDetailModal,
  StoryViewerModal,
} from './components/Modals';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import { ReportModal } from './components/ReportModal';
import { RightRail } from './components/RightRail';
import { SecurityPrivacyModal } from './components/SecurityPrivacyModal';
import { TopNav } from './components/TopNav';
import {
  EXTRA_POST_BATCH,
  INITIAL_POSTS,
  INITIAL_STORIES,
  INITIAL_THREADS,
  INITIAL_USERS,
} from './data/mockData';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  addPostComment,
  adminDeletePost,
  adminSetPostHidden,
  adminSetUserSuspended,
  adminToggleUserVerified,
  blockUser,
  cancelScheduledPost,
  deleteUserAccountAndData,
  ensureUserProfileAndAccount,
  fetchFirestoreEngagementAggregates,
  FirestoreEngagementAggregate,
  getDeterministicThreadId,
  markAllNotificationsRead,
  markConversationRead,
  markNotificationRead,
  publishPostToFirestore,
  publishScheduledPostNow,
  respondToFollowRequest,
  reviewModerationReport,
  schedulePostInFirestore,
  sendDirectMessage,
  submitReport,
  syncEmailVerificationStatus,
  toggleFollowUser,
  toggleLikePost,
  toggleSavePost,
  unblockUser,
  updateUserPresence,
  updateUserProfileAndPrivacy,
} from './services/luxenFirebaseService';
import {
  ChatMessage,
  CommentItem,
  DiscoverCategory,
  FollowRequestPrivacyOption,
  MessagePrivacyOption,
  MessageThread,
  ModerationReportItem,
  NavTab,
  NotificationItem,
  PhotoFilterId,
  PostItem,
  PrivateAccountInfo,
  ReportPayload,
  ReportTargetType,
  ScheduledPostItem,
  StoryItem,
  UserProfile,
} from './types/luxen';
import {
  computePopularCategories,
  computePostEngagementScore,
  computeTrendingTopics,
} from './utils/engagement';
import { computeInitials, formatRelativeTimestamp } from './utils/moderation';

const SHOWCASE_USERS: Record<string, UserProfile> = Object.fromEntries(
  Object.entries(INITIAL_USERS)
    .filter(([id]) => id !== 'user_elena')
    .map(([id, u]) => [
      id,
      { ...u, isFollowing: false, followStatus: 'none', isRealUser: false },
    ])
);

const SHOWCASE_POSTS: PostItem[] = INITIAL_POSTS.filter(
  (p) => p.authorId !== 'user_elena'
).map((p) => ({
  ...p,
  isShowcase: true,
  isLiked: false,
  isSaved: false,
}));

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [discoverCategory, setDiscoverCategory] = useState<DiscoverCategory>('All');
  const [discoverSearchQuery, setDiscoverSearchQuery] = useState('');
  const [discoverSort, setDiscoverSort] = useState<'recent' | 'top'>('recent');
  const [discoverFilterVersion, setDiscoverFilterVersion] = useState(0);
  const [firestoreAggregate, setFirestoreAggregate] =
    useState<FirestoreEngagementAggregate | null>(null);

  // Firestore-backed live collections
  const [realProfiles, setRealProfiles] = useState<Record<string, UserProfile>>({});
  const [privateAccount, setPrivateAccount] = useState<PrivateAccountInfo | null>(null);
  const [followEdges, setFollowEdges] = useState<
    Record<string, 'pending' | 'active'>
  >({});
  const [incomingFollowerIds, setIncomingFollowerIds] = useState<Set<string>>(new Set());
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [reports, setReports] = useState<ModerationReportItem[]>([]);
  const [firestorePosts, setFirestorePosts] = useState<PostItem[]>([]);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPostItem[]>([]);
  const [privateFollowerPosts, setPrivateFollowerPosts] = useState<PostItem[]>([]);
  const [postLikesMap, setPostLikesMap] = useState<Record<string, boolean>>({});
  const [postCommentsMap, setPostCommentsMap] = useState<Record<string, CommentItem[]>>(
    {}
  );
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [showcaseLikesIds, setShowcaseLikesIds] = useState<Set<string>>(new Set());
  const [showcaseCommentsMap, setShowcaseCommentsMap] = useState<
    Record<string, CommentItem[]>
  >({});
  const [blockedUserIds, setBlockedUserIds] = useState<Set<string>>(new Set());
  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(new Set());
  const [firestoreThreads, setFirestoreThreads] = useState<MessageThread[]>([]);
  const [threadUnreadByMap, setThreadUnreadByMap] = useState<Record<string, string[]>>({});
  const [activeThreadMessages, setActiveThreadMessages] = useState<ChatMessage[]>([]);
  const [localSessionVideoUrls, setLocalSessionVideoUrls] = useState<
    Record<string, string>
  >({});

  // Curated fallback/extra states
  const [extraBatchIndex, setExtraBatchIndex] = useState(0);
  const [stories, setStories] = useState<StoryItem[]>(
    INITIAL_STORIES.filter((s) => s.authorId !== 'user_elena')
  );
  const [showcaseThreads, setShowcaseThreads] = useState<MessageThread[]>(INITIAL_THREADS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Loading & UI state
  const [isHomeInitialLoading, setIsHomeInitialLoading] = useState(true);
  const [isDiscoverInitialLoading, setIsDiscoverInitialLoading] = useState(false);
  const [hasLoadedDiscoverOnce, setHasLoadedDiscoverOnce] = useState(false);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);
  const [isLoadingMorePosts, setIsLoadingMorePosts] = useState(false);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [commentModalPostId, setCommentModalPostId] = useState<string | null>(null);
  const [detailModalPostId, setDetailModalPostId] = useState<string | null>(null);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);

  const [isMediaSheetOpen, setIsMediaSheetOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraPurpose, setCameraPurpose] = useState<'post' | 'avatar'>('post');
  const [capturedAvatarUrl, setCapturedAvatarUrl] = useState<string | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<SelectedMediaPayload | null>(null);

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isSecurityPrivacyOpen, setIsSecurityPrivacyOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetUserId: string;
    targetLabel: string;
    threadId?: string;
    messageExcerpt?: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const initialNotifsLoadedRef = useRef(false);
  const publishingScheduledIdsRef = useRef<Set<string>>(new Set());

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    scheduleTimer(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setIsHomeInitialLoading(true);
        try {
          await ensureUserProfileAndAccount(user);
        } catch (err) {
          console.error(err);
        }
        scheduleTimer(() => setIsHomeInitialLoading(false), 550);
      } else {
        setRealProfiles({});
        setPrivateAccount(null);
        setFollowEdges({});
        setIncomingFollowerIds(new Set());
        setHasAdminDoc(false);
        setReports([]);
        setFirestorePosts([]);
        setScheduledPosts([]);
        setPrivateFollowerPosts([]);
        setNotifications([]);
        setFirestoreThreads([]);
        setBlockedUserIds(new Set());
        setHiddenPostIds(new Set());
        seenNotifIdsRef.current.clear();
        initialNotifsLoadedRef.current = false;
        publishingScheduledIdsRef.current.clear();
      }
    });

    return () => {
      unsub();
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Attach real-time Firestore listeners ONLY when user is authenticated
  useEffect(() => {
    if (!authUser) return;
    const uid = authUser.uid;

    // 0. Check admin role document (fail-closed for non-admins)
    getDoc(doc(db, 'admins', uid))
      .then((snap) => setHasAdminDoc(snap.exists()))
      .catch(() => setHasAdminDoc(false));

    // 1. Public Profiles
    const unsubProfiles = onSnapshot(
      collection(db, 'publicProfiles'),
      (snap) => {
        const map: Record<string, UserProfile> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const lastActiveAtMs =
            d.lastActiveAt &&
            typeof d.lastActiveAt === 'object' &&
            'toMillis' in d.lastActiveAt &&
            typeof (d.lastActiveAt as { toMillis: () => number }).toMillis === 'function'
              ? (d.lastActiveAt as { toMillis: () => number }).toMillis()
              : undefined;
          map[docSnap.id] = {
            id: docSnap.id,
            name: String(d.fullName || 'LUXEN Member'),
            handle: String(d.username || 'member'),
            role: String(d.role || 'Visual Curator'),
            location: String(d.location || 'Global'),
            bio: String(d.bio || ''),
            avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
            initials: String(d.initials || computeInitials(String(d.fullName || 'LX'))),
            monogramTone: d.monogramTone || 'electric',
            verified: Boolean(d.verified),
            followersCount: Number(d.followersCount || 0),
            followingCount: Number(d.followingCount || 0),
            isFollowing: false,
            followsMe: false,
            followStatus: 'none',
            isPrivate: Boolean(d.isPrivate),
            showLocation: d.showLocation !== false,
            allowMessagesFrom: (d.allowMessagesFrom as MessagePrivacyOption) || 'everyone',
            allowFollowRequestsFrom:
              (d.allowFollowRequestsFrom as FollowRequestPrivacyOption) || 'everyone',
            showOnlineStatus: d.showOnlineStatus !== false,
            isOnline: Boolean(d.isOnline),
            lastActiveAtMs,
            isSuspended: Boolean(d.isSuspended),
            isRealUser: true,
          };
        });
        setRealProfiles(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'publicProfiles')
    );

    // 2. Owner-only Private Account PII
    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'account'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setPrivateAccount({
            uid: String(d.uid || uid),
            email: String(d.email || authUser.email || ''),
            emailVerified: Boolean(d.emailVerified),
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/account`)
    );

    // 3. Current user's outgoing & incoming follow edges
    const unsubFollows = onSnapshot(
      query(collection(db, 'follows'), where('followerId', '==', uid)),
      (snap) => {
        const next: Record<string, 'pending' | 'active'> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.targetId === 'string') {
            next[d.targetId] = d.status === 'pending' ? 'pending' : 'active';
          }
        });
        setFollowEdges(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    const unsubIncomingFollows = onSnapshot(
      query(
        collection(db, 'follows'),
        where('targetId', '==', uid),
        where('status', '==', 'active')
      ),
      (snap) => {
        const ids = new Set<string>();
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.followerId === 'string') {
            ids.add(d.followerId);
          }
        });
        setIncomingFollowerIds(ids);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    // 4. Public + Own Posts
    let publicDocs: PostItem[] = [];
    let ownDocs: PostItem[] = [];
    const mergePosts = () => {
      const byId = new Map<string, PostItem>();
      [...publicDocs, ...ownDocs].forEach((p) => byId.set(p.id, p));
      setFirestorePosts(
        Array.from(byId.values()).sort(
          (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
        )
      );
    };

    const mapPostSnap = (docSnap: { id: string; data: () => Record<string, unknown> }): PostItem => {
      const d = docSnap.data();
      const createdAtMs =
        d.createdAt &&
        typeof d.createdAt === 'object' &&
        'toMillis' in d.createdAt &&
        typeof (d.createdAt as { toMillis: () => number }).toMillis === 'function'
          ? (d.createdAt as { toMillis: () => number }).toMillis()
          : Date.now();
      return {
        id: docSnap.id,
        authorId: String(d.authorId || ''),
        caption: String(d.caption || ''),
        location: String(d.location || ''),
        category: (d.category as PostItem['category']) || 'Architecture',
        createdAt: formatRelativeTimestamp(d.createdAt),
        createdAtMs,
        mediaType: d.mediaType === 'video' ? 'video' : 'image',
        imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
        videoUrl: typeof d.videoUrl === 'string' ? d.videoUrl : undefined,
        photoFilter: (d.photoFilter as PhotoFilterId) || 'original',
        aspectRatio: (d.aspectRatio as PostItem['aspectRatio']) || '4/5',
        likesCount: Number(d.likesCount || 0),
        isLiked: false,
        isSaved: false,
        isPrivateAuthor: Boolean(d.isPrivateAuthor),
        reportCount: Number(d.reportCount || 0),
        isHidden: Boolean(d.isHidden),
        isShowcase: false,
        comments: [],
      };
    };

    const unsubPublicPosts = onSnapshot(
      query(
        collection(db, 'posts'),
        where('isHidden', '==', false),
        where('isPrivateAuthor', '==', false)
      ),
      (snap) => {
        publicDocs = snap.docs.map((ds) => mapPostSnap(ds));
        mergePosts();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );

    const unsubOwnPosts = onSnapshot(
      query(collection(db, 'posts'), where('authorId', '==', uid)),
      (snap) => {
        ownDocs = snap.docs
          .map((ds) => mapPostSnap(ds))
          .filter((p) => !p.isHidden);
        mergePosts();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );

    // 5. Saved Posts & Showcase Reactions
    const unsubSaved = onSnapshot(
      collection(db, 'users', uid, 'savedPosts'),
      (snap) => {
        setSavedPostIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedPosts`)
    );

    const unsubShowcaseLikes = onSnapshot(
      collection(db, 'users', uid, 'showcaseLikes'),
      (snap) => {
        setShowcaseLikesIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/showcaseLikes`)
    );

    const unsubShowcaseComments = onSnapshot(
      query(collection(db, 'showcaseComments'), where('authorId', '==', uid)),
      (snap) => {
        const grouped: Record<string, CommentItem[]> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const pid = String(d.postId || '');
          if (!pid) return;
          if (!grouped[pid]) grouped[pid] = [];
          grouped[pid].push({
            id: docSnap.id,
            authorId: String(d.authorId),
            authorName: String(d.authorName),
            authorHandle: String(d.authorHandle),
            authorInitials: String(d.authorInitials),
            authorAvatarUrl:
              typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
            text: String(d.text),
            createdAt: formatRelativeTimestamp(d.createdAt),
          });
        });
        setShowcaseCommentsMap(grouped);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'showcaseComments')
    );

    // 6. Blocks & Hidden Posts
    const unsubBlocks = onSnapshot(
      collection(db, 'users', uid, 'blocks'),
      (snap) => {
        setBlockedUserIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/blocks`)
    );

    const unsubHidden = onSnapshot(
      collection(db, 'users', uid, 'hiddenPosts'),
      (snap) => {
        setHiddenPostIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/hiddenPosts`)
    );

    // 7. Conversations (Direct Messages)
    const unsubConversations = onSnapshot(
      query(collection(db, 'conversations'), where('participants', 'array-contains', uid)),
      (snap) => {
        const threadsList: MessageThread[] = [];
        const unreadMap: Record<string, string[]> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const participants = Array.isArray(d.participants) ? (d.participants as string[]) : [];
          const otherId = participants.find((p) => p !== uid) || uid;
          const unreadBy = Array.isArray(d.unreadBy) ? (d.unreadBy as string[]) : [];
          unreadMap[docSnap.id] = unreadBy;
          const updatedAtMs =
            d.updatedAt &&
            typeof d.updatedAt === 'object' &&
            'toMillis' in d.updatedAt &&
            typeof (d.updatedAt as { toMillis: () => number }).toMillis === 'function'
              ? (d.updatedAt as { toMillis: () => number }).toMillis()
              : Date.now();
          threadsList.push({
            id: docSnap.id,
            participantId: otherId,
            unreadCount: unreadBy.includes(uid) ? 1 : 0,
            lastActive: formatRelativeTimestamp(d.updatedAt),
            updatedAtMs,
            isLive: true,
            messages: d.lastMessageText
              ? [
                  {
                    id: `preview_${docSnap.id}`,
                    senderId: String(d.lastSenderId || otherId),
                    text: String(d.lastMessageText),
                    timestamp: formatRelativeTimestamp(d.updatedAt),
                  },
                ]
              : [],
          });
        });
        threadsList.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        setThreadUnreadByMap(unreadMap);
        setFirestoreThreads(threadsList);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    // 8. Real-time Notifications
    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', uid)),
      (snap) => {
        const list: NotificationItem[] = [];
        const freshArrivals: NotificationItem[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const createdAtMs =
            d.createdAt &&
            typeof d.createdAt === 'object' &&
            'toMillis' in d.createdAt &&
            typeof (d.createdAt as { toMillis: () => number }).toMillis === 'function'
              ? (d.createdAt as { toMillis: () => number }).toMillis()
              : Date.now();
          const item: NotificationItem = {
            id: docSnap.id,
            type: d.type,
            actorId: String(d.actorId || ''),
            postId: typeof d.postId === 'string' ? d.postId : undefined,
            threadId: typeof d.threadId === 'string' ? d.threadId : undefined,
            message: String(d.message || ''),
            excerpt: typeof d.excerpt === 'string' ? d.excerpt : undefined,
            createdAt: formatRelativeTimestamp(d.createdAt),
            createdAtMs,
            isRead: Boolean(d.isRead),
            isLive: true,
          };
          list.push(item);

          if (initialNotifsLoadedRef.current && !seenNotifIdsRef.current.has(item.id) && !item.isRead) {
            freshArrivals.push(item);
          }
          seenNotifIdsRef.current.add(item.id);
        });

        initialNotifsLoadedRef.current = true;
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setNotifications(list);

        if (freshArrivals.length > 0) {
          const latest = freshArrivals[0];
          showToast(`New notification: ${latest.message}`);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    // 9. Author's Scheduled Posts
    const unsubScheduled = onSnapshot(
      query(
        collection(db, 'scheduledPosts'),
        where('authorId', '==', uid),
        where('status', '==', 'scheduled')
      ),
      (snap) => {
        const list: ScheduledPostItem[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const scheduledForMs =
            d.scheduledFor &&
            typeof d.scheduledFor === 'object' &&
            'toMillis' in d.scheduledFor &&
            typeof (d.scheduledFor as { toMillis: () => number }).toMillis === 'function'
              ? (d.scheduledFor as { toMillis: () => number }).toMillis()
              : Date.now() + 60_000;
          const createdAtMs =
            d.createdAt &&
            typeof d.createdAt === 'object' &&
            'toMillis' in d.createdAt &&
            typeof (d.createdAt as { toMillis: () => number }).toMillis === 'function'
              ? (d.createdAt as { toMillis: () => number }).toMillis()
              : Date.now();
          list.push({
            id: docSnap.id,
            authorId: String(d.authorId || uid),
            caption: String(d.caption || ''),
            location: String(d.location || 'Milan, Italy'),
            category: (d.category as Exclude<DiscoverCategory, 'All'>) || 'Architecture',
            mediaType: d.mediaType === 'video' ? 'video' : 'image',
            imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
            videoUrl: typeof d.videoUrl === 'string' ? d.videoUrl : undefined,
            photoFilter: (d.photoFilter as PhotoFilterId) || 'original',
            aspectRatio:
              d.aspectRatio === '1/1' || d.aspectRatio === '4/5' || d.aspectRatio === '16/9'
                ? d.aspectRatio
                : '4/5',
            isPrivateAuthor: Boolean(d.isPrivateAuthor),
            scheduledForMs,
            status:
              d.status === 'published' || d.status === 'cancelled' ? d.status : 'scheduled',
            publishedPostId:
              typeof d.publishedPostId === 'string' ? d.publishedPostId : undefined,
            createdAtMs,
          });
        });
        list.sort((a, b) => a.scheduledForMs - b.scheduledForMs);
        setScheduledPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'scheduledPosts')
    );

    return () => {
      unsubProfiles();
      unsubPrivate();
      unsubFollows();
      unsubIncomingFollows();
      unsubPublicPosts();
      unsubOwnPosts();
      unsubSaved();
      unsubShowcaseLikes();
      unsubShowcaseComments();
      unsubBlocks();
      unsubHidden();
      unsubConversations();
      unsubNotifs();
      unsubScheduled();
    };
  }, [authUser]);

  const isAdmin = Boolean(
    authUser &&
      (hasAdminDoc ||
        (authUser.email === 'ahmedmuhee99@gmail.com' && authUser.emailVerified === true))
  );

  // Subscribe to own submitted reports (or full moderation queue for verified admins)
  useEffect(() => {
    if (!authUser) {
      setReports([]);
      return;
    }
    const uid = authUser.uid;
    const reportsQuery = isAdmin
      ? collection(db, 'reports')
      : query(collection(db, 'reports'), where('reporterId', '==', uid));

    const unsubReports = onSnapshot(
      reportsQuery,
      (snap) => {
        const items: ModerationReportItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdAtMs =
            d.createdAt &&
            typeof d.createdAt === 'object' &&
            'toMillis' in d.createdAt &&
            typeof (d.createdAt as { toMillis: () => number }).toMillis === 'function'
              ? (d.createdAt as { toMillis: () => number }).toMillis()
              : Date.now();
          return {
            id: docSnap.id,
            reporterId: String(d.reporterId || ''),
            targetType: (d.targetType as ReportTargetType) || 'post',
            targetId: String(d.targetId || ''),
            targetUserId: String(d.targetUserId || ''),
            threadId: typeof d.threadId === 'string' ? d.threadId : undefined,
            messageExcerpt:
              typeof d.messageExcerpt === 'string' ? d.messageExcerpt : undefined,
            reason: d.reason || 'inappropriate',
            details: String(d.details || ''),
            status: d.status === 'reviewed' ? 'reviewed' : 'open',
            moderationNote:
              typeof d.moderationNote === 'string' ? d.moderationNote : undefined,
            createdAt: formatRelativeTimestamp(d.createdAt),
            createdAtMs,
          };
        });
        items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setReports(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
    );

    return () => unsubReports();
  }, [authUser, isAdmin]);

  // Load approved private-account posts via postRefs -> getDoc (Pillar 8 compliant)
  useEffect(() => {
    if (!authUser) return;
    const followedPrivateIds = Object.entries(followEdges)
      .filter(([targetId, status]) => status === 'active' && realProfiles[targetId]?.isPrivate)
      .map(([targetId]) => targetId);

    if (followedPrivateIds.length === 0) {
      setPrivateFollowerPosts([]);
      return;
    }

    let cancelled = false;
    (async () => {
      const loaded: PostItem[] = [];
      for (const targetUid of followedPrivateIds) {
        try {
          const refsSnap = await getDocs(
            collection(db, 'publicProfiles', targetUid, 'postRefs')
          );
          for (const refDoc of refsSnap.docs) {
            const pSnap = await getDoc(doc(db, 'posts', refDoc.id));
            if (pSnap.exists()) {
              const d = pSnap.data();
              if (!d.isHidden) {
                loaded.push({
                  id: pSnap.id,
                  authorId: String(d.authorId || targetUid),
                  caption: String(d.caption || ''),
                  location: String(d.location || ''),
                  category: d.category || 'Architecture',
                  createdAt: formatRelativeTimestamp(d.createdAt),
                  createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
                  mediaType: d.mediaType === 'video' ? 'video' : 'image',
                  imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
                  videoUrl: typeof d.videoUrl === 'string' ? d.videoUrl : undefined,
                  photoFilter: d.photoFilter || 'original',
                  aspectRatio: d.aspectRatio || '4/5',
                  likesCount: Number(d.likesCount || 0),
                  isLiked: false,
                  isSaved: false,
                  isPrivateAuthor: Boolean(d.isPrivateAuthor),
                  reportCount: Number(d.reportCount || 0),
                  isHidden: false,
                  isShowcase: false,
                  comments: [],
                });
              }
            }
          }
        } catch {
          // Ignore individual private fetch failures
        }
      }
      if (!cancelled) setPrivateFollowerPosts(loaded);
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser, followEdges, realProfiles]);

  // Live comments & own-like subscriptions for Firestore posts
  const allRealPostIdsKey = useMemo(() => {
    const ids = new Set<string>();
    firestorePosts.forEach((p) => ids.add(p.id));
    privateFollowerPosts.forEach((p) => ids.add(p.id));
    return Array.from(ids).sort().join(',');
  }, [firestorePosts, privateFollowerPosts]);

  useEffect(() => {
    if (!authUser || !allRealPostIdsKey) return;
    const uid = authUser.uid;
    const postIds = allRealPostIdsKey.split(',').filter(Boolean);
    const unsubs: (() => void)[] = [];

    postIds.forEach((postId) => {
      const unsubLike = onSnapshot(
        doc(db, 'posts', postId, 'likes', uid),
        (snap) => {
          setPostLikesMap((prev) => ({ ...prev, [postId]: snap.exists() }));
        },
        (err) => handleFirestoreError(err, OperationType.GET, `posts/${postId}/likes/${uid}`)
      );

      const unsubComments = onSnapshot(
        query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc')),
        (snap) => {
          const items: CommentItem[] = snap.docs.map((cSnap) => {
            const d = cSnap.data();
            return {
              id: cSnap.id,
              authorId: String(d.authorId || ''),
              authorName: String(d.authorName || 'Member'),
              authorHandle: String(d.authorHandle || 'member'),
              authorInitials: String(d.authorInitials || 'LX'),
              authorAvatarUrl:
                typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : undefined,
              text: String(d.text || ''),
              createdAt: formatRelativeTimestamp(d.createdAt),
            };
          });
          setPostCommentsMap((prev) => ({ ...prev, [postId]: items }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`)
      );

      unsubs.push(unsubLike, unsubComments);
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authUser, allRealPostIdsKey]);

  // Live messages listener for active Firestore conversation
  useEffect(() => {
    if (!authUser || !activeThreadId) {
      setActiveThreadMessages([]);
      return;
    }

    const isLiveThread = firestoreThreads.some((t) => t.id === activeThreadId);
    if (!isLiveThread) {
      setActiveThreadMessages([]);
      return;
    }

    const unsub = onSnapshot(
      query(
        collection(db, 'conversations', activeThreadId, 'messages'),
        where('participants', 'array-contains', authUser.uid)
      ),
      (snap) => {
        const list = snap.docs
          .map((mSnap) => {
            const d = mSnap.data();
            const createdAtMs =
              d.createdAt &&
              typeof d.createdAt === 'object' &&
              'toMillis' in d.createdAt &&
              typeof (d.createdAt as { toMillis: () => number }).toMillis === 'function'
                ? (d.createdAt as { toMillis: () => number }).toMillis()
                : Date.now();
            return {
              id: mSnap.id,
              senderId: String(d.senderId || ''),
              text: String(d.text || ''),
              timestamp: formatRelativeTimestamp(d.createdAt),
              createdAtMs,
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs)
          .map(({ id, senderId, text, timestamp }) => ({
            id,
            senderId,
            text,
            timestamp,
          }));
        setActiveThreadMessages(list);
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `conversations/${activeThreadId}/messages`
        )
    );

    return () => unsub();
  }, [authUser, activeThreadId, firestoreThreads]);

  const currentUserId = authUser?.uid || 'guest';

  // Merge showcase creators + real Firestore profiles + follow status
  const users: Record<string, UserProfile> = useMemo(() => {
    const merged: Record<string, UserProfile> = {};

    Object.entries(SHOWCASE_USERS).forEach(([id, u]) => {
      const fStatus = followEdges[id] || 'none';
      merged[id] = {
        ...u,
        followStatus: fStatus,
        isFollowing: fStatus === 'active',
        followersCount: u.followersCount + (fStatus === 'active' ? 1 : 0),
      };
    });

    Object.entries(realProfiles).forEach(([id, u]) => {
      const fStatus = followEdges[id] || 'none';
      merged[id] = {
        ...u,
        followStatus: fStatus,
        isFollowing: fStatus === 'active',
        followsMe: incomingFollowerIds.has(id),
      };
    });

    if (authUser && !merged[authUser.uid]) {
      const fallbackName =
        authUser.displayName || authUser.email?.split('@')[0] || 'LUXEN Member';
      merged[authUser.uid] = {
        id: authUser.uid,
        name: fallbackName,
        handle: fallbackName.toLowerCase().replace(/[^a-z0-9._]/g, '') || 'member',
        role: 'Visual Curator',
        location: 'Global Studio',
        bio: 'Curating light, form, and craftsmanship on LUXEN.',
        avatarUrl: authUser.photoURL || undefined,
        initials: computeInitials(fallbackName),
        monogramTone: 'electric',
        verified: false,
        followersCount: 0,
        followingCount: 0,
        isFollowing: false,
        followsMe: false,
        followStatus: 'none',
        isPrivate: false,
        showLocation: true,
        allowMessagesFrom: 'everyone',
        allowFollowRequestsFrom: 'everyone',
        showOnlineStatus: true,
        isOnline: true,
        isSuspended: false,
        isRealUser: true,
      };
    }

    return merged;
  }, [realProfiles, followEdges, incomingFollowerIds, authUser]);

  const currentUser = users[currentUserId] || Object.values(SHOWCASE_USERS)[0];

  // Respect online status & last seen privacy preference with heartbeat
  useEffect(() => {
    if (!authUser) return;
    const uid = authUser.uid;
    const allowPresence = currentUser.showOnlineStatus !== false;

    updateUserPresence(uid, allowPresence, true);

    const intervalId = window.setInterval(() => {
      if (!document.hidden && allowPresence) {
        updateUserPresence(uid, true, true);
      }
    }, 60_000);

    const handleVisibility = () => {
      updateUserPresence(uid, allowPresence, !document.hidden);
    };
    const handleUnload = () => {
      updateUserPresence(uid, allowPresence, false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [authUser, currentUser.showOnlineStatus]);

  // Automatically publish scheduled posts when their scheduled date/time arrives while open
  useEffect(() => {
    if (!authUser || scheduledPosts.length === 0) return;

    const checkDuePosts = async () => {
      const now = Date.now();
      const due = scheduledPosts.filter(
        (sp) =>
          sp.status === 'scheduled' &&
          sp.scheduledForMs <= now &&
          !publishingScheduledIdsRef.current.has(sp.id)
      );
      if (due.length === 0) return;

      for (const sp of due) {
        publishingScheduledIdsRef.current.add(sp.id);
        try {
          const localVideo = localSessionVideoUrls[sp.id];
          const postId = await publishScheduledPostNow(authUser.uid, currentUser, {
            ...sp,
            videoUrl: sp.videoUrl || localVideo,
          });
          if (localVideo) {
            setLocalSessionVideoUrls((prev) => ({ ...prev, [postId]: localVideo }));
          }
          showToast('Scheduled edition published to LUXEN');
        } catch (err) {
          console.error('Failed to auto-publish scheduled post:', err);
        } finally {
          publishingScheduledIdsRef.current.delete(sp.id);
        }
      }
    };

    checkDuePosts();
    const timer = window.setInterval(checkDuePosts, 20_000);
    return () => window.clearInterval(timer);
  }, [authUser, scheduledPosts, currentUser, localSessionVideoUrls]);

  // Combine real Firestore posts + private followed posts + showcase posts, filtered by blocks/hidden/privacy
  const posts: PostItem[] = useMemo(() => {
    const realMerged = new Map<string, PostItem>();
    [...firestorePosts, ...privateFollowerPosts].forEach((p) => {
      const liked = Boolean(postLikesMap[p.id]);
      const comments = postCommentsMap[p.id] || [];
      realMerged.set(p.id, {
        ...p,
        videoUrl: p.videoUrl || localSessionVideoUrls[p.id],
        isLiked: liked,
        isSaved: savedPostIds.has(p.id),
        comments,
      });
    });

    const realList = Array.from(realMerged.values()).sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );

    const extraShowcase = EXTRA_POST_BATCH.slice(0, extraBatchIndex).map((p) => ({
      ...p,
      isShowcase: true,
      isLiked: false,
      isSaved: false,
    }));

    const showcaseList = [...extraShowcase, ...SHOWCASE_POSTS].map((p) => {
      const liked = showcaseLikesIds.has(p.id);
      const extraComments = showcaseCommentsMap[p.id] || [];
      return {
        ...p,
        isLiked: liked,
        likesCount: p.likesCount + (liked ? 1 : 0),
        isSaved: savedPostIds.has(p.id),
        comments: [...p.comments, ...extraComments],
      };
    });

    return [...realList, ...showcaseList].filter(
      (p) => !blockedUserIds.has(p.authorId) && !hiddenPostIds.has(p.id) && !p.isHidden
    );
  }, [
    firestorePosts,
    privateFollowerPosts,
    postLikesMap,
    postCommentsMap,
    savedPostIds,
    showcaseLikesIds,
    showcaseCommentsMap,
    extraBatchIndex,
    blockedUserIds,
    hiddenPostIds,
    localSessionVideoUrls,
  ]);

  // Combine Firestore live conversations + showcase editorial threads (filtered by blocks)
  const threads: MessageThread[] = useMemo(() => {
    const liveWithActiveMessages = firestoreThreads.map((t) =>
      t.id === activeThreadId && activeThreadMessages.length > 0
        ? { ...t, messages: activeThreadMessages }
        : t
    );
    const liveParticipantIds = new Set(
      liveWithActiveMessages.map((t) => t.participantId)
    );
    const remainingShowcase = showcaseThreads.filter(
      (t) => !liveParticipantIds.has(t.participantId)
    );

    return [...liveWithActiveMessages, ...remainingShowcase].filter(
      (t) => !blockedUserIds.has(t.participantId)
    );
  }, [
    firestoreThreads,
    activeThreadId,
    activeThreadMessages,
    showcaseThreads,
    blockedUserIds,
  ]);

  const unreadMessagesCount = useMemo(
    () => threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [threads]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead && !blockedUserIds.has(n.actorId)).length,
    [notifications, blockedUserIds]
  );

  const otherCreators = useMemo(
    () =>
      Object.values(users).filter(
        (u) => u.id !== currentUserId && !blockedUserIds.has(u.id)
      ),
    [users, currentUserId, blockedUserIds]
  );

  const blockedUsersList = useMemo(
    () =>
      Array.from(blockedUserIds)
        .map((id) => users[id])
        .filter((u): u is UserProfile => Boolean(u)),
    [blockedUserIds, users]
  );

  const savedPosts = useMemo(() => posts.filter((p) => p.isSaved), [posts]);
  const hasMorePosts = extraBatchIndex < EXTRA_POST_BATCH.length;

  const visibleStories = useMemo(
    () => stories.filter((s) => !blockedUserIds.has(s.authorId)),
    [stories, blockedUserIds]
  );

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => !blockedUserIds.has(n.actorId)),
    [notifications, blockedUserIds]
  );

  // Sync Firestore server-side engagement aggregates when authenticated or posts update
  useEffect(() => {
    if (!authUser) {
      setFirestoreAggregate(null);
      return;
    }
    let cancelled = false;
    fetchFirestoreEngagementAggregates()
      .then((agg) => {
        if (!cancelled && agg) setFirestoreAggregate(agg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authUser, firestorePosts]);

  const popularCategories = useMemo(() => computePopularCategories(posts), [posts]);
  const trendingTopics = useMemo(() => computeTrendingTopics(posts), [posts]);
  const topEngagedPost = useMemo(() => {
    if (posts.length === 0) return undefined;
    return [...posts].sort(
      (a, b) => computePostEngagementScore(b) - computePostEngagementScore(a)
    )[0];
  }, [posts]);

  const triggerDiscoverInitialFetchIfNeeded = () => {
    if (!hasLoadedDiscoverOnce) {
      setHasLoadedDiscoverOnce(true);
      setIsDiscoverInitialLoading(true);
      scheduleTimer(() => {
        setIsDiscoverInitialLoading(false);
      }, 550);
    }
  };

  const handleSelectTab = (tab: NavTab) => {
    setInspectedUserId(null);
    setActiveTab(tab);
    if (tab === 'discover') {
      triggerDiscoverInitialFetchIfNeeded();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRefreshFeed = () => {
    if (isRefreshingFeed) return;
    setIsRefreshingFeed(true);
    scheduleTimer(() => {
      if (extraBatchIndex < EXTRA_POST_BATCH.length) {
        setExtraBatchIndex((idx) => idx + 1);
        showToast('New edition fetched');
      } else {
        showToast('Feed synchronized');
      }
      setIsRefreshingFeed(false);
    }, 650);
  };

  const handleLoadMorePosts = () => {
    if (isLoadingMorePosts || !hasMorePosts) return;
    setIsLoadingMorePosts(true);
    scheduleTimer(() => {
      setExtraBatchIndex((idx) => idx + 1);
      setIsLoadingMorePosts(false);
    }, 650);
  };

  const handleToggleLike = async (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const author = users[post.authorId];
    try {
      await toggleLikePost(currentUser, post, Boolean(author?.isRealUser));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update like');
    }
  };

  const handleToggleSave = async (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    try {
      await toggleSavePost(currentUserId, postId, post.isSaved);
      showToast(!post.isSaved ? 'Saved to your archive' : 'Removed from archive');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to bookmark post');
    }
  };

  const handleToggleFollow = async (targetUserId: string) => {
    const target = users[targetUserId];
    if (!target || targetUserId === currentUserId) return;
    const status = target.followStatus || 'none';
    try {
      const next = await toggleFollowUser(currentUser, target, status);
      if (next === 'pending') {
        showToast(`Follow request sent to ${target.name}`);
      } else if (next === 'active') {
        showToast(`Following ${target.name}`);
      } else {
        showToast(
          status === 'pending'
            ? 'Follow request cancelled'
            : `Unfollowed ${target.name}`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update follow status');
    }
  };

  const handleRespondFollowRequest = async (
    requesterId: string,
    notificationId: string,
    accept: boolean
  ) => {
    try {
      await respondToFollowRequest(currentUser, requesterId, notificationId, accept);
      showToast(accept ? 'Follow request accepted' : 'Follow request declined');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process follow request');
    }
  };

  const handleAddComment = async (postId: string, text: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const author = users[post.authorId];
    try {
      await addPostComment(currentUser, post, text, Boolean(author?.isRealUser));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post comment');
    }
  };

  const handlePublishPost = async (payload: {
    caption: string;
    location: string;
    category: Exclude<DiscoverCategory, 'All'>;
    mediaType: 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
    photoFilter: PhotoFilterId;
    aspectRatio: '1/1' | '4/5' | '16/9';
    scheduledFor?: Date;
  }) => {
    try {
      if (payload.scheduledFor) {
        const { scheduledPostId, localVideoOnly } = await schedulePostInFirestore(
          currentUserId,
          currentUser,
          {
            ...payload,
            scheduledFor: payload.scheduledFor,
          }
        );
        if (localVideoOnly && payload.videoUrl) {
          setLocalSessionVideoUrls((prev) => ({
            ...prev,
            [scheduledPostId]: payload.videoUrl!,
          }));
        }
        setPendingMedia(null);
        setActiveTab('profile');
        setInspectedUserId(null);
        const formatted = payload.scheduledFor.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
        showToast(`Edition scheduled for ${formatted}`);
        return;
      }

      const { postId, localVideoOnly } = await publishPostToFirestore(
        currentUserId,
        currentUser,
        payload
      );
      if (localVideoOnly && payload.videoUrl) {
        setLocalSessionVideoUrls((prev) => ({ ...prev, [postId]: payload.videoUrl! }));
      }
      setPendingMedia(null);
      setActiveTab('home');
      setInspectedUserId(null);
      showToast('Edition published to LUXEN');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save edition';
      showToast(msg);
      throw err;
    }
  };

  const handlePublishScheduledPostNow = async (scheduledPost: ScheduledPostItem) => {
    if (!authUser || publishingScheduledIdsRef.current.has(scheduledPost.id)) return;
    publishingScheduledIdsRef.current.add(scheduledPost.id);
    try {
      const localVideo = localSessionVideoUrls[scheduledPost.id];
      const postId = await publishScheduledPostNow(authUser.uid, currentUser, {
        ...scheduledPost,
        videoUrl: scheduledPost.videoUrl || localVideo,
      });
      if (localVideo) {
        setLocalSessionVideoUrls((prev) => ({ ...prev, [postId]: localVideo }));
      }
      showToast('Scheduled edition published to LUXEN');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish scheduled edition');
    } finally {
      publishingScheduledIdsRef.current.delete(scheduledPost.id);
    }
  };

  const handleCancelScheduledPost = async (scheduledPostId: string) => {
    try {
      await cancelScheduledPost(scheduledPostId);
      showToast('Scheduled edition cancelled');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel scheduled edition');
    }
  };

  const handleOpenAuthor = (userId: string) => {
    setInspectedUserId(userId === currentUserId ? null : userId);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectThread = (threadId: string | null) => {
    setActiveThreadId(threadId);
    if (!threadId) return;

    const unreadBy = threadUnreadByMap[threadId];
    if (unreadBy && unreadBy.includes(currentUserId)) {
      markConversationRead(currentUserId, threadId, unreadBy).catch(() => {});
    }
    setShowcaseThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
  };

  const handleSendMessage = async (threadId: string, text: string) => {
    const thread = threads.find((t) => t.id === threadId);
    if (!thread) return;
    const recipient = users[thread.participantId];
    if (!recipient) return;

    if (blockedUserIds.has(recipient.id)) {
      showToast('Unblock this user before sending messages');
      return;
    }

    try {
      const liveThreadId = await sendDirectMessage(currentUser, recipient, text);
      if (liveThreadId !== activeThreadId) {
        setActiveThreadId(liveThreadId);
      }

      if (!recipient.isRealUser) {
        scheduleTimer(() => {
          setShowcaseThreads((prev) =>
            prev.map((t) =>
              t.participantId === recipient.id
                ? {
                    ...t,
                    lastActive: 'Just now',
                    messages: [
                      ...t.messages,
                      {
                        id: `msg_reply_${Date.now()}`,
                        senderId: recipient.id,
                        text: 'Received—thank you for sharing that note. Let us review the details shortly.',
                        timestamp: new Date().toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      },
                    ],
                  }
                : t
            )
          );
        }, 900);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message');
    }
  };

  const handleMessageUser = (userId: string) => {
    if (blockedUserIds.has(userId)) {
      showToast('Unblock this user to start a conversation');
      return;
    }
    const existingLive = firestoreThreads.find((t) => t.participantId === userId);
    const existingShowcase = showcaseThreads.find((t) => t.participantId === userId);
    if (existingLive) {
      handleSelectThread(existingLive.id);
    } else if (existingShowcase) {
      handleSelectThread(existingShowcase.id);
    } else {
      const newThreadId = getDeterministicThreadId(currentUserId, userId);
      const newThread: MessageThread = {
        id: newThreadId,
        participantId: userId,
        unreadCount: 0,
        lastActive: 'Now',
        messages: [],
      };
      setShowcaseThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(newThreadId);
    }
    setInspectedUserId(null);
    setActiveTab('messages');
  };

  const handleOpenStory = (storyId: string) => {
    setActiveStoryId(storyId);
    setStories((prev) =>
      prev.map((s) => (s.id === storyId ? { ...s, viewed: true } : s))
    );
  };

  const handleSharePost = (post: PostItem) => {
    const author = users[post.authorId];
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(`LUXEN — ${author?.name}: "${post.caption.slice(0, 64)}..."`)
        .catch(() => {});
    }
    showToast('Edition link copied');
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    try {
      await markAllNotificationsRead(unreadIds);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to mark notifications read');
    }
  };

  const handleMarkNotificationRead = (notificationId: string) => {
    const target = notifications.find((n) => n.id === notificationId);
    if (!target || target.isRead) return;
    markNotificationRead(notificationId).catch(() => {});
  };

  const handleSaveProfile = async (updates: {
    name: string;
    handle: string;
    role: string;
    location: string;
    bio: string;
    avatarUrl?: string;
    removeAvatar?: boolean;
    isPrivate: boolean;
  }) => {
    await updateUserProfileAndPrivacy(currentUserId, currentUser, updates);
    showToast('Profile updated');
  };

  const handleUpdatePrivacy = async (updates: {
    isPrivate?: boolean;
    showLocation?: boolean;
    allowMessagesFrom?: MessagePrivacyOption;
    allowFollowRequestsFrom?: FollowRequestPrivacyOption;
    showOnlineStatus?: boolean;
  }) => {
    try {
      await updateUserProfileAndPrivacy(currentUserId, currentUser, updates);
      showToast('Privacy settings saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save privacy settings');
    }
  };

  const handleSyncEmailVerified = async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return false;
    await fbUser.reload();
    await syncEmailVerificationStatus(fbUser.uid, fbUser.emailVerified, fbUser.email);
    return fbUser.emailVerified;
  };

  const handleDeleteAccount = async (currentPassword?: string) => {
    if (!auth.currentUser) return;
    await deleteUserAccountAndData(auth.currentUser, currentUser, currentPassword);
    setActiveTab('home');
    setInspectedUserId(null);
    setActiveThreadId(null);
    showToast('Account and personal data deleted');
  };

  const handleAdminReviewReport = async (reportId: string, note?: string) => {
    try {
      await reviewModerationReport(reportId, note);
      showToast('Report marked as reviewed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to review report');
    }
  };

  const handleAdminSetPostHidden = async (postId: string, hidden: boolean) => {
    try {
      await adminSetPostHidden(postId, hidden);
      showToast(hidden ? 'Edition hidden from feed' : 'Edition restored to feed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update post visibility');
    }
  };

  const handleAdminDeletePost = async (postId: string, authorId?: string) => {
    try {
      await adminDeletePost(postId, authorId);
      showToast('Edition permanently removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete edition');
    }
  };

  const handleAdminSetUserSuspended = async (userId: string, suspended: boolean) => {
    try {
      await adminSetUserSuspended(userId, suspended);
      showToast(suspended ? 'Member suspended' : 'Member suspension lifted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update suspension status');
    }
  };

  const handleAdminToggleUserVerified = async (userId: string, verified: boolean) => {
    try {
      await adminToggleUserVerified(userId, verified);
      showToast(verified ? 'Verified status granted' : 'Verified status removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update verification');
    }
  };

  const handleBlockUser = async (targetUserId: string) => {
    const target = users[targetUserId];
    if (!target) return;
    try {
      await blockUser(currentUser, target, target.followStatus || 'none');
      showToast(`Blocked @${target.handle}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to block user');
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    const target = users[targetUserId];
    try {
      await unblockUser(currentUserId, targetUserId);
      showToast(target ? `Unblocked @${target.handle}` : 'User unblocked');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to unblock user');
    }
  };

  const handleSubmitReport = async (payload: ReportPayload) => {
    const targetPost =
      payload.targetType === 'post'
        ? posts.find((p) => p.id === payload.targetId)
        : undefined;
    const targetUser = users[payload.targetUserId];
    try {
      await submitReport(
        currentUser,
        payload,
        targetPost,
        targetUser,
        targetUser?.followStatus || 'none'
      );
      showToast('Report submitted to LUXEN moderation');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit report');
    }
  };

  const handleLogout = async () => {
    try {
      if (authUser) {
        await updateUserPresence(
          authUser.uid,
          currentUser.showOnlineStatus !== false,
          false
        );
      }
      await signOut(auth);
      setActiveTab('home');
      setInspectedUserId(null);
      setActiveThreadId(null);
    } catch {
      showToast('Unable to sign out right now');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-3">
        <span className="font-display text-4xl font-bold tracking-[0.26em] bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#C084FC] bg-clip-text text-transparent">
          LUXEN
        </span>
        <p className="text-xs text-[#8B9BB8]">Establishing encrypted session...</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthView />;
  }

  if (currentUser.isSuspended && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full luxen-glass-elevated rounded-2xl p-8 space-y-4">
          <span className="font-display text-3xl font-bold tracking-[0.22em] bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#C084FC] bg-clip-text text-transparent">
            LUXEN
          </span>
          <h1 className="font-display text-2xl font-semibold text-[#F1F5FF]">
            Account Suspended
          </h1>
          <p className="text-sm text-[#8B9BB8] leading-relaxed">
            This account has been suspended by LUXEN moderation following safety and abuse policy enforcement.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[44px] rounded-xl bg-rose-500/15 border border-rose-400/35 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 transition-colors"
          >
            Log Out
          </button>
        </div>
      </div>
    );
  }

  const activeProfile =
    inspectedUserId && users[inspectedUserId] ? users[inspectedUserId] : currentUser;

  const commentPost = posts.find((p) => p.id === commentModalPostId) || null;
  const detailPost = posts.find((p) => p.id === detailModalPostId) || null;

  return (
    <div className="min-h-screen text-[#F1F5FF]">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row min-h-screen">
        <TopNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenCompose={() => setIsMediaSheetOpen(true)}
          onLogout={handleLogout}
          unreadMessages={unreadMessagesCount}
          unreadNotifications={unreadNotificationsCount}
          currentUser={currentUser}
        />

        {/* Center Main Stage */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:py-7">
          <div
            className={`mx-auto ${
              activeTab === 'discover' || activeTab === 'messages'
                ? 'max-w-3xl'
                : 'max-w-xl'
            }`}
          >
            {activeTab === 'home' && (
              <HomeView
                posts={posts}
                users={users}
                stories={visibleStories}
                currentUserId={currentUserId}
                isInitialLoading={isHomeInitialLoading}
                isRefreshing={isRefreshingFeed}
                isLoadingMore={isLoadingMorePosts}
                hasMorePosts={hasMorePosts}
                onRefreshFeed={handleRefreshFeed}
                onLoadMore={handleLoadMorePosts}
                onToggleLike={handleToggleLike}
                onToggleSave={handleToggleSave}
                onToggleFollow={handleToggleFollow}
                onOpenComments={(id) => setCommentModalPostId(id)}
                onOpenAuthor={handleOpenAuthor}
                onOpenStory={handleOpenStory}
                onSharePost={handleSharePost}
                onNavigateDiscover={() => handleSelectTab('discover')}
                onReportPost={(post) =>
                  setReportTarget({
                    targetType: 'post',
                    targetId: post.id,
                    targetUserId: post.authorId,
                    targetLabel: `Edition by @${users[post.authorId]?.handle || 'member'}`,
                  })
                }
                onBlockUser={handleBlockUser}
              />
            )}

            {activeTab === 'discover' && (
              <DiscoverView
                key={`${discoverCategory}-${discoverSearchQuery}-${discoverSort}-${discoverFilterVersion}`}
                posts={posts}
                users={users}
                currentUserId={currentUserId}
                initialCategory={discoverCategory}
                initialSearchQuery={discoverSearchQuery}
                initialSort={discoverSort}
                isInitialLoading={isDiscoverInitialLoading}
                isRefreshing={isRefreshingFeed}
                isLoadingMore={isLoadingMorePosts}
                hasMorePosts={hasMorePosts}
                onRefreshFeed={handleRefreshFeed}
                onLoadMore={handleLoadMorePosts}
                onSelectPost={(id) => setDetailModalPostId(id)}
                onToggleFollow={handleToggleFollow}
                onOpenAuthor={handleOpenAuthor}
              />
            )}

            {activeTab === 'messages' && (
              <MessagesView
                threads={threads}
                users={users}
                currentUserId={currentUserId}
                activeThreadId={activeThreadId}
                blockedUserIds={blockedUserIds}
                onSelectThread={handleSelectThread}
                onSendMessage={handleSendMessage}
                onStartConversation={handleMessageUser}
                onOpenAuthor={handleOpenAuthor}
                onBlockUser={handleBlockUser}
                onUnblockUser={handleUnblockUser}
                onReportUser={(u) =>
                  setReportTarget({
                    targetType: 'user',
                    targetId: u.id,
                    targetUserId: u.id,
                    targetLabel: `@${u.handle}`,
                  })
                }
                onReportMessage={(msg, threadId, sender) =>
                  setReportTarget({
                    targetType: 'message',
                    targetId: msg.id,
                    targetUserId: sender.id,
                    targetLabel: `Message from @${sender.handle}`,
                    threadId,
                    messageExcerpt: msg.text,
                  })
                }
              />
            )}

            {activeTab === 'notifications' && (
              <NotificationsView
                notifications={visibleNotifications}
                users={users}
                posts={posts}
                onMarkAllRead={handleMarkAllRead}
                onMarkRead={handleMarkNotificationRead}
                onToggleFollow={handleToggleFollow}
                onRespondFollowRequest={handleRespondFollowRequest}
                onOpenPost={(id) => setDetailModalPostId(id)}
                onOpenAuthor={handleOpenAuthor}
                onOpenMessageThread={(threadId, actorId) => {
                  if (threadId) {
                    handleSelectThread(threadId);
                    setActiveTab('messages');
                  } else {
                    handleMessageUser(actorId);
                  }
                }}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                profile={activeProfile}
                currentUser={currentUser}
                isOwnProfile={activeProfile.id === currentUserId}
                isBlocked={blockedUserIds.has(activeProfile.id)}
                posts={posts}
                savedPosts={savedPosts}
                scheduledPosts={
                  activeProfile.id === currentUserId
                    ? scheduledPosts.map((sp) => ({
                        ...sp,
                        videoUrl: sp.videoUrl || localSessionVideoUrls[sp.id],
                      }))
                    : []
                }
                onBack={
                  activeProfile.id !== currentUserId
                    ? () => {
                        setInspectedUserId(null);
                        setActiveTab('home');
                      }
                    : undefined
                }
                onToggleFollow={handleToggleFollow}
                onMessageUser={handleMessageUser}
                onOpenEditProfile={() => setIsEditProfileOpen(true)}
                onOpenSecurityPrivacy={() => setIsSecurityPrivacyOpen(true)}
                onLogout={handleLogout}
                onBlockUser={handleBlockUser}
                onUnblockUser={handleUnblockUser}
                onReportUser={(u) =>
                  setReportTarget({
                    targetType: 'user',
                    targetId: u.id,
                    targetUserId: u.id,
                    targetLabel: `@${u.handle}`,
                  })
                }
                onSelectPost={(id) => setDetailModalPostId(id)}
                onPublishScheduledPost={handlePublishScheduledPostNow}
                onCancelScheduledPost={handleCancelScheduledPost}
              />
            )}
          </div>
        </main>

        {/* Desktop Right Rail */}
        <RightRail
          creators={otherCreators}
          popularCategories={popularCategories}
          trendingTopics={trendingTopics}
          topPost={topEngagedPost}
          topPostAuthor={topEngagedPost ? users[topEngagedPost.authorId] : undefined}
          firestoreAggregate={firestoreAggregate}
          onToggleFollow={handleToggleFollow}
          onOpenAuthor={handleOpenAuthor}
          onSelectCategory={(cat) => {
            setDiscoverCategory(cat);
            setDiscoverSearchQuery('');
            setDiscoverSort('top');
            setDiscoverFilterVersion((v) => v + 1);
            setActiveTab('discover');
            triggerDiscoverInitialFetchIfNeeded();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectTopic={(searchQuery) => {
            setDiscoverCategory('All');
            setDiscoverSearchQuery(searchQuery);
            setDiscoverSort('top');
            setDiscoverFilterVersion((v) => v + 1);
            setActiveTab('discover');
            triggerDiscoverInitialFetchIfNeeded();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenPost={(postId) => setDetailModalPostId(postId)}
        />
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        unreadMessages={unreadMessagesCount}
        unreadNotifications={unreadNotificationsCount}
      />

      {/* Interactive Modals & Sheets */}
      <CommentsModal
        post={commentPost}
        users={users}
        onClose={() => setCommentModalPostId(null)}
        onAddComment={handleAddComment}
        onOpenAuthor={handleOpenAuthor}
      />

      <PostDetailModal
        post={detailPost}
        users={users}
        currentUserId={currentUserId}
        onClose={() => setDetailModalPostId(null)}
        onToggleLike={handleToggleLike}
        onToggleSave={handleToggleSave}
        onToggleFollow={handleToggleFollow}
        onAddComment={handleAddComment}
        onOpenAuthor={handleOpenAuthor}
        onReportPost={(post) =>
          setReportTarget({
            targetType: 'post',
            targetId: post.id,
            targetUserId: post.authorId,
            targetLabel: `Edition by @${users[post.authorId]?.handle || 'member'}`,
          })
        }
      />

      <MediaSourceSheet
        isOpen={isMediaSheetOpen}
        onClose={() => setIsMediaSheetOpen(false)}
        onOpenCamera={() => {
          setCameraPurpose('post');
          setIsCameraOpen(true);
        }}
        onSelectGalleryMedia={(media) => {
          setPendingMedia(media);
          setIsComposeOpen(true);
        }}
      />

      <CameraCaptureModal
        isOpen={isCameraOpen}
        photoOnly={cameraPurpose === 'avatar'}
        onClose={() => setIsCameraOpen(false)}
        onCaptureComplete={(media) => {
          if (cameraPurpose === 'avatar') {
            setCapturedAvatarUrl(media.url);
            setIsEditProfileOpen(true);
          } else {
            setPendingMedia(media);
            setIsComposeOpen(true);
          }
        }}
      />

      <CreatePostModal
        isOpen={isComposeOpen}
        initialMedia={pendingMedia}
        onClose={() => {
          setIsComposeOpen(false);
          setPendingMedia(null);
        }}
        onPublish={handlePublishPost}
      />

      <StoryViewerModal
        stories={visibleStories}
        activeStoryId={activeStoryId}
        users={users}
        onClose={() => setActiveStoryId(null)}
        onSelectStory={handleOpenStory}
      />

      <EditProfileModal
        isOpen={isEditProfileOpen}
        profile={currentUser}
        capturedAvatarUrl={capturedAvatarUrl}
        onClearCapturedAvatar={() => setCapturedAvatarUrl(null)}
        onRequestAvatarCamera={() => {
          setCameraPurpose('avatar');
          setIsCameraOpen(true);
        }}
        onClose={() => setIsEditProfileOpen(false)}
        onSave={handleSaveProfile}
      />

      <SecurityPrivacyModal
        isOpen={isSecurityPrivacyOpen}
        currentUser={currentUser}
        privateAccount={privateAccount}
        blockedUsers={blockedUsersList}
        users={users}
        posts={posts}
        reports={reports}
        isAdmin={isAdmin}
        onClose={() => setIsSecurityPrivacyOpen(false)}
        onUpdatePrivacy={handleUpdatePrivacy}
        onUnblockUser={handleUnblockUser}
        onSyncEmailVerified={handleSyncEmailVerified}
        onDeleteAccount={handleDeleteAccount}
        onAdminReviewReport={handleAdminReviewReport}
        onAdminSetPostHidden={handleAdminSetPostHidden}
        onAdminDeletePost={handleAdminDeletePost}
        onAdminSetUserSuspended={handleAdminSetUserSuspended}
        onAdminToggleUserVerified={handleAdminToggleUserVerified}
        onLogout={handleLogout}
        onNotify={showToast}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitReport={handleSubmitReport}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl luxen-glass-elevated border-[#38BDF8]/40 text-xs font-medium text-[#7DD3FC] shadow-[0_0_24px_rgba(56,189,248,0.25)] whitespace-nowrap max-w-[90vw] truncate"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
