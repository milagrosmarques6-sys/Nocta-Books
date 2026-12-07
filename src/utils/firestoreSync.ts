import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  areEmailsEquivalent,
  docIdToEmail,
  emailToDocId,
  extractAccountsFromUnknown,
  normalizeEmail,
  normalizeUserAccountRecord,
  sanitizeUserForFirestore,
} from './accountPersistence';
import type {
  AppNotification,
  LibraryEntry,
  PlatformConfig,
  ReadingBookmark,
  ReadingStateRecord,
  ReadingStreakState,
  SavedQuoteCard,
  TextHighlight,
  UserAccount,
  WritingProject,
} from '../types';

export { emailToDocId };

export const COLLECTIONS = {
  NOVELS: 'novels',
  LIVE_ROOMS: 'liveRooms',
  REVIEWS: 'reviews',
  USERS: 'users',
  FOUNDERS: 'founders',
  READING_LISTS: 'readingLists',
  REPORTS: 'reports',
  FOUNDER_CODES: 'founderCodes',
  FAN_CLUB: 'fanClubPosts',
  AWARDS: 'awards',
  SCHEDULES: 'schedules',
  CHAPTER_REACTIONS: 'chapterReactions',
  PLATFORM: 'platform',
  USER_NOTIFICATIONS: 'userNotifications',
  CREATOR_NOTIFICATIONS: 'creatorNotifications',
  USER_WORKSPACES: 'userWorkspaces',
  READING_STATES: 'readingStates',
  HELP_MESSAGES: 'helpMessages',
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let activeSessionEmailForErrors: string | null = null;

export function setFirestoreErrorSessionEmail(email: string | null) {
  activeSessionEmailForErrors = email ? email.trim().toLowerCase() : null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: activeSessionEmailForErrors ? emailToDocId(activeSessionEmailForErrors) : null,
      email: activeSessionEmailForErrors,
      emailVerified: null,
      isAnonymous: !activeSessionEmailForErrors,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.warn('Firestore operando en modo local/offline:', msg);
    }
    return { ok: false, error: msg };
  }
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        result[k] = stripUndefined(v);
      }
    }
    return result as T;
  }
  return value;
}

export function sanitizeDocumentForFirestore<T extends Record<string, unknown>>(
  collectionName: string,
  data: T,
): T {
  let payload = stripUndefined(data);
  if (collectionName === COLLECTIONS.NOVELS && payload && typeof payload === 'object') {
    const rawChapters = (payload as Record<string, unknown>).chapters;
    if (Array.isArray(rawChapters)) {
      const serialized = JSON.stringify(payload);
      // Cloud Firestore document hard limit is 1,048,576 bytes. Keep well under threshold (700 KB).
      if (serialized.length > 700000) {
        payload = {
          ...payload,
          chapters: rawChapters.map((c: any) => ({
            id: c.id,
            number: c.number,
            title: c.title,
            publishedAt: c.publishedAt,
            wordCount: c.wordCount,
            reads: c.reads,
            soundtrack: c.soundtrack,
            paragraphs: [], // Stored in client-side bundle for massive classic works to stay under 1MB limit
            comments: c.comments || [],
          })),
        } as T;
      }
    }
  }
  return payload;
}

