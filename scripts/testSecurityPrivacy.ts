import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRTY_DOZEN_PAYLOADS,
  verifyDirtyDozenSpecification,
} from '../firestore.rules.test';
import {
  checkAbusiveContent,
  checkRateLimit,
  normalizeUsername,
  sanitizeText,
  validateUsername,
} from '../src/utils/moderation';
import {
  canSendFollowRequestTo,
  canSendMessageTo,
  canViewLocation,
  evaluatePasswordStrength,
  formatPresenceLabel,
  isAccountPrivateLocked,
} from '../src/utils/securityHelpers';

// 1. Verify 14-vector Firestore Rules Security Specification + Rule Clauses
const ddResult = verifyDirtyDozenSpecification();
assert.equal(ddResult.verified, true, 'All 14 security rule test vectors must expect PERMISSION_DENIED');
assert.equal(DIRTY_DOZEN_PAYLOADS.length, 14, 'Expected 14 adversarial Firestore test vectors');

const rulesSource = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
for (const requiredGuard of [
  'function isAdmin()',
  'function canSendFollowRequest(',
  'function canSendDirectMessage(',
  'allowFollowRequestsFrom',
  'showOnlineStatus',
  'isSuspended',
  "match /admins/{userId}",
  "match /reports/{reportId}",
  "match /scheduledPosts/{postId}",
  'function isValidScheduledPost(',
  'incoming().scheduledFor > request.time',
  'allow list: if isSignedIn();',
  "'showOnlineStatus', 'isOnline', 'lastActiveAt', 'isSuspended',",
  'allow delete: if isOwner(userId) || isAdmin();',
]) {
  assert.ok(
    rulesSource.includes(requiredGuard),
    `firestore.rules missing security guard: ${requiredGuard}`
  );
}

// 2. Follow / Friend Request Policy Controls
const verifiedSender = { id: 'u_verified', verified: true };
const unverifiedSender = { id: 'u_basic', verified: false };

assert.equal(
  canSendFollowRequestTo(verifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'everyone',
    isSuspended: false,
  }).allowed,
  true
);

assert.equal(
  canSendFollowRequestTo(unverifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'verified',
    isSuspended: false,
  }).allowed,
  false,
  'Unverified user should not follow verified-only account'
);

assert.equal(
  canSendFollowRequestTo(verifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'verified',
    isSuspended: false,
  }).allowed,
  true,
  'Verified user should follow verified-only account'
);

assert.equal(
  canSendFollowRequestTo(verifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'nobody',
    isSuspended: false,
  }).allowed,
  false,
  'Nobody should follow an account set to nobody'
);

assert.equal(
  canSendFollowRequestTo(verifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'everyone',
    isSuspended: false,
  }, true).allowed,
  false,
  'Blocked account should not be followable until unblocked'
);

assert.equal(
  canSendFollowRequestTo(verifiedSender, {
    id: 'u_target',
    handle: 'target',
    allowFollowRequestsFrom: 'everyone',
    isSuspended: true,
  }).allowed,
  false,
  'Suspended account should reject follow requests'
);

// 3. Direct Message Privacy Controls (Everyone / Following / Nobody)
assert.equal(
  canSendMessageTo(unverifiedSender, {
    id: 'u_recip',
    handle: 'recip',
    allowMessagesFrom: 'nobody',
    isRealUser: true,
    isSuspended: false,
    followsMe: true,
  }).allowed,
  false,
  'Nobody DM policy must block incoming messages'
);

assert.equal(
  canSendMessageTo(unverifiedSender, {
    id: 'u_recip',
    handle: 'recip',
    allowMessagesFrom: 'following',
    isRealUser: true,
    isSuspended: false,
    followsMe: false,
  }).allowed,
  false,
  'Following-only DM policy must block non-followed senders'
);

