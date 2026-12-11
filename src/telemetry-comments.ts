import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isAdminUser,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';

type SectionId =
  | 's01'
  | 's01b'
  | 's02'
  | 's03'
  | 's04'
  | 's05'
  | 's06'
  | 's07'
  | 's08'
  | 's09'
  | 's10';

type TelemetryEventType =
  | 'section_view'
  | 'chart_interact'
  | 'buyback_calc'
  | 'audio_play'
  | 'comment_post'
  | 'share_open';

interface SectionMeta {
  id: SectionId;
  num: string;
  title: string;
}

const SECTIONS: SectionMeta[] = [
  { id: 's01', num: '01', title: '13F Overview' },
  { id: 's01b', num: '02', title: 'Stock & Buybacks' },
  { id: 's02', num: '03', title: 'AI Stack Split' },
  { id: 's03', num: '04', title: 'QoQ Shifts' },
  { id: 's04', num: '05', title: 'Rotation Posture' },
  { id: 's05', num: '06', title: 'Deal Timeline' },
  { id: 's06', num: '07', title: 'Quarterly Stack' },
  { id: 's07', num: '08', title: 'Circular Risk' },
  { id: 's08', num: '09', title: 'Origin & Liquidity' },
  { id: 's09', num: '10', title: 'Coupling OLS' },
  { id: 's10', num: '11', title: '13F Ledger' },
];

const SECTION_MAP = new Map<SectionId, SectionMeta>(SECTIONS.map((s) => [s.id, s]));

interface ReaderSessionDoc {
  sessionId: string;
  uid: string;
  readerName: string;
  shareTag: string;
  activeSectionId: SectionId;
  activeSectionTitle: string;
  sectionDwell: Partial<Record<SectionId, number>>;
  totalDwellSec: number;
  interactionsCount: number;
  lastAction: string;
  isActive: boolean;
  startedAt?: Timestamp;
  lastSeenAt?: Timestamp;
}

interface ReaderEventDoc {
  eventId: string;
  uid: string;
  sessionId: string;
  readerName: string;
  shareTag: string;
  sectionId: SectionId;
  eventType: TelemetryEventType;
  detail: string;
  createdAt?: Timestamp;
}

interface SectionCommentDoc {
  commentId: string;
  uid: string;
  authorName: string;
  sectionId: SectionId;
  sectionLabel: string;
  contextSnapshot: string;
  body: string;
  status: 'open' | 'resolved';
  visibility: 'shared';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

interface ReaderContactDoc {
  uid: string;
  email: string;
  displayName: string;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function sanitizeShareTag(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 48);
}

function sanitizeText(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}

function fmtDwell(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

function fmtRelativeTime(ts?: Timestamp): string {
  if (!ts || typeof ts.toMillis !== 'function') return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts.toMillis()) / 1000));
  if (diffSec < 15) return 'live now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function isLiveRecently(ts?: Timestamp): boolean {
  if (!ts || typeof ts.toMillis !== 'function') return false;
  return Date.now() - ts.toMillis() < 75_000;
}

function captureContextSnapshot(sectionId: SectionId): string {
  const sec = SECTION_MAP.get(sectionId);
  const prefix = sec ? `§${sec.num} ${sec.title}` : sectionId;
  if (sectionId === 's01b') {
    const tranche = document.getElementById('bbTrancheVal')?.textContent?.trim();
    const saved = document.getElementById('bbKpiSaved')?.textContent?.trim();
    if (tranche && saved) {
      return sanitizeText(`${prefix} · Tranche ${tranche} · Saved ${saved}`, 160);
    }
  }
  if (sectionId === 's05') {
    const chk = document.getElementById('regExtrapToggle') as HTMLInputElement | null;
    if (chk) {
      return sanitizeText(`${prefix} · Q4E Extrapolated ${chk.checked ? 'ON' : 'OFF'}`, 160);
    }
  }
  return sanitizeText(prefix, 160);
}