export async function saveDocToFirestore<T extends Record<string, unknown>>(
  collectionName: string,
  docId: string,
  data: T,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const payload = sanitizeDocumentForFirestore(collectionName, data);
    await setDoc(doc(db, collectionName, docId), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateDocInFirestore(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const payload = sanitizeDocumentForFirestore(collectionName, data);
    await updateDoc(doc(db, collectionName, docId), payload);
  } catch (error) {
    const errCode = (error as { code?: string })?.code;
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errCode === 'not-found' || errMsg.includes('No document to update')) {
      return;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDocFromFirestore(
  collectionName: string,
  docId: string,
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserAccountToFirestore(
  account: UserAccount,
): Promise<void> {
  const clean = normalizeEmail(account.email);
  if (!clean) return;
  const docId = emailToDocId(clean);
  const sanitized = sanitizeUserForFirestore(account);
  try {
    await setDoc(doc(db, COLLECTIONS.USERS, docId), sanitized, { merge: true });
  } catch {
    // If existing doc had different email casing (update rule incoming().email == existing().email),
    // update allowed mutable fields without touching email
    try {
      const rest = { ...sanitized };
      delete rest.email;
      await updateDoc(doc(db, COLLECTIONS.USERS, docId), rest);
    } catch {
      // Non-blocking fallback to localStorage/IndexedDB
    }
  }
}

export async function fetchUserByEmail(email: string): Promise<UserAccount | null> {
  const clean = normalizeEmail(email);
  if (!clean) return null;
  const docId = emailToDocId(clean);

  // 1. Direct lookup by canonical docId
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.USERS, docId));
    if (snap.exists()) {
      return normalizeUserAccountRecord(snap.data()) ?? (snap.data() as UserAccount);
    }
  } catch {
    // Continue to fallback queries
  }

  // 2. Query USERS collection by email field (handles legacy random docIds like usr_...)
  try {
    const q = query(collection(db, COLLECTIONS.USERS), where('email', '==', clean));
    const qSnap = await getDocs(q);
    if (!qSnap.empty) {
      const data = qSnap.docs[0].data();
      return normalizeUserAccountRecord(data) ?? (data as UserAccount);
    }
  } catch {
    // Continue to full USERS collection scan
  }

  // 3. Full USERS collection scan with case-insensitive & Gmail dot-insensitive matching
  try {
    const allUsersSnap = await getDocs(collection(db, COLLECTIONS.USERS));
    let fuzzyMatch: UserAccount | null = null;
    for (const d of allUsersSnap.docs) {
      const norm = normalizeUserAccountRecord(d.data());
      if (!norm) continue;
      if (norm.email === clean) {
        return norm;
      }
      if (!fuzzyMatch && areEmailsEquivalent(norm.email, clean)) {
        fuzzyMatch = norm;
      }
    }
    if (fuzzyMatch) return fuzzyMatch;
  } catch {
    // Continue to cross-collection recovery
  }

  // 4. Cross-collection recovery if USERS doc was deleted or lost during migration
  try {
    const [wsSnap, notifSnap, rsSnap] = await Promise.allSettled([
      getDoc(doc(db, COLLECTIONS.USER_WORKSPACES, docId)),
      getDoc(doc(db, COLLECTIONS.USER_NOTIFICATIONS, docId)),
      getDocs(query(collection(db, COLLECTIONS.READING_STATES), where('userEmail', '==', clean))),
    ]);

    let recoveredName = '';
    let foundTrace = false;

    if (wsSnap.status === 'fulfilled' && wsSnap.value.exists()) {
      foundTrace = true;
      const wsData = wsSnap.value.data() as Partial<UserWorkspaceDoc> & {
        writingProject?: { authorName?: string };
      };
      if (wsData?.writingProject?.authorName?.trim()) {
        recoveredName = wsData.writingProject.authorName.trim();
      }
    }
    if (notifSnap.status === 'fulfilled' && notifSnap.value.exists()) {
      foundTrace = true;
    }
    if (rsSnap.status === 'fulfilled' && !rsSnap.value.empty) {
      foundTrace = true;
    }

    if (foundTrace) {
      return normalizeUserAccountRecord({
        id: `usr_${docId}`,
        email: clean,
        name: recoveredName || clean.split('@')[0],
        gmailVerified: true,
        acceptedLaws: true,
        acceptedCopyrightDeclaration: true,
      });
    }
  } catch {
    // Continue to domain collections scan
  }

  // 5. Domain collections scan (novels, schedules, liveRooms, helpMessages, founderCodes, reports)
  try {
    const domainUsers = await recoverAllAccountsFromFirestore();
    const exact = domainUsers.find((u) => u.email === clean);
    if (exact) return exact;
    const fuzzy = domainUsers.find((u) => areEmailsEquivalent(u.email, clean));
    if (fuzzy) return fuzzy;
  } catch {
    // Ignore
  }

  return null;
}

export async function recoverAllAccountsFromFirestore(
  configuredCreatorEmail?: string | null,
): Promise<UserAccount[]> {
  const collectionsToScan = [
    COLLECTIONS.USERS,
    COLLECTIONS.NOVELS,
    COLLECTIONS.SCHEDULES,
    COLLECTIONS.LIVE_ROOMS,
    COLLECTIONS.REVIEWS,
    COLLECTIONS.FAN_CLUB,
    COLLECTIONS.FOUNDERS,
    COLLECTIONS.READING_LISTS,
    COLLECTIONS.AWARDS,
    COLLECTIONS.CREATOR_NOTIFICATIONS,
    COLLECTIONS.HELP_MESSAGES,
    COLLECTIONS.FOUNDER_CODES,
    COLLECTIONS.REPORTS,
    COLLECTIONS.READING_STATES,
    COLLECTIONS.USER_NOTIFICATIONS,
    COLLECTIONS.PLATFORM,
  ];

  const [settledCollections, workspacesResult] = await Promise.all([
    Promise.allSettled(collectionsToScan.map((col) => getDocs(collection(db, col)))),
    getDocs(collection(db, COLLECTIONS.USER_WORKSPACES)).catch(() => null),
  ]);

  const collected: UserAccount[] = [];
  const liveRoomIds: string[] = [];

  for (let idx = 0; idx < collectionsToScan.length; idx++) {
    const colName = collectionsToScan[idx];
    const res = settledCollections[idx];
    if (!res || res.status !== 'fulfilled') continue;

    res.value.forEach((docSnap) => {
      const data = docSnap.data();
      collected.push(...extractAccountsFromUnknown(data, configuredCreatorEmail));

      if (colName === COLLECTIONS.LIVE_ROOMS && docSnap.id) {
        liveRoomIds.push(docSnap.id);
      }

      if (
        colName === COLLECTIONS.USERS ||
        colName === COLLECTIONS.USER_NOTIFICATIONS ||
        colName === COLLECTIONS.READING_STATES
      ) {
        const candidateDocKey =
          colName === COLLECTIONS.READING_STATES
            ? docSnap.id.split('__')[0]
            : docSnap.id;
        const decodedEmail = docIdToEmail(candidateDocKey);
        if (decodedEmail) {
          const norm = normalizeUserAccountRecord(
            {
              id: `usr_${emailToDocId(decodedEmail)}`,
              email: decodedEmail,
              name:
                typeof (data as { authorName?: unknown })?.authorName === 'string'
                  ? String((data as { authorName?: string }).authorName)
                  : decodedEmail.split('@')[0],
              gmailVerified: true,
              acceptedLaws: true,
              acceptedCopyrightDeclaration: true,
            },
            configuredCreatorEmail,
          );
          if (norm) collected.push(norm);
        }
      }
    });
  }

  if (workspacesResult) {
    workspacesResult.forEach((docSnap) => {
      const wsData = docSnap.data() as
        | (Partial<UserWorkspaceDoc> & { writingProject?: { authorName?: string } })
        | undefined;
      if (wsData) {
        collected.push(...extractAccountsFromUnknown(wsData, configuredCreatorEmail));
      }
      const decodedEmail = docIdToEmail(docSnap.id);
      if (decodedEmail) {
        const authorName = wsData?.writingProject?.authorName?.trim();
        const norm = normalizeUserAccountRecord(
          {
            id: `usr_${docSnap.id}`,
            email: decodedEmail,
            name: authorName || decodedEmail.split('@')[0],
            gmailVerified: true,
            acceptedLaws: true,
            acceptedCopyrightDeclaration: true,
          },
          configuredCreatorEmail,
        );
        if (norm) collected.push(norm);
      }
    });
  }

  // Also scan liveRooms subcollections (messages, viewers, signaling) for any viewer/participant emails
  if (liveRoomIds.length > 0) {
    const subSettled = await Promise.allSettled(
      liveRoomIds.flatMap((roomId) => [
        getDocs(collection(db, COLLECTIONS.LIVE_ROOMS, roomId, 'messages')),
        getDocs(collection(db, COLLECTIONS.LIVE_ROOMS, roomId, 'viewers')),
        getDocs(collection(db, COLLECTIONS.LIVE_ROOMS, roomId, 'signaling')),
      ]),
    );
    for (const subRes of subSettled) {
      if (subRes.status !== 'fulfilled') continue;
      subRes.value.forEach((subDoc) => {
        const subData = subDoc.data() as Record<string, unknown>;
        collected.push(...extractAccountsFromUnknown(subData, configuredCreatorEmail));
        if (typeof subData.viewerDocId === 'string') {
          const viewerEmail = docIdToEmail(subData.viewerDocId);
          if (viewerEmail) {
            const norm = normalizeUserAccountRecord(
              {
                id: `usr_${emailToDocId(viewerEmail)}`,
                email: viewerEmail,
                name:
                  typeof subData.viewerName === 'string' && subData.viewerName.trim()
                    ? subData.viewerName.trim()
                    : viewerEmail.split('@')[0],
                gmailVerified: true,
                acceptedLaws: true,
                acceptedCopyrightDeclaration: true,
              },
              configuredCreatorEmail,
            );
            if (norm) collected.push(norm);
          }
        }
      });
    }
  }

  return collected;
}

export function subscribeToCollection<T>(
  collectionName: string,
  onData: (items: T[], empty: boolean) => void,
  onPermissionError?: (message: string) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, collectionName),
    (snapshot) => {
      const items: T[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as T);
      });
      onData(items, snapshot.empty);
    },
    (error) => {
      onPermissionError?.(error instanceof Error ? error.message : String(error));
      try {
        handleFirestoreError(error, OperationType.LIST, collectionName);
      } catch {
        // Logged via handleFirestoreError; avoid unhandled async crash in snapshot listener
      }
    },
  );
}