assert.equal(
  canSendMessageTo(unverifiedSender, {
    id: 'u_recip',
    handle: 'recip',
    allowMessagesFrom: 'following',
    isRealUser: true,
    isSuspended: false,
    followsMe: true,
  }).allowed,
  true,
  'Following-only DM policy must allow users the recipient follows'
);

assert.equal(
  canSendMessageTo(
    unverifiedSender,
    {
      id: 'u_recip',
      handle: 'recip',
      allowMessagesFrom: 'everyone',
      isRealUser: true,
      isSuspended: false,
      followsMe: true,
    },
    true
  ).allowed,
  false,
  'Blocked recipients must prevent direct messages'
);

// 4. Online Status & Last Seen Privacy
const now = 1_750_000_000_000;
assert.deepEqual(
  formatPresenceLabel(
    {
      isRealUser: true,
      showOnlineStatus: false,
      isOnline: true,
      lastActiveAtMs: now - 5_000,
    },
    false,
    now
  ),
  { visible: false, isOnline: false, label: '' },
  'Hidden presence must not leak Online or Last Seen to other users'
);

assert.equal(
  formatPresenceLabel(
    {
      isRealUser: true,
      showOnlineStatus: false,
      isOnline: false,
    },
    true,
    now
  ).label,
  'Activity status hidden'
);

assert.deepEqual(
  formatPresenceLabel(
    {
      isRealUser: true,
      showOnlineStatus: true,
      isOnline: true,
      lastActiveAtMs: now - 30_000,
    },
    false,
    now
  ),
  { visible: true, isOnline: true, label: 'Online' }
);

assert.deepEqual(
  formatPresenceLabel(
    {
      isRealUser: true,
      showOnlineStatus: true,
      isOnline: false,
      lastActiveAtMs: now - 15 * 60_000,
    },
    false,
    now
  ),
  { visible: true, isOnline: false, label: 'Last seen 15m ago' }
);

// 5. Private Account & Location Metadata Protection
assert.equal(
  isAccountPrivateLocked({ id: 'u2', isPrivate: true, followStatus: 'pending' }, 'u1'),
  true
);
assert.equal(
  isAccountPrivateLocked({ id: 'u2', isPrivate: true, followStatus: 'active' }, 'u1'),
  false
);
assert.equal(
  isAccountPrivateLocked({ id: 'u2', isPrivate: true, followStatus: 'none' }, 'u2'),
  false
);

assert.equal(canViewLocation({ id: 'u2', showLocation: false }, 'u1'), false);
assert.equal(canViewLocation({ id: 'u2', showLocation: false }, 'u2'), true);

// 6. Password Strength & Sanitization / Abuse / Rate Limit Guards
assert.equal(evaluatePasswordStrength('short').valid, false);
assert.equal(evaluatePasswordStrength('onlylowercase').valid, false);
assert.equal(evaluatePasswordStrength('Luxen2026').valid, true);
assert.equal(evaluatePasswordStrength('Luxen2026!Studio').label, 'Strong');

assert.equal(sanitizeText('  \u200BHello LUXEN\u0007  ', 20), 'Hello LUXEN');
assert.equal(normalizeUsername('Elena!!..Voss__99'), 'elena.voss__99');
assert.equal(validateUsername('ab').valid, false);
assert.equal(validateUsername('elena.voss').valid, true);

assert.equal(checkAbusiveContent('https://a.com https://b.com https://c.com').ok, false);
assert.equal(checkAbusiveContent('aaaaaaaaaaaaaaa').ok, false);
assert.equal(checkAbusiveContent('Minimalist limestone colonnade in Milan.').ok, true);

const rlKey = `test_rl_${Date.now()}`;
assert.equal(checkRateLimit(rlKey, 2, 10_000).allowed, true);
assert.equal(checkRateLimit(rlKey, 2, 10_000).allowed, true);
assert.equal(checkRateLimit(rlKey, 2, 10_000).allowed, false);

console.log('ALL_SECURITY_PRIVACY_TESTS_PASSED (14 rule vectors + runtime privacy/security guards)');
