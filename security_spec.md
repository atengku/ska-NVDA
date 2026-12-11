# Security Specification — Document Telemetry & Reader Comments

## 1. Data Invariants
1. **PII Isolation**: Reader emails live exclusively in `/readerContacts/{userId}` and are readable only by `isOwner(userId)` or `isAdmin()`. Shared telemetry and comments never store email addresses.
2. **Identity Integrity**: Every write to `/readerContacts`, `/readerSessions`, `/readerEvents`, and `/sectionComments` requires `request.auth != null && request.auth.token.email_verified == true` and enforces `incoming().uid == request.auth.uid`.
3. **Referential Integrity**: A `/readerEvents/{eventId}` document cannot be created unless its parent `/readerSessions/{sessionId}` exists and belongs to `request.auth.uid`.
4. **Immutability & Temporal Integrity**: `uid`, `sessionId`, `eventId`, `commentId`, `startedAt`, and `createdAt` are immutable after creation. All server timestamps must strictly equal `request.time`.
5. **Terminal State Locking**: Once a `/sectionComments/{commentId}` reaches `status == 'resolved'`, non-admin authors cannot modify its `body` or reopen it; only `isAdmin()` can toggle `status`.
6. **Zero-Trust List Queries**: Every `allow list` rule enforces explicit `resource.data` predicates (`resource.data.uid == request.auth.uid`, `resource.data.visibility == 'shared'`, or `isAdmin()`), never trusting client-side filtering.
7. **Admin Bootstrapping**: Document owner `azan.tengku@gmail.com` (verified via `request.auth.token.email_verified == true`) and `/admins/{uid}` documents hold admin privileges; `/admins/{uid}` is strictly read-only to prevent self-elevation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on Session Create**: Adding `{ isAdmin: true }` to `/readerSessions/{id}` — blocked by `hasOnly(...)`.
2. **Email Spoofing Attack**: Request with `email: "azan.tengku@gmail.com"` and `email_verified: false` — blocked by `email_verified == true`.
3. **PII Cross-Reader Leak**: Authenticated User B issuing `get` or `list` on `/readerContacts/{userA}` — blocked by `isOwner(userId) || isAdmin()`.
4. **Cross-User Telemetry Scraping**: Non-admin User B listing `/readerSessions` without `uid == userB` — blocked by `isAdmin() || resource.data.uid == request.auth.uid`.
5. **Identity Spoofing on Comment Create**: User B posting to `/sectionComments/{id}` with `uid: userA` — blocked by `incoming().uid == request.auth.uid`.
6. **Orphaned Event Write**: Creating `/readerEvents/{id}` referencing a non-existent or another user's `sessionId` — blocked by `exists()` + `get()` parent ownership gate.
7. **Backdated Timestamp Forgery**: Creating `/sectionComments/{id}` with client `createdAt` != `request.time` — blocked by temporal integrity check.
8. **Path ID Poisoning**: Creating `/readerSessions/` with a 500-char or slash/space document ID — blocked by `isValidId(sessionId)`.
9. **Value Poisoning on Update**: Updating `/sectionComments/{id}` `body` with a 5,000-character string or boolean — blocked by `isValidSectionComment(incoming())` running first on update.
10. **Terminal State Bypass**: Non-admin author editing `body` on a comment whose `existing().status == 'resolved'` — blocked by terminal state lock.
11. **Privilege Self-Escalation**: Signed-in user creating `/admins/{ownUid}` — blocked by `allow write: if false;` on `/admins`.
12. **Immutable Audit Tampering**: User updating or deleting their own `/readerEvents/{id}` record — blocked by `allow update: if false; allow delete: if isAdmin();`.