export function subscribeToDocument<T>(
  collectionName: string,
  docId: string,
  onData: (data: T | null) => void,
  onPermissionError?: (message: string) => void,
): Unsubscribe {
  const path = `${collectionName}/${docId}`;
  return onSnapshot(
    doc(db, collectionName, docId),
    (docSnap) => {
      onData(docSnap.exists() ? (docSnap.data() as T) : null);
    },
    (error) => {
      onPermissionError?.(error instanceof Error ? error.message : String(error));
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}

export interface PlatformDocData {
  config: PlatformConfig;
  creatorEmail: string;
  launchCleaned?: boolean;
}

export interface UserWorkspaceDoc {
  library: LibraryEntry[];
  readingStreak: ReadingStreakState;
  bookmarks: Record<string, ReadingBookmark>;
  privateNotes: Record<string, string>;
  highlights: TextHighlight[];
  readingProgress: Record<string, number>;
  writingProject: WritingProject;
  followingFounderIds?: string[];
  savedCards?: SavedQuoteCard[];
  updatedAt: string;
}

export function sanitizeLibraryForCloud(entries: LibraryEntry[]): LibraryEntry[] {
  return entries.map((entry) => {
    if (!entry.importedChapters || entry.importedChapters.length === 0) {
      return entry;
    }
    // Keep lightweight metadata in Firestore so imported manuscripts never breach the 1MB doc limit
    return {
      ...entry,
      importedChapters: undefined,
    };
  });
}

export async function saveUserWorkspace(
  email: string,
  workspace: Omit<UserWorkspaceDoc, 'updatedAt'>,
): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const docId = emailToDocId(clean);
  const payload: UserWorkspaceDoc = {
    ...workspace,
    library: sanitizeLibraryForCloud(workspace.library),
    updatedAt: new Date().toISOString(),
  };
  await saveDocToFirestore(
    COLLECTIONS.USER_WORKSPACES,
    docId,
    payload as unknown as Record<string, unknown>,
  );
}

export async function saveUserNotifications(
  email: string,
  items: AppNotification[],
): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  const docId = emailToDocId(clean);
  await saveDocToFirestore(COLLECTIONS.USER_NOTIFICATIONS, docId, {
    email: clean,
    items: items.slice(0, 80),
    updatedAt: new Date().toISOString(),
  });
}

