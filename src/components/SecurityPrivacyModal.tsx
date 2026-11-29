import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Flag,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  MapPinOff,
  MessageSquareLock,
  Radio,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import { fetchPostForModeration } from '../services/luxenFirebaseService';
import {
  FollowRequestPrivacyOption,
  MessagePrivacyOption,
  ModerationReportItem,
  PostItem,
  PrivateAccountInfo,
  UserProfile,
} from '../types/luxen';
import { evaluatePasswordStrength } from '../utils/securityHelpers';
import { CreatorAvatar } from './VisualMedia';

type ModalTab = 'privacy' | 'security' | 'safety';

interface SecurityPrivacyModalProps {
  isOpen: boolean;
  currentUser: UserProfile;
  privateAccount: PrivateAccountInfo | null;
  blockedUsers: UserProfile[];
  users: Record<string, UserProfile>;
  posts: PostItem[];
  reports: ModerationReportItem[];
  isAdmin: boolean;
  onClose: () => void;
  onUpdatePrivacy: (updates: {
    isPrivate?: boolean;
    showLocation?: boolean;
    allowMessagesFrom?: MessagePrivacyOption;
    allowFollowRequestsFrom?: FollowRequestPrivacyOption;
    showOnlineStatus?: boolean;
  }) => Promise<void>;
  onUnblockUser: (userId: string) => Promise<void>;
  onSyncEmailVerified: () => Promise<boolean>;
  onDeleteAccount: (currentPassword?: string) => Promise<void>;
  onAdminReviewReport: (reportId: string, note?: string) => Promise<void>;
  onAdminSetPostHidden: (postId: string, hidden: boolean) => Promise<void>;
  onAdminDeletePost: (postId: string, authorId?: string) => Promise<void>;
  onAdminSetUserSuspended: (userId: string, suspended: boolean) => Promise<void>;
  onAdminToggleUserVerified: (userId: string, verified: boolean) => Promise<void>;
  onLogout: () => Promise<void>;
  onNotify: (message: string) => void;
}

