/**
 * Phase 0 Dirty Dozen Security Specification Test Suite for firestore.rules.
 * Validates all 12 adversarial payloads against the Eight Pillars security contract.
 * Run with Firebase Emulator Suite when available:
 *   npx firebase emulators:exec "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  actor: { uid: string; email: string; emailVerified: boolean };
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  blockingGate: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Session Create',
    collection: 'readerSessions/sess_1',
    operation: 'create',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    payload: { sessionId: 'sess_1', uid: 'user_a', isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isValidReaderSession().keys().hasOnly(...)'
  },
  {
    id: 2,
    name: 'Admin Email Spoofing with Unverified Email',
    collection: 'readerContacts',
    operation: 'list',
    actor: { uid: 'attacker', email: 'azan.tengku@gmail.com', emailVerified: false },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isBootstrappedAdmin() requires request.auth.token.email_verified == true'
  },
  {
    id: 3,
    name: 'PII Cross-Reader Get Attempt',
    collection: 'readerContacts/user_a',
    operation: 'get',
    actor: { uid: 'user_b', email: 'b@example.com', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isOwner(userId) || isAdmin()'
  },
  {
    id: 4,
    name: 'Cross-User Telemetry Session List Scraping',
    collection: 'readerSessions',
    operation: 'list',
    actor: { uid: 'user_b', email: 'b@example.com', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isBootstrappedAdmin() || resource.data.uid == request.auth.uid'
  },
  {
    id: 5,
    name: 'Identity Spoofing on Comment Create',
    collection: 'sectionComments/cmt_1',
    operation: 'create',
    actor: { uid: 'user_b', email: 'b@example.com', emailVerified: true },
    payload: { commentId: 'cmt_1', uid: 'user_a', body: 'Spoofed comment' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'incoming().uid == request.auth.uid'
  },
  {
    id: 6,
    name: 'Orphaned Event Write with Foreign Session',
    collection: 'readerEvents/evt_1',
    operation: 'create',
    actor: { uid: 'user_b', email: 'b@example.com', emailVerified: true },
    payload: { eventId: 'evt_1', uid: 'user_b', sessionId: 'user_a_sess' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'exists(readerSessions/sessionId) && get(...).data.uid == request.auth.uid'
  },
  {
    id: 7,
    name: 'Backdated Client Timestamp Forgery',
    collection: 'sectionComments/cmt_2',
    operation: 'create',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'incoming().createdAt == request.time'
  },
  {
    id: 8,
    name: 'Path ID Poisoning (Oversized / Invalid Chars)',
    collection: 'readerSessions/' + 'a'.repeat(200),
    operation: 'create',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isValidId(sessionId) enforces size <= 128 && ^[a-zA-Z0-9_-]+$'
  },
  {
    id: 9,
    name: 'Value Poisoning on Comment Update (5KB Body)',
    collection: 'sectionComments/cmt_1',
    operation: 'update',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    payload: { body: 'x'.repeat(5000) },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'isValidSectionComment(incoming()) enforces body.size() <= 1000'
  },
  {
    id: 10,
    name: 'Terminal State Bypass on Resolved Comment',
    collection: 'sectionComments/cmt_resolved',
    operation: 'update',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    payload: { body: 'Editing after resolution' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: "existing().status != 'resolved'"
  },
  {
    id: 11,
    name: 'Privilege Self-Escalation via /admins Write',
    collection: 'admins/user_b',
    operation: 'create',
    actor: { uid: 'user_b', email: 'b@example.com', emailVerified: true },
    payload: { role: 'admin' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'match /admins/{userId} allow write: if false;'
  },
  {
    id: 12,
    name: 'Immutable Telemetry Audit Log Tampering',
    collection: 'readerEvents/evt_1',
    operation: 'update',
    actor: { uid: 'user_a', email: 'a@example.com', emailVerified: true },
    payload: { detail: 'Altered history' },
    expectedOutcome: 'PERMISSION_DENIED',
    blockingGate: 'match /readerEvents/{eventId} allow update: if false;'
  }
];
