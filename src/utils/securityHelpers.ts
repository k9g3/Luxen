import { UserProfile } from '../types/luxen';

export function canSendFollowRequestTo(
  sender: Pick<UserProfile, 'id' | 'verified'>,
  target: Pick<UserProfile, 'id' | 'handle' | 'allowFollowRequestsFrom' | 'isSuspended'>,
  isBlockedBySender = false
): { allowed: boolean; reason?: string } {
  if (sender.id === target.id) {
    return { allowed: false, reason: 'You cannot follow your own account.' };
  }
  if (isBlockedBySender) {
    return { allowed: false, reason: `Unblock @${target.handle} before following.` };
  }
  if (target.isSuspended) {
    return { allowed: false, reason: 'This account is currently suspended.' };
  }
  const policy = target.allowFollowRequestsFrom ?? 'everyone';
  if (policy === 'nobody') {
    return {
      allowed: false,
      reason: `@${target.handle} is not accepting new follow requests.`,
    };
  }
  if (policy === 'verified' && !sender.verified) {
    return {
      allowed: false,
      reason: `@${target.handle} only accepts follow requests from verified members.`,
    };
  }
  return { allowed: true };
}

export function canSendMessageTo(
  sender: Pick<UserProfile, 'id'>,
  recipient: Pick<
    UserProfile,
    'id' | 'handle' | 'allowMessagesFrom' | 'isRealUser' | 'isSuspended' | 'followsMe'
  >,
  isBlockedBySender = false
): { allowed: boolean; reason?: string } {
  if (sender.id === recipient.id) {
    return { allowed: false, reason: 'You cannot message yourself.' };
  }
  if (isBlockedBySender) {
    return { allowed: false, reason: `You blocked @${recipient.handle}.` };
  }
  if (recipient.isSuspended) {
    return { allowed: false, reason: 'This account is currently suspended.' };
  }
  const policy = recipient.allowMessagesFrom ?? 'everyone';
  if (policy === 'nobody') {
    return {
      allowed: false,
      reason: `@${recipient.handle} has disabled direct messages.`,
    };
  }
  if (policy === 'following' && recipient.isRealUser && !recipient.followsMe) {
    return {
      allowed: false,
      reason: `@${recipient.handle} only accepts messages from accounts they follow.`,
    };
  }
  return { allowed: true };
}

export function formatPresenceLabel(
  profile: Pick<
    UserProfile,
    'isRealUser' | 'showOnlineStatus' | 'isOnline' | 'lastActiveAtMs'
  >,
  isOwnProfile: boolean,
  nowMs = Date.now()
): { visible: boolean; isOnline: boolean; label: string } {
  if (!profile.isRealUser) {
    return { visible: false, isOnline: false, label: '' };
  }
  if (profile.showOnlineStatus === false) {
    return {
      visible: false,
      isOnline: false,
      label: isOwnProfile ? 'Activity status hidden' : '',
    };
  }

  const lastMs = profile.lastActiveAtMs;
  const recentlyActive = typeof lastMs === 'number' && nowMs - lastMs <= 120_000;
  if (profile.isOnline && (lastMs === undefined || recentlyActive)) {
    return { visible: true, isOnline: true, label: 'Online' };
  }
  if (typeof lastMs === 'number' && lastMs > 0) {
    const diffMin = Math.max(1, Math.floor((nowMs - lastMs) / 60_000));
    if (diffMin < 60) {
      return { visible: true, isOnline: false, label: `Last seen ${diffMin}m ago` };
    }
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) {
      return { visible: true, isOnline: false, label: `Last seen ${diffHours}h ago` };
    }
    const diffDays = Math.floor(diffHours / 24);
    return { visible: true, isOnline: false, label: `Last seen ${diffDays}d ago` };
  }
  return { visible: false, isOnline: false, label: '' };
}

export function isAccountPrivateLocked(
  profile: Pick<UserProfile, 'id' | 'isPrivate' | 'followStatus'>,
  viewerId: string
): boolean {
  return Boolean(profile.isPrivate) && profile.id !== viewerId && profile.followStatus !== 'active';
}

export function canViewLocation(
  profile: Pick<UserProfile, 'id' | 'showLocation'>,
  viewerId: string
): boolean {
  return profile.id === viewerId || profile.showLocation !== false;
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Strong';
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  if (password.length < 8) issues.push('At least 8 characters');
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    issues.push('Upper & lowercase letters');
  }
  if (!/[0-9]/.test(password)) issues.push('At least one number');
  if (!/[^A-Za-z0-9]/.test(password)) issues.push('Optional symbol for extra strength');

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) && password.length >= 10) score += 1;

  const label: 'Weak' | 'Fair' | 'Strong' =
    score >= 3 ? 'Strong' : score === 2 ? 'Fair' : 'Weak';
  const valid = password.length >= 8 && score >= 2;
  return { score, label, valid, issues };
}