export const SecurityPrivacyModal: React.FC<SecurityPrivacyModalProps> = ({
  isOpen,
  currentUser,
  privateAccount,
  blockedUsers,
  users,
  posts,
  reports,
  isAdmin,
  onClose,
  onUpdatePrivacy,
  onUnblockUser,
  onSyncEmailVerified,
  onDeleteAccount,
  onAdminReviewReport,
  onAdminSetPostHidden,
  onAdminDeletePost,
  onAdminSetUserSuspended,
  onAdminToggleUserVerified,
  onLogout,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('privacy');
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  // Password & verification state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [verifSyncing, setVerifSyncing] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Account deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Admin moderation state
  const [moderationNotes, setModerationNotes] = useState<Record<string, string>>({});
  const [inspectedPosts, setInspectedPosts] = useState<
    Record<
      string,
      { id: string; authorId: string; caption: string; isHidden: boolean; reportCount: number } | null
    >
  >({});
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);

  if (!isOpen) return null;

  const isPrivate = Boolean(currentUser.isPrivate);
  const showLocation = currentUser.showLocation !== false;
  const showOnlineStatus = currentUser.showOnlineStatus !== false;
  const allowMessagesFrom: MessagePrivacyOption =
    currentUser.allowMessagesFrom ?? 'everyone';
  const allowFollowRequestsFrom: FollowRequestPrivacyOption =
    currentUser.allowFollowRequestsFrom ?? 'everyone';

  const pwStrength = evaluatePasswordStrength(newPw);
  const hasPasswordProvider = Boolean(
    auth.currentUser?.providerData.some((p) => p.providerId === 'password')
  );

  const emailVerified = Boolean(
    auth.currentUser?.emailVerified ?? privateAccount?.emailVerified
  );
  const displayEmail = auth.currentUser?.email || privateAccount?.email || 'Protected';

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const handleTogglePrivacy = async (updates: {
    isPrivate?: boolean;
    showLocation?: boolean;
    allowMessagesFrom?: MessagePrivacyOption;
    allowFollowRequestsFrom?: FollowRequestPrivacyOption;
    showOnlineStatus?: boolean;
  }) => {
    setSavingPrivacy(true);
    try {
      await onUpdatePrivacy(updates);
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleExportPersonalData = () => {
    const myPosts = posts.filter((p) => p.authorId === currentUser.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        uid: currentUser.id,
        handle: currentUser.handle,
        name: currentUser.name,
        role: currentUser.role,
        location: currentUser.location,
        bio: currentUser.bio,
        email: displayEmail,
        emailVerified,
      },
      privacySettings: {
        isPrivate,
        showLocation,
        showOnlineStatus,
        allowFollowRequestsFrom,
        allowMessagesFrom,
      },
      blockedHandles: blockedUsers.map((u) => `@${u.handle}`),
      postsCount: myPosts.length,
      posts: myPosts.map((p) => ({
        id: p.id,
        caption: p.caption,
        category: p.category,
        location: p.location,
        createdAt: p.createdAt,
        likesCount: p.likesCount,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `luxen-account-data-${currentUser.handle || 'export'}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('Personal data archive downloaded');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      setPwFeedback({ type: 'err', text: 'No authenticated email session found.' });
      return;
    }
    if (!pwStrength.valid) {
      setPwFeedback({
        type: 'err',
        text: `Choose a stronger password (${pwStrength.issues.slice(0, 2).join(', ')}).`,
      });
      return;
    }

    setPwLoading(true);
    try {
      if (hasPasswordProvider) {
        if (!currentPw) {
          setPwFeedback({
            type: 'err',
            text: 'Enter your current password to verify ownership.',
          });
          setPwLoading(false);
          return;
        }
        const cred = EmailAuthProvider.credential(fbUser.email, currentPw);
        await reauthenticateWithCredential(fbUser, cred);
      }
      await updatePassword(fbUser, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwFeedback({ type: 'ok', text: 'Password updated securely.' });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to update password right now.';
      setPwFeedback({
        type: 'err',
        text: msg.includes('requires-recent-login')
          ? 'Please enter your current password or use the reset link.'
          : msg.includes('invalid-credential') || msg.includes('wrong-password')
            ? 'Current password did not match.'
            : msg,
      });
    } finally {
      setPwLoading(false);
    }
  };

  const handleSendResetEmail = async () => {
    const email = auth.currentUser?.email || privateAccount?.email;
    if (!email) return;
    setPwLoading(true);
    setPwFeedback(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setPwFeedback({
        type: 'ok',
        text: `Reset link sent to ${email}.`,
      });
    } catch (err) {
      setPwFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send reset email.',
      });
    } finally {
      setPwLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;
    try {
      await sendEmailVerification(fbUser);
      onNotify('Verification email sent');
    } catch {
      onNotify('Please wait before requesting another verification email');
    }
  };

  const handleRefreshVerification = async () => {
    setVerifSyncing(true);
    try {
      const verified = await onSyncEmailVerified();
      onNotify(
        verified ? 'Email verified and synced' : 'Email still awaiting verification'
      );
    } finally {
      setVerifSyncing(false);
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE to permanently confirm account and data removal.');
      return;
    }
    if (hasPasswordProvider && !deletePassword) {
      setDeleteError('Enter your current password to verify deletion.');
      return;
    }

    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword || undefined);
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete account right now.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleInspectReportedPost = async (postId: string) => {
    setAdminBusyId(postId);
    try {
      const result = await fetchPostForModeration(postId);
      setInspectedPosts((prev) => ({ ...prev, [postId]: result }));
    } finally {
      setAdminBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/82 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Security and Privacy"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl luxen-glass-elevated rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-[0_24px_64px_rgba(5,8,22,0.92)]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-sky-300/12 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB]/25 to-[#9333EA]/25 border border-[#38BDF8]/35 flex items-center justify-center text-[#38BDF8]">
              <Shield className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F1F5FF]">
                Security &amp; Privacy
              </h2>
              <p className="text-xs text-[#8B9BB8]">
                Account protection, visibility &amp; moderation controls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Security and Privacy sections"
          className="px-5 py-2.5 border-b border-sky-300/12 bg-[#050816]/55 flex items-center gap-2 shrink-0 overflow-x-auto"
        >
          {(
            [
              { id: 'privacy', label: 'Privacy & Access' },
              { id: 'security', label: 'Credentials & Account' },
              {
                id: 'safety',
                label: isAdmin
                  ? `Safety & Admin${openReportsCount > 0 ? ` (${openReportsCount})` : ''}`
                  : `Safety & Reports`,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_14px_rgba(99,102,241,0.35)]'
                    : 'bg-[#0B1126] text-[#8B9BB8] border border-sky-300/12 hover:text-[#F1F5FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
          {activeTab === 'privacy' && (
            <>
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                  Account Visibility &amp; Presence
                </h3>

                {/* Private / Public Account */}
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {isPrivate ? (
                      <Lock className="w-5 h-5 text-[#C084FC] mt-0.5 shrink-0" />
                    ) : (
                      <Globe className="w-5 h-5 text-[#38BDF8] mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-[#F1F5FF]">
                        {isPrivate ? 'Private Account' : 'Public Account'}
                      </p>
                      <p className="text-xs text-[#8B9BB8] mt-0.5 leading-relaxed">
                        {isPrivate
                          ? 'Only approved followers can view your editions and archive.'
                          : 'Anyone in the LUXEN society can view your public editions.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Private account"
                    aria-checked={isPrivate}
                    disabled={savingPrivacy}
                    onClick={() => handleTogglePrivacy({ isPrivate: !isPrivate })}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      isPrivate
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA]'
                        : 'bg-[#121B3A] border border-sky-300/20'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        isPrivate ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Hide Location */}
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <MapPinOff className="w-5 h-5 text-[#7DD3FC] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#F1F5FF]">
                        Hide Location Metadata
                      </p>
                      <p className="text-xs text-[#8B9BB8] mt-0.5">
                        Mask your city and studio coordinates on your public profile and new posts.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Hide location metadata"
                    aria-checked={!showLocation}
                    disabled={savingPrivacy}
                    onClick={() => handleTogglePrivacy({ showLocation: !showLocation })}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      !showLocation
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA]'
                        : 'bg-[#121B3A] border border-sky-300/20'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        !showLocation ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Hide Online Status & Last Seen */}
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Radio className="w-5 h-5 text-[#C084FC] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#F1F5FF]">
                        Hide Online Status &amp; Last Seen
                      </p>
                      <p className="text-xs text-[#8B9BB8] mt-0.5">
                        Prevent members from seeing when you are active or when you were last online.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Hide online status and last seen"
                    aria-checked={!showOnlineStatus}
                    disabled={savingPrivacy}
                    onClick={() =>
                      handleTogglePrivacy({ showOnlineStatus: !showOnlineStatus })
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      !showOnlineStatus
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA]'
                        : 'bg-[#121B3A] border border-sky-300/20'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        !showOnlineStatus ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </section>

              <section className="space-y-3 pt-2 border-t border-sky-300/12">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                  Connection &amp; Messaging Controls
                </h3>

                {/* Who Can Send Friend / Follow Requests */}
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <UserPlus className="w-4 h-4 text-[#38BDF8]" />
                    <p className="text-sm font-semibold text-[#F1F5FF]">
                      Who Can Send Follow &amp; Friend Requests
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'everyone', label: 'Everyone' },
                        { id: 'verified', label: 'Verified Only' },
                        { id: 'nobody', label: 'Nobody' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={savingPrivacy}
                        onClick={() =>
                          handleTogglePrivacy({ allowFollowRequestsFrom: opt.id })
                        }
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                          allowFollowRequestsFrom === opt.id
                            ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white border-transparent'
                            : 'bg-[#0B1126] text-[#8B9BB8] border-sky-300/15 hover:text-[#F1F5FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Who Can Send Direct Messages */}
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <MessageSquareLock className="w-4 h-4 text-[#A855F7]" />
                    <p className="text-sm font-semibold text-[#F1F5FF]">
                      Who Can Send Direct Messages
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'everyone', label: 'Everyone' },
                        { id: 'following', label: 'I Follow' },
                        { id: 'nobody', label: 'Nobody' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={savingPrivacy}
                        onClick={() => handleTogglePrivacy({ allowMessagesFrom: opt.id })}
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                          allowMessagesFrom === opt.id
                            ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white border-transparent'
                            : 'bg-[#0B1126] text-[#8B9BB8] border-sky-300/15 hover:text-[#F1F5FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Personal Data Isolation & Export */}
              <section className="space-y-3 pt-2 border-t border-sky-300/12">
                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F1F5FF] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
                      <span>Personal Information Isolation</span>
                    </p>
                    <p className="text-xs text-[#8B9BB8] mt-1 leading-relaxed">
                      Your email and private credentials live in an owner-only Firebase document and are never exposed to other members.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPersonalData}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0F1734] border border-[#38BDF8]/35 hover:border-[#A855F7]/60 text-xs font-semibold text-[#7DD3FC] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export My Data</span>
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'security' && (
            <>
              {/* Email & Verification */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                  Email Verification &amp; Credentials
                </h3>

                <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[#8B9BB8] flex items-center gap-1">
                        <EyeOff className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>Private Email (hidden from all other members)</span>
                      </p>
                      <p className="text-sm font-medium text-[#F1F5FF] truncate mt-0.5">
                        {displayEmail}
                      </p>
                    </div>
                    {emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8] shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        Verified
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#C084FC] shrink-0">
                        Unverified
                      </span>
                    )}
                  </div>

                  {!emailVerified && (
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F1734] border border-[#38BDF8]/35 text-xs font-semibold text-[#7DD3FC] whitespace-nowrap"
                      >
                        Send Verification Email
                      </button>
                      <button
                        type="button"
                        disabled={verifSyncing}
                        onClick={handleRefreshVerification}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg luxen-glass text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${verifSyncing ? 'animate-spin' : ''}`}
                        />
                        <span>{verifSyncing ? 'Syncing...' : 'Refresh & Sync'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Change Password + Reset */}
                <form
                  onSubmit={handlePasswordChange}
                  className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F1F5FF] flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#38BDF8]" />
                      <span>Change Password</span>
                    </p>
                    <button
                      type="button"
                      onClick={handleSendResetEmail}
                      disabled={pwLoading}
                      className="text-xs font-medium text-[#7DD3FC] hover:text-[#C084FC]"
                    >
                      Email Reset Link
                    </button>
                  </div>

                  {pwFeedback && (
                    <p
                      className={`text-xs px-3 py-2 rounded-lg border ${
                        pwFeedback.type === 'ok'
                          ? 'bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#7DD3FC]'
                          : 'bg-rose-500/10 border-rose-400/30 text-rose-200'
                      }`}
                    >
                      {pwFeedback.text}
                    </p>
                  )}

                  {hasPasswordProvider && (
                    <input
                      type="password"
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      placeholder="Current password"
                      className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#0B1126] border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                    />
                  )}
                  <input
                    type="password"
                    minLength={8}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="New password (8+ chars, letters & number)"
                    className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#0B1126] border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />

                  {newPw.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8B9BB8]">Password Strength</span>
                        <span
                          className={
                            pwStrength.label === 'Strong'
                              ? 'text-[#38BDF8] font-semibold'
                              : pwStrength.label === 'Fair'
                                ? 'text-[#C084FC] font-semibold'
                                : 'text-rose-300 font-semibold'
                          }
                        >
                          {pwStrength.label}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#121B3A] overflow-hidden flex gap-1">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`flex-1 rounded-full transition-colors ${
                              pwStrength.score >= step
                                ? pwStrength.label === 'Strong'
                                  ? 'bg-[#38BDF8]'
                                  : pwStrength.label === 'Fair'
                                    ? 'bg-[#A855F7]'
                                    : 'bg-rose-400'
                                : 'bg-transparent'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={pwLoading || !newPw}
                    className="w-full min-h-[40px] rounded-xl bg-[#0F1734] border border-[#38BDF8]/35 hover:border-[#A855F7]/60 text-xs font-semibold text-[#7DD3FC] disabled:opacity-40 transition-all"
                  >
                    {pwLoading ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </section>

              {/* Session & Account Deletion */}
              <section className="space-y-3 pt-2 border-t border-sky-300/12">
                <button
                  type="button"
                  onClick={async () => {
                    onClose();
                    await onLogout();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#0F1734] border border-sky-300/20 hover:border-[#38BDF8]/50 text-sm font-semibold text-[#F1F5FF] flex items-center justify-center gap-2 transition-all"
                >
                  <LogOut className="w-4 h-4 text-[#7DD3FC]" />
                  <span>Log Out of LUXEN</span>
                </button>

                <div className="p-4 rounded-2xl bg-rose-500/8 border border-rose-400/25 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-rose-300 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-rose-100">
                          Delete Account &amp; Data
                        </p>
                        <p className="text-xs text-rose-200/75 mt-0.5 leading-relaxed">
                          Permanently removes your profile, @handle, posts, comments, likes, follows, blocks, and authentication account.
                        </p>
                      </div>
                    </div>
                    {!showDeleteConfirm && (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="min-h-[36px] px-3 rounded-lg bg-rose-500/15 border border-rose-400/35 text-xs font-semibold text-rose-200 whitespace-nowrap shrink-0"
                      >
                        Delete Account
                      </button>
                    )}
                  </div>

                  {showDeleteConfirm && (
                    <form onSubmit={handleConfirmDeleteAccount} className="space-y-2.5 pt-2 border-t border-rose-400/20">
                      {deleteError && (
                        <p className="text-xs px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-100">
                          {deleteError}
                        </p>
                      )}
                      <input
                        type="text"
                        value={deletePhrase}
                        onChange={(e) => setDeletePhrase(e.target.value)}
                        placeholder='Type DELETE to confirm'
                        className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#050816]/90 border border-rose-400/30 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-rose-400"
                      />
                      {hasPasswordProvider ? (
                        <input
                          type="password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Current password for verification"
                          className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#050816]/90 border border-rose-400/30 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-rose-400"
                        />
                      ) : (
                        <p className="text-[11px] text-rose-200/80">
                          You will be prompted to verify your Google session before deletion proceeds.
                        </p>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteConfirm(false);
                            setDeletePhrase('');
                            setDeletePassword('');
                            setDeleteError(null);
                          }}
                          className="flex-1 min-h-[40px] rounded-xl luxen-glass text-xs font-semibold text-[#CBD5E1]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={deletingAccount}
                          className="flex-1 min-h-[40px] rounded-xl bg-rose-600/85 hover:bg-rose-600 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {deletingAccount ? 'Removing Data...' : 'Confirm Deletion'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'safety' && (
            <>
              {/* Blocked Accounts */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC] flex items-center gap-1.5">
                  <UserX className="w-3.5 h-3.5" />
                  <span>Blocked Accounts ({blockedUsers.length})</span>
                </h3>

                {blockedUsers.length > 0 ? (
                  <div className="space-y-2">
                    {blockedUsers.map((bu) => (
                      <div
                        key={bu.id}
                        className="p-3 rounded-xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CreatorAvatar user={bu} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F1F5FF] truncate">
                              {bu.name}
                            </p>
                            <p className="text-xs text-[#8B9BB8] truncate">@{bu.handle}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUnblockUser(bu.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#0F1734] border border-[#38BDF8]/30 hover:border-[#A855F7]/60 text-xs font-semibold text-[#7DD3FC] shrink-0"
                        >
                          Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B] p-3.5 rounded-xl bg-[#050816]/50 border border-sky-300/10">
                    You have not blocked any accounts.
                  </p>
                )}
              </section>

              {/* Reports Queue (Admin Moderation or Member Report History) */}
              <section className="space-y-3 pt-2 border-t border-sky-300/12">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC] flex items-center gap-1.5">
                    {isAdmin ? (
                      <ShieldAlert className="w-3.5 h-3.5 text-[#A855F7]" />
                    ) : (
                      <Flag className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isAdmin
                        ? `Admin Moderation Queue (${reports.length})`
                        : `Your Submitted Reports (${reports.length})`}
                    </span>
                  </h3>
                  {isAdmin && (
                    <span className="text-[11px] font-semibold text-[#C084FC]">
                      Moderator Access
                    </span>
                  )}
                </div>

                {reports.length === 0 ? (
                  <p className="text-xs text-[#64748B] p-3.5 rounded-xl bg-[#050816]/50 border border-sky-300/10">
                    {isAdmin
                      ? 'No abuse reports pending in the moderation queue.'
                      : 'You have not submitted any abuse reports.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reports.map((report) => {
                      const targetMember = users[report.targetUserId];
                      const inspectedPost = inspectedPosts[report.targetId];
                      const livePost = posts.find((p) => p.id === report.targetId);
                      const isPostHidden =
                        inspectedPost?.isHidden ?? Boolean(livePost?.isHidden);

                      return (
                        <div
                          key={report.id}
                          className="p-4 rounded-2xl bg-[#050816]/80 border border-sky-300/12 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F1F5FF] capitalize">
                                {report.targetType} Report · {report.reason}
                              </p>
                              <p className="text-[11px] text-[#8B9BB8] truncate">
                                Target:{' '}
                                {targetMember
                                  ? `@${targetMember.handle}`
                                  : report.targetUserId}{' '}
                                · {report.createdAt}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                report.status === 'reviewed'
                                  ? 'text-[#38BDF8]'
                                  : 'text-[#C084FC]'
                              }`}
                            >
                              {report.status === 'reviewed' ? 'Reviewed' : 'Open'}
                            </span>
                          </div>

                          {report.messageExcerpt && (
                            <p className="text-xs text-[#CBD5E1] p-2.5 rounded-lg bg-[#0B1126] border border-sky-300/10">
                              “{report.messageExcerpt}”
                            </p>
                          )}

                          {report.details && (
                            <p className="text-xs text-[#8B9BB8] leading-relaxed">
                              {report.details}
                            </p>
                          )}

                          {report.moderationNote && (
                            <p className="text-[11px] text-[#7DD3FC]">
                              Moderator note: {report.moderationNote}
                            </p>
                          )}

                          {isAdmin && (
                            <div className="pt-2 border-t border-sky-300/10 space-y-2">
                              {inspectedPost && (
                                <div className="p-2.5 rounded-lg bg-[#0B1126] border border-sky-300/12 text-xs text-[#CBD5E1]">
                                  <p className="font-medium text-[#F1F5FF] truncate">
                                    Post: “{inspectedPost.caption}”
                                  </p>
                                  <p className="text-[11px] text-[#8B9BB8] mt-0.5">
                                    Reports: {inspectedPost.reportCount} · Status:{' '}
                                    {inspectedPost.isHidden ? 'Hidden' : 'Visible'}
                                  </p>
                                </div>
                              )}

                              <div className="flex flex-wrap items-center gap-1.5">
                                {report.targetType === 'post' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={adminBusyId === report.targetId}
                                      onClick={() => handleInspectReportedPost(report.targetId)}
                                      className="min-h-[32px] px-2.5 rounded-lg bg-[#0F1734] border border-sky-300/20 text-[11px] font-semibold text-[#CBD5E1] inline-flex items-center gap-1"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>Inspect</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAdminSetPostHidden(report.targetId, !isPostHidden)
                                      }
                                      className="min-h-[32px] px-2.5 rounded-lg bg-[#0F1734] border border-[#38BDF8]/30 text-[11px] font-semibold text-[#7DD3FC]"
                                    >
                                      {isPostHidden ? 'Restore Post' : 'Hide Post'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAdminDeletePost(report.targetId, report.targetUserId)
                                      }
                                      className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[11px] font-semibold text-rose-200 inline-flex items-center gap-1"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Delete Post</span>
                                    </button>
                                  </>
                                )}

                                {targetMember?.isRealUser && targetMember.id !== currentUser.id && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAdminSetUserSuspended(
                                          targetMember.id,
                                          !targetMember.isSuspended
                                        )
                                      }
                                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 ${
                                        targetMember.isSuspended
                                          ? 'bg-[#38BDF8]/15 border-[#38BDF8]/35 text-[#7DD3FC]'
                                          : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                                      }`}
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span>
                                        {targetMember.isSuspended
                                          ? 'Unsuspend'
                                          : 'Suspend User'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAdminToggleUserVerified(
                                          targetMember.id,
                                          !targetMember.verified
                                        )
                                      }
                                      className="min-h-[32px] px-2.5 rounded-lg bg-[#0F1734] border border-[#A855F7]/35 text-[11px] font-semibold text-[#C084FC] inline-flex items-center gap-1"
                                    >
                                      <UserCheck className="w-3 h-3" />
                                      <span>
                                        {targetMember.verified ? 'Remove Verified' : 'Verify'}
                                      </span>
                                    </button>
                                  </>
                                )}
                              </div>

                              {report.status !== 'reviewed' && (
                                <div className="flex items-center gap-2 pt-1">
                                  <input
                                    type="text"
                                    value={moderationNotes[report.id] || ''}
                                    onChange={(e) =>
                                      setModerationNotes((prev) => ({
                                        ...prev,
                                        [report.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Moderation note (optional)..."
                                    className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#0B1126] border border-sky-300/15 text-xs text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAdminReviewReport(
                                        report.id,
                                        moderationNotes[report.id]
                                      )
                                    }
                                    className="min-h-[34px] px-3 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-[11px] font-semibold whitespace-nowrap"
                                  >
                                    Mark Reviewed
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