function jumpToSpread(sectionId: SectionId): void {
  const target = document.getElementById(sectionId);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function initTelemetryAndComments(): void {
  const drawer = document.getElementById('telemetryDrawer');
  if (!drawer) return;

  const openBtn = document.getElementById('openTelemetryBtn');
  const openBtnBadge = document.getElementById('telemetryBadgeCount');
  const heroTelemetryBtn = document.getElementById('heroOpenTelemetryBtn');
  const closeBtn = document.getElementById('telemetryCloseBtn');
  const scrim = document.getElementById('telemetryScrim');

  const authGate = document.getElementById('telemetryAuthGate');
  const authContent = document.getElementById('telemetryAuthedBody');
  const signInBtn = document.getElementById('telemetrySignInBtn') as HTMLButtonElement | null;
  const signOutBtn = document.getElementById('telemetrySignOutBtn') as HTMLButtonElement | null;
  const userLabelEl = document.getElementById('telemetryUserLabel');
  const roleBadgeEl = document.getElementById('telemetryRoleBadge');
  const errorBox = document.getElementById('telemetryErrorBox');

  const tabCommentsBtn = document.getElementById('telTabComments');
  const tabLiveBtn = document.getElementById('telTabLive');
  const tabShareBtn = document.getElementById('telTabShare');
  const paneComments = document.getElementById('telPaneComments');
  const paneLive = document.getElementById('telPaneLive');
  const paneShare = document.getElementById('telPaneShare');

  // Comments DOM
  const commentSectionSelect = document.getElementById('telCommentSection') as HTMLSelectElement | null;
  const commentFilterSelect = document.getElementById('telCommentFilter') as HTMLSelectElement | null;
  const commentInput = document.getElementById('telCommentInput') as HTMLTextAreaElement | null;
  const commentForm = document.getElementById('telCommentForm') as HTMLFormElement | null;
  const commentContextEl = document.getElementById('telCommentContext');
  const commentListEl = document.getElementById('telCommentList');

  // Telemetry Dashboard DOM
  const kpiActiveEl = document.getElementById('telKpiActive');
  const kpiSessionsEl = document.getElementById('telKpiSessions');
  const kpiDwellEl = document.getElementById('telKpiDwell');
  const kpiTopSecEl = document.getElementById('telKpiTopSection');
  const heatmapEl = document.getElementById('telSpreadHeatmap');
  const rosterEl = document.getElementById('telReaderRoster');
  const eventsEl = document.getElementById('telEventFeed');
  const scopeNoteEl = document.getElementById('telScopeNote');

  // Share Link DOM
  const shareTagInput = document.getElementById('telShareTagInput') as HTMLInputElement | null;
  const shareUrlOut = document.getElementById('telShareUrlOut') as HTMLInputElement | null;
  const shareCopyBtn = document.getElementById('telShareCopyBtn') as HTMLButtonElement | null;
  const shareCopyFeedback = document.getElementById('telShareCopyFeedback');

  // Parse ?ref= share tag from incoming URL
  const urlParams = new URLSearchParams(window.location.search);
  const incomingShareTag = sanitizeShareTag(urlParams.get('ref') || 'direct') || 'direct';

  let currentUser: User | null = null;
  let currentSessionId: string | null = null;
  let sessionReady = false;
  let currentSectionId: SectionId = 's01';
  let sectionDwell: Partial<Record<SectionId, number>> = { s01: 0 };
  let totalDwellSec = 0;
  let interactionsCount = 0;
  let lastAction = 'Opened report (§01 · 13F Overview)';
  let dirtySession = false;

  let sessionsData: ReaderSessionDoc[] = [];
  let eventsData: ReaderEventDoc[] = [];
  let commentsData: SectionCommentDoc[] = [];
  const contactsMap = new Map<string, ReaderContactDoc>();
  let unsubscribers: Unsubscribe[] = [];
  let tickInterval: number | null = null;
  let flushInterval: number | null = null;

  function showError(msg: string): void {
    if (!errorBox) return;
    if (!msg) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      return;
    }
    errorBox.hidden = false;
    errorBox.textContent = msg;
  }

  function openDrawer(tab?: 'comments' | 'live' | 'share'): void {
    if (!drawer) return;
    drawer.hidden = false;
    if (scrim) scrim.hidden = false;
    openBtn?.setAttribute('aria-expanded', 'true');
    if (tab) switchTab(tab);
    syncCommentSectionContext();
  }

  function closeDrawer(): void {
    if (!drawer) return;
    drawer.hidden = true;
    if (scrim) scrim.hidden = true;
    openBtn?.setAttribute('aria-expanded', 'false');
  }

  function switchTab(tab: 'comments' | 'live' | 'share'): void {
    tabCommentsBtn?.setAttribute('aria-pressed', String(tab === 'comments'));
    tabLiveBtn?.setAttribute('aria-pressed', String(tab === 'live'));
    tabShareBtn?.setAttribute('aria-pressed', String(tab === 'share'));
    if (paneComments) paneComments.hidden = tab !== 'comments';
    if (paneLive) paneLive.hidden = tab !== 'live';
    if (paneShare) paneShare.hidden = tab !== 'share';
  }

  function syncCommentSectionContext(): void {
    const chosen = (commentSectionSelect?.value as SectionId) || currentSectionId;
    if (commentContextEl) {
      commentContextEl.textContent = `Context tag: ${captureContextSnapshot(chosen)}`;
    }
  }

  function cleanupListeners(): void {
    unsubscribers.forEach((u) => u());
    unsubscribers = [];
    if (tickInterval !== null) {
      window.clearInterval(tickInterval);
      tickInterval = null;
    }
    if (flushInterval !== null) {
      window.clearInterval(flushInterval);
      flushInterval = null;
    }
    sessionReady = false;
    currentSessionId = null;
  }

  async function logEvent(eventType: TelemetryEventType, detail: string, secOverride?: SectionId): Promise<void> {
    if (!currentUser || !currentUser.emailVerified || !currentSessionId || !sessionReady) return;
    const secId = secOverride || currentSectionId;
    const cleanDetail = sanitizeText(detail, 160) || 'Interacted with report';
    interactionsCount = Math.min(10000, interactionsCount + 1);
    lastAction = sanitizeText(cleanDetail, 120);
    dirtySession = true;

    const eventId = makeId('evt');
    const path = `readerEvents/${eventId}`;
    try {
      await setDoc(doc(db, 'readerEvents', eventId), {
        eventId,
        uid: currentUser.uid,
        sessionId: currentSessionId,
        readerName: sanitizeText(currentUser.displayName || 'Shared Reader', 80),
        shareTag: incomingShareTag,
        sectionId: secId,
        eventType,
        detail: cleanDetail,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // Already logged structured error via handleFirestoreError
      }
    }
  }

  async function flushSession(isActive = true): Promise<void> {
    if (!currentUser || !currentUser.emailVerified || !currentSessionId || !sessionReady) return;
    const secMeta = SECTION_MAP.get(currentSectionId) || SECTIONS[0];
    const path = `readerSessions/${currentSessionId}`;
    const boundedDwell: Partial<Record<SectionId, number>> = {};
    for (const s of SECTIONS) {
      const val = sectionDwell[s.id];
      if (typeof val === 'number' && val > 0) {
        boundedDwell[s.id] = Math.min(86400, Math.round(val));
      }
    }
    try {
      await updateDoc(doc(db, 'readerSessions', currentSessionId), {
        readerName: sanitizeText(currentUser.displayName || 'Shared Reader', 80),
        activeSectionId: secMeta.id,
        activeSectionTitle: sanitizeText(`§${secMeta.num} · ${secMeta.title}`, 80),
        sectionDwell: boundedDwell,
        totalDwellSec: Math.min(86400, Math.round(totalDwellSec)),
        interactionsCount: Math.min(10000, interactionsCount),
        lastAction: sanitizeText(lastAction, 120),
        isActive,
        lastSeenAt: serverTimestamp(),
      });
      dirtySession = false;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  }

  async function bootstrapSession(user: User): Promise<void> {
    if (!user.emailVerified) {
      showError('Please sign in with a verified Google account to enable telemetry and comments.');
      return;
    }

    const displayName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Shared Reader', 80);
    const contactPath = `readerContacts/${user.uid}`;
    if (user.email) {
      try {
        await setDoc(doc(db, 'readerContacts', user.uid), {
          uid: user.uid,
          email: sanitizeText(user.email, 160),
          displayName,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, contactPath);
        } catch {
          // Structured error logged
        }
      }
    }

    const sessionId = makeId('sess');
    currentSessionId = sessionId;
    sectionDwell = { [currentSectionId]: 1 };
    totalDwellSec = 1;
    interactionsCount = 1;
    const secMeta = SECTION_MAP.get(currentSectionId) || SECTIONS[0];
    lastAction = `Opened report via "${incomingShareTag}" (§${secMeta.num})`;

    const sessPath = `readerSessions/${sessionId}`;
    try {
      await setDoc(doc(db, 'readerSessions', sessionId), {
        sessionId,
        uid: user.uid,
        readerName: displayName,
        shareTag: incomingShareTag,
        activeSectionId: secMeta.id,
        activeSectionTitle: sanitizeText(`§${secMeta.num} · ${secMeta.title}`, 80),
        sectionDwell: { [secMeta.id]: 1 },
        totalDwellSec: 1,
        interactionsCount: 1,
        lastAction: sanitizeText(lastAction, 120),
        isActive: true,
        startedAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      });
      sessionReady = true;
      await logEvent('share_open', `Opened report (link tag: ${incomingShareTag})`, secMeta.id);
    } catch (err) {
      showError('Could not initialize telemetry session. Please refresh or check permissions.');
      handleFirestoreError(err, OperationType.CREATE, sessPath);
    }

    // 1s dwell timer while tab is visible
    tickInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        sectionDwell[currentSectionId] = (sectionDwell[currentSectionId] || 0) + 1;
        totalDwellSec += 1;
        dirtySession = true;
      }
    }, 1000);

    // Flush heartbeat every 8 seconds if dirty
    flushInterval = window.setInterval(() => {
      if (dirtySession && document.visibilityState === 'visible') {
        void flushSession(true);
      }
    }, 8000);
  }

  function renderComments(): void {
    if (!commentListEl) return;
    const filterVal = commentFilterSelect?.value || 'all';
    const filtered = commentsData.filter((c) => {
      if (filterVal === 'current') return c.sectionId === currentSectionId;
      if (filterVal === 'open') return c.status === 'open';
      return true;
    });

    if (openBtnBadge) {
      const openCount = commentsData.filter((c) => c.status === 'open').length;
      openBtnBadge.textContent = String(openCount);
      openBtnBadge.hidden = openCount === 0;
    }

    commentListEl.innerHTML = '';
    if (filtered.length === 0) {
      const p = document.createElement('p');
      p.className = 'tel-empty';
      p.textContent =
        filterVal === 'current'
          ? 'No comments on this spread yet. Drop the first annotation above.'
          : 'No comments yet. Pass this report around or add your first note above.';
      commentListEl.appendChild(p);
      return;
    }

    const admin = isAdminUser(currentUser);
    filtered.forEach((c) => {
      const card = document.createElement('article');
      card.className = 'tel-comment-card';
      card.setAttribute('data-status', c.status);

      const head = document.createElement('div');
      head.className = 'tel-comment-head';

      const left = document.createElement('div');
      const author = document.createElement('strong');
      author.className = 'tel-comment-author';
      author.textContent = c.authorName;
      const time = document.createElement('span');
      time.className = 'tel-comment-time num';
      time.textContent = ` · ${fmtRelativeTime(c.createdAt)}`;
      left.appendChild(author);
      left.appendChild(time);

      const jump = document.createElement('button');
      jump.type = 'button';
      jump.className = 'audio-turn-jump';
      jump.textContent = `${c.sectionLabel} ↗`;
      jump.addEventListener('click', () => {
        jumpToSpread(c.sectionId);
        closeDrawer();
      });

      head.appendChild(left);
      head.appendChild(jump);

      const ctx = document.createElement('div');
      ctx.className = 'tel-comment-ctx';
      ctx.textContent = c.contextSnapshot || c.sectionLabel;

      const body = document.createElement('p');
      body.className = 'tel-comment-body';
      body.textContent = c.body;

      const actions = document.createElement('div');
      actions.className = 'tel-comment-actions';

      const statusTag = document.createElement('span');
      statusTag.className = 'tel-status-tag';
      statusTag.textContent = c.status === 'resolved' ? 'RESOLVED' : 'OPEN';
      actions.appendChild(statusTag);

      if (admin) {
        const toggleStatusBtn = document.createElement('button');
        toggleStatusBtn.type = 'button';
        toggleStatusBtn.className = 'tel-mini-btn';
        toggleStatusBtn.textContent = c.status === 'resolved' ? 'Reopen' : 'Mark Resolved';
        toggleStatusBtn.addEventListener('click', async () => {
          const nextStatus = c.status === 'resolved' ? 'open' : 'resolved';
          const path = `sectionComments/${c.commentId}`;
          try {
            await updateDoc(doc(db, 'sectionComments', c.commentId), {
              status: nextStatus,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            showError('Could not update comment status.');
            handleFirestoreError(err, OperationType.UPDATE, path);
          }
        });
        actions.appendChild(toggleStatusBtn);
      }

      if (admin || (currentUser && currentUser.uid === c.uid)) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'tel-mini-btn';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', async () => {
          const path = `sectionComments/${c.commentId}`;
          try {
            await deleteDoc(doc(db, 'sectionComments', c.commentId));
          } catch (err) {
            showError('Could not delete comment.');
            handleFirestoreError(err, OperationType.DELETE, path);
          }
        });
        actions.appendChild(delBtn);
      }

      card.appendChild(head);
      card.appendChild(ctx);
      card.appendChild(body);
      card.appendChild(actions);
      commentListEl.appendChild(card);
    });
  }

  function renderTelemetryDashboard(): void {
    const activeCount = sessionsData.filter((s) => s.isActive && isLiveRecently(s.lastSeenAt)).length;
    const totalDwellAll = sessionsData.reduce((acc, s) => acc + (s.totalDwellSec || 0), 0);

    const dwellTotals: Record<SectionId, number> = {
      s01: 0, s01b: 0, s02: 0, s03: 0, s04: 0, s05: 0, s06: 0, s07: 0, s08: 0, s09: 0, s10: 0,
    };
    const viewersPerSec: Record<SectionId, Set<string>> = {
      s01: new Set(), s01b: new Set(), s02: new Set(), s03: new Set(), s04: new Set(),
      s05: new Set(), s06: new Set(), s07: new Set(), s08: new Set(), s09: new Set(), s10: new Set(),
    };

    sessionsData.forEach((sess) => {
      for (const s of SECTIONS) {
        const d = sess.sectionDwell?.[s.id] || 0;
        if (d > 0) {
          dwellTotals[s.id] += d;
          viewersPerSec[s.id].add(sess.uid);
        }
      }
    });

    let topSec = SECTIONS[0];
    let maxDwell = 0;
    for (const s of SECTIONS) {
      if (dwellTotals[s.id] > maxDwell) {
        maxDwell = dwellTotals[s.id];
        topSec = s;
      }
    }

    if (kpiActiveEl) kpiActiveEl.textContent = String(activeCount);
    if (kpiSessionsEl) kpiSessionsEl.textContent = String(sessionsData.length);
    if (kpiDwellEl) kpiDwellEl.textContent = fmtDwell(totalDwellAll);
    if (kpiTopSecEl) kpiTopSecEl.textContent = maxDwell > 0 ? `§${topSec.num} ${topSec.title}` : '—';

    // Spread Attention Heatmap Bars
    if (heatmapEl) {
      heatmapEl.innerHTML = '';
      const scaleMax = Math.max(1, maxDwell);
      SECTIONS.forEach((s) => {
        const secVal = dwellTotals[s.id];
        const pct = Math.round((secVal / scaleMax) * 100);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'tel-heat-row';
        row.addEventListener('click', () => {
          jumpToSpread(s.id);
          closeDrawer();
        });

        const lbl = document.createElement('span');
        lbl.className = 'tel-heat-lbl';
        lbl.textContent = `§${s.num} ${s.title}`;

        const track = document.createElement('span');
        track.className = 'tel-heat-track';
        const fill = document.createElement('span');
        fill.className = 'tel-heat-fill';
        fill.style.width = `${pct}%`;
        track.appendChild(fill);

        const stat = document.createElement('span');
        stat.className = 'tel-heat-stat num';
        stat.textContent = `${fmtDwell(secVal)} · ${viewersPerSec[s.id].size}v`;

        row.appendChild(lbl);
        row.appendChild(track);
        row.appendChild(stat);
        heatmapEl.appendChild(row);
      });
    }

    // Reader Roster
    if (rosterEl) {
      rosterEl.innerHTML = '';
      if (sessionsData.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'tel-empty';
        empty.textContent = 'No reader sessions recorded yet.';
        rosterEl.appendChild(empty);
      } else {
        const admin = isAdminUser(currentUser);
        sessionsData.slice(0, 20).forEach((sess) => {
          const card = document.createElement('div');
          card.className = 'tel-reader-card';
          const live = sess.isActive && isLiveRecently(sess.lastSeenAt);

          const top = document.createElement('div');
          top.className = 'tel-reader-top';

          const who = document.createElement('div');
          const name = document.createElement('strong');
          name.textContent = sess.readerName;
          who.appendChild(name);
          if (admin) {
            const contact = contactsMap.get(sess.uid);
            if (contact?.email) {
              const em = document.createElement('span');
              em.className = 'tel-reader-email';
              em.textContent = ` (${contact.email})`;
              who.appendChild(em);
            }
          }

          const badge = document.createElement('span');
          badge.className = live ? 'tel-live-tag tel-live-tag--on' : 'tel-live-tag';
          badge.textContent = live ? 'LIVE NOW' : fmtRelativeTime(sess.lastSeenAt);

          top.appendChild(who);
          top.appendChild(badge);

          const meta = document.createElement('div');
          meta.className = 'tel-reader-meta num';
          meta.textContent = `Viewing: ${sess.activeSectionTitle} · Dwell: ${fmtDwell(sess.totalDwellSec)} · ${sess.interactionsCount} actions · Link: ${sess.shareTag || 'direct'}`;

          const act = document.createElement('div');
          act.className = 'tel-reader-action';
          act.textContent = `Last action: ${sess.lastAction}`;

          card.appendChild(top);
          card.appendChild(meta);
          card.appendChild(act);
          rosterEl.appendChild(card);
        });
      }
    }

    // Activity Feed
    if (eventsEl) {
      eventsEl.innerHTML = '';
      if (eventsData.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'tel-empty';
        empty.textContent = 'No chart or section events captured yet.';
        eventsEl.appendChild(empty);
      } else {
        eventsData.slice(0, 25).forEach((ev) => {
          const item = document.createElement('div');
          item.className = 'tel-event-row';
          const secMeta = SECTION_MAP.get(ev.sectionId);
          const time = document.createElement('span');
          time.className = 'tel-event-time num';
          time.textContent = fmtRelativeTime(ev.createdAt);

          const desc = document.createElement('span');
          desc.className = 'tel-event-desc';
          desc.innerHTML = '';
          const strong = document.createElement('strong');
          strong.textContent = ev.readerName;
          desc.appendChild(strong);
          desc.appendChild(document.createTextNode(` [${secMeta ? `§${secMeta.num}` : ev.sectionId}]: ${ev.detail}`));

          item.appendChild(time);
          item.appendChild(desc);
          eventsEl.appendChild(item);
        });
      }
    }
  }

  function subscribeCollections(user: User): void {
    const admin = isAdminUser(user);

    if (scopeNoteEl) {
      scopeNoteEl.textContent = admin
        ? 'Owner Telemetry View — showing all shared readers, dwell times, link tags, and verified contacts.'
        : 'Reader View — showing your own session telemetry. All signed-in readers share the Comments thread.';
    }

    // 1. Comments (shared across signed-in readers)
    const commentsQuery = admin
      ? query(collection(db, 'sectionComments'), orderBy('createdAt', 'desc'), limit(80))
      : query(
          collection(db, 'sectionComments'),
          where('visibility', '==', 'shared'),
          limit(80)
        );
    unsubscribers.push(
      onSnapshot(
        commentsQuery,
        (snap) => {
          commentsData = snap.docs
            .map((d) => d.data() as SectionCommentDoc)
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          renderComments();
        },
        (err) => {
          showError('Could not load comments stream.');
          handleFirestoreError(err, OperationType.LIST, 'sectionComments');
        }
      )
    );

    // 2. Reader Sessions (Admin sees all; regular reader sees own sessions)
    const sessionsQuery = admin
      ? query(collection(db, 'readerSessions'), orderBy('lastSeenAt', 'desc'), limit(50))
      : query(
          collection(db, 'readerSessions'),
          where('uid', '==', user.uid),
          limit(20)
        );
    unsubscribers.push(
      onSnapshot(
        sessionsQuery,
        (snap) => {
          sessionsData = snap.docs
            .map((d) => d.data() as ReaderSessionDoc)
            .sort((a, b) => (b.lastSeenAt?.toMillis?.() || 0) - (a.lastSeenAt?.toMillis?.() || 0));
          renderTelemetryDashboard();
        },
        (err) => {
          showError('Could not load telemetry sessions.');
          handleFirestoreError(err, OperationType.LIST, 'readerSessions');
        }
      )
    );

    // 3. Reader Events (Admin sees all; regular reader sees own events)
    const eventsQuery = admin
      ? query(collection(db, 'readerEvents'), orderBy('createdAt', 'desc'), limit(40))
      : query(
          collection(db, 'readerEvents'),
          where('uid', '==', user.uid),
          limit(25)
        );
    unsubscribers.push(
      onSnapshot(
        eventsQuery,
        (snap) => {
          eventsData = snap.docs
            .map((d) => d.data() as ReaderEventDoc)
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          renderTelemetryDashboard();
        },
        (err) => {
          showError('Could not load activity feed.');
          handleFirestoreError(err, OperationType.LIST, 'readerEvents');
        }
      )
    );

    // 4. Admin-only PII contact attribution
    if (admin) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'readerContacts'), limit(100)),
          (snap) => {
            contactsMap.clear();
            snap.docs.forEach((d) => {
              const rec = d.data() as ReaderContactDoc;
              contactsMap.set(rec.uid, rec);
            });
            renderTelemetryDashboard();
          },
          (err) => {
            handleFirestoreError(err, OperationType.LIST, 'readerContacts');
          }
        )
      );
    }
  }

  /* Track active spread via IntersectionObserver */
  const spreadEls = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
  const io = new IntersectionObserver(
    (entries) => {
      let best: IntersectionObserverEntry | null = null;
      for (const e of entries) {
        if (e.isIntersecting && (!best || e.intersectionRatio > best.intersectionRatio)) {
          best = e;
        }
      }
      if (!best) return;
      const newSec = best.target.id as SectionId;
      if (newSec !== currentSectionId && SECTION_MAP.has(newSec)) {
        currentSectionId = newSec;
        const meta = SECTION_MAP.get(newSec)!;
        if (commentSectionSelect) commentSectionSelect.value = newSec;
        syncCommentSectionContext();
        if (commentFilterSelect?.value === 'current') renderComments();
        if (sessionReady) {
          void logEvent('section_view', `Viewing §${meta.num} · ${meta.title}`, newSec);
          void flushSession(true);
        }
      }
    },
    { threshold: [0.25, 0.5, 0.75] }
  );
  spreadEls.forEach((el) => io.observe(el));

  /* Capture key chart, calculator, and podcast interactions across the document */
  document.addEventListener('click', (ev) => {
    if (!sessionReady) return;
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const bbPreset = target.closest('[data-bb-preset]') as HTMLElement | null;
    if (bbPreset) {
      void logEvent('buyback_calc', `Selected buyback preset: ${bbPreset.textContent?.trim() || ''}`, 's01b');
      return;
    }
    const bbExec = target.closest('[data-bb-exec]') as HTMLElement | null;
    if (bbExec) {
      void logEvent('buyback_calc', `Switched execution price: ${bbExec.textContent?.trim() || ''}`, 's01b');
      return;
    }
    const bbBench = target.closest('[data-bb-bench]') as HTMLElement | null;
    if (bbBench) {
      void logEvent('buyback_calc', `Switched benchmark: ${bbBench.textContent?.trim() || ''}`, 's01b');
      return;
    }
    const derivBtn = target.closest('[data-deriv-mode]') as HTMLElement | null;
    if (derivBtn) {
      void logEvent('chart_interact', `Switched Nov options/futures view: ${derivBtn.textContent?.trim() || ''}`, 's01b');
      return;
    }
    const matrixBtn = target.closest('[data-matrix-mode]') as HTMLElement | null;
    if (matrixBtn) {
      void logEvent('chart_interact', `Grouped 13F unit matrix by ${matrixBtn.textContent?.trim() || ''}`, 's01');
      return;
    }
    const epBtn = target.closest('[data-ep-id]') as HTMLElement | null;
    if (epBtn) {
      const epCard = epBtn.closest('.page-episode-card') || epBtn;
      const epTitle =
        epCard.querySelector('.page-ep-title, .audio-ep-title')?.textContent?.trim() ||
        epBtn.getAttribute('data-ep-id') ||
        'episode';
      void logEvent('audio_play', `Played Analysis with Maya & Devon: ${epTitle}`, currentSectionId);
      return;
    }
    const chBtn = target.closest('[data-ch-id]') as HTMLElement | null;
    if (chBtn) {
      const chTitle = chBtn.textContent?.trim() || 'chapter';
      void logEvent('audio_play', `Played narration: ${chTitle}`, (chBtn.getAttribute('data-ch-id') as SectionId) || currentSectionId);
      return;
    }
    if (target.closest('#heroPlayPodcastBtn')) {
      void logEvent('audio_play', 'Launched Analysis with Maya & Devon (Ep. 01)', currentSectionId);
    }
  });

  const sliderEl = document.getElementById('bbTrancheSlider') as HTMLInputElement | null;
  sliderEl?.addEventListener('change', () => {
    const val = document.getElementById('bbTrancheVal')?.textContent?.trim() || `$${sliderEl.value}bn`;
    const saved = document.getElementById('bbKpiSaved')?.textContent?.trim() || '';
    void logEvent('buyback_calc', `Dialed buyback outlay to ${val} (savings ${saved})`, 's01b');
  });

  window.addEventListener('pagehide', () => {
    if (sessionReady) {
      void flushSession(false);
    }
  });

  /* Share link builder */
  function updateShareUrl(): void {
    if (!shareUrlOut) return;
    const tag = sanitizeShareTag(shareTagInput?.value || '');
    const u = new URL(window.location.href);
    if (tag) {
      u.searchParams.set('ref', tag);
    } else {
      u.searchParams.delete('ref');
    }
    shareUrlOut.value = u.toString();
  }
  shareTagInput?.addEventListener('input', updateShareUrl);
  shareCopyBtn?.addEventListener('click', async () => {
    updateShareUrl();
    const urlStr = shareUrlOut?.value || window.location.href;
    try {
      await navigator.clipboard.writeText(urlStr);
      if (shareCopyFeedback) {
        shareCopyFeedback.textContent = 'Tracked share link copied to clipboard.';
      }
    } catch {
      shareUrlOut?.select();
      if (shareCopyFeedback) {
        shareCopyFeedback.textContent = 'Press Ctrl/Cmd+C to copy the highlighted link.';
      }
    }
  });
  updateShareUrl();

  /* Comment submission */
  commentSectionSelect?.addEventListener('change', syncCommentSectionContext);
  commentFilterSelect?.addEventListener('change', renderComments);

  commentForm?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    showError('');
    if (!currentUser || !currentUser.emailVerified) {
      showError('Sign in with Google to post comments.');
      return;
    }
    const rawBody = sanitizeText(commentInput?.value || '', 1000);
    if (!rawBody) return;

    const secId = ((commentSectionSelect?.value as SectionId) || currentSectionId);
    const secMeta = SECTION_MAP.get(secId) || SECTIONS[0];
    const commentId = makeId('cmt');
    const path = `sectionComments/${commentId}`;
    const snapshot = captureContextSnapshot(secId);

    try {
      await setDoc(doc(db, 'sectionComments', commentId), {
        commentId,
        uid: currentUser.uid,
        authorName: sanitizeText(currentUser.displayName || 'Shared Reader', 80),
        sectionId: secMeta.id,
        sectionLabel: sanitizeText(`§${secMeta.num} · ${secMeta.title}`, 60),
        contextSnapshot: snapshot,
        body: rawBody,
        status: 'open',
        visibility: 'shared',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (commentInput) commentInput.value = '';
      await logEvent('comment_post', `Commented on §${secMeta.num}: "${rawBody.slice(0, 65)}"`, secMeta.id);
      await flushSession(true);
    } catch (err) {
      showError('Failed to post comment. Please retry.');
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  });

  /* Drawer & Auth UI triggers */
  openBtn?.addEventListener('click', () => {
    if (drawer.hidden) {
      openDrawer(isAdminUser(currentUser) ? 'live' : 'comments');
    } else {
      closeDrawer();
    }
  });
  heroTelemetryBtn?.addEventListener('click', () => openDrawer('comments'));
  closeBtn?.addEventListener('click', closeDrawer);
  scrim?.addEventListener('click', closeDrawer);

  tabCommentsBtn?.addEventListener('click', () => switchTab('comments'));
  tabLiveBtn?.addEventListener('click', () => switchTab('live'));
  tabShareBtn?.addEventListener('click', () => {
    updateShareUrl();
    switchTab('share');
  });

  signInBtn?.addEventListener('click', async () => {
    showError('');
    signInBtn.disabled = true;
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        showError(`Sign-in error: ${msg}`);
      }
    } finally {
      signInBtn.disabled = false;
    }
  });

  signOutBtn?.addEventListener('click', async () => {
    if (sessionReady) await flushSession(false);
    cleanupListeners();
    await signOutUser();
  });

  /* Auth state listener */
  onAuthStateChanged(auth, (user) => {
    cleanupListeners();
    currentUser = user;
    showError('');

    if (!user) {
      if (authGate) authGate.hidden = false;
      if (authContent) authContent.hidden = true;
      return;
    }

    if (authGate) authGate.hidden = true;
    if (authContent) authContent.hidden = false;

    const admin = isAdminUser(user);
    if (userLabelEl) {
      userLabelEl.textContent = `${user.displayName || 'Signed In'} (${user.email || ''})`;
    }
    if (roleBadgeEl) {
      roleBadgeEl.textContent = admin ? 'OWNER · ALL READERS' : 'SHARED READER';
    }

    subscribeCollections(user);
    void bootstrapSession(user);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTelemetryAndComments);
} else {
  initTelemetryAndComments();
}
