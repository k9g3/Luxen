import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  User,
} from 'firebase/auth';
import {
  collection,
  count,
  deleteDoc,
  deleteField,
  doc,
  getAggregateFromServer,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  sum,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  DiscoverCategory,
  FollowRequestPrivacyOption,
  MessagePrivacyOption,
  PhotoFilterId,
  PostItem,
  ReportPayload,
  ScheduledPostItem,
  UserProfile,
} from '../types/luxen';
import {
  BLUEPRINT_LIMITS,
  checkAbusiveContent,
  checkRateLimit,
  compressImageDataUrl,
  computeInitials,
  normalizeUsername,
  sanitizeText,
  validateUsername,
} from '../utils/moderation';
import { canSendFollowRequestTo, canSendMessageTo } from '../utils/securityHelpers';

export function getDeterministicThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
}

async function blobUrlToBoundedDataUrl(
  url: string,
  maxBytes: number
): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    if (blob.size > Math.floor(maxBytes * 0.72)) {
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.length <= maxBytes) {
          resolve(reader.result);
        } else {
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function ensureUserProfileAndAccount(
  firebaseUser: User,
  extras?: {
    fullName?: string;
    username?: string;
    avatarUrl?: string;
  }
): Promise<void> {
  const uid = firebaseUser.uid;
  const profileRef = doc(db, 'publicProfiles', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');

  try {
    const existingSnap = await getDoc(profileRef);
    if (!existingSnap.exists()) {
      const rawName =
        extras?.fullName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'LUXEN Member';
      const fullName = sanitizeText(rawName, BLUEPRINT_LIMITS.FULL_NAME_MAX) || 'LUXEN Member';

      let baseHandle = normalizeUsername(
        extras?.username ||
          firebaseUser.email?.split('@')[0] ||
          fullName.replace(/\s+/g, '.') ||
          `luxen_${uid.slice(0, 6)}`
      );
      if (baseHandle.length < BLUEPRINT_LIMITS.USERNAME_MIN) {
        baseHandle = `luxen.${uid.slice(0, 6).toLowerCase()}`;
      }

      let candidateHandle = baseHandle;
      for (let attempt = 0; attempt < 5; attempt++) {
        const unameSnap = await getDoc(doc(db, 'usernames', candidateHandle));
        if (!unameSnap.exists() || unameSnap.data()?.uid === uid) {
          break;
        }
        const suffix = Math.floor(100 + Math.random() * 899);
        candidateHandle = normalizeUsername(`${baseHandle.slice(0, 24)}${suffix}`);
      }

      const tones: UserProfile['monogramTone'][] = [
        'electric',
        'violet',
        'indigo',
        'cyan',
        'midnight',
      ];
      const tone = tones[uid.charCodeAt(0) % tones.length];

      const profilePayload: Record<string, unknown> = {
        uid,
        username: candidateHandle,
        fullName,
        role: 'Visual Curator',
        location: 'Global Studio',
        bio: 'Exploring architecture, design, and quiet craftsmanship on LUXEN.',
        initials: computeInitials(fullName),
        monogramTone: tone,
        verified: false,
        isPrivate: false,
        showLocation: true,
        allowMessagesFrom: 'everyone',
        allowFollowRequestsFrom: 'everyone',
        showOnlineStatus: true,
        isOnline: true,
        lastActiveAt: serverTimestamp(),
        isSuspended: false,
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const avatarSource = extras?.avatarUrl || firebaseUser.photoURL;
      if (avatarSource && avatarSource.length <= BLUEPRINT_LIMITS.AVATAR_URL_MAX) {
        profilePayload.avatarUrl = avatarSource;
      }

      const batch = writeBatch(db);
      batch.set(profileRef, profilePayload);
      batch.set(doc(db, 'usernames', candidateHandle), {
        uid,
        username: candidateHandle,
        createdAt: serverTimestamp(),
      });
      batch.set(privateRef, {
        uid,
        email: firebaseUser.email || `${uid}@luxen.local`,
        emailVerified: Boolean(firebaseUser.emailVerified),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    // Backfill newly introduced privacy/moderation defaults and update presence if allowed
    const existingData = existingSnap.data();
    const profilePatch: Record<string, unknown> = {};
    if (!('showLocation' in existingData)) {
      profilePatch.showLocation = true;
    }
    if (!('allowMessagesFrom' in existingData)) {
      profilePatch.allowMessagesFrom = 'everyone';
    }
    if (!('allowFollowRequestsFrom' in existingData)) {
      profilePatch.allowFollowRequestsFrom = 'everyone';
    }
    if (!('showOnlineStatus' in existingData)) {
      profilePatch.showOnlineStatus = true;
    }
    if (!('isSuspended' in existingData)) {
      profilePatch.isSuspended = false;
    }
    if (!('followersCount' in existingData)) {
      profilePatch.followersCount = 0;
    }
    if (!('followingCount' in existingData)) {
      profilePatch.followingCount = 0;
    }
    if (!('postsCount' in existingData)) {
      profilePatch.postsCount = 0;
    }
    const allowPresence = existingData.showOnlineStatus !== false;
    if (allowPresence) {
      profilePatch.isOnline = true;
      profilePatch.lastActiveAt = serverTimestamp();
    } else if (existingData.isOnline !== false || 'lastActiveAt' in existingData) {
      profilePatch.isOnline = false;
      profilePatch.lastActiveAt = deleteField();
    }
    if (Object.keys(profilePatch).length > 0) {
      profilePatch.updatedAt = serverTimestamp();
      await updateDoc(profileRef, profilePatch);
    }

    // Keep private email verification status synchronized
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: firebaseUser.email || `${uid}@luxen.local`,
        emailVerified: Boolean(firebaseUser.emailVerified),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (
      privateSnap.data()?.emailVerified !== Boolean(firebaseUser.emailVerified) ||
      (firebaseUser.email && privateSnap.data()?.email !== firebaseUser.email)
    ) {
      await updateDoc(privateRef, {
        email: firebaseUser.email || privateSnap.data()?.email,
        emailVerified: Boolean(firebaseUser.emailVerified),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

export async function syncEmailVerificationStatus(
  uid: string,
  emailVerified: boolean,
  email?: string | null
): Promise<void> {
  try {
    const updateData: Record<string, unknown> = {
      emailVerified: Boolean(emailVerified),
      updatedAt: serverTimestamp(),
    };
    if (email) {
      updateData.email = email;
    }
    await updateDoc(doc(db, 'users', uid, 'private', 'account'), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/account`);
  }
}

export async function updateUserPresence(
  uid: string,
  showOnlineStatus: boolean,
  isOnline: boolean
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      isOnline: showOnlineStatus ? isOnline : false,
      updatedAt: serverTimestamp(),
    };
    if (showOnlineStatus) {
      payload.lastActiveAt = serverTimestamp();
    } else {
      payload.lastActiveAt = deleteField();
    }
    await updateDoc(doc(db, 'publicProfiles', uid), payload);
  } catch {
    // Presence updates are best-effort on background/unload transitions
  }
}

export async function updateUserProfileAndPrivacy(
  uid: string,
  currentProfile: UserProfile,
  updates: {
    name?: string;
    handle?: string;
    role?: string;
    location?: string;
    bio?: string;
    avatarUrl?: string;
    removeAvatar?: boolean;
    isPrivate?: boolean;
    showLocation?: boolean;
    allowMessagesFrom?: MessagePrivacyOption;
    allowFollowRequestsFrom?: FollowRequestPrivacyOption;
    showOnlineStatus?: boolean;
  }
): Promise<void> {
  const fullName = sanitizeText(
    updates.name ?? currentProfile.name,
    BLUEPRINT_LIMITS.FULL_NAME_MAX
  );
  if (!fullName) throw new Error('Full name is required.');

  const role = sanitizeText(updates.role ?? currentProfile.role, BLUEPRINT_LIMITS.ROLE_MAX);
  const location = sanitizeText(
    updates.location ?? currentProfile.location,
    BLUEPRINT_LIMITS.LOCATION_MAX
  );
  const bio = sanitizeText(updates.bio ?? currentProfile.bio, BLUEPRINT_LIMITS.BIO_MAX);

  for (const field of [fullName, role, location, bio]) {
    const mod = checkAbusiveContent(field);
    if (!mod.ok) throw new Error(mod.reason || 'Content violates community guidelines.');
  }

  const nextHandle = normalizeUsername(updates.handle ?? currentProfile.handle);
  const unameCheck = validateUsername(nextHandle);
  if (!unameCheck.valid) throw new Error(unameCheck.error || 'Invalid username.');

  let finalAvatarUrl = currentProfile.avatarUrl;
  if (updates.removeAvatar) {
    finalAvatarUrl = undefined;
  } else if (updates.avatarUrl && updates.avatarUrl !== currentProfile.avatarUrl) {
    finalAvatarUrl = updates.avatarUrl.startsWith('data:')
      ? await compressImageDataUrl(
          updates.avatarUrl,
          320,
          BLUEPRINT_LIMITS.AVATAR_URL_MAX,
          true
        )
      : updates.avatarUrl.slice(0, BLUEPRINT_LIMITS.AVATAR_URL_MAX);
  }

  const nextIsPrivate = updates.isPrivate ?? Boolean(currentProfile.isPrivate);
  const nextShowLocation = updates.showLocation ?? (currentProfile.showLocation !== false);
  const nextAllowMessages =
    updates.allowMessagesFrom ?? currentProfile.allowMessagesFrom ?? 'everyone';
  const nextAllowFollowRequests =
    updates.allowFollowRequestsFrom ?? currentProfile.allowFollowRequestsFrom ?? 'everyone';
  const nextShowOnlineStatus =
    updates.showOnlineStatus ?? (currentProfile.showOnlineStatus !== false);

  try {
    const batch = writeBatch(db);
    if (nextHandle !== currentProfile.handle) {
      const claimSnap = await getDoc(doc(db, 'usernames', nextHandle));
      if (claimSnap.exists() && claimSnap.data()?.uid !== uid) {
        throw new Error(`Username @${nextHandle} is already taken.`);
      }
      batch.set(doc(db, 'usernames', nextHandle), {
        uid,
        username: nextHandle,
        createdAt: serverTimestamp(),
      });
      if (currentProfile.handle) {
        batch.delete(doc(db, 'usernames', currentProfile.handle));
      }
    }

    // Preserve postsCount and createdAt safely via updateDoc rather than setDoc
    const updatePayload: Record<string, unknown> = {
      username: nextHandle,
      fullName,
      role,
      location,
      bio,
      initials: computeInitials(fullName),
      isPrivate: nextIsPrivate,
      showLocation: nextShowLocation,
      allowMessagesFrom: nextAllowMessages,
      allowFollowRequestsFrom: nextAllowFollowRequests,
      showOnlineStatus: nextShowOnlineStatus,
      isOnline: nextShowOnlineStatus,
      updatedAt: serverTimestamp(),
    };

    if (nextShowOnlineStatus) {
      updatePayload.lastActiveAt = serverTimestamp();
    } else {
      updatePayload.lastActiveAt = deleteField();
    }

    if (updates.removeAvatar) {
      updatePayload.avatarUrl = deleteField();
    } else if (finalAvatarUrl) {
      updatePayload.avatarUrl = finalAvatarUrl;
    }

    batch.update(doc(db, 'publicProfiles', uid), updatePayload);

    // Sync isPrivateAuthor across the user's own posts when privacy changes
    if (nextIsPrivate !== Boolean(currentProfile.isPrivate)) {
      const ownPostsSnap = await getDocs(
        query(collection(db, 'posts'), where('authorId', '==', uid))
      );
      ownPostsSnap.forEach((pDoc) => {
        batch.update(pDoc.ref, {
          isPrivateAuthor: nextIsPrivate,
          updatedAt: serverTimestamp(),
        });
      });
    }

    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('already taken')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

interface PreparedPostPayload {
  caption: string;
  location: string;
  category: Exclude<DiscoverCategory, 'All'>;
  mediaType: 'image' | 'video';
  photoFilter: PhotoFilterId;
  aspectRatio: '1/1' | '4/5' | '16/9';
  isPrivateAuthor: boolean;
  persistedImageUrl?: string;
  persistedVideoUrl?: string;
  localVideoOnly: boolean;
}

async function preparePostContent(
  authorProfile: UserProfile,
  payload: {
    caption: string;
    location: string;
    category: Exclude<DiscoverCategory, 'All'>;
    mediaType: 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
    photoFilter: PhotoFilterId;
    aspectRatio: '1/1' | '4/5' | '16/9';
  }
): Promise<PreparedPostPayload> {
  const caption = sanitizeText(payload.caption, BLUEPRINT_LIMITS.CAPTION_MAX);
  const location = sanitizeText(
    payload.location || authorProfile.location || 'Milan, Italy',
    BLUEPRINT_LIMITS.LOCATION_MAX
  );

  if (!caption) throw new Error('Editorial caption is required.');

  const modCaption = checkAbusiveContent(caption);
  if (!modCaption.ok) throw new Error(modCaption.reason);
  const modLoc = checkAbusiveContent(location);
  if (!modLoc.ok) throw new Error(modLoc.reason);

  let persistedImageUrl = payload.imageUrl;
  if (payload.mediaType === 'image' && persistedImageUrl) {
    if (persistedImageUrl.startsWith('data:')) {
      persistedImageUrl = await compressImageDataUrl(
        persistedImageUrl,
        960,
        BLUEPRINT_LIMITS.IMAGE_URL_MAX,
        false
      );
    } else if (persistedImageUrl.length > BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
      persistedImageUrl = persistedImageUrl.slice(0, BLUEPRINT_LIMITS.IMAGE_URL_MAX);
    }
  }

  let persistedVideoUrl: string | undefined = undefined;
  let localVideoOnly = false;
  if (payload.mediaType === 'video' && payload.videoUrl) {
    if (payload.videoUrl.startsWith('blob:')) {
      const converted = await blobUrlToBoundedDataUrl(
        payload.videoUrl,
        BLUEPRINT_LIMITS.VIDEO_URL_MAX
      );
      if (converted) {
        persistedVideoUrl = converted;
      } else {
        localVideoOnly = true;
      }
    } else if (payload.videoUrl.length <= BLUEPRINT_LIMITS.VIDEO_URL_MAX) {
      persistedVideoUrl = payload.videoUrl;
    }
  }

  return {
    caption,
    location: authorProfile.showLocation === false ? 'Private Studio' : location,
    category: payload.category,
    mediaType: payload.mediaType,
    photoFilter: payload.photoFilter,
    aspectRatio: payload.aspectRatio,
    isPrivateAuthor: Boolean(authorProfile.isPrivate),
    persistedImageUrl,
    persistedVideoUrl,
    localVideoOnly,
  };
}

export async function publishPostToFirestore(
  uid: string,
  authorProfile: UserProfile,
  payload: {
    caption: string;
    location: string;
    category: Exclude<DiscoverCategory, 'All'>;
    mediaType: 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
    photoFilter: PhotoFilterId;
    aspectRatio: '1/1' | '4/5' | '16/9';
  }
): Promise<{ postId: string; localVideoOnly: boolean }> {
  const rate = checkRateLimit(`post_${uid}`, 6, 60_000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.waitSeconds}s before publishing another edition.`);
  }

  const prepared = await preparePostContent(authorProfile, payload);

  const postId = makeDocId('post');
  const postDoc: Record<string, unknown> = {
    id: postId,
    authorId: uid,
    caption: prepared.caption,
    location: prepared.location,
    category: prepared.category,
    mediaType: prepared.mediaType,
    photoFilter: prepared.photoFilter,
    aspectRatio: prepared.aspectRatio,
    isPrivateAuthor: prepared.isPrivateAuthor,
    likesCount: 0,
    commentsCount: 0,
    reportCount: 0,
    isHidden: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (prepared.persistedImageUrl) postDoc.imageUrl = prepared.persistedImageUrl;
  if (prepared.persistedVideoUrl) postDoc.videoUrl = prepared.persistedVideoUrl;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId), postDoc);
    batch.set(doc(db, 'publicProfiles', uid, 'postRefs', postId), {
      postId,
      authorId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { postId, localVideoOnly: prepared.localVideoOnly };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
  }
}

export async function schedulePostInFirestore(
  uid: string,
  authorProfile: UserProfile,
  payload: {
    caption: string;
    location: string;
    category: Exclude<DiscoverCategory, 'All'>;
    mediaType: 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
    photoFilter: PhotoFilterId;
    aspectRatio: '1/1' | '4/5' | '16/9';
    scheduledFor: Date;
  }
): Promise<{ scheduledPostId: string; localVideoOnly: boolean }> {
  if (
    !(payload.scheduledFor instanceof Date) ||
    Number.isNaN(payload.scheduledFor.getTime()) ||
    payload.scheduledFor.getTime() <= Date.now()
  ) {
    throw new Error('Please choose a future date and time to schedule your post.');
  }

  const rate = checkRateLimit(`schedule_post_${uid}`, 8, 60_000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.waitSeconds}s before scheduling another edition.`);
  }

  const prepared = await preparePostContent(authorProfile, payload);

  const scheduledPostId = makeDocId('sched');
  const scheduledDoc: Record<string, unknown> = {
    id: scheduledPostId,
    authorId: uid,
    caption: prepared.caption,
    location: prepared.location,
    category: prepared.category,
    mediaType: prepared.mediaType,
    photoFilter: prepared.photoFilter,
    aspectRatio: prepared.aspectRatio,
    isPrivateAuthor: prepared.isPrivateAuthor,
    scheduledFor: Timestamp.fromDate(payload.scheduledFor),
    status: 'scheduled',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (prepared.persistedImageUrl) scheduledDoc.imageUrl = prepared.persistedImageUrl;
  if (prepared.persistedVideoUrl) scheduledDoc.videoUrl = prepared.persistedVideoUrl;

  try {
    await setDoc(doc(db, 'scheduledPosts', scheduledPostId), scheduledDoc);
    return { scheduledPostId, localVideoOnly: prepared.localVideoOnly };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `scheduledPosts/${scheduledPostId}`);
  }
}

export async function publishScheduledPostNow(
  uid: string,
  authorProfile: UserProfile,
  scheduledPost: ScheduledPostItem
): Promise<string> {
  const postId = makeDocId('post');
  const postDoc: Record<string, unknown> = {
    id: postId,
    authorId: uid,
    caption: sanitizeText(scheduledPost.caption, BLUEPRINT_LIMITS.CAPTION_MAX) || 'LUXEN Edition',
    location:
      authorProfile.showLocation === false
        ? 'Private Studio'
        : sanitizeText(scheduledPost.location || 'Milan, Italy', BLUEPRINT_LIMITS.LOCATION_MAX),
    category: scheduledPost.category,
    mediaType: scheduledPost.mediaType,
    photoFilter: scheduledPost.photoFilter,
    aspectRatio: scheduledPost.aspectRatio,
    isPrivateAuthor: Boolean(authorProfile.isPrivate),
    likesCount: 0,
    commentsCount: 0,
    reportCount: 0,
    isHidden: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (scheduledPost.imageUrl) postDoc.imageUrl = scheduledPost.imageUrl;
  if (scheduledPost.videoUrl && !scheduledPost.videoUrl.startsWith('blob:')) {
    postDoc.videoUrl = scheduledPost.videoUrl;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId), postDoc);
    batch.set(doc(db, 'publicProfiles', uid, 'postRefs', postId), {
      postId,
      authorId: uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'scheduledPosts', scheduledPost.id), {
      status: 'published',
      publishedPostId: postId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `scheduledPosts/${scheduledPost.id}`);
  }
}

export async function cancelScheduledPost(scheduledPostId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'scheduledPosts', scheduledPostId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `scheduledPosts/${scheduledPostId}`);
  }
}

export async function toggleFollowUser(
  currentUser: UserProfile,
  targetUser: UserProfile,
  currentStatus: 'none' | 'pending' | 'active'
): Promise<'none' | 'pending' | 'active'> {
  if (targetUser.id === currentUser.id) return currentStatus;

  if (currentStatus === 'none') {
    const policyCheck = canSendFollowRequestTo(currentUser, targetUser);
    if (!policyCheck.allowed) {
      throw new Error(policyCheck.reason || 'Follow request not permitted.');
    }
  }

  const rate = checkRateLimit(`follow_${currentUser.id}`, 25, 60_000);
  if (!rate.allowed) {
    throw new Error(`Slow down a moment (${rate.waitSeconds}s) before toggling more follows.`);
  }

  const followId = `${currentUser.id}_${targetUser.id}`;
  const followRef = doc(db, 'follows', followId);

  try {
    const batch = writeBatch(db);
    if (currentStatus === 'none') {
      const nextStatus: 'active' | 'pending' = targetUser.isPrivate ? 'pending' : 'active';
      batch.set(followRef, {
        followerId: currentUser.id,
        targetId: targetUser.id,
        status: nextStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'active') {
        if (targetUser.isRealUser) {
          batch.update(doc(db, 'publicProfiles', targetUser.id), {
            followersCount: increment(1),
            updatedAt: serverTimestamp(),
          });
        }
        batch.update(doc(db, 'publicProfiles', currentUser.id), {
          followingCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }

      if (targetUser.isRealUser) {
        const notifId = makeDocId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: targetUser.id,
          actorId: currentUser.id,
          type: nextStatus === 'pending' ? 'follow_request' : 'follow',
          message:
            nextStatus === 'pending'
              ? 'requested to follow your private account'
              : 'started following your curation',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return nextStatus;
    } else {
      batch.delete(followRef);
      if (currentStatus === 'active') {
        if (targetUser.isRealUser && targetUser.followersCount > 0) {
          batch.update(doc(db, 'publicProfiles', targetUser.id), {
            followersCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        }
        if (currentUser.followingCount > 0) {
          batch.update(doc(db, 'publicProfiles', currentUser.id), {
            followingCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return 'none';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function respondToFollowRequest(
  currentUser: UserProfile,
  requesterId: string,
  notificationId: string,
  accept: boolean
): Promise<void> {
  const followId = `${requesterId}_${currentUser.id}`;
  const followRef = doc(db, 'follows', followId);
  try {
    const batch = writeBatch(db);
    if (accept) {
      batch.update(followRef, {
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'publicProfiles', currentUser.id), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      const notifId = makeDocId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId: requesterId,
        actorId: currentUser.id,
        type: 'follow',
        message: 'accepted your follow request',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(followRef);
    }
    batch.update(doc(db, 'notifications', notificationId), { isRead: true });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `follows/${followId}`);
  }
}

export async function toggleLikePost(
  currentUser: UserProfile,
  post: PostItem,
  authorIsRealUser: boolean
): Promise<void> {
  const rate = checkRateLimit(`like_${currentUser.id}`, 45, 60_000);
  if (!rate.allowed) return;

  if (post.isShowcase) {
    const likeRef = doc(db, 'users', currentUser.id, 'showcaseLikes', post.id);
    try {
      if (post.isLiked) {
        await deleteDoc(likeRef);
      } else {
        await setDoc(likeRef, {
          postId: post.id,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${currentUser.id}/showcaseLikes/${post.id}`
      );
    }
    return;
  }

  const likeRef = doc(db, 'posts', post.id, 'likes', currentUser.id);
  const postRef = doc(db, 'posts', post.id);
  try {
    const batch = writeBatch(db);
    if (post.isLiked) {
      batch.delete(likeRef);
      if (post.likesCount > 0) {
        batch.update(postRef, {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.set(likeRef, {
        userId: currentUser.id,
        postId: post.id,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      if (authorIsRealUser && post.authorId !== currentUser.id) {
        const notifId = makeDocId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: post.authorId,
          actorId: currentUser.id,
          type: 'like',
          postId: post.id,
          message: 'liked your edition',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${currentUser.id}`);
  }
}

export async function toggleSavePost(
  uid: string,
  postId: string,
  currentlySaved: boolean
): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedPosts', postId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        postId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/savedPosts/${postId}`);
  }
}

export async function addPostComment(
  currentUser: UserProfile,
  post: PostItem,
  rawText: string,
  authorIsRealUser: boolean
): Promise<void> {
  const rate = checkRateLimit(`comment_${currentUser.id}`, 12, 60_000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.waitSeconds}s before posting another comment.`);
  }

  const text = sanitizeText(rawText, BLUEPRINT_LIMITS.COMMENT_MAX);
  if (!text) return;

  const mod = checkAbusiveContent(text);
  if (!mod.ok) throw new Error(mod.reason);

  const commentId = makeDocId('c');
  const commentDoc: Record<string, unknown> = {
    id: commentId,
    postId: post.id,
    authorId: currentUser.id,
    authorName: sanitizeText(currentUser.name, BLUEPRINT_LIMITS.FULL_NAME_MAX) || 'Member',
    authorHandle: normalizeUsername(currentUser.handle) || 'member',
    authorInitials: computeInitials(currentUser.name),
    text,
    createdAt: serverTimestamp(),
  };

  if (currentUser.avatarUrl && currentUser.avatarUrl.length <= BLUEPRINT_LIMITS.AVATAR_URL_MAX) {
    commentDoc.authorAvatarUrl = currentUser.avatarUrl;
  }

  try {
    if (post.isShowcase) {
      await setDoc(doc(db, 'showcaseComments', commentId), commentDoc);
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', post.id, 'comments', commentId), commentDoc);

    if (authorIsRealUser && post.authorId !== currentUser.id) {
      const notifId = makeDocId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId: post.authorId,
        actorId: currentUser.id,
        type: 'comment',
        postId: post.id,
        message: 'commented on your edition',
        excerpt: text.slice(0, 140),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${post.id}/comments/${commentId}`);
  }
}

export async function sendDirectMessage(
  currentUser: UserProfile,
  recipient: UserProfile,
  rawText: string
): Promise<string> {
  const dmCheck = canSendMessageTo(currentUser, recipient);
  if (!dmCheck.allowed) {
    throw new Error(dmCheck.reason || 'Direct messages are restricted by this member.');
  }

  const rate = checkRateLimit(`dm_${currentUser.id}`, 20, 60_000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.waitSeconds}s before sending more messages.`);
  }

  const text = sanitizeText(rawText, BLUEPRINT_LIMITS.MESSAGE_MAX);
  if (!text) throw new Error('Message cannot be empty.');

  const mod = checkAbusiveContent(text);
  if (!mod.ok) throw new Error(mod.reason);

  const threadId = getDeterministicThreadId(currentUser.id, recipient.id);
  const participants = [currentUser.id, recipient.id].sort();
  const threadRef = doc(db, 'conversations', threadId);
  const msgId = makeDocId('msg');

  try {
    const existingThread = await getDoc(threadRef);
    const batch = writeBatch(db);

    if (!existingThread.exists()) {
      batch.set(threadRef, {
        id: threadId,
        participants,
        unreadBy: [recipient.id],
        lastMessageText: text.slice(0, 500),
        lastSenderId: currentUser.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(threadRef, {
        lastMessageText: text.slice(0, 500),
        lastSenderId: currentUser.id,
        unreadBy: [recipient.id],
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'conversations', threadId, 'messages', msgId), {
      id: msgId,
      senderId: currentUser.id,
      participants,
      text,
      createdAt: serverTimestamp(),
    });

    if (recipient.isRealUser) {
      const notifId = makeDocId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId: recipient.id,
        actorId: currentUser.id,
        type: 'message',
        threadId,
        message: 'sent you a direct message',
        excerpt: text.slice(0, 120),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${threadId}`);
  }
}

export async function markConversationRead(
  uid: string,
  threadId: string,
  currentUnreadBy: string[]
): Promise<void> {
  if (!currentUnreadBy.includes(uid)) return;
  try {
    await updateDoc(doc(db, 'conversations', threadId), {
      unreadBy: currentUnreadBy.filter((id) => id !== uid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${threadId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    notificationIds.forEach((id) => {
      batch.update(doc(db, 'notifications', id), { isRead: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function blockUser(
  currentUser: UserProfile,
  targetUser: UserProfile,
  followStatus: 'none' | 'pending' | 'active'
): Promise<void> {
  if (targetUser.id === currentUser.id) return;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', currentUser.id, 'blocks', targetUser.id), {
      blockerId: currentUser.id,
      blockedId: targetUser.id,
      createdAt: serverTimestamp(),
    });
    if (followStatus !== 'none') {
      batch.delete(doc(db, 'follows', `${currentUser.id}_${targetUser.id}`));
      if (followStatus === 'active' && targetUser.isRealUser && targetUser.followersCount > 0) {
        batch.update(doc(db, 'publicProfiles', targetUser.id), {
          followersCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      }
      if (followStatus === 'active' && currentUser.followingCount > 0) {
        batch.update(doc(db, 'publicProfiles', currentUser.id), {
          followingCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${currentUser.id}/blocks/${targetUser.id}`
    );
  }
}

export async function unblockUser(uid: string, targetUserId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'blocks', targetUserId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/blocks/${targetUserId}`);
  }
}

export async function submitReport(
  currentUser: UserProfile,
  payload: ReportPayload,
  targetPost?: PostItem,
  targetUser?: UserProfile,
  followStatus: 'none' | 'pending' | 'active' = 'none'
): Promise<void> {
  const rate = checkRateLimit(`report_${currentUser.id}`, 10, 120_000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.waitSeconds}s before submitting another report.`);
  }

  const reportId = `${currentUser.id}_${payload.targetId}`;
  const details = sanitizeText(payload.details, BLUEPRINT_LIMITS.REPORT_DETAILS_MAX);

  try {
    const existingReport = await getDoc(doc(db, 'reports', reportId));
    const batch = writeBatch(db);

    if (!existingReport.exists()) {
      const reportRecord: Record<string, unknown> = {
        id: reportId,
        reporterId: currentUser.id,
        targetType: payload.targetType,
        targetId: payload.targetId,
        targetUserId: payload.targetUserId,
        reason: payload.reason,
        details,
        status: 'open',
        createdAt: serverTimestamp(),
      };
      if (payload.threadId) {
        reportRecord.threadId = payload.threadId.slice(0, BLUEPRINT_LIMITS.ID_MAX);
      }
      if (payload.messageExcerpt) {
        reportRecord.messageExcerpt = sanitizeText(payload.messageExcerpt, 500);
      }

      batch.set(doc(db, 'reports', reportId), reportRecord);

      if (payload.targetType === 'post' && targetPost && !targetPost.isShowcase) {
        const nextCount = (targetPost.reportCount || 0) + 1;
        batch.update(doc(db, 'posts', targetPost.id), {
          reportCount: nextCount,
          isHidden: nextCount >= 3 ? true : Boolean(targetPost.isHidden),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (payload.targetType === 'post') {
      batch.set(doc(db, 'users', currentUser.id, 'hiddenPosts', payload.targetId), {
        postId: payload.targetId,
        createdAt: serverTimestamp(),
      });
    }

    if (payload.alsoBlockUser && targetUser && targetUser.id !== currentUser.id) {
      batch.set(doc(db, 'users', currentUser.id, 'blocks', targetUser.id), {
        blockerId: currentUser.id,
        blockedId: targetUser.id,
        createdAt: serverTimestamp(),
      });
      if (followStatus !== 'none') {
        batch.delete(doc(db, 'follows', `${currentUser.id}_${targetUser.id}`));
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${reportId}`);
  }
}

export async function reviewModerationReport(
  reportId: string,
  moderationNote?: string
): Promise<void> {
  try {
    const cleanNote = sanitizeText(moderationNote || 'Reviewed by LUXEN moderation', 300);
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'reviewed',
      moderationNote: cleanNote,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminSetPostHidden(postId: string, isHidden: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      isHidden,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function adminDeletePost(postId: string, authorId?: string): Promise<void> {
  try {
    const [likesSnap, commentsSnap] = await Promise.all([
      getDocs(collection(db, 'posts', postId, 'likes')),
      getDocs(collection(db, 'posts', postId, 'comments')),
    ]);
    const refs = [
      ...likesSnap.docs.map((d) => d.ref),
      ...commentsSnap.docs.map((d) => d.ref),
      doc(db, 'posts', postId),
    ];
    if (authorId) {
      refs.push(doc(db, 'publicProfiles', authorId, 'postRefs', postId));
    }
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function adminSetUserSuspended(
  targetUid: string,
  isSuspended: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'publicProfiles', targetUid), {
      isSuspended,
      isOnline: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${targetUid}`);
  }
}

export async function adminToggleUserVerified(
  targetUid: string,
  verified: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'publicProfiles', targetUid), {
      verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${targetUid}`);
  }
}

export async function fetchPostForModeration(postId: string): Promise<{
  id: string;
  authorId: string;
  caption: string;
  isHidden: boolean;
  reportCount: number;
} | null> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      authorId: String(d.authorId || ''),
      caption: String(d.caption || ''),
      isHidden: Boolean(d.isHidden),
      reportCount: Number(d.reportCount || 0),
    };
  } catch {
    return null;
  }
}

export async function deleteUserAccountAndData(
  firebaseUser: User,
  currentProfile: UserProfile,
  currentPassword?: string
): Promise<void> {
  const uid = firebaseUser.uid;
  const hasPasswordProvider = firebaseUser.providerData.some(
    (p) => p.providerId === 'password'
  );

  // 1. Re-authenticate upfront so Auth deletion succeeds cleanly after Firestore cleanup
  if (hasPasswordProvider) {
    if (!currentPassword) {
      throw new Error('Please enter your current password to confirm account deletion.');
    }
    if (!firebaseUser.email) {
      throw new Error('Authenticated email not available for re-authentication.');
    }
    const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
    await reauthenticateWithCredential(firebaseUser, cred);
  } else {
    try {
      await reauthenticateWithPopup(firebaseUser, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Google verification window was closed before confirming deletion.');
      }
      throw err;
    }
  }

  // 2. Gather all user-owned Firestore documents while still authenticated
  try {
    const [
      ownPostsSnap,
      scheduledPostsSnap,
      postRefsSnap,
      savedSnap,
      showcaseLikesSnap,
      blocksSnap,
      hiddenSnap,
      showcaseCommentsSnap,
      followingSnap,
      followersSnap,
      receivedNotifsSnap,
      sentNotifsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'posts'), where('authorId', '==', uid))),
      getDocs(query(collection(db, 'scheduledPosts'), where('authorId', '==', uid))),
      getDocs(collection(db, 'publicProfiles', uid, 'postRefs')),
      getDocs(collection(db, 'users', uid, 'savedPosts')),
      getDocs(collection(db, 'users', uid, 'showcaseLikes')),
      getDocs(collection(db, 'users', uid, 'blocks')),
      getDocs(collection(db, 'users', uid, 'hiddenPosts')),
      getDocs(query(collection(db, 'showcaseComments'), where('authorId', '==', uid))),
      getDocs(query(collection(db, 'follows'), where('followerId', '==', uid))),
      getDocs(query(collection(db, 'follows'), where('targetId', '==', uid))),
      getDocs(query(collection(db, 'notifications'), where('recipientId', '==', uid))),
      getDocs(query(collection(db, 'notifications'), where('actorId', '==', uid))),
    ]);

    const refsToDelete = new Map<string, ReturnType<typeof doc>>();
    const addRef = (ref: ReturnType<typeof doc>) => {
      refsToDelete.set(ref.path, ref);
    };

    for (const pDoc of ownPostsSnap.docs) {
      const [likesSnap, commentsSnap] = await Promise.all([
        getDocs(collection(db, 'posts', pDoc.id, 'likes')),
        getDocs(collection(db, 'posts', pDoc.id, 'comments')),
      ]);
      likesSnap.docs.forEach((d) => addRef(d.ref));
      commentsSnap.docs.forEach((d) => addRef(d.ref));
      addRef(pDoc.ref);
    }

    scheduledPostsSnap.docs.forEach((d) => addRef(d.ref));
    postRefsSnap.docs.forEach((d) => addRef(d.ref));
    savedSnap.docs.forEach((d) => addRef(d.ref));
    showcaseLikesSnap.docs.forEach((d) => addRef(d.ref));
    blocksSnap.docs.forEach((d) => addRef(d.ref));
    hiddenSnap.docs.forEach((d) => addRef(d.ref));
    showcaseCommentsSnap.docs.forEach((d) => addRef(d.ref));
    followingSnap.docs.forEach((d) => addRef(d.ref));
    followersSnap.docs.forEach((d) => addRef(d.ref));
    receivedNotifsSnap.docs.forEach((d) => addRef(d.ref));
    sentNotifsSnap.docs.forEach((d) => addRef(d.ref));

    addRef(doc(db, 'users', uid, 'private', 'account'));
    if (currentProfile.handle) {
      addRef(doc(db, 'usernames', currentProfile.handle));
    }
    addRef(doc(db, 'publicProfiles', uid));

    const allRefs = Array.from(refsToDelete.values());
    for (let i = 0; i < allRefs.length; i += 400) {
      const batch = writeBatch(db);
      allRefs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `publicProfiles/${uid}`);
  }

  // 3. Delete Firebase Authentication account
  await deleteUser(firebaseUser);
}

export interface FirestoreEngagementAggregate {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  syncedAtMs: number;
}

export async function fetchFirestoreEngagementAggregates(): Promise<FirestoreEngagementAggregate | null> {
  try {
    const publicPostsQuery = query(
      collection(db, 'posts'),
      where('isHidden', '==', false),
      where('isPrivateAuthor', '==', false)
    );
    const snapshot = await getAggregateFromServer(publicPostsQuery, {
      totalPosts: count(),
      totalLikes: sum('likesCount'),
      totalComments: sum('commentsCount'),
    });
    const data = snapshot.data();
    return {
      totalPosts: Number(data.totalPosts || 0),
      totalLikes: Number(data.totalLikes || 0),
      totalComments: Number(data.totalComments || 0),
      syncedAtMs: Date.now(),
    };
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code.includes('permission-denied')) {
      handleFirestoreError(error, OperationType.LIST, 'posts');
    }
    return null;
  }
}
