# LUXEN Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Identity Ownership**: Every user-created resource (`posts`, `comments`, `showcaseComments`, `likes`, `follows`, `savedPosts`, `blocks`, `hiddenPosts`, `reports`) must enforce `authorId == request.auth.uid` (or `followerId` / `reporterId` / `blockerId == request.auth.uid`) on creation and remain immutable on update.
2. **PII Isolation**: User email addresses and private account verification metadata reside exclusively under `/users/{userId}/private/{docId}` and are strictly readable/writable only by the owning user (`request.auth.uid == userId`). Public profile cards under `/publicProfiles/{userId}` never contain email, phone, or block lists.
3. **Privilege Escalation Prevention**: Users cannot self-assign `verified: true` or `isSuspended: false/true` tampering on `/publicProfiles/{userId}`, nor forge `reportCount` or `isHidden` bypasses on `/posts/{postId}`.
4. **Private Account & Request/DM Access Enforcement**: Posts created by private authors (`isPrivateAuthor: true`) cannot be listed globally by non-owners; single-document reads (`get`) require either ownership or an active follow edge (`status == 'active'`). Creating a follow edge enforces target `allowFollowRequestsFrom` (`everyone` | `verified` | `nobody`). Creating a conversation or message enforces recipient `allowMessagesFrom` (`everyone` | `following` | `nobody`).
5. **Relational Atomicity (`existsAfter`)**: Incrementing or decrementing `followersCount` on `/publicProfiles/{userId}`, `likesCount` on `/posts/{postId}`, or `reportCount` on `/posts/{postId}` must occur atomically in the same batch as creating/deleting the deterministic edge document (`/follows/{followerId}_{targetId}`, `/posts/{postId}/likes/{uid}`, `/reports/{reporterId}_{targetId}`).
6. **Temporal, Volumetric & Deletion Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`. All strings and arrays have strict bounded sizes synchronized with `firebase-blueprint.json`. Users may only delete their own profile, posts, notifications, and subcollections.

## 2. The "Dirty Dozen" + Expanded Adversarial Payloads
1. **Identity Spoofing on Post Create**: Authenticated user A submits `/posts/p1` with `authorId: "user_B"`. -> **DENIED** (`incoming().authorId == request.auth.uid`).
2. **PII Leak Attempt**: User A calls `get(/users/user_B/private/account)`. -> **DENIED** (`isOwner(userId)`).
3. **Self-Verification & Suspension Bypass**: User A creates or updates `/publicProfiles/user_A` with `verified: true` or `isSuspended: false` when suspended. -> **DENIED** (`verified == existing().verified` and `isSuspended == existing().isSuspended` for non-admins).
4. **Ghost / Shadow Field Injection**: User A updates `/publicProfiles/user_A` adding `isAdmin: true`. -> **DENIED** (`keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`).
5. **Timestamp Forgery**: User A creates `/posts/p2` with `createdAt` backdated to 2020. -> **DENIED** (`incoming().createdAt == request.time`).
6. **ID Poisoning (1.5KB Document ID)**: User A attempts write to `/posts/<1500_chars>`. -> **DENIED** (`isValidId(postId)` size <= 128 & regex).
7. **Unverified Admin Email Spoof**: User with unverified email matching admin attempts admin action. -> **DENIED** (`request.auth.token.email_verified == true`).
8. **Fake Likes Counter Inflation**: User A updates `/posts/p3` setting `likesCount: 99999` without a batched like doc. -> **DENIED** (`likesCount == existing().likesCount + 1` and `existsAfter(.../likes/$(uid))`).
9. **Private Post Scraping via List**: Non-follower queries `/posts` where `isPrivateAuthor == true`. -> **DENIED** (`allow list` requires `authorId == uid || (!isHidden && !isPrivateAuthor)`).
10. **Unauthorized Conversation Read or Restricted DM**: User C attempts to read `/conversations/userA_userB/messages/m1`, or sends a message to a recipient with `allowMessagesFrom: 'nobody'`. -> **DENIED** (`request.auth.uid in participants` and recipient DM policy check).
11. **Terminal State Mutation on Reports**: Reporter attempts to update `/reports/r1` from `reviewed` back to `open`. -> **DENIED** (`allow update: if isAdmin()`).
12. **Blanket Unbounded Array Injection**: User creates `/conversations/c1` with 50 participants. -> **DENIED** (`data.participants.size() == 2`).
13. **Follow Request Bypass**: Attacker attempts to create `/follows/attacker_victim` when victim has `allowFollowRequestsFrom: 'nobody'`. -> **DENIED** (Target follow request policy enforced in `/follows` create).
14. **Cross-User Account Deletion**: Attacker attempts to delete `/publicProfiles/victim_uid`. -> **DENIED** (`isOwner(userId) || isAdmin()`).