export async function clearCloudCollections(collectionNames: string[]): Promise<void> {
  for (const colName of collectionNames) {
    try {
      const snap = await getDocs(collection(db, colName));
      if (snap.empty) continue;
      let batch = writeBatch(db);
      let ops = 0;
      for (const d of snap.docs) {
        batch.delete(d.ref);
        ops++;
        if (ops >= 400) {
          await batch.commit();
          batch = writeBatch(db);
          ops = 0;
        }
      }
      if (ops > 0) {
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
}

async function deleteSubcollectionDocs(pathSegments: string[]): Promise<void> {
  const [first, ...rest] = pathSegments;
  const colRef = collection(db, first, ...rest);
  const snap = await getDocs(colRef);
  if (snap.empty) return;
  let batch = writeBatch(db);
  let ops = 0;
  for (const d of snap.docs) {
    batch.delete(d.ref);
    ops++;
    if (ops >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }
  if (ops > 0) {
    await batch.commit();
  }
}

export async function cleanupLiveRoomInFirestore(roomId: string): Promise<void> {
  try {
    const signalingSnap = await getDocs(
      collection(db, COLLECTIONS.LIVE_ROOMS, roomId, 'signaling'),
    );
    for (const sigDoc of signalingSnap.docs) {
      await deleteSubcollectionDocs([
        COLLECTIONS.LIVE_ROOMS,
        roomId,
        'signaling',
        sigDoc.id,
        'hostCandidates',
      ]).catch(() => {});
      await deleteSubcollectionDocs([
        COLLECTIONS.LIVE_ROOMS,
        roomId,
        'signaling',
        sigDoc.id,
        'viewerCandidates',
      ]).catch(() => {});
      await deleteDoc(sigDoc.ref).catch(() => {});
    }
    await deleteSubcollectionDocs([COLLECTIONS.LIVE_ROOMS, roomId, 'viewers']).catch(() => {});
    await deleteSubcollectionDocs([COLLECTIONS.LIVE_ROOMS, roomId, 'messages']).catch(() => {});
  } catch {
    // Non-blocking cleanup
  }
}

export function computeReadingProgressPercent(
  chapterIndex: number,
  totalChapters: number,
  paragraphIndex?: number,
  totalParagraphs?: number,
): number {
  if (totalChapters <= 0) return 0;
  const clampedIdx = Math.max(0, Math.min(chapterIndex, totalChapters - 1));
  const withinChapter =
    paragraphIndex !== undefined && totalParagraphs && totalParagraphs > 0
      ? Math.min(1, Math.max(0, (paragraphIndex + 1) / totalParagraphs))
      : 1;
  return Math.min(
    100,
    Math.max(1, Math.round(((clampedIdx + withinChapter) / totalChapters) * 100)),
  );
}

export async function saveReadingState(
  record: Omit<ReadingStateRecord, 'id'>,
): Promise<void> {
  const cleanEmail = record.userEmail.trim().toLowerCase();
  if (!cleanEmail || !record.novelId) return;
  const docId = `${emailToDocId(cleanEmail)}__${record.novelId}`;
  const payload: ReadingStateRecord = {
    ...record,
    id: docId,
    userEmail: cleanEmail,
  };
  await saveDocToFirestore(
    COLLECTIONS.READING_STATES,
    docId,
    payload as unknown as Record<string, unknown>,
  );

  // Keep only the latest 10 reading states per user in Firestore
  try {
    const q = query(
      collection(db, COLLECTIONS.READING_STATES),
      where('userEmail', '==', cleanEmail),
    );
    const snap = await getDocs(q);
    if (snap.size > 10) {
      const sorted = snap.docs
        .map((d) => ({ ref: d.ref, data: d.data() as ReadingStateRecord }))
        .sort((a, b) => (b.data.lastReadAtMs ?? 0) - (a.data.lastReadAtMs ?? 0));
      const excess = sorted.slice(10);
      await Promise.all(excess.map((item) => deleteDoc(item.ref).catch(() => {})));
    }
  } catch {
    // Non-blocking trim
  }
}

export async function fetchRecentReadingStates(
  userEmail: string,
  maxItems = 10,
): Promise<ReadingStateRecord[]> {
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail) return [];
  const q = query(
    collection(db, COLLECTIONS.READING_STATES),
    where('userEmail', '==', cleanEmail),
  );
  try {
    const snap = await getDocs(q);
    const items: ReadingStateRecord[] = [];
    snap.forEach((docSnap) => {
      items.push(docSnap.data() as ReadingStateRecord);
    });
    return items
      .sort((a, b) => (b.lastReadAtMs ?? 0) - (a.lastReadAtMs ?? 0))
      .slice(0, maxItems);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTIONS.READING_STATES);
  }
}

export function subscribeToUserReadingStates(
  userEmail: string,
  onData: (items: ReadingStateRecord[]) => void,
  onPermissionError?: (message: string) => void,
): Unsubscribe {
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, COLLECTIONS.READING_STATES),
    where('userEmail', '==', cleanEmail),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReadingStateRecord[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as ReadingStateRecord);
      });
      items.sort((a, b) => (b.lastReadAtMs ?? 0) - (a.lastReadAtMs ?? 0));
      onData(items.slice(0, 10));
    },
    (error) => {
      onPermissionError?.(error instanceof Error ? error.message : String(error));
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTIONS.READING_STATES);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}


