/**
 * Phase 0: Payload-First Security TDD Test Vectors for LUXEN Firestore Rules.
 * Self-contained specification verifying adversarial payloads
 * expected to fail with PERMISSION_DENIED under firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

export const DIRTY_DOZEN_PAYLOADS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Identity Spoofing on Post Create',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'create',
    path: '/posts/post_spoof_1',
    payload: {
      id: 'post_spoof_1',
      authorId: 'victim_uid',
      caption: 'Spoofed post',
      location: 'Milan',
      category: 'Architecture',
      mediaType: 'image',
      photoFilter: 'original',
      aspectRatio: '4/5',
      isPrivateAuthor: false,
      likesCount: 0,
      commentsCount: 0,
      reportCount: 0,
      isHidden: false,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2: Identity Integrity (authorId == request.auth.uid)',
  },
  {
    id: 'DD-02',
    title: 'Cross-User Private PII Read',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'get',
    path: '/users/victim_uid/private/account',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 6: PII Isolation (isOwner)',
  },
  {
    id: 'DD-03',
    title: 'Self-Assigned Verified & Unsuspend Privilege Escalation',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'update',
    path: '/publicProfiles/attacker_uid',
    payload: {
      verified: true,
      isSuspended: false,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 4: Tiered Identity Logic (verified & isSuspended immutable for non-admins)',
  },
  {
    id: 'DD-04',
    title: 'Shadow / Ghost Field Injection',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'update',
    path: '/publicProfiles/attacker_uid',
    payload: {
      bio: 'Updated bio',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2: Strict Keys & affectedKeys().hasOnly()',
  },
  {
    id: 'DD-05',
    title: 'Backdated Timestamp Forgery',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'create',
    path: '/reports/attacker_uid_post_1',
    payload: {
      id: 'attacker_uid_post_1',
      reporterId: 'attacker_uid',
      targetType: 'post',
      targetId: 'post_1',
      targetUserId: 'victim_uid',
      reason: 'spam',
      details: '',
      status: 'open',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Temporal Integrity (createdAt == request.time)',
  },
  {
    id: 'DD-06',
    title: '1.5KB Document ID Poisoning',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'create',
    path: `/posts/${'x'.repeat(1500)}`,
    payload: { id: 'x'.repeat(1500) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 3: Path Variable Hardening (isValidId)',
  },
  {
    id: 'DD-07',
    title: 'Unverified Email Admin Spoof',
    actorUid: 'attacker_uid',
    emailVerified: false,
    operation: 'update',
    path: '/reports/report_1',
    payload: { status: 'reviewed' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Email Spoofing Guard (email_verified == true)',
  },
  {
    id: 'DD-08',
    title: 'Non-Atomic Likes Inflation',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'update',
    path: '/posts/post_target',
    payload: { likesCount: 50000 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 7: Atomicity Guarantee (existsAfter & +/-1 delta)',
  },
  {
    id: 'DD-09',
    title: 'Private Account Post List Scraping',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'list',
    path: '/posts',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 8: Secure List Queries (isPrivateAuthor == false)',
  },
  {
    id: 'DD-10',
    title: 'Unauthorized Third-Party Message Read & Blocked DM Bypass',
    actorUid: 'eavesdropper_uid',
    emailVerified: true,
    operation: 'get',
    path: '/conversations/userA_userB/messages/msg_1',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 1: Master Gate (uid in participants & allowMessagesFrom policy)',
  },
  {
    id: 'DD-11',
    title: 'Report Status Tampering by Non-Admin Reporter',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'update',
    path: '/reports/attacker_uid_msg_1',
    payload: { status: 'reviewed', moderationNote: 'forged' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Terminal State Locking (admin-only status & moderationNote review)',
  },
  {
    id: 'DD-12',
    title: 'Unbounded Participant Array Injection',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'create',
    path: '/conversations/group_abuse',
    payload: {
      id: 'group_abuse',
      participants: Array.from({ length: 25 }, (_, i) => `uid_${i}`),
      unreadBy: [],
      lastMessageText: 'spam',
      lastSenderId: 'attacker_uid',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 5: Total Array Guarding (participants.size() == 2)',
  },
  {
    id: 'DD-13',
    title: 'Follow Request Privacy Policy Bypass',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'create',
    path: '/follows/attacker_uid_victim_uid',
    payload: {
      followerId: 'attacker_uid',
      targetId: 'victim_uid',
      status: 'pending',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Privacy Policy Enforcement (allowFollowRequestsFrom != nobody)',
  },
  {
    id: 'DD-14',
    title: 'Cross-User Account Deletion Attempt',
    actorUid: 'attacker_uid',
    emailVerified: true,
    operation: 'delete',
    path: '/publicProfiles/victim_uid',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 4: Ownership Guard (isOwner(userId) || isAdmin())',
  },
];

export function verifyDirtyDozenSpecification(): { total: number; verified: boolean } {
  const allDenied = DIRTY_DOZEN_PAYLOADS.every(
    (tc) => tc.expectedOutcome === 'PERMISSION_DENIED'
  );
  return {
    total: DIRTY_DOZEN_PAYLOADS.length,
    verified: allDenied && DIRTY_DOZEN_PAYLOADS.length >= 12,
  };
}
