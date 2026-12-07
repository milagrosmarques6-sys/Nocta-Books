import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookMarked,
  Compass,
  Crown,
  Feather,
  LifeBuoy,
  Lock,
  Moon,
  Palette,
  Radio,
  ShieldCheck,
  Sparkles,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { AuthGateModal } from './components/AuthGateModal';
import { BookReviewsModal } from './components/BookReviewsModal';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { CreatorPanelModal, type ReportQuickAction } from './components/CreatorPanelModal';
import { ExploreView } from './components/ExploreView';
import { FanClubView } from './components/FanClubView';
import { HelpCenterModal } from './components/HelpCenterModal';
import { LibraryView } from './components/LibraryView';
import { LiveView } from './components/LiveView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReaderView } from './components/ReaderView';
import { ReportModal } from './components/ReportModal';
import { SharedListModal } from './components/SharedListModal';
import { ThemeAccessibilitySelector } from './components/ThemeAccessibilitySelector';
import { WriteView } from './components/WriteView';
import {
  FOUNDER_AUTHORS,
  generateReferralCode,
  INITIAL_AWARDS,
  INITIAL_CHAPTER_REACTIONS,
  INITIAL_FAN_CLUB_POSTS,
  INITIAL_FOUNDER_CODES,
  INITIAL_LIBRARY,
  INITIAL_LIVE_MESSAGES,
  INITIAL_LIVE_ROOMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_NOVELS,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_READING_LISTS,
  INITIAL_READING_STREAK,
  INITIAL_REPORTS,
  INITIAL_REVIEWS,
  INITIAL_SCHEDULE,
  INITIAL_USERS_DIRECTORY,
  INITIAL_WRITING_PROJECT,
} from './data/seedData';
import type {
  AppNotification,
  AwardCategory,
  BookReview,
  Chapter,
  ChapterReactionKey,
  ChapterReactionsMap,
  CharacterProfile,
  CharacterRelation,
  FanClubPost,
  FounderAuthor,
  FounderCode,
  HelpInboxCategory,
  HelpInboxMessage,
  LibraryEntry,
  LiveRoom,
  ModerationReport,
  NavSection,
  Novel,
  NovelCategory,
  PlatformConfig,
  PrivateIdeaNote,
  ReadingBookmark,
  ReadingGoal,
  ReadingList,
  ReadingStreakState,
  SavedQuoteCard,
  SceneDividerStyle,
  ScheduledRelease,
  TextHighlight,
  UserAccount,
  WritingProject,
} from './types';
import {
  dispatchWebPushAlert,
  PENDING_SW_PUSH_KEY,
  registerPushServiceWorker,
  type SwPushNotificationRecord,
  syncPushSubscriptionEmail,
} from './utils/pushNotifications';
import {
  connectCreatorGmail,
  disconnectCreatorGmail,
  type GmailSessionState,
  initGmailAuthListener,
} from './utils/gmailNotifier';
import { sendCreatorNotificationViaFormSubmit } from './utils/formSubmitNotifier';
import {
  getInAppAlertsEnabled,
  IN_APP_VISUAL_ALERT_EVENT,
  type InAppVisualAlertPayload,
  triggerInAppVisualAlert,
} from './utils/inAppAlerts';
import {
  clearCloudCollections,
  COLLECTIONS,
  computeReadingProgressPercent,
  deleteDocFromFirestore,
  emailToDocId,
  type PlatformDocData,
  recoverAllAccountsFromFirestore,
  saveDocToFirestore,
  saveReadingState,
  saveUserAccountToFirestore,
  saveUserNotifications,
  saveUserWorkspace,
  setFirestoreErrorSessionEmail,
  subscribeToCollection,
  subscribeToDocument,
  testFirestoreConnection,
  updateDocInFirestore,
  type UserWorkspaceDoc,
} from './utils/firestoreSync';
import { collectUnlockedAchievementTitles } from './utils/achievements';
import { countProseWords, isManualPageBreakLine } from './utils/chapterPagination';
import {
  getSuspendedRecordLocal,
  loadOfflineState,
  markSuspendedLocal,
  saveOfflineState,
} from './utils/storage';
import {
  getUnsplashBookCoverUrl,
  isPollinationsOrBrokenUrl,
  resolveSafeCoverUrl,
  resolveSafePortraitUrl,
} from './utils/fallbackImages';
import { DEFAULT_QUOTE_CARD_DESIGN } from './utils/quoteCardPresets';
import {
  type AppThemeId,
  applyAppThemeToDocument,
  loadSavedAppTheme,
  normalizeAppTheme,
  saveAppTheme,
} from './utils/appTheme';
import {
  loadSavedTreeState,
  saveTreeStateToStorage,
} from './utils/treeStorage';
import {
  formatScheduledDateTimeEs,
  isScheduledReleaseDue,
  mergeScheduleLists,
  readCachedSchedulesFromStorage,
  saveSchedulesCacheToStorage,
} from './utils/scheduledPublishing';
import {
  buildMasterCreatorAccount,
  CACHED_USER_KEY,
  fetchUsersFromServer,
  findUserByEmailInList,
  isLikelyEmail,
  isMasterCreatorEmail,
  LEGACY_PLACEHOLDER_CREATOR_EMAILS,
  LEGACY_SESSION_EMAIL_KEYS,
  MASTER_CREATOR_EMAIL,
  mergeUsersDirectoryLists,
  migrateAndLoadUsersDirectory,
  normalizeEmail,
  normalizeUserAccountRecord,
  readAndMigrateSessionEmail,
  recoverAccountsFromDomainRecords,
  saveUsersDirectoryToStorage,
  scanIndexedDbForAccounts,
  SESSION_EMAIL_KEY,
  syncUsersToServer,
  USERS_DIRECTORY_OFFLINE_KEY,
} from './utils/accountPersistence';

const DEFAULT_CREATOR_EMAIL = MASTER_CREATOR_EMAIL;
const PRIMARY_CREATOR_EMAILS = new Set([MASTER_CREATOR_EMAIL]);
const ACTIVE_NAV_KEY = 'noctabooks_active_nav_v1';
const OPEN_READER_KEY = 'noctabooks_open_reader_v1';
const NOVELS_CACHE_KEY = 'noctabooks_novels_cache_v1';
const DELETED_NOVELS_KEY = 'noctabooks_deleted_novels_v1';
const DELETED_CHAPTERS_KEY = 'noctabooks_deleted_chapters_v1';
const LOCAL_NOVEL_TS_KEY = 'noctabooks_novels_local_ts_v1';
const WRITING_DRAFT_KEY_PREFIX = 'noctabooks_live_writing_project_v1_';
const MY_REACTIONS_STORAGE_KEY = 'noctabooks_my_chapter_reactions_v1';

const VALID_NAV_SECTIONS: ReadonlySet<NavSection> = new Set<NavSection>([
  'inicio',
  'biblioteca',
  'clubfans',
  'escribir',
  'envivo',
  'perfil',
]);

function readInitialSessionEmail(): string | null {
  return readAndMigrateSessionEmail();
}

function readCachedSessionUser(email: string | null): UserAccount | null {
  if (typeof window === 'undefined' || !email) return null;
  try {
    const raw = window.localStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserAccount;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.email === 'string' &&
      parsed.email.trim().toLowerCase() === email.trim().toLowerCase()
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedSessionUser(account: UserAccount | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (account && account.email) {
      window.localStorage.setItem(CACHED_USER_KEY, JSON.stringify(account));
    } else {
      window.localStorage.removeItem(CACHED_USER_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function getWritingDraftStorageKey(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase();
  return `${WRITING_DRAFT_KEY_PREFIX}${clean || 'guest'}`;
}

function readSavedWritingDraft(
  email?: string | null,
): { project: WritingProject; updatedAtMs: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getWritingDraftStorageKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      project?: WritingProject;
      updatedAtMs?: number;
    };
    if (
      parsed &&
      parsed.project &&
      typeof parsed.project === 'object' &&
      Array.isArray(parsed.project.chapters) &&
      parsed.project.chapters.length > 0
    ) {
      return {
        project: parsed.project,
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedWritingDraft(
  email: string | null | undefined,
  project: WritingProject,
  updatedAtMs = Date.now(),
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getWritingDraftStorageKey(email),
      JSON.stringify({ updatedAtMs, project }),
    );
  } catch {
    // ignore storage quota errors
  }
}

function readSavedActiveNav(): NavSection {
  if (typeof window === 'undefined') return 'inicio';
  try {
    const raw = window.localStorage.getItem(ACTIVE_NAV_KEY) as NavSection | null;
    return raw && VALID_NAV_SECTIONS.has(raw) ? raw : 'inicio';
  } catch {
    return 'inicio';
  }
}

function hydrateNovelSavedTree(n: Novel): Novel {
  const savedTree = loadSavedTreeState(n.id);
  if (!savedTree) return n;
  return {
    ...n,
    characters: savedTree.characters.map((ch) => ({
      ...ch,
      portraitUrl: resolveSafePortraitUrl(ch.portraitUrl, ch.attributes, 'frontal'),
      profilePortraitUrl: ch.profilePortraitUrl
        ? resolveSafePortraitUrl(ch.profilePortraitUrl, ch.attributes, 'perfil')
        : ch.profilePortraitUrl,
    })),
    relations: savedTree.relations,
  };
}

function readDeletedNovelIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DELETED_NOVELS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((id): id is string => typeof id === 'string' && Boolean(id)))
      : new Set();
  } catch {
    return new Set();
  }
}

function markNovelDeletedLocally(novelId: string, deleted: boolean): void {
  if (typeof window === 'undefined' || !novelId) return;
  try {
    const set = readDeletedNovelIds();
    if (deleted) set.add(novelId);
    else set.delete(novelId);
    window.localStorage.setItem(DELETED_NOVELS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

function readDeletedChapterMap(): Record<string, string[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DELETED_CHAPTERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function markChapterDeletedLocally(novelId: string, chapterId: string, deleted: boolean): void {
  if (typeof window === 'undefined' || !novelId || !chapterId) return;
  try {
    const map = readDeletedChapterMap();
    const current = new Set(Array.isArray(map[novelId]) ? map[novelId] : []);
    if (deleted) current.add(chapterId);
    else current.delete(chapterId);
    map[novelId] = Array.from(current);
    window.localStorage.setItem(DELETED_CHAPTERS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalNovelTimestamps(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_NOVEL_TS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function touchLocalNovelTimestamp(novelId: string): void {
  if (typeof window === 'undefined' || !novelId) return;
  try {
    const map = readLocalNovelTimestamps();
    map[novelId] = Date.now();
    window.localStorage.setItem(LOCAL_NOVEL_TS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function readCachedNovelsFromStorage(): Novel[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(NOVELS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Novel[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((n): n is Novel => Boolean(n && n.id && Array.isArray(n.chapters)));
  } catch {
    return [];
  }
}

function saveNovelsCacheToStorage(novelsList: Novel[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(novelsList));
  } catch {
    // ignore localStorage quota errors
  }
}

function mergeNovelVersions(
  remote: Novel | undefined,
  local: Novel | undefined,
  deletedChapterIds: Set<string>,
  hasLocalEditTs: boolean,
): Novel | undefined {
  if (!remote && !local) return undefined;
  if (!remote) {
    return local
      ? {
          ...local,
          chapters: local.chapters
            .filter((ch) => !deletedChapterIds.has(ch.id))
            .map((ch, idx) => ({ ...ch, number: idx + 1 })),
        }
      : undefined;
  }
  if (!local) {
    return {
      ...remote,
      chapters: (remote.chapters ?? [])
        .filter((ch) => !deletedChapterIds.has(ch.id))
        .map((ch, idx) => ({ ...ch, number: idx + 1 })),
    };
  }

  const base = hasLocalEditTs ? { ...remote, ...local } : { ...local, ...remote };
  const seedMatch = INITIAL_NOVELS.find((s) => s.id === base.id);

  // Merge chapters without losing newly published chapters from either side
  const orderedChapters: Chapter[] = [];
  const seenIds = new Set<string>();
  const seenTitles = new Map<string, number>();

  const primaryList = hasLocalEditTs ? (local.chapters ?? []) : (remote.chapters ?? []);
  const secondaryList = hasLocalEditTs ? (remote.chapters ?? []) : (local.chapters ?? []);

  const addOrMergeChapter = (ch: Chapter, isFromPrimary: boolean) => {
    if (!ch || deletedChapterIds.has(ch.id)) return;
    const normTitle = (ch.title || '').trim().toLowerCase();
    if (seenIds.has(ch.id)) {
      const idx = orderedChapters.findIndex((c) => c.id === ch.id);
      if (idx >= 0) {
        const existing = orderedChapters[idx];
        const existingHasText = (existing.paragraphs?.length ?? 0) > 0;
        const incomingHasText = (ch.paragraphs?.length ?? 0) > 0;
        orderedChapters[idx] = {
          ...existing,
          paragraphs: !existingHasText && incomingHasText ? ch.paragraphs : existing.paragraphs,
          reads: Math.max(existing.reads ?? 0, ch.reads ?? 0),
          likesCount: Math.max(existing.likesCount ?? 0, ch.likesCount ?? 0),
          highlightsCount: Math.max(existing.highlightsCount ?? 0, ch.highlightsCount ?? 0),
          quotesSharedCount: Math.max(existing.quotesSharedCount ?? 0, ch.quotesSharedCount ?? 0),
          comments:
            (ch.comments?.length ?? 0) > (existing.comments?.length ?? 0)
              ? ch.comments
              : existing.comments,
        };
      }
      return;
    }

    if (normTitle && seenTitles.has(normTitle) && !isFromPrimary) {
      const idx = seenTitles.get(normTitle)!;
      const existing = orderedChapters[idx];
      if ((existing.paragraphs?.length ?? 0) === 0 && (ch.paragraphs?.length ?? 0) > 0) {
        orderedChapters[idx] = { ...existing, paragraphs: ch.paragraphs };
      }
      return;
    }

    const seedChapter =
      (ch.paragraphs?.length ?? 0) === 0 && seedMatch
        ? seedMatch.chapters.find((sc) => sc.id === ch.id || sc.number === ch.number)
        : undefined;

    seenIds.add(ch.id);
    if (normTitle) seenTitles.set(normTitle, orderedChapters.length);
    orderedChapters.push({
      ...ch,
      paragraphs:
        (ch.paragraphs?.length ?? 0) > 0
          ? ch.paragraphs
          : (seedChapter?.paragraphs ?? ch.paragraphs ?? []),
    });
  };

  primaryList.forEach((ch) => addOrMergeChapter(ch, true));
  secondaryList.forEach((ch) => addOrMergeChapter(ch, false));

  const renumbered = orderedChapters.map((ch, idx) => ({ ...ch, number: idx + 1 }));
  return {
    ...base,
    authorEmail: local.authorEmail || remote.authorEmail,
    synopsis: hasLocalEditTs ? (local.synopsis ?? remote.synopsis) : (remote.synopsis || local.synopsis),
    coverUrl: hasLocalEditTs ? (local.coverUrl || remote.coverUrl) : (remote.coverUrl || local.coverUrl),
    chapters: renumbered,
  };
}

function readInitialNovels(): Novel[] {
  if (typeof window === 'undefined') return INITIAL_NOVELS;
  try {
    const deletedNovels = readDeletedNovelIds();
    const deletedChaptersMap = readDeletedChapterMap();
    const cached = readCachedNovelsFromStorage();
    const mergedMap = new Map<string, Novel>();

    INITIAL_NOVELS.forEach((seed) => {
      if (!deletedNovels.has(seed.id)) {
        mergedMap.set(seed.id, seed);
      }
    });

    cached.forEach((c) => {
      if (deletedNovels.has(c.id)) return;
      const deletedChs = new Set(deletedChaptersMap[c.id] ?? []);
      const combined = mergeNovelVersions(mergedMap.get(c.id), c, deletedChs, true);
      if (combined) mergedMap.set(c.id, combined);
    });

    const list = Array.from(mergedMap.values()).map(hydrateNovelSavedTree);
    return list.length > 0 ? list : INITIAL_NOVELS.filter((n) => !deletedNovels.has(n.id)).map(hydrateNovelSavedTree);
  } catch {
    return INITIAL_NOVELS.map(hydrateNovelSavedTree);
  }
}

function readInitialReaderTarget(
  availableNovels: Novel[],
): { novel: Novel; chapterIdx: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OPEN_READER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      novelId?: string;
      chapterIdx?: number;
      novelSnapshot?: Novel;
    };
    if (!parsed || typeof parsed.novelId !== 'string' || !parsed.novelId) return null;
    const matched =
      availableNovels.find((n) => n.id === parsed.novelId) ??
      (parsed.novelSnapshot && parsed.novelSnapshot.id === parsed.novelId
        ? hydrateNovelSavedTree(parsed.novelSnapshot)
        : null);
    if (!matched || !Array.isArray(matched.chapters) || matched.chapters.length === 0) {
      return null;
    }
    const rawIdx = typeof parsed.chapterIdx === 'number' && Number.isFinite(parsed.chapterIdx)
      ? Math.floor(parsed.chapterIdx)
      : 0;
    const clampedIdx = Math.max(0, Math.min(rawIdx, matched.chapters.length - 1));
    return { novel: matched, chapterIdx: clampedIdx };
  } catch {
    return null;
  }
}

function writeOpenReaderState(target: { novel: Novel; chapterIdx: number } | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!target) {
      window.localStorage.removeItem(OPEN_READER_KEY);
      return;
    }
    try {
      window.localStorage.setItem(
        OPEN_READER_KEY,
        JSON.stringify({
          novelId: target.novel.id,
          chapterIdx: target.chapterIdx,
          novelSnapshot: target.novel,
        }),
      );
    } catch {
      window.localStorage.setItem(
        OPEN_READER_KEY,
        JSON.stringify({
          novelId: target.novel.id,
          chapterIdx: target.chapterIdx,
        }),
      );
    }
  } catch {
    // ignore
  }
}

function isCreatorEmailMatch(
  email?: string | null,
  configuredCreatorEmail = DEFAULT_CREATOR_EMAIL,
): boolean {
  return isMasterCreatorEmail(email, configuredCreatorEmail);
}

const DEFAULT_NOTIFICATION_PREFERENCES = {
  newChapters: true,
  commentsOnOwnWorks: true,
  systemAlerts: true,
};

const GUEST_USER: UserAccount = {
  id: 'usr_guest',
  name: 'Visitante Nocturno/a',
  email: '',
  dob: '',
  acceptedLaws: false,
  acceptedCopyrightDeclaration: false,
  isFounder: false,
  isCreator: false,
  hasAdminDelegation: false,
  hasPlus: false,
  bio: '',
  role: 'Visitante · Registro +18 requerido',
  createdAt: '',
  themePreference: 'obsidiana',
  notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
  referralCode: '',
  referredEmails: [],
};

function buildProvisionalSessionUser(email: string): UserAccount {
  const cleanEmail = normalizeEmail(email);
  const migratedMatch = migrateAndLoadUsersDirectory(
    INITIAL_USERS_DIRECTORY,
    DEFAULT_CREATOR_EMAIL,
  ).find((u) => u.email === cleanEmail);
  if (migratedMatch) {
    return migratedMatch;
  }
  if (isCreatorEmailMatch(cleanEmail, DEFAULT_CREATOR_EMAIL)) {
    return buildMasterCreatorAccount({ email: cleanEmail });
  }
  return {
    ...GUEST_USER,
    id: `usr_${emailToDocId(cleanEmail)}`,
    name: cleanEmail.split('@')[0] || 'Lector/a Nocturno/a',
    email: cleanEmail,
    acceptedLaws: true,
    acceptedCopyrightDeclaration: true,
    isCreator: false,
    isFounder: false,
    hasPlus: false,
    hasAdminDelegation: false,
    role: 'Lector/a y Escritor/a',
    referralCode: generateReferralCode(cleanEmail.split('@')[0] || 'Nocta'),
  };
}

export default function App() {
  const initialSessionEmailRef = React.useRef<string | null>(readInitialSessionEmail());
  const initialNovelsRef = React.useRef<Novel[]>(readInitialNovels());

  const [activeNav, setActiveNav] = useState<NavSection>(() => readSavedActiveNav());
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => initialSessionEmailRef.current);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(initialSessionEmailRef.current),
  );
  const [user, setUser] = useState<UserAccount>(() => {
    const email = initialSessionEmailRef.current;
    if (!email) return GUEST_USER;
    return readCachedSessionUser(email) ?? buildProvisionalSessionUser(email);
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [suspendedInfo, setSuspendedInfo] = useState<{ law: string; reason: string } | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [novels, setNovels] = useState<Novel[]>(() => initialNovelsRef.current);
  const novelsRef = React.useRef<Novel[]>(novels);
  useEffect(() => {
    novelsRef.current = novels;
    if (novels.length > 0) {
      saveNovelsCacheToStorage(novels);
    }
  }, [novels]);
  const [founders, setFounders] = useState<FounderAuthor[]>(FOUNDER_AUTHORS);
  const [library, setLibrary] = useState<LibraryEntry[]>(INITIAL_LIBRARY);
  const [writingProject, setWritingProject] = useState<WritingProject>(() => {
    const saved = readSavedWritingDraft(initialSessionEmailRef.current);
    return saved?.project ?? INITIAL_WRITING_PROJECT;
  });
  const writingProjectRef = React.useRef<WritingProject>(writingProject);
  useEffect(() => {
    writingProjectRef.current = writingProject;
  }, [writingProject]);
  const localWritingDraftTsRef = React.useRef<number>(
    readSavedWritingDraft(initialSessionEmailRef.current)?.updatedAtMs ?? 0,
  );
  const [schedule, setSchedule] = useState<ScheduledRelease[]>(() =>
    mergeScheduleLists(INITIAL_SCHEDULE, readCachedSchedulesFromStorage()),
  );
  const scheduleRef = React.useRef<ScheduledRelease[]>(schedule);
  useEffect(() => {
    scheduleRef.current = schedule;
    saveSchedulesCacheToStorage(schedule);
  }, [schedule]);
  const userRef = React.useRef<UserAccount>(user);
  const isAuthenticatedRef = React.useRef<boolean>(isAuthenticated);
  useEffect(() => {
    userRef.current = user;
    isAuthenticatedRef.current = isAuthenticated;
  }, [user, isAuthenticated]);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>(INITIAL_LIVE_ROOMS);
  const [userNotificationsMap, setUserNotificationsMap] = useState<Record<string, AppNotification[]>>({});
  const [creatorNotifications, setCreatorNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [creatorEmail, setCreatorEmail] = useState<string>(DEFAULT_CREATOR_EMAIL);
  const offlineUsersHydratedRef = React.useRef(false);
  const [usersDirectory, setUsersDirectory] = useState<UserAccount[]>(() =>
    migrateAndLoadUsersDirectory(INITIAL_USERS_DIRECTORY, DEFAULT_CREATOR_EMAIL),
  );
  useEffect(() => {
    saveUsersDirectoryToStorage(usersDirectory);
    if (offlineUsersHydratedRef.current) {
      saveOfflineState(USERS_DIRECTORY_OFFLINE_KEY, usersDirectory);
      syncUsersToServer(usersDirectory).catch(() => {});
    }
  }, [usersDirectory]);
  const [founderCodes, setFounderCodes] = useState<FounderCode[]>(INITIAL_FOUNDER_CODES);
  const [reports, setReports] = useState<ModerationReport[]>(INITIAL_REPORTS);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(INITIAL_PLATFORM_CONFIG);
  const [awards, setAwards] = useState<AwardCategory[]>(INITIAL_AWARDS);
  const [fanClubPosts, setFanClubPosts] = useState<FanClubPost[]>(INITIAL_FAN_CLUB_POSTS);
  const [highlights, setHighlights] = useState<TextHighlight[]>([]);
  const [downloadedNovelIds, setDownloadedNovelIds] = useState<string[]>([]);
  const [readingProgress, setReadingProgress] = useState<Record<string, number>>({});
  const [reviews, setReviews] = useState<BookReview[]>(INITIAL_REVIEWS);
  const [readingStreak, setReadingStreak] = useState<ReadingStreakState>(INITIAL_READING_STREAK);
  const [bookmarks, setBookmarks] = useState<Record<string, ReadingBookmark>>({});
  const [privateNotes, setPrivateNotes] = useState<Record<string, string>>({});
  const [chapterReactions, setChapterReactions] = useState<ChapterReactionsMap>(
    INITIAL_CHAPTER_REACTIONS,
  );
  const [readingLists, setReadingLists] = useState<ReadingList[]>(INITIAL_READING_LISTS);
  const [followingFounderIds, setFollowingFounderIds] = useState<string[]>([]);
  const [savedQuoteCards, setSavedQuoteCards] = useState<SavedQuoteCard[]>([]);
  const [helpMessages, setHelpMessages] = useState<HelpInboxMessage[]>([]);

  // Active overlays
  const [readerTarget, setReaderTarget] = useState<{ novel: Novel; chapterIdx: number } | null>(() =>
    initialSessionEmailRef.current ? readInitialReaderTarget(initialNovelsRef.current) : null,
  );
  const readerTargetRef = React.useRef<{ novel: Novel; chapterIdx: number } | null>(null);
  useEffect(() => {
    readerTargetRef.current = readerTarget;
    if (isAuthenticated) {
      writeOpenReaderState(readerTarget);
    }
  }, [readerTarget, isAuthenticated]);
  const [studioNovelId, setStudioNovelId] = useState<string | null>(null);
  const [reviewsTargetNovel, setReviewsTargetNovel] = useState<Novel | null>(null);
  const [sharedListTarget, setSharedListTarget] = useState<ReadingList | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [activeVisualAlert, setActiveVisualAlert] = useState<InAppVisualAlertPayload | null>(null);
  const [showCreatorPanel, setShowCreatorPanel] = useState(false);
  const [creatorPanelInitialTab, setCreatorPanelInitialTab] = useState<'usuarias' | 'avisos'>('usuarias');
  const [showHelpCenter, setShowHelpCenter] = useState(false);
  const [appTheme, setAppTheme] = useState<AppThemeId>(() => loadSavedAppTheme());
  const [showThemePopover, setShowThemePopover] = useState(false);
  const themePopoverRef = React.useRef<HTMLDivElement | null>(null);
  const [gmailSession, setGmailSession] = useState<GmailSessionState>({
    connected: false,
    email: null,
  });
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailStatusMsg, setGmailStatusMsg] = useState<string | null>(null);
  const gmailRelayApprovedRef = React.useRef(false);
  const [reportTarget, setReportTarget] = useState<{
    type: 'chapter' | 'profile' | 'comment';
    id: string;
    title: string;
  } | null>(null);

  const [hydrated, setHydrated] = useState(false);
  const platformLoadedRef = React.useRef(false);
  const launchCleanedRef = React.useRef(false);
  const seededInitialNovelsRef = React.useRef(false);
  const seededPublicDomainRef = React.useRef(false);
  const isRemoteWorkspaceUpdateRef = React.useRef(false);
  const workspaceLoadedForEmailRef = React.useRef<string | null>(null);
  const initialListSlugCheckedRef = React.useRef(false);

  useEffect(() => {
    applyAppThemeToDocument(appTheme);
  }, [appTheme]);

  useEffect(() => {
    if (!showThemePopover) return;
    const handleOutside = (e: MouseEvent) => {
      if (themePopoverRef.current && !themePopoverRef.current.contains(e.target as Node)) {
        setShowThemePopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showThemePopover]);

  const handleChangeAppTheme = useCallback(
    (nextTheme: AppThemeId) => {
      setAppTheme(nextTheme);
      saveAppTheme(nextTheme);
      applyAppThemeToDocument(nextTheme);
      setUser((prev) => {
        const updated = { ...prev, themePreference: nextTheme };
        if (prev.email) {
          saveUserAccountToFirestore(updated).catch(() => {});
          setUsersDirectory((dir) =>
            dir.map((u) =>
              u.email.toLowerCase() === prev.email.toLowerCase()
                ? { ...u, themePreference: nextTheme }
                : u,
            ),
          );
        }
        return updated;
      });
    },
    [],
  );

  useEffect(() => {
    return initGmailAuthListener((nextState) => {
      setGmailSession(nextState);
      if (!nextState.connected) {
        gmailRelayApprovedRef.current = false;
      }
    });
  }, []);

  useEffect(() => {
    let dismissTimer: number | null = null;
    const onVisualAlert = (evt: Event) => {
      const custom = evt as CustomEvent<InAppVisualAlertPayload>;
      if (!custom.detail) return;
      setActiveVisualAlert(custom.detail);
      if (dismissTimer) {
        window.clearTimeout(dismissTimer);
      }
      dismissTimer = window.setTimeout(() => {
        setActiveVisualAlert(null);
      }, 5500);
    };
    window.addEventListener(IN_APP_VISUAL_ALERT_EVENT, onVisualAlert);
    return () => {
      window.removeEventListener(IN_APP_VISUAL_ALERT_EVENT, onVisualAlert);
      if (dismissTimer) {
        window.clearTimeout(dismissTimer);
      }
    };
  }, []);

  // Boot Firestore connection test + offline-only device state (downloaded books + URL query flags)
  useEffect(() => {
    let active = true;
    testFirestoreConnection().then((res) => {
      if (!active) return;
      if (
        !res.ok &&
        res.error &&
        !res.error.includes('Missing or insufficient permissions') &&
        !res.error.includes('the client is offline') &&
        !res.error.includes('Could not reach Cloud Firestore backend')
      ) {
        setFirestoreError(res.error);
      }
    });

    Promise.all([
      loadOfflineState<string[]>('downloaded_ids', []),
      loadOfflineState<SwPushNotificationRecord[]>(PENDING_SW_PUSH_KEY, []),
      loadOfflineState<UserAccount[]>(USERS_DIRECTORY_OFFLINE_KEY, []),
      scanIndexedDbForAccounts(creatorEmail),
      recoverAllAccountsFromFirestore(creatorEmail).catch(() => [] as UserAccount[]),
      fetchUsersFromServer(creatorEmail).catch(() => [] as UserAccount[]),
    ]).then(([savedDownloaded, _pendingPush, savedOfflineUsers, idbRecovered, cloudRecovered, serverRecovered]) => {
      if (!active) return;
      offlineUsersHydratedRef.current = true;
      setDownloadedNovelIds(savedDownloaded);

      const allRecovered = [
        ...(Array.isArray(savedOfflineUsers) ? savedOfflineUsers : []),
        ...idbRecovered,
        ...cloudRecovered,
        ...serverRecovered,
      ];
      if (allRecovered.length > 0) {
        setUsersDirectory((prev) => {
          const merged = mergeUsersDirectoryLists(prev, allRecovered, creatorEmail);
          saveUsersDirectoryToStorage(merged);
          saveOfflineState(USERS_DIRECTORY_OFFLINE_KEY, merged);
          const cloudEmails = new Set(cloudRecovered.map((u) => normalizeEmail(u.email)));
          for (const account of merged) {
            if (!cloudEmails.has(account.email)) {
              saveUserAccountToFirestore(account).catch(() => {});
            }
          }
          syncUsersToServer(merged).catch(() => {});
          return merged;
        });
      }

      const urlParams = new URLSearchParams(window.location.search);
      const refParam = urlParams.get('ref');
      if (refParam && refParam.trim()) {
        setShowAuthModal(true);
      }
      if (urlParams.get('notif') === '1' && sessionEmail) {
        setShowNotifications(true);
      }
      setHydrated(true);
    });

    return () => {
      active = false;
    };
  }, [creatorEmail, sessionEmail]);

  // Real-time Firestore onSnapshot subscriptions for shared collections across all devices
  useEffect(() => {
    const onPermErr = (msg: string) => {
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setFirestoreError(
          'Firestore rechazó la lectura/escritura por reglas de seguridad. Revisá las reglas de Firestore en tu proyecto "noctaboos".',
        );
      }
    };

    const unsubPlatform = subscribeToDocument<PlatformDocData>(
      COLLECTIONS.PLATFORM,
      'config',
      (data) => {
        platformLoadedRef.current = true;
        if (data) {
          launchCleanedRef.current = Boolean(data.launchCleaned);
          if (data.config) setPlatformConfig(data.config);
          if (data.creatorEmail) {
            const cleanCloudCreator = normalizeEmail(data.creatorEmail);
            if (cleanCloudCreator && !LEGACY_PLACEHOLDER_CREATOR_EMAILS.has(cleanCloudCreator)) {
              setCreatorEmail(cleanCloudCreator);
            } else {
              setCreatorEmail(DEFAULT_CREATOR_EMAIL);
              saveDocToFirestore(COLLECTIONS.PLATFORM, 'config', {
                config: data.config || INITIAL_PLATFORM_CONFIG,
                creatorEmail: DEFAULT_CREATOR_EMAIL,
                launchCleaned: Boolean(data.launchCleaned),
              }).catch(() => {});
            }
          }
        } else {
          saveDocToFirestore(COLLECTIONS.PLATFORM, 'config', {
            config: INITIAL_PLATFORM_CONFIG,
            creatorEmail: DEFAULT_CREATOR_EMAIL,
            launchCleaned: false,
          }).catch(() => {});
        }
      },
      onPermErr,
    );

    const unsubNovels = subscribeToCollection<Novel>(
      COLLECTIONS.NOVELS,
      (items, empty) => {
        const classicIds = new Set([
          'classic_cumbres_borrascosas',
          'classic_carmilla',
          'classic_dracula',
          'classic_frankenstein',
          'classic_dorian_gray',
        ]);

        const deletedNovels = readDeletedNovelIds();
        const deletedChaptersMap = readDeletedChapterMap();
        const localTimestamps = readLocalNovelTimestamps();

        if (empty && !launchCleanedRef.current && !seededInitialNovelsRef.current) {
          seededInitialNovelsRef.current = true;
          seededPublicDomainRef.current = true;
          INITIAL_NOVELS.forEach((n) => {
            if (!deletedNovels.has(n.id)) {
              const hydrated = hydrateNovelSavedTree(n);
              saveDocToFirestore(
                COLLECTIONS.NOVELS,
                hydrated.id,
                hydrated as unknown as Record<string, unknown>,
              ).catch(() => {});
            }
          });
        }

        const remoteById = new Map<string, Novel>();
        items.forEach((item) => {
          if (classicIds.has(item.id)) {
            deleteDocFromFirestore(COLLECTIONS.NOVELS, item.id).catch(() => {});
            return;
          }
          if (!deletedNovels.has(item.id)) {
            remoteById.set(item.id, item);
          }
        });

        const localById = new Map<string, Novel>();
        readCachedNovelsFromStorage().forEach((n) => {
          if (!deletedNovels.has(n.id)) localById.set(n.id, n);
        });
        novelsRef.current.forEach((n) => {
          if (!deletedNovels.has(n.id)) {
            const prevLocal = localById.get(n.id);
            const delChs = new Set(deletedChaptersMap[n.id] ?? []);
            const combinedLocal = mergeNovelVersions(prevLocal, n, delChs, true);
            if (combinedLocal) localById.set(n.id, combinedLocal);
          }
        });

        if (!launchCleanedRef.current) {
          INITIAL_NOVELS.forEach((seed) => {
            if (!deletedNovels.has(seed.id) && !localById.has(seed.id) && !remoteById.has(seed.id)) {
              localById.set(seed.id, seed);
            }
          });
        }

        const allIds = new Set<string>([...remoteById.keys(), ...localById.keys()]);
        const mergedItems: Novel[] = [];
        allIds.forEach((id) => {
          if (deletedNovels.has(id)) return;
          const remoteNovel = remoteById.get(id);
          const localNovel = localById.get(id);
          const deletedChs = new Set(deletedChaptersMap[id] ?? []);
          const hasLocalEdit = Boolean(localTimestamps[id]) || !remoteNovel;
          const merged = mergeNovelVersions(remoteNovel, localNovel, deletedChs, hasLocalEdit);
          if (merged && (merged.chapters?.length ?? 0) > 0) {
            mergedItems.push(merged);
            if (
              hasLocalEdit &&
              (!remoteNovel || (merged.chapters.length > (remoteNovel.chapters?.length ?? 0)))
            ) {
              saveDocToFirestore(
                COLLECTIONS.NOVELS,
                merged.id,
                merged as unknown as Record<string, unknown>,
              ).catch(() => {});
            }
          }
        });

        const normalized = mergedItems
          .map((n) => {
            const savedTree = loadSavedTreeState(n.id);
            const sourceChars = savedTree ? savedTree.characters : (n.characters ?? []);
            const sourceRels = savedTree ? savedTree.relations : (n.relations ?? []);

            return {
              ...n,
              coverUrl: resolveSafeCoverUrl(n.coverUrl, n.title, n.authorName, n.category),
              characters: sourceChars.map((ch) => ({
                ...ch,
                portraitUrl: resolveSafePortraitUrl(ch.portraitUrl, ch.attributes, 'frontal'),
                profilePortraitUrl: ch.profilePortraitUrl
                  ? resolveSafePortraitUrl(ch.profilePortraitUrl, ch.attributes, 'perfil')
                  : ch.profilePortraitUrl,
              })),
              relations: sourceRels,
              chapters: n.chapters ?? [],
            };
          })
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

        setNovels(normalized);
        saveNovelsCacheToStorage(normalized);
        setReaderTarget((prev) => {
          if (!prev) return prev;
          const updated = normalized.find((n) => n.id === prev.novel.id);
          return updated ? { ...prev, novel: updated } : prev;
        });
      },
      onPermErr,
    );

    const unsubLiveRooms = subscribeToCollection<LiveRoom>(
      COLLECTIONS.LIVE_ROOMS,
      (items) => {
        const activeRooms = items
          .filter((r) => r.status !== 'Finalizada')
          .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setLiveRooms(activeRooms);
      },
      onPermErr,
    );

    const unsubReviews = subscribeToCollection<BookReview>(
      COLLECTIONS.REVIEWS,
      (items) => {
        setReviews(items);
      },
      onPermErr,
    );

    const unsubUsers = subscribeToCollection<UserAccount>(
      COLLECTIONS.USERS,
      (items) => {
        const seenEmails = new Set<string>();
        const synced: UserAccount[] = [];
        for (const u of items) {
          const emailKey = normalizeEmail(u.email);
          if (!emailKey || seenEmails.has(emailKey)) continue;
          seenEmails.add(emailKey);
          const isCreatorAccount = isCreatorEmailMatch(emailKey, creatorEmail);
          synced.push({
            ...u,
            email: emailKey,
            isCreator: isCreatorAccount,
            isFounder: isCreatorAccount || Boolean(u.isFounder),
            hasPlus: isCreatorAccount || Boolean(u.hasPlus),
            hasAdminDelegation: isCreatorAccount || Boolean(u.hasAdminDelegation),
            suspended: isCreatorAccount ? false : Boolean(u.suspended),
            role: isCreatorAccount
              ? 'Creador/a de Noctabooks'
              : u.role === 'Creador/a de Noctabooks'
                ? 'Lector/a y Escritor/a'
                : u.role || 'Lector/a y Escritor/a',
            referralCode: u.referralCode || generateReferralCode(u.name || 'Nocta'),
            referredEmails: u.referredEmails ?? [],
          });
        }

        // Merge instead of overwriting so localStorage/migrated accounts and Master Creator are NEVER lost
        setUsersDirectory((prev) => {
          const merged = mergeUsersDirectoryLists(prev, synced, creatorEmail);
          // Re-sync any recovered or local accounts that aren't in Firestore USERS yet
          for (const account of merged) {
            if (!seenEmails.has(account.email)) {
              saveUserAccountToFirestore(account).catch(() => {});
            }
          }
          return merged;
        });
      },
      onPermErr,
    );

    const unsubFounders = subscribeToCollection<FounderAuthor>(
      COLLECTIONS.FOUNDERS,
      (items) => {
        setFounders(items);
      },
      onPermErr,
    );

    const unsubReadingLists = subscribeToCollection<ReadingList>(
      COLLECTIONS.READING_LISTS,
      (items) => {
        setReadingLists(items);
        if (!initialListSlugCheckedRef.current && typeof window !== 'undefined') {
          const listSlug = new URLSearchParams(window.location.search).get('lista');
          if (listSlug) {
            const foundList = items.find((l) => l.shareSlug === listSlug && l.isPublic);
            if (foundList) {
              setSharedListTarget(foundList);
              initialListSlugCheckedRef.current = true;
            }
          } else {
            initialListSlugCheckedRef.current = true;
          }
        }
      },
      onPermErr,
    );

    const unsubReports = subscribeToCollection<ModerationReport>(
      COLLECTIONS.REPORTS,
      (items) => {
        setReports(items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      },
      onPermErr,
    );

    const unsubFounderCodes = subscribeToCollection<FounderCode>(
      COLLECTIONS.FOUNDER_CODES,
      (items) => {
        setFounderCodes(items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
      },
      onPermErr,
    );

    const unsubFanClub = subscribeToCollection<FanClubPost>(
      COLLECTIONS.FAN_CLUB,
      (items) => {
        setFanClubPosts(
          [...items].sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)),
        );
      },
      onPermErr,
    );

    const unsubAwards = subscribeToCollection<AwardCategory>(
      COLLECTIONS.AWARDS,
      (items) => {
        setAwards(items);
      },
      onPermErr,
    );

    const unsubSchedules = subscribeToCollection<ScheduledRelease>(
      COLLECTIONS.SCHEDULES,
      (items) => {
        setSchedule((prev) => {
          const merged = mergeScheduleLists(
            items,
            mergeScheduleLists(prev, readCachedSchedulesFromStorage()),
          );
          saveSchedulesCacheToStorage(merged);
          return merged;
        });
      },
      onPermErr,
    );

    const unsubReactions = subscribeToCollection<{
      chapterId: string;
      counts: Record<ChapterReactionKey, number>;
    }>(
      COLLECTIONS.CHAPTER_REACTIONS,
      (items) => {
        let localChoices: Record<string, ChapterReactionKey> = {};
        try {
          const raw = window.localStorage.getItem(MY_REACTIONS_STORAGE_KEY);
          if (raw) localChoices = JSON.parse(raw) as Record<string, ChapterReactionKey>;
        } catch {
          // Ignore parse errors
        }
        const nextMap: ChapterReactionsMap = {};
        for (const item of items) {
          if (!item.chapterId) continue;
          nextMap[item.chapterId] = {
            counts: item.counts ?? {
              destroyed: 0,
              fire: 0,
              shocked: 0,
              next_now: 0,
              love_hate: 0,
            },
            userReaction: localChoices[item.chapterId],
          };
        }
        setChapterReactions(nextMap);
      },
      onPermErr,
    );

    const unsubCreatorNotifs = subscribeToCollection<AppNotification>(
      COLLECTIONS.CREATOR_NOTIFICATIONS,
      (items) => {
        setCreatorNotifications(items);
      },
      onPermErr,
    );

    const unsubHelpMessages = subscribeToCollection<HelpInboxMessage>(
      COLLECTIONS.HELP_MESSAGES,
      (items) => {
        setHelpMessages(
          [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
        );
      },
      onPermErr,
    );

    return () => {
      unsubPlatform();
      unsubNovels();
      unsubLiveRooms();
      unsubReviews();
      unsubUsers();
      unsubFounders();
      unsubReadingLists();
      unsubReports();
      unsubFounderCodes();
      unsubFanClub();
      unsubAwards();
      unsubSchedules();
      unsubReactions();
      unsubCreatorNotifs();
      unsubHelpMessages();
    };
  }, [creatorEmail]);

  // Recover any author/host/sender/redeemer Gmail accounts present in domain collections into usersDirectory
  useEffect(() => {
    const recoveredFromState = recoverAccountsFromDomainRecords(
      [novels, schedule, liveRooms, reviews, fanClubPosts, helpMessages, founderCodes, reports],
      creatorEmail,
    );
    if (recoveredFromState.length === 0) return;
    setUsersDirectory((prev) => {
      const existingEmails = new Set(prev.map((u) => normalizeEmail(u.email)));
      const hasNew = recoveredFromState.some((r) => !existingEmails.has(r.email));
      if (!hasNew) return prev;
      return mergeUsersDirectoryLists(prev, recoveredFromState, creatorEmail);
    });
  }, [creatorEmail, fanClubPosts, founderCodes, helpMessages, liveRooms, novels, reports, reviews, schedule]);

  // Real-time Firestore subscriptions for the explicitly signed-in user's profile, notifications, and workspace
  useEffect(() => {
    setFirestoreErrorSessionEmail(sessionEmail);
    if (!sessionEmail) {
      setIsAuthenticated(false);
      setUser(GUEST_USER);
      setFollowingFounderIds([]);
      setSavedQuoteCards([]);
      workspaceLoadedForEmailRef.current = null;
      return;
    }

    const cleanEmail = sessionEmail.trim().toLowerCase();
    try {
      const rawFollowing = window.localStorage.getItem(`siguiendo_${cleanEmail}`);
      if (rawFollowing) {
        const parsed = JSON.parse(rawFollowing);
        if (Array.isArray(parsed)) {
          setFollowingFounderIds(parsed);
        } else {
          setFollowingFounderIds([]);
        }
      } else {
        setFollowingFounderIds([]);
      }
    } catch {
      setFollowingFounderIds([]);
    }

    const userDocId = emailToDocId(cleanEmail);

    const unsubUser = subscribeToDocument<UserAccount>(
      COLLECTIONS.USERS,
      userDocId,
      (cloudUser) => {
        if (!cloudUser) return;
        if (cloudUser.suspended) {
          markSuspendedLocal(
            cleanEmail,
            'Cuenta cerrada por incumplimiento de las Leyes de Noctabooks.',
            'Leyes de Noctabooks',
          );
          setSuspendedInfo({
            law: 'Leyes de Noctabooks',
            reason: 'Cuenta suspendida permanentemente.',
          });
          setIsAuthenticated(false);
          return;
        }
        const localSusp = getSuspendedRecordLocal(cleanEmail);
        if (localSusp) {
          setSuspendedInfo(localSusp);
        }
        const isCreatorAccount = isCreatorEmailMatch(cleanEmail, creatorEmail);
        const syncedUser: UserAccount = {
          ...cloudUser,
          email: cleanEmail,
          isCreator: isCreatorAccount,
          isFounder: isCreatorAccount || Boolean(cloudUser.isFounder),
          hasPlus: isCreatorAccount || Boolean(cloudUser.hasPlus),
          hasAdminDelegation: isCreatorAccount || Boolean(cloudUser.hasAdminDelegation),
          role: isCreatorAccount
            ? 'Creador/a de Noctabooks'
            : cloudUser.role === 'Creador/a de Noctabooks'
              ? 'Lector/a y Escritor/a'
              : cloudUser.role || 'Lector/a y Escritor/a',
          notificationPreferences: {
            ...DEFAULT_NOTIFICATION_PREFERENCES,
            ...(cloudUser.notificationPreferences ?? {}),
          },
          referralCode: cloudUser.referralCode || generateReferralCode(cloudUser.name || 'Nocta'),
          referredEmails: cloudUser.referredEmails ?? [],
        };
        setUser(syncedUser);
        setIsAuthenticated(true);
        writeCachedSessionUser(syncedUser);
        if (
          cloudUser.themePreference === 'original' ||
          cloudUser.themePreference === 'crema' ||
          cloudUser.themePreference === 'borgona_suave' ||
          cloudUser.themePreference === 'claro'
        ) {
          const normalizedCloud = normalizeAppTheme(cloudUser.themePreference);
          setAppTheme(normalizedCloud);
          saveAppTheme(normalizedCloud);
        }
        try {
          const emailKey = `siguiendo_${cleanEmail}`;
          const idKey = `siguiendo_${syncedUser.id}`;
          if (!window.localStorage.getItem(emailKey)) {
            const rawById = window.localStorage.getItem(idKey);
            if (rawById) {
              const parsedById = JSON.parse(rawById);
              if (Array.isArray(parsedById)) {
                setFollowingFounderIds(parsedById);
              }
            }
          }
        } catch {
          // ignore
        }
      },
    );

    const unsubUserNotifs = subscribeToDocument<{ items?: AppNotification[] }>(
      COLLECTIONS.USER_NOTIFICATIONS,
      userDocId,
      (docData) => {
        const list = Array.isArray(docData?.items) ? docData.items : [];
        setUserNotificationsMap((prev) => ({
          ...prev,
          [cleanEmail]: list,
        }));
      },
    );

    const unsubWorkspace = subscribeToDocument<UserWorkspaceDoc>(
      COLLECTIONS.USER_WORKSPACES,
      userDocId,
      (ws) => {
        workspaceLoadedForEmailRef.current = cleanEmail;
        if (!ws) return;
        isRemoteWorkspaceUpdateRef.current = true;
        if (Array.isArray(ws.library)) {
          const todayIso = new Date().toISOString().slice(0, 10);
          setLibrary(
            ws.library
              .filter((l): l is LibraryEntry => Boolean(l && typeof l === 'object'))
              .map((l, idx) => ({
                ...l,
                id: typeof l.id === 'string' && l.id ? l.id : `lib_${idx}`,
                title: typeof l.title === 'string' && l.title ? l.title : 'Obra sin título',
                author: typeof l.author === 'string' && l.author ? l.author : 'Autor/a',
                authorColor:
                  typeof l.authorColor === 'string' && l.authorColor.startsWith('#')
                    ? l.authorColor
                    : '#D4AF37',
                rating: Number.isFinite(Number(l.rating)) ? Number(l.rating) : 4.5,
                exactDate:
                  typeof l.exactDate === 'string' && l.exactDate ? l.exactDate : todayIso,
                seriesLabel:
                  typeof l.seriesLabel === 'string' && l.seriesLabel
                    ? l.seriesLabel
                    : 'Autoconclusivo',
                personalNotes: typeof l.personalNotes === 'string' ? l.personalNotes : '',
                coverUrl:
                  l.coverUrl && isPollinationsOrBrokenUrl(l.coverUrl)
                    ? getUnsplashBookCoverUrl(l.title || 'Libro')
                    : l.coverUrl,
              })),
          );
        }
        if (ws.readingStreak && typeof ws.readingStreak === 'object') {
          if (ws.readingStreak.trackingVersion === 2) {
            setReadingStreak({
              ...INITIAL_READING_STREAK,
              ...ws.readingStreak,
              unlockedBadges: Array.isArray(ws.readingStreak.unlockedBadges)
                ? ws.readingStreak.unlockedBadges
                : [],
              dailyMinutes: ws.readingStreak.dailyMinutes ?? {},
              monthlyMinutes: ws.readingStreak.monthlyMinutes ?? {},
              trackingVersion: 2,
            });
          } else {
            const resetStreak: ReadingStreakState = {
              ...INITIAL_READING_STREAK,
              trackingVersion: 2,
            };
            setReadingStreak(resetStreak);
            saveUserWorkspace(cleanEmail, {
              ...ws,
              readingStreak: resetStreak,
            }).catch(() => {});
          }
        }
        if (ws.bookmarks && typeof ws.bookmarks === 'object') setBookmarks(ws.bookmarks);
        if (ws.privateNotes && typeof ws.privateNotes === 'object') setPrivateNotes(ws.privateNotes);
        if (Array.isArray(ws.highlights)) setHighlights(ws.highlights);
        if (ws.readingProgress && typeof ws.readingProgress === 'object') {
          setReadingProgress(ws.readingProgress);
        }
        if (ws.writingProject && typeof ws.writingProject === 'object') {
          const cloudUpdatedAtMs = Date.parse(ws.updatedAt || '') || 0;
          const savedLocalDraft = readSavedWritingDraft(cleanEmail);
          const localDraftMs = Math.max(
            localWritingDraftTsRef.current,
            savedLocalDraft?.updatedAtMs ?? 0,
          );
          if (savedLocalDraft && localDraftMs > cloudUpdatedAtMs) {
            setWritingProject(savedLocalDraft.project);
          } else {
            setWritingProject(ws.writingProject);
            writeSavedWritingDraft(cleanEmail, ws.writingProject, cloudUpdatedAtMs || Date.now());
          }
        }
        if (Array.isArray(ws.followingFounderIds)) {
          setFollowingFounderIds(ws.followingFounderIds);
        }
        if (Array.isArray(ws.savedCards)) {
          setSavedQuoteCards(
            ws.savedCards
              .filter((c): c is SavedQuoteCard => Boolean(c && typeof c === 'object'))
              .map((c, idx) => ({
                ...c,
                id: typeof c.id === 'string' && c.id ? c.id : `qcard_${idx}`,
                design: {
                  ...DEFAULT_QUOTE_CARD_DESIGN,
                  ...(c.design && typeof c.design === 'object' ? c.design : {}),
                },
              })),
          );
        }
        setTimeout(() => {
          isRemoteWorkspaceUpdateRef.current = false;
        }, 50);
      },
    );

    return () => {
      unsubUser();
      unsubUserNotifs();
      unsubWorkspace();
    };
  }, [sessionEmail, creatorEmail]);

  // Register sw-push.js and bridge incoming Service Worker Push messages into Noctabooks' centralized bell
  useEffect(() => {
    if (!hydrated) return;
    registerPushServiceWorker().then(() => {
      if (isAuthenticated && user.email) {
        syncPushSubscriptionEmail(user.email);
      }
    });

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; notification?: SwPushNotificationRecord }
        | undefined;
      if (!data) return;

      if (data.type === 'NOCTABOOKS_PUSH_RECEIVED' && data.notification) {
        const swNotif = data.notification;
        const targetKey = (
          swNotif.targetEmail ||
          (isAuthenticated && user.email ? user.email : '')
        )
          .trim()
          .toLowerCase();
        const swType = swNotif.type || 'chapter';
        const activePrefs = {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          ...(user.notificationPreferences ?? {}),
        };
        const allowedForUser =
          targetKey !== user.email.trim().toLowerCase() ||
          (swType === 'chapter'
            ? activePrefs.newChapters
            : swType === 'reply'
              ? activePrefs.commentsOnOwnWorks
              : activePrefs.systemAlerts);
        if (targetKey && allowedForUser) {
          setUserNotificationsMap((prev) => {
            const list = prev[targetKey] ?? [];
            const alreadyPresent = list.some(
              (n) =>
                n.id === swNotif.id ||
                (n.title === swNotif.title && n.detail === swNotif.detail),
            );
            if (alreadyPresent) return prev;
            const nextList = [
              {
                id: swNotif.id,
                type: swType,
                title: swNotif.title,
                detail: swNotif.detail,
                timeAgo: 'Ahora',
                read: false,
              },
              ...list,
            ];
            saveUserNotifications(targetKey, nextList).catch(() => {});
            return {
              ...prev,
              [targetKey]: nextList,
            };
          });
        }
        saveOfflineState(PENDING_SW_PUSH_KEY, []);
      } else if (data.type === 'NOCTABOOKS_PUSH_OPENED') {
        if (isAuthenticated) {
          setShowNotifications(true);
        } else {
          setShowAuthModal(true);
        }
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [hydrated, isAuthenticated, user.email, user.notificationPreferences]);

  // Persist offline downloaded book IDs locally (strictly for offline-without-internet mode)
  useEffect(() => {
    if (!hydrated) return;
    saveOfflineState('downloaded_ids', downloadedNovelIds);
  }, [downloadedNovelIds, hydrated]);

  // Persist personal workspace (library, streak, bookmarks, notes, highlights, progress, writingProject) to Firestore
  useEffect(() => {
    if (!hydrated || !isAuthenticated || !user.email) return;
    const cleanEmail = user.email.trim().toLowerCase();
    if (workspaceLoadedForEmailRef.current !== cleanEmail) return;
    if (isRemoteWorkspaceUpdateRef.current) return;

    const timer = window.setTimeout(() => {
      saveUserWorkspace(cleanEmail, {
        library,
        readingStreak,
        bookmarks,
        privateNotes,
        highlights,
        readingProgress,
        writingProject,
        followingFounderIds,
        savedCards: savedQuoteCards,
      }).catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    hydrated,
    isAuthenticated,
    user.email,
    library,
    readingStreak,
    bookmarks,
    privateNotes,
    highlights,
    readingProgress,
    writingProject,
    followingFounderIds,
    savedQuoteCards,
  ]);

  // Persist active navigation tab, authenticated session user, and live writing drafts to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_NAV_KEY, activeNav);
    } catch {
      // ignore
    }
  }, [activeNav]);

  useEffect(() => {
    if (isAuthenticated && user.email) {
      writeCachedSessionUser(user);
    }
  }, [isAuthenticated, user]);

  const handleUpdateWritingProject = useCallback(
    (updated: WritingProject) => {
      const nowMs = Date.now();
      localWritingDraftTsRef.current = nowMs;
      writeSavedWritingDraft(user.email || sessionEmail, updated, nowMs);
      setWritingProject(updated);
    },
    [sessionEmail, user.email],
  );

  useEffect(() => {
    const flushSessionAndDraftState = () => {
      try {
        window.localStorage.setItem(ACTIVE_NAV_KEY, activeNav);
      } catch {
        // ignore
      }
      if (isAuthenticated && user.email) {
        writeCachedSessionUser(user);
      }
      if (readerTargetRef.current && isAuthenticated) {
        writeOpenReaderState(readerTargetRef.current);
      }
      if (localWritingDraftTsRef.current > 0) {
        writeSavedWritingDraft(
          user.email || sessionEmail,
          writingProject,
          localWritingDraftTsRef.current,
        );
      }
    };
    window.addEventListener('pagehide', flushSessionAndDraftState);
    window.addEventListener('beforeunload', flushSessionAndDraftState);
    return () => {
      window.removeEventListener('pagehide', flushSessionAndDraftState);
      window.removeEventListener('beforeunload', flushSessionAndDraftState);
    };
  }, [activeNav, isAuthenticated, sessionEmail, user, writingProject]);

  const isPrimaryCreator =
    isAuthenticated && isCreatorEmailMatch(user.email, creatorEmail);
  const canAccessCreatorPanel =
    isPrimaryCreator || (isAuthenticated && Boolean(user.hasAdminDelegation));

  const handleLogout = () => {
    try {
      for (const sessionKey of LEGACY_SESSION_EMAIL_KEYS) {
        window.localStorage.removeItem(sessionKey);
      }
      window.localStorage.removeItem(CACHED_USER_KEY);
      window.localStorage.removeItem(ACTIVE_NAV_KEY);
      window.localStorage.removeItem(OPEN_READER_KEY);
    } catch {
      // ignore
    }
    localWritingDraftTsRef.current = 0;
    setFirestoreErrorSessionEmail(null);
    setSessionEmail(null);
    setIsAuthenticated(false);
    setUser(GUEST_USER);
    setLibrary(INITIAL_LIBRARY);
    setReadingStreak(INITIAL_READING_STREAK);
    setBookmarks({});
    setPrivateNotes({});
    setHighlights([]);
    setReadingProgress({});
    setWritingProject(INITIAL_WRITING_PROJECT);
    setFollowingFounderIds([]);
    setSavedQuoteCards([]);
    setReaderTarget(null);
    setStudioNovelId(null);
    setShowCreatorPanel(false);
    setActiveNav('inicio');
  };

  const activeUserEmailKey = isAuthenticated && user.email ? user.email.trim().toLowerCase() : '';
  const notifications: AppNotification[] = activeUserEmailKey
    ? userNotificationsMap[activeUserEmailKey] ?? []
    : [];

  const isNotificationAllowed = useCallback(
    (targetEmail: string, type: AppNotification['type']) => {
      const key = targetEmail.trim().toLowerCase();
      const targetUser =
        key === user.email.trim().toLowerCase()
          ? user
          : usersDirectory.find((u) => u.email.trim().toLowerCase() === key);
      const prefs = {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...(targetUser?.notificationPreferences ?? {}),
      };
      if (type === 'goal') return true;
      if (type === 'chapter') return prefs.newChapters;
      if (type === 'reply') return prefs.commentsOnOwnWorks;
      return prefs.systemAlerts;
    },
    [user, usersDirectory],
  );

  const getNotificationCategoryLabel = (type: AppNotification['type']): string => {
    switch (type) {
      case 'report':
        return 'Denuncia / Moderación';
      case 'help_inbox':
        return 'Pedidos y Propuestas';
      case 'founder_app':
        return 'Postulación Fundador/a';
      case 'new_user':
        return 'Nuevo Registro +18';
      case 'chapter':
        return 'Nuevo Capítulo';
      case 'reply':
        return 'Comentario / Reseña';
      case 'follower':
        return 'Nuevo Seguidor';
      default:
        return 'Aviso de Noctabooks';
    }
  };

  const forwardNotificationToCreatorGmail = useCallback(
    async (
      entry: AppNotification,
      meta?: {
        senderName?: string;
        replyToEmail?: string;
        isCreatorDoc?: boolean;
        recipientEmail?: string;
      },
    ) => {
      const targetEmail = (gmailSession.email || creatorEmail || DEFAULT_CREATOR_EMAIL)
        .trim()
        .toLowerCase();
      if (!targetEmail || !targetEmail.includes('@')) return false;
      const res = await sendCreatorNotificationViaFormSubmit({
        toEmail: targetEmail,
        title: entry.title,
        detail: entry.detail,
        categoryLabel: getNotificationCategoryLabel(entry.type),
        timeLabel: entry.timeAgo || new Date().toLocaleString('es-AR'),
        senderName: meta?.senderName || 'Noctabooks Plataforma',
        replyToEmail: meta?.replyToEmail || targetEmail,
      });
      if (res.ok) {
        const isCreatorDoc = Boolean(meta?.isCreatorDoc || entry.id.startsWith('cr_'));
        if (isCreatorDoc) {
          const updatedEntry: AppNotification = { ...entry, gmailForwarded: true };
          setCreatorNotifications((prev) =>
            prev.map((item) => (item.id === entry.id ? updatedEntry : item)),
          );
          saveDocToFirestore(
            COLLECTIONS.CREATOR_NOTIFICATIONS,
            entry.id,
            updatedEntry as unknown as Record<string, unknown>,
          ).catch(() => {});
        } else {
          const recipientKey = (meta?.recipientEmail || targetEmail).trim().toLowerCase();
          if (recipientKey) {
            setUserNotificationsMap((prev) => {
              const currentList = prev[recipientKey];
              if (!currentList) return prev;
              const nextList = currentList.map((item) =>
                item.id === entry.id ? { ...item, gmailForwarded: true } : item,
              );
              saveUserNotifications(recipientKey, nextList).catch(() => {});
              return { ...prev, [recipientKey]: nextList };
            });
          }
        }
        return true;
      }
      if (res.needsActivation && res.error) {
        setGmailStatusMsg(res.error);
      }
      return false;
    },
    [creatorEmail, gmailSession.email],
  );

  // Handlers
  const enqueueNotificationForEmail = useCallback(
    (
      targetEmail: string,
      n: Omit<AppNotification, 'id' | 'timeAgo' | 'read'>,
      options?: { fromCreatorAlert?: boolean },
    ) => {
      const key = targetEmail.trim().toLowerCase();
      if (!key) return;
      if (!isNotificationAllowed(key, n.type)) return;
      const entry: AppNotification = {
        ...n,
        id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timeAgo: 'Ahora',
        read: false,
        createdAtMs: Date.now(),
      };
      setUserNotificationsMap((prev) => {
        const nextList = [entry, ...(prev[key] ?? [])];
        saveUserNotifications(key, nextList).catch(() => {});
        return {
          ...prev,
          [key]: nextList,
        };
      });
      if (
        getInAppAlertsEnabled() &&
        key === (user.email || '').trim().toLowerCase()
      ) {
        triggerInAppVisualAlert({
          title: entry.title,
          detail: entry.detail,
          type: entry.type,
          playSound: true,
        });
      }
      if (!options?.fromCreatorAlert && isCreatorEmailMatch(key, creatorEmail)) {
        forwardNotificationToCreatorGmail(entry, {
          isCreatorDoc: false,
          recipientEmail: key,
        }).catch(() => {});
      }
    },
    [creatorEmail, forwardNotificationToCreatorGmail, isNotificationAllowed, user.email],
  );

  const pushNotification = (n: Omit<AppNotification, 'id' | 'timeAgo' | 'read'>) => {
    if (!user.email) return;
    enqueueNotificationForEmail(user.email, n);
  };

  const pushCreatorAlert = (
    n: Omit<AppNotification, 'id' | 'timeAgo' | 'read'>,
    options?: { skipCreatorBell?: boolean; senderName?: string; replyToEmail?: string },
  ) => {
    const entry: AppNotification = {
      ...n,
      id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timeAgo: 'Ahora',
      read: false,
      gmailForwarded: false,
      createdAtMs: Date.now(),
    };
    setCreatorNotifications((prev) => [entry, ...prev]);
    saveDocToFirestore(
      COLLECTIONS.CREATOR_NOTIFICATIONS,
      entry.id,
      entry as unknown as Record<string, unknown>,
    ).catch(() => {});
    if (!options?.skipCreatorBell) {
      enqueueNotificationForEmail(creatorEmail, n, { fromCreatorAlert: true });
    }
    forwardNotificationToCreatorGmail(entry, {
      senderName: options?.senderName || (isAuthenticated ? user.name : undefined),
      replyToEmail: options?.replyToEmail || (isAuthenticated ? user.email : undefined),
      isCreatorDoc: true,
    }).catch(() => {});
    dispatchWebPushAlert({
      title: n.title,
      body: n.detail,
      targetAudience: 'creator',
      actorEmail: user.email || undefined,
      type: n.type,
      critical: n.type === 'report' || n.type === 'founder_app',
      notificationId: entry.id,
    });
  };

  const handleConnectCreatorGmail = async () => {
    setGmailBusy(true);
    setGmailStatusMsg(null);
    try {
      const hint = user.email && isCreatorEmailMatch(user.email, creatorEmail) ? user.email : creatorEmail;
      const connected = await connectCreatorGmail(hint);
      gmailRelayApprovedRef.current = true;
      setGmailSession({ connected: true, email: connected.email });
      setGmailStatusMsg(
        `Gmail conectado (${connected.email}). A partir de ahora todas las notificaciones se envían automáticamente vía FormSubmit.`,
      );
    } catch (err) {
      setGmailStatusMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo completar la conexión con Google Gmail.',
      );
    } finally {
      setGmailBusy(false);
    }
  };

  const handleDisconnectCreatorGmail = async () => {
    setGmailBusy(true);
    gmailRelayApprovedRef.current = false;
    await disconnectCreatorGmail();
    setGmailSession({ connected: false, email: null });
    setGmailStatusMsg('Sesión de cuenta secundaria cerrada. FormSubmit sigue activo para tu Gmail de Creadora.');
    setGmailBusy(false);
  };

  const handleSendPendingNotificationsToGmail = async () => {
    const pending = creatorNotifications.filter((n) => !n.gmailForwarded);
    if (pending.length === 0) {
      setGmailStatusMsg('No tenés notificaciones pendientes por enviar a Gmail.');
      return;
    }
    setGmailBusy(true);
    setGmailStatusMsg(null);
    let sent = 0;
    let activationMsg: string | null = null;
    for (const item of pending.slice(0, 25)) {
      const targetEmail = (gmailSession.email || creatorEmail || DEFAULT_CREATOR_EMAIL)
        .trim()
        .toLowerCase();
      const res = await sendCreatorNotificationViaFormSubmit({
        toEmail: targetEmail,
        title: item.title,
        detail: item.detail,
        categoryLabel: getNotificationCategoryLabel(item.type),
        timeLabel: item.timeAgo || new Date().toLocaleString('es-AR'),
      });
      if (res.ok) {
        sent++;
        const updatedItem: AppNotification = { ...item, gmailForwarded: true };
        setCreatorNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? updatedItem : n)),
        );
        saveDocToFirestore(
          COLLECTIONS.CREATOR_NOTIFICATIONS,
          item.id,
          updatedItem as unknown as Record<string, unknown>,
        ).catch(() => {});
      } else if (res.needsActivation && res.error) {
        activationMsg = res.error;
        break;
      }
    }
    setGmailBusy(false);
    setGmailStatusMsg(
      activationMsg
        ? activationMsg
        : sent > 0
          ? `Se enviaron ${sent} notificación(es) pendiente(s) a ${gmailSession.email || creatorEmail} vía FormSubmit.`
          : 'No se pudieron enviar las notificaciones pendientes. Intentá nuevamente en unos segundos.',
    );
  };

  const handleSendTestNotificationToGmail = async () => {
    setGmailBusy(true);
    setGmailStatusMsg(null);
    const targetEmail = (gmailSession.email || creatorEmail || DEFAULT_CREATOR_EMAIL)
      .trim()
      .toLowerCase();
    const res = await sendCreatorNotificationViaFormSubmit({
      toEmail: targetEmail,
      title: 'Prueba de notificaciones de Noctabooks (FormSubmit)',
      detail:
        'Tu Gmail de Creadora está configurado sin claves ni SMTP. Cada nuevo registro, novela o capítulo, denuncia y mensaje de Pedidos y Propuestas llegará automáticamente a esta casilla.',
      categoryLabel: 'Verificación de Gmail',
      timeLabel: new Date().toLocaleString('es-AR'),
      senderName: 'Noctabooks Creadora',
      replyToEmail: targetEmail,
    });
    setGmailBusy(false);
    if (res.ok) {
      setGmailStatusMsg(`Correo de prueba enviado a ${targetEmail} vía FormSubmit ✓`);
    } else {
      setGmailStatusMsg(res.error || 'No se pudo enviar el correo de prueba.');
    }
  };

  const persistReadingState = useCallback(
    (targetNovel: Novel, chapterIndex: number, paragraphIndex?: number) => {
      if (!isAuthenticated || !user.email || targetNovel.chapters.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(chapterIndex, targetNovel.chapters.length - 1));
      const ch = targetNovel.chapters[clampedIdx];
      if (!ch) return;
      const nowMs = Date.now();
      const progressPercent = computeReadingProgressPercent(
        clampedIdx,
        targetNovel.chapters.length,
        paragraphIndex,
        ch.paragraphs.length,
      );
      saveReadingState({
        userEmail: user.email,
        novelId: targetNovel.id,
        novelTitle: targetNovel.title,
        authorName: targetNovel.authorName,
        coverUrl: targetNovel.coverUrl,
        chapterIndex: clampedIdx,
        chapterNumber: ch.number,
        chapterTitle: ch.title,
        totalChapters: targetNovel.chapters.length,
        paragraphIndex,
        progressPercent,
        lastReadAt: new Date(nowMs).toLocaleString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        lastReadAtMs: nowMs,
      }).catch(() => {});
    },
    [isAuthenticated, user.email],
  );

  const handleSaveBookmark = useCallback(
    (bm: ReadingBookmark) => {
      setBookmarks((prev) => ({ ...prev, [bm.novelId]: bm }));
      const targetNovel =
        readerTarget?.novel.id === bm.novelId
          ? readerTarget.novel
          : novels.find((n) => n.id === bm.novelId);
      if (targetNovel) {
        persistReadingState(targetNovel, bm.chapterIndex, bm.paragraphIndex);
      }
    },
    [novels, persistReadingState, readerTarget],
  );

  const handleUpdatePrivateNote = useCallback((novelId: string, text: string) => {
    setPrivateNotes((prev) => ({ ...prev, [novelId]: text }));
  }, []);

  const handleRecordReadingMinutes = useCallback((minutes: number, isMidnight: boolean) => {
    if (!readerTargetRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    const safeMinutes = Math.min(1, Math.floor(minutes));
    if (safeMinutes <= 0) return;

    const today = new Date().toISOString().slice(0, 10);
    const monthKey = today.slice(0, 7);
    setReadingStreak((prev) => {
      let nextNights = prev.consecutiveNights;
      if (prev.lastReadDate !== today) {
        const lastMs = Date.parse(`${prev.lastReadDate}T00:00:00Z`);
        const todayMs = Date.parse(`${today}T00:00:00Z`);
        const diffDays = Number.isFinite(lastMs) ? Math.round((todayMs - lastMs) / 86400000) : 0;
        nextNights = diffDays === 1 ? prev.consecutiveNights + 1 : 1;
      }
      const nextMidnight = prev.midnightMinutes + (isMidnight ? safeMinutes : 0);
      const nextTotal = prev.totalReadingMinutes + safeMinutes;
      const nextDaily = {
        ...(prev.dailyMinutes ?? {}),
        [today]: (prev.dailyMinutes?.[today] ?? 0) + safeMinutes,
      };
      const nextMonthly = {
        ...(prev.monthlyMinutes ?? {}),
        [monthKey]: (prev.monthlyMinutes?.[monthKey] ?? 0) + safeMinutes,
      };
      const nextStreakDraft: ReadingStreakState = {
        consecutiveNights: nextNights,
        lastReadDate: today,
        midnightMinutes: nextMidnight,
        totalReadingMinutes: nextTotal,
        unlockedBadges: prev.unlockedBadges,
        dailyMinutes: nextDaily,
        monthlyMinutes: nextMonthly,
        trackingVersion: 2,
      };
      return {
        ...nextStreakDraft,
        unlockedBadges: collectUnlockedAchievementTitles(nextStreakDraft),
      };
    });
  }, []);

  const handleResetReadingStats = useCallback(() => {
    const cleanStreak: ReadingStreakState = {
      ...INITIAL_READING_STREAK,
      trackingVersion: 2,
    };
    setReadingStreak(cleanStreak);
    setUser((prev) => {
      if (!prev.readingGoal?.lastCelebratedPeriodKey) return prev;
      const updatedUser: UserAccount = {
        ...prev,
        readingGoal: {
          ...prev.readingGoal,
          lastCelebratedPeriodKey: undefined,
        },
      };
      if (updatedUser.email) {
        saveDocToFirestore(
          COLLECTIONS.USERS,
          emailToDocId(updatedUser.email),
          updatedUser as unknown as Record<string, unknown>,
        ).catch(() => {});
      }
      return updatedUser;
    });
  }, []);

  const handleUpdateReadingGoal = useCallback(
    (nextGoal: ReadingGoal) => {
      const today = new Date().toISOString().slice(0, 10);
      const monthKey = today.slice(0, 7);
      const currentMinutes =
        nextGoal.period === 'daily'
          ? readingStreak.dailyMinutes?.[today] ?? 0
          : readingStreak.monthlyMinutes?.[monthKey] ??
            (readingStreak.lastReadDate?.startsWith(monthKey)
              ? readingStreak.totalReadingMinutes
              : 0);

      const sanitizedGoal: ReadingGoal = {
        period: nextGoal.period,
        targetMinutes: nextGoal.targetMinutes,
        lastCelebratedPeriodKey:
          currentMinutes < nextGoal.targetMinutes
            ? undefined
            : nextGoal.lastCelebratedPeriodKey,
      };

      setUser((prev) => {
        const updated = { ...prev, readingGoal: sanitizedGoal };
        if (updated.email) {
          saveDocToFirestore(
            COLLECTIONS.USERS,
            emailToDocId(updated.email),
            updated as unknown as Record<string, unknown>,
          ).catch(() => {});
        }
        return updated;
      });
    },
    [
      readingStreak.dailyMinutes,
      readingStreak.lastReadDate,
      readingStreak.monthlyMinutes,
      readingStreak.totalReadingMinutes,
    ],
  );

  // Send a congratulatory notification when the user's daily or monthly reading minute goal is reached
  useEffect(() => {
    if (!hydrated || !isAuthenticated || !user.email) return;
    const goal = user.readingGoal ?? { period: 'daily' as const, targetMinutes: 30 };
    if (goal.targetMinutes <= 0) return;

    const today = new Date().toISOString().slice(0, 10);
    const monthKey = today.slice(0, 7);
    const periodKey = goal.period === 'daily' ? today : monthKey;
    const currentMinutes =
      goal.period === 'daily'
        ? readingStreak.dailyMinutes?.[today] ?? 0
        : readingStreak.monthlyMinutes?.[monthKey] ??
          (readingStreak.lastReadDate?.startsWith(monthKey)
            ? readingStreak.totalReadingMinutes
            : 0);

    if (currentMinutes >= goal.targetMinutes && goal.lastCelebratedPeriodKey !== periodKey) {
      const celebratedGoal: ReadingGoal = {
        ...goal,
        lastCelebratedPeriodKey: periodKey,
      };
      setUser((prev) => {
        const updated = { ...prev, readingGoal: celebratedGoal };
        if (updated.email) {
          saveDocToFirestore(
            COLLECTIONS.USERS,
            emailToDocId(updated.email),
            updated as unknown as Record<string, unknown>,
          ).catch(() => {});
        }
        return updated;
      });
      enqueueNotificationForEmail(user.email, {
        type: 'goal',
        title:
          goal.period === 'daily'
            ? '¡Felicitaciones! Meta diaria de lectura cumplida'
            : '¡Felicitaciones! Meta mensual de lectura cumplida',
        detail: `Alcanzaste ${currentMinutes} minutos de tu objetivo de ${goal.targetMinutes} min (${goal.period === 'daily' ? 'hoy' : 'este mes'}). ¡Seguí disfrutando de tus noches de lectura!`,
      });
    }
  }, [
    hydrated,
    isAuthenticated,
    user.email,
    user.readingGoal,
    readingStreak.dailyMinutes,
    readingStreak.monthlyMinutes,
    readingStreak.lastReadDate,
    readingStreak.totalReadingMinutes,
    enqueueNotificationForEmail,
  ]);

  const handleAddReview = (newReview: Omit<BookReview, 'id' | 'createdAt'>) => {
    const created: BookReview = {
      ...newReview,
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: 'Ahora',
    };
    const updatedList = [created, ...reviews];
    setReviews(updatedList);
    saveDocToFirestore(
      COLLECTIONS.REVIEWS,
      created.id,
      created as unknown as Record<string, unknown>,
    ).catch(() => {});
    const novelReviews = updatedList.filter((r) => r.novelId === newReview.novelId);
    if (novelReviews.length > 0) {
      const avg =
        Math.round(
          (novelReviews.reduce((acc, r) => acc + r.rating, 0) / novelReviews.length) * 10,
        ) / 10;
      setNovels((nPrev) =>
        nPrev.map((n) => (n.id === newReview.novelId ? { ...n, rating: avg } : n)),
      );
      updateDocInFirestore(COLLECTIONS.NOVELS, newReview.novelId, { rating: avg }).catch(() => {});
    }
  };

  const handleOpenReader = (novelId: string, chapterIdx?: number) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    const found = novels.find((n) => n.id === novelId);
    if (!found) return;
    if (found.copyrightHidden && !canAccessCreatorPanel) {
      pushNotification({
        type: 'report',
        title: 'Obra en revisión por copyright',
        detail: `"${found.title}" fue ocultada preventivamente hasta que el/la Creador/a verifique la denuncia de derechos de autor.`,
      });
      return;
    }
    const savedChapterIdx = bookmarks[novelId]?.chapterIndex ?? 0;
    const resolvedIdx = Math.min(chapterIdx ?? savedChapterIdx, Math.max(0, found.chapters.length - 1));
    setReaderTarget({ novel: found, chapterIdx: resolvedIdx });
  };

  const handleOpenLibraryEntryInReader = (entry: LibraryEntry) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    if (entry.novelId) {
      handleOpenReader(entry.novelId);
      return;
    }
    if (entry.importedChapters && entry.importedChapters.length > 0) {
      const tempNovel: Novel = {
        id: entry.id,
        title: entry.title,
        authorId: 'local_file',
        authorName: entry.author,
        authorIsFounder: false,
        category: 'Misterio',
        isAdult: false,
        synopsis: entry.personalNotes,
        coverUrl: resolveSafeCoverUrl(entry.coverUrl, entry.title, entry.author),
        rating: entry.rating,
        readsCount: 1,
        publishedAt: entry.exactDate,
        chapters: entry.importedChapters,
        characters: [],
        relations: [],
      };
      const savedIdx = Math.min(
        bookmarks[entry.id]?.chapterIndex ?? 0,
        Math.max(0, entry.importedChapters.length - 1),
      );
      setReaderTarget({ novel: tempNovel, chapterIdx: savedIdx });
    }
  };

  const handleDownloadOffline = (novel: Novel) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setDownloadedNovelIds((prev) => (prev.includes(novel.id) ? prev : [...prev, novel.id]));
    saveOfflineState(`offline_novel_${novel.id}`, novel);
    pushNotification({
      type: 'chapter',
      title: 'Descarga offline completada',
      detail: `"${novel.title}" está guardada en tu dispositivo para leer sin conexión.`,
    });
  };

  const updateChapterInNovel = useCallback(
    (
      novelId: string,
      chapterId: string,
      updater: (ch: Chapter, novel: Novel) => { chapter: Chapter; novelReadsDelta?: number } | null,
    ) => {
      let updatedNovelForTarget: Novel | null = null;
      setNovels((prev) => {
        let changed = false;
        const nextNovels = prev.map((n) => {
          if (n.id !== novelId) return n;
          let novelReadsDelta = 0;
          let chapterChanged = false;
          const nextChapters = n.chapters.map((ch) => {
            if (ch.id !== chapterId) return ch;
            const res = updater(ch, n);
            if (!res) return ch;
            chapterChanged = true;
            novelReadsDelta += res.novelReadsDelta ?? 0;
            return res.chapter;
          });
          if (!chapterChanged) return n;
          changed = true;
          const nextNovel: Novel = {
            ...n,
            readsCount: Math.max(0, (n.readsCount || 0) + novelReadsDelta),
            chapters: nextChapters,
          };
          updatedNovelForTarget = nextNovel;
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            nextNovel.id,
            nextNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          return nextNovel;
        });

        if (!changed) return prev;
        try {
          window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(nextNovels));
        } catch {
          // ignore quota errors
        }
        return nextNovels;
      });

      setReaderTarget((prev) => {
        if (!prev || prev.novel.id !== novelId) return prev;
        if (updatedNovelForTarget) {
          return { ...prev, novel: updatedNovelForTarget };
        }
        let novelReadsDelta = 0;
        let chapterChanged = false;
        const nextChapters = prev.novel.chapters.map((ch) => {
          if (ch.id !== chapterId) return ch;
          const res = updater(ch, prev.novel);
          if (!res) return ch;
          chapterChanged = true;
          novelReadsDelta += res.novelReadsDelta ?? 0;
          return res.chapter;
        });
        if (!chapterChanged) return prev;
        return {
          ...prev,
          novel: {
            ...prev.novel,
            readsCount: Math.max(0, (prev.novel.readsCount || 0) + novelReadsDelta),
            chapters: nextChapters,
          },
        };
      });
    },
    [],
  );

  const handleRecordChapterView = useCallback(
    (novelId: string, chapterId: string) => {
      if (!isAuthenticated || !user.id) return;
      updateChapterInNovel(novelId, chapterId, (ch, novel) => {
        const isAuthorSelf =
          novel.authorId === user.id ||
          novel.authorName.trim().toLowerCase() === user.name.trim().toLowerCase() ||
          (Boolean(novel.coAuthorEmail) &&
            Boolean(user.email) &&
            novel.coAuthorEmail!.trim().toLowerCase() === user.email.trim().toLowerCase());
        if (isAuthorSelf) return null;

        const existingViewers = Array.isArray(ch.viewedByUserIds) ? ch.viewedByUserIds : [];
        if (existingViewers.includes(user.id)) return null;

        return {
          novelReadsDelta: 1,
          chapter: {
            ...ch,
            reads: Math.max(0, Number(ch.reads) || 0) + 1,
            viewedByUserIds: [...existingViewers, user.id],
          },
        };
      });
    },
    [isAuthenticated, updateChapterInNovel, user.email, user.id, user.name],
  );

  const handleToggleChapterLike = useCallback(
    (novelId: string, chapterId: string) => {
      if (!isAuthenticated || !user.id) return;
      const reactionCounts = chapterReactions[chapterId]?.counts;
      const reactionSum = reactionCounts
        ? Object.values(reactionCounts).reduce((acc, n) => acc + (Number(n) || 0), 0)
        : 0;

      updateChapterInNovel(novelId, chapterId, (ch) => {
        const currentLikers = Array.isArray(ch.likedByUserIds) ? ch.likedByUserIds : [];
        const alreadyLiked = currentLikers.includes(user.id);
        const nextLikers = alreadyLiked
          ? currentLikers.filter((id) => id !== user.id)
          : [...currentLikers, user.id];
        return {
          chapter: {
            ...ch,
            likedByUserIds: nextLikers,
            likesCount: nextLikers.length + reactionSum,
          },
        };
      });
    },
    [chapterReactions, isAuthenticated, updateChapterInNovel, user.id],
  );

  const handleRecordQuoteCardShare = useCallback(
    (novelId: string, chapterId: string) => {
      if (!novelId || !chapterId) return;
      updateChapterInNovel(novelId, chapterId, (ch) => ({
        chapter: {
          ...ch,
          quotesSharedCount: Math.max(0, Number(ch.quotesSharedCount) || 0) + 1,
        },
      }));
    },
    [updateChapterInNovel],
  );

  const handleAddHighlight = (hl: TextHighlight) => {
    setHighlights((prev) => [...prev, hl]);
    updateChapterInNovel(hl.novelId, hl.chapterId, (ch) => ({
      chapter: {
        ...ch,
        highlightsCount: Math.max(0, Number(ch.highlightsCount) || 0) + 1,
      },
    }));
  };

  const handleToggleChapterReaction = useCallback(
    (chapterId: string, reactionKey: ChapterReactionKey) => {
      const current = chapterReactions[chapterId] ?? {
        counts: { destroyed: 0, fire: 0, shocked: 0, next_now: 0, love_hate: 0 },
      };
      const prevChoice = current.userReaction;
      const nextCounts = { ...current.counts };

      let nextChoice: ChapterReactionKey | undefined;
      if (prevChoice === reactionKey) {
        nextCounts[reactionKey] = Math.max(0, (nextCounts[reactionKey] ?? 0) - 1);
        nextChoice = undefined;
      } else {
        if (prevChoice) {
          nextCounts[prevChoice] = Math.max(0, (nextCounts[prevChoice] ?? 0) - 1);
        }
        nextCounts[reactionKey] = (nextCounts[reactionKey] ?? 0) + 1;
        nextChoice = reactionKey;
      }

      try {
        const raw = window.localStorage.getItem(MY_REACTIONS_STORAGE_KEY);
        const localChoices = raw ? (JSON.parse(raw) as Record<string, ChapterReactionKey>) : {};
        if (nextChoice) {
          localChoices[chapterId] = nextChoice;
        } else {
          delete localChoices[chapterId];
        }
        window.localStorage.setItem(MY_REACTIONS_STORAGE_KEY, JSON.stringify(localChoices));
      } catch {
        // ignore
      }

      saveDocToFirestore(COLLECTIONS.CHAPTER_REACTIONS, chapterId, {
        chapterId,
        counts: nextCounts,
      }).catch(() => {});

      setChapterReactions((prev) => ({
        ...prev,
        [chapterId]: { counts: nextCounts, userReaction: nextChoice },
      }));

      const nextReactionSum = Object.values(nextCounts).reduce(
        (acc, n) => acc + (Number(n) || 0),
        0,
      );

      setNovels((prev) => {
        let changed = false;
        const nextNovels = prev.map((n) => {
          if (!n.chapters.some((c) => c.id === chapterId)) return n;
          changed = true;
          const updatedNovel: Novel = {
            ...n,
            chapters: n.chapters.map((ch) => {
              if (ch.id !== chapterId) return ch;
              const directLikes = Array.isArray(ch.likedByUserIds) ? ch.likedByUserIds.length : 0;
              return {
                ...ch,
                likesCount: directLikes + nextReactionSum,
              };
            }),
          };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updatedNovel;
        });
        if (!changed) return prev;
        try {
          window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(nextNovels));
        } catch {
          // ignore
        }
        return nextNovels;
      });

      setReaderTarget((prev) => {
        if (!prev || !prev.novel.chapters.some((c) => c.id === chapterId)) return prev;
        return {
          ...prev,
          novel: {
            ...prev.novel,
            chapters: prev.novel.chapters.map((ch) => {
              if (ch.id !== chapterId) return ch;
              const directLikes = Array.isArray(ch.likedByUserIds) ? ch.likedByUserIds.length : 0;
              return {
                ...ch,
                likesCount: directLikes + nextReactionSum,
              };
            }),
          },
        };
      });
    },
    [chapterReactions],
  );

  const handleCreateReadingList = (
    input: Omit<ReadingList, 'id' | 'shareSlug' | 'likesCount' | 'createdAt'>,
  ) => {
    const baseSlug = input.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const created: ReadingList = {
      ...input,
      id: `list_${Date.now()}`,
      shareSlug: `${baseSlug || 'estanteria'}-${Math.random().toString(36).slice(2, 6)}`,
      likesCount: 1,
      likedByMe: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setReadingLists((prev) => [created, ...prev]);
    saveDocToFirestore(
      COLLECTIONS.READING_LISTS,
      created.id,
      created as unknown as Record<string, unknown>,
    ).catch(() => {});
  };

  const handleToggleLikeReadingList = (listId: string) => {
    setReadingLists((prev) =>
      prev.map((l) => {
        if (l.id !== listId) return l;
        const nextLiked = !l.likedByMe;
        const updatedList = {
          ...l,
          likedByMe: nextLiked,
          likesCount: nextLiked ? l.likesCount + 1 : Math.max(0, l.likesCount - 1),
        };
        updateDocInFirestore(COLLECTIONS.READING_LISTS, listId, {
          likesCount: updatedList.likesCount,
        }).catch(() => {});
        return updatedList;
      }),
    );
    setSharedListTarget((prev) => {
      if (!prev || prev.id !== listId) return prev;
      const nextLiked = !prev.likedByMe;
      return {
        ...prev,
        likedByMe: nextLiked,
        likesCount: nextLiked ? prev.likesCount + 1 : Math.max(0, prev.likesCount - 1),
      };
    });
  };

  const handleAddComment = (
    novelId: string,
    chapterId: string,
    paragraphIndex: number,
    text: string,
    quoteSnippet?: string,
    isSpoilerOrReread?: boolean,
  ) => {
    const newComment = {
      id: `com_${Date.now()}`,
      paragraphIndex,
      authorName: user.name,
      text,
      quoteSnippet,
      isSpoilerOrReread,
      createdAt: 'Ahora',
    };
    const applyComment = (n: Novel): Novel =>
      n.id !== novelId
        ? n
        : {
            ...n,
            chapters: n.chapters.map((c) =>
              c.id === chapterId ? { ...c, comments: [...c.comments, newComment] } : c,
            ),
          };
    setNovels((prev) =>
      prev.map((n) => {
        if (n.id !== novelId) return n;
        const updatedNovel = applyComment(n);
        saveDocToFirestore(
          COLLECTIONS.NOVELS,
          novelId,
          updatedNovel as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedNovel;
      }),
    );
    setReaderTarget((prev) =>
      prev && prev.novel.id === novelId ? { ...prev, novel: applyComment(prev.novel) } : prev,
    );

    const commentedNovel = novels.find((n) => n.id === novelId);
    if (commentedNovel) {
      const targetChapter = commentedNovel.chapters.find((c) => c.id === chapterId);
      const authorAccount = usersDirectory.find(
        (u) =>
          u.id === commentedNovel.authorId ||
          u.name.trim().toLowerCase() === commentedNovel.authorName.trim().toLowerCase(),
      );
      const recipientEmails = new Set<string>();
      if (authorAccount?.email) recipientEmails.add(authorAccount.email.trim().toLowerCase());
      if (commentedNovel.coAuthorEmail) {
        recipientEmails.add(commentedNovel.coAuthorEmail.trim().toLowerCase());
      }
      recipientEmails.forEach((recipient) => {
        if (recipient !== user.email.trim().toLowerCase()) {
          enqueueNotificationForEmail(recipient, {
            type: 'reply',
            title: `Nuevo comentario en "${commentedNovel.title}"`,
            detail: `${user.name} comentó en ${targetChapter?.title || 'un capítulo'}: "${text.slice(0, 90)}"`,
          });
        }
      });
    }
  };

  const handleVotePoll = (novelId: string, chapterId: string, optionId: string) => {
    const applyVote = (n: Novel): Novel =>
      n.id !== novelId
        ? n
        : {
            ...n,
            chapters: n.chapters.map((c) => {
              if (c.id !== chapterId || !c.poll) return c;
              if (c.poll.userVotedOptionId) return c;
              return {
                ...c,
                poll: {
                  ...c.poll,
                  userVotedOptionId: optionId,
                  options: c.poll.options.map((o) =>
                    o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
                  ),
                },
              };
            }),
          };
    setNovels((prev) =>
      prev.map((n) => {
        if (n.id !== novelId) return n;
        const updatedNovel = applyVote(n);
        saveDocToFirestore(
          COLLECTIONS.NOVELS,
          novelId,
          updatedNovel as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedNovel;
      }),
    );
    setReaderTarget((prev) =>
      prev && prev.novel.id === novelId ? { ...prev, novel: applyVote(prev.novel) } : prev,
    );
  };

  const handleAddCharacter = async (
    novelId: string,
    char: CharacterProfile,
    relation?: CharacterRelation,
  ): Promise<{ ok: boolean; error?: string }> => {
    const targetNovel = novels.find((n) => n.id === novelId);
    if (!targetNovel) {
      return { ok: false, error: 'No se encontró la obra para guardar el personaje.' };
    }
    const updatedNovel: Novel = {
      ...targetNovel,
      characters: [...targetNovel.characters, char],
      relations: relation ? [...targetNovel.relations, relation] : targetNovel.relations,
    };
    saveTreeStateToStorage(novelId, {
      characters: updatedNovel.characters,
      relations: updatedNovel.relations,
    });
    touchLocalNovelTimestamp(novelId);
    setNovels((prev) => {
      const next = prev.map((n) => (n.id === novelId ? updatedNovel : n));
      saveNovelsCacheToStorage(next);
      return next;
    });
    setReaderTarget((prev) =>
      prev && prev.novel.id === novelId ? { ...prev, novel: updatedNovel } : prev,
    );
    if (
      writingProject.title.trim().toLowerCase() === targetNovel.title.trim().toLowerCase() ||
      writingProject.id === `proj_novel_${novelId}`
    ) {
      handleUpdateWritingProject({
        ...writingProject,
        characters: updatedNovel.characters,
        relations: updatedNovel.relations,
      });
    }
    try {
      await saveDocToFirestore(
        COLLECTIONS.NOVELS,
        novelId,
        updatedNovel as unknown as Record<string, unknown>,
      );
      return { ok: true };
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo guardar en Firestore. Verificá tu conexión o tamaño de la imagen.';
      return { ok: false, error: msg };
    }
  };

  const handleAddRelation = (novelId: string, rel: CharacterRelation) => {
    let syncedNovel: Novel | null = null;
    touchLocalNovelTimestamp(novelId);
    setNovels((prev) => {
      const next = prev.map((n) => {
        if (n.id !== novelId) return n;
        const updatedNovel: Novel = { ...n, relations: [...n.relations, rel] };
        syncedNovel = updatedNovel;
        saveTreeStateToStorage(novelId, {
          characters: updatedNovel.characters,
          relations: updatedNovel.relations,
        });
        saveDocToFirestore(
          COLLECTIONS.NOVELS,
          novelId,
          updatedNovel as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedNovel;
      });
      saveNovelsCacheToStorage(next);
      return next;
    });
    setReaderTarget((prev) =>
      prev && prev.novel.id === novelId
        ? { ...prev, novel: { ...prev.novel, relations: [...prev.novel.relations, rel] } }
        : prev,
    );
    const targetNovel = syncedNovel ?? novels.find((n) => n.id === novelId);
    if (
      targetNovel &&
      (writingProject.title.trim().toLowerCase() === targetNovel.title.trim().toLowerCase() ||
        writingProject.id === `proj_novel_${novelId}`)
    ) {
      handleUpdateWritingProject({
        ...writingProject,
        relations: [...(writingProject.relations ?? []), rel],
      });
    }
  };

  const handleUpdateCharacterPortraits = async (
    novelId: string,
    characterId: string,
    frontalUrl?: string,
    profileUrl?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const targetNovel = novels.find((n) => n.id === novelId);
    if (!targetNovel) {
      return { ok: false, error: 'No se encontró la obra en el catálogo.' };
    }
    const updatedNovel: Novel = {
      ...targetNovel,
      characters: targetNovel.characters.map((c) =>
        c.id === characterId
          ? {
              ...c,
              portraitUrl: frontalUrl ?? c.portraitUrl,
              profilePortraitUrl: profileUrl ?? c.profilePortraitUrl,
            }
          : c,
      ),
    };
    saveTreeStateToStorage(novelId, {
      characters: updatedNovel.characters,
      relations: updatedNovel.relations,
    });
    touchLocalNovelTimestamp(novelId);
    setNovels((prev) => {
      const next = prev.map((n) => (n.id === novelId ? updatedNovel : n));
      saveNovelsCacheToStorage(next);
      return next;
    });
    setReaderTarget((prev) =>
      prev && prev.novel.id === novelId ? { ...prev, novel: updatedNovel } : prev,
    );
    if (
      writingProject.title.trim().toLowerCase() === targetNovel.title.trim().toLowerCase() ||
      writingProject.id === `proj_novel_${novelId}`
    ) {
      handleUpdateWritingProject({
        ...writingProject,
        characters: updatedNovel.characters,
      });
    }
    try {
      await saveDocToFirestore(
        COLLECTIONS.NOVELS,
        novelId,
        updatedNovel as unknown as Record<string, unknown>,
      );
      return { ok: true };
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la imagen en Firestore. Intentá con una foto más liviana.';
      return { ok: false, error: msg };
    }
  };

  const upsertPublishedChapterToCatalog = useCallback(
    (params: {
      novelTitle: string;
      chapterTitle: string;
      content: string;
      category: Exclude<NovelCategory, 'Todas'>;
      novelId?: string;
      sourceChapterId?: string;
      authorId: string;
      authorName: string;
      authorEmail?: string;
      authorIsFounder?: boolean;
      coAuthorName?: string;
      coAuthorEmail?: string;
      soundtrack?: string;
      sceneDivider?: SceneDividerStyle;
      tropes?: string[];
      triggerWarnings?: string[];
      coverUrl?: string;
      synopsis?: string;
      fallbackCharacters?: CharacterProfile[];
      fallbackRelations?: CharacterRelation[];
      fallbackGlossary?: WritingProject['glossary'];
      fallbackProjectId?: string;
    }) => {
      const cleanNovelTitle = params.novelTitle.trim() || 'Obra sin título';
      const cleanChapterTitle = params.chapterTitle.trim() || 'Capítulo 1';
      const normalizedContent = params.content.replace(
        /[ \t]*===\s*PAGINA\s*===[ \t]*/gi,
        '\n\n===PAGINA===\n\n',
      );
      const paragraphs = normalizedContent
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      const wordCount = countProseWords(params.content);
      const firstProseParagraph = paragraphs.find(
        (p) => !isManualPageBreakLine(p) && p !== '***' && p !== '---' && p !== '* * *',
      );
      const cleanSynopsis = (params.synopsis ?? '').trim().slice(0, 8000);
      const todayDate = new Date().toISOString().slice(0, 10);

      setNovels((prev) => {
        const existing =
          (params.novelId ? prev.find((n) => n.id === params.novelId) : undefined) ??
          prev.find(
            (n) =>
              n.title.trim().toLowerCase() === cleanNovelTitle.toLowerCase() &&
              (n.authorId === params.authorId ||
                n.authorName.toLowerCase() === params.authorName.toLowerCase() ||
                (Boolean(params.authorEmail) &&
                  Boolean(n.authorEmail) &&
                  n.authorEmail!.trim().toLowerCase() === params.authorEmail!.trim().toLowerCase())),
          ) ??
          prev.find((n) => n.title.trim().toLowerCase() === cleanNovelTitle.toLowerCase());

        let nextNovels: Novel[];
        if (existing) {
          const matchedChapterIdx = existing.chapters.findIndex(
            (ch) =>
              (params.sourceChapterId && ch.id === params.sourceChapterId) ||
              ch.title.trim().toLowerCase() === cleanChapterTitle.toLowerCase(),
          );
          const chapterIdToKeep =
            matchedChapterIdx >= 0
              ? existing.chapters[matchedChapterIdx].id
              : params.sourceChapterId || `ch_${Date.now()}`;
          const nextChapters =
            matchedChapterIdx >= 0
              ? existing.chapters.map((ch, idx) =>
                  idx === matchedChapterIdx
                    ? {
                        ...ch,
                        title: cleanChapterTitle,
                        paragraphs: paragraphs.length > 0 ? paragraphs : [params.content],
                        wordCount,
                        soundtrack: params.soundtrack ?? ch.soundtrack,
                        sceneDivider: params.sceneDivider ?? ch.sceneDivider,
                      }
                    : ch,
                )
              : [
                  ...existing.chapters,
                  {
                    id: chapterIdToKeep,
                    number: existing.chapters.length + 1,
                    title: cleanChapterTitle,
                    paragraphs: paragraphs.length > 0 ? paragraphs : [params.content],
                    publishedAt: todayDate,
                    wordCount,
                    reads: 0,
                    viewedByUserIds: [],
                    likesCount: 0,
                    likedByUserIds: [],
                    highlightsCount: 0,
                    quotesSharedCount: 0,
                    soundtrack: params.soundtrack,
                    sceneDivider: params.sceneDivider,
                    comments: [],
                  },
                ];

          const existingSavedTree = loadSavedTreeState(existing.id);
          const resolvedChars = existingSavedTree
            ? existingSavedTree.characters
            : Array.isArray(params.fallbackCharacters)
              ? params.fallbackCharacters
              : existing.characters;
          const resolvedRels = existingSavedTree
            ? existingSavedTree.relations
            : Array.isArray(params.fallbackRelations)
              ? params.fallbackRelations
              : existing.relations;

          const updatedNovel: Novel = {
            ...existing,
            authorEmail: existing.authorEmail || params.authorEmail,
            category: params.category || existing.category,
            isAdult:
              (params.category || existing.category) === '+18' ||
              (params.category || existing.category) === 'Dark Romance',
            tropes:
              params.tropes && params.tropes.length > 0 ? params.tropes : existing.tropes,
            triggerWarnings:
              params.triggerWarnings && params.triggerWarnings.length > 0
                ? params.triggerWarnings
                : existing.triggerWarnings,
            sceneDivider: params.sceneDivider ?? existing.sceneDivider,
            coAuthorName: params.coAuthorName ?? existing.coAuthorName,
            coAuthorEmail: params.coAuthorEmail ?? existing.coAuthorEmail,
            synopsis: cleanSynopsis || existing.synopsis,
            coverUrl: params.coverUrl || existing.coverUrl,
            characters: resolvedChars,
            relations: resolvedRels,
            chapters: nextChapters,
          };
          markNovelDeletedLocally(updatedNovel.id, false);
          markChapterDeletedLocally(updatedNovel.id, chapterIdToKeep, false);
          touchLocalNovelTimestamp(updatedNovel.id);
          saveTreeStateToStorage(updatedNovel.id, {
            characters: updatedNovel.characters,
            relations: updatedNovel.relations,
          });
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          nextNovels = prev.map((n) => (n.id === existing.id ? updatedNovel : n));
        } else {
          const createdNovelId = params.novelId || `novel_${Date.now()}`;
          const createdChapterId = params.sourceChapterId || `ch_${Date.now()}`;
          const draftSavedTree = params.fallbackProjectId
            ? loadSavedTreeState(params.fallbackProjectId)
            : null;
          const initialChars = (
            draftSavedTree ? draftSavedTree.characters : (params.fallbackCharacters ?? [])
          ).map((c) => ({
            ...c,
            novelId: createdNovelId,
          }));
          const initialRels = draftSavedTree
            ? draftSavedTree.relations
            : (params.fallbackRelations ?? []);

          const createdNovel: Novel = {
            id: createdNovelId,
            title: cleanNovelTitle,
            authorId: params.authorId,
            authorName: params.authorName,
            authorEmail: params.authorEmail,
            authorIsFounder: Boolean(params.authorIsFounder),
            coAuthorName: params.coAuthorName,
            coAuthorEmail: params.coAuthorEmail,
            category: params.category,
            isAdult: params.category === '+18' || params.category === 'Dark Romance',
            tropes: params.tropes,
            triggerWarnings: params.triggerWarnings,
            sceneDivider: params.sceneDivider ?? 'luna',
            synopsis:
              cleanSynopsis ||
              firstProseParagraph?.slice(0, 220) ||
              'Nueva obra estrenada en Noctabooks.',
            coverUrl:
              params.coverUrl || getUnsplashBookCoverUrl(cleanNovelTitle, params.category),
            rating: 5.0,
            readsCount: 0,
            publishedAt: todayDate,
            chapters: [
              {
                id: createdChapterId,
                number: 1,
                title: cleanChapterTitle,
                paragraphs: paragraphs.length > 0 ? paragraphs : [params.content],
                publishedAt: todayDate,
                wordCount,
                reads: 0,
                viewedByUserIds: [],
                likesCount: 0,
                likedByUserIds: [],
                highlightsCount: 0,
                quotesSharedCount: 0,
                soundtrack: params.soundtrack,
                sceneDivider: params.sceneDivider,
                comments: [],
              },
            ],
            characters: initialChars,
            relations: initialRels,
            glossary: (params.fallbackGlossary ?? []).map((g) => ({
              id: g.id,
              term: g.term,
              category: g.category,
              definition: g.description,
            })),
          };
          markNovelDeletedLocally(createdNovel.id, false);
          markChapterDeletedLocally(createdNovel.id, createdChapterId, false);
          touchLocalNovelTimestamp(createdNovel.id);
          saveTreeStateToStorage(createdNovel.id, {
            characters: createdNovel.characters,
            relations: createdNovel.relations,
            ignoredNames: draftSavedTree?.ignoredNames,
          });
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            createdNovel.id,
            createdNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          nextNovels = [createdNovel, ...prev];
        }

        saveNovelsCacheToStorage(nextNovels);
        return nextNovels;
      });
    },
    [],
  );

  const handlePublishChapter = (
    novelTitle: string,
    chapterTitle: string,
    content: string,
    category: Exclude<NovelCategory, 'Todas'>,
    extras?: {
      soundtrack?: string;
      sceneDivider?: SceneDividerStyle;
      tropes?: string[];
      triggerWarnings?: string[];
      coAuthorName?: string;
      coAuthorEmail?: string;
      sourceChapterId?: string;
      coverUrl?: string;
      synopsis?: string;
    },
  ) => {
    upsertPublishedChapterToCatalog({
      novelTitle,
      chapterTitle,
      content,
      category,
      sourceChapterId: extras?.sourceChapterId,
      authorId: user.id,
      authorName: user.name,
      authorEmail: user.email,
      authorIsFounder: user.isFounder,
      coAuthorName: extras?.coAuthorName,
      coAuthorEmail: extras?.coAuthorEmail,
      soundtrack: extras?.soundtrack,
      sceneDivider: extras?.sceneDivider ?? writingProject.sceneDivider,
      tropes: extras?.tropes ?? writingProject.tropes,
      triggerWarnings: extras?.triggerWarnings ?? writingProject.triggerWarnings,
      coverUrl: extras?.coverUrl || writingProject.coverUrl,
      synopsis: extras?.synopsis ?? writingProject.synopsis,
      fallbackCharacters: writingProject.characters,
      fallbackRelations: writingProject.relations,
      fallbackGlossary: writingProject.glossary,
      fallbackProjectId: writingProject.id,
    });

    // If this chapter had a pending scheduled release, mark it as Publicado cleanly
    const cleanTargetTitle = novelTitle.trim().toLowerCase();
    const cleanChapterTitleLower = chapterTitle.trim().toLowerCase();
    setSchedule((prev) => {
      let changed = false;
      const next = prev.map((rel) => {
        if (String(rel.status || '').trim().toLowerCase() === 'publicado') return rel;
        const matchesChap =
          (extras?.sourceChapterId && rel.chapterId === extras.sourceChapterId) ||
          (rel.novelTitle.trim().toLowerCase() === cleanTargetTitle &&
            rel.chapterTitle.trim().toLowerCase() === cleanChapterTitleLower);
        if (!matchesChap) return rel;
        changed = true;
        const updatedRel: ScheduledRelease = {
          ...rel,
          status: 'Publicado',
          publishedAtIso: new Date().toISOString(),
        };
        saveDocToFirestore(
          COLLECTIONS.SCHEDULES,
          updatedRel.id,
          updatedRel as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedRel;
      });
      if (changed) {
        saveSchedulesCacheToStorage(next);
        return next;
      }
      return prev;
    });

    pushNotification({
      type: 'chapter',
      title: `Capítulo publicado: ${chapterTitle}`,
      detail: `Publicaste "${chapterTitle}" en "${novelTitle}" (${category}).`,
    });

    if (
      extras?.coAuthorEmail &&
      extras.coAuthorEmail.trim().toLowerCase() !== user.email.trim().toLowerCase()
    ) {
      const coTitle = `Nuevo capítulo en coautoría: ${chapterTitle}`;
      const coDetail = `${user.name} publicó "${chapterTitle}" en "${novelTitle}" (${category}).`;
      enqueueNotificationForEmail(extras.coAuthorEmail, {
        type: 'chapter',
        title: coTitle,
        detail: coDetail,
      });
      dispatchWebPushAlert({
        title: coTitle,
        body: coDetail,
        targetAudience: 'user',
        targetEmail: extras.coAuthorEmail,
        type: 'chapter',
        critical: false,
      });
    }

    if (isPrimaryCreator) {
      dispatchWebPushAlert({
        title: `Nuevo capítulo en ${novelTitle}`,
        body: `${user.name} publicó "${chapterTitle}" en Noctabooks.`,
        targetAudience: 'all',
        actorEmail: user.email,
        type: 'chapter',
      });
    }

    pushCreatorAlert(
      {
        type: 'chapter',
        title: 'Nueva obra o capítulo publicado',
        detail: `${user.name}${extras?.coAuthorName ? ` & ${extras.coAuthorName}` : ''} publicó "${chapterTitle}" en "${novelTitle}" (${category}).`,
      },
      { senderName: user.name, replyToEmail: user.email },
    );
  };

  const processingScheduleIdsRef = React.useRef<Set<string>>(new Set());

  const executeScheduledRelease = useCallback(
    (target: ScheduledRelease, options?: { isAutomatic?: boolean }) => {
      if (!target || !target.id) return;
      if (processingScheduleIdsRef.current.has(target.id)) return;

      const latestItem =
        scheduleRef.current.find((item) => item.id === target.id) ?? target;
      if (String(latestItem.status || '').trim().toLowerCase() === 'publicado') {
        return;
      }

      processingScheduleIdsRef.current.add(target.id);

      const currentUser = userRef.current;
      const currentProject = writingProjectRef.current;
      const cleanNovelTitle = (latestItem.novelTitle || '').trim().toLowerCase();
      const cleanChapterTitle = (latestItem.chapterTitle || '').trim().toLowerCase();

      const matchedNovel =
        (latestItem.novelId
          ? novelsRef.current.find((n) => n.id === latestItem.novelId)
          : undefined) ??
        novelsRef.current.find(
          (n) =>
            n.title.trim().toLowerCase() === cleanNovelTitle &&
            (!latestItem.authorEmail ||
              !n.authorEmail ||
              n.authorEmail.trim().toLowerCase() ===
                latestItem.authorEmail.trim().toLowerCase()),
        ) ??
        novelsRef.current.find(
          (n) => n.title.trim().toLowerCase() === cleanNovelTitle,
        );

      const projectMatchesRelease =
        currentProject.title.trim().toLowerCase() === cleanNovelTitle ||
        Boolean(
          latestItem.chapterId &&
            currentProject.chapters.some((c) => c.id === latestItem.chapterId),
        );

      const matchedDraftChapter = projectMatchesRelease
        ? currentProject.chapters.find(
            (c) =>
              (latestItem.chapterId && c.id === latestItem.chapterId) ||
              c.title.trim().toLowerCase() === cleanChapterTitle,
          )
        : undefined;

      const matchedPublishedChapter = matchedNovel?.chapters.find(
        (c) =>
          (latestItem.chapterId && c.id === latestItem.chapterId) ||
          c.title.trim().toLowerCase() === cleanChapterTitle,
      );

      const resolvedContent =
        latestItem.chapterContent ??
        matchedDraftChapter?.content ??
        (matchedPublishedChapter?.paragraphs?.join('\n\n') || '');

      const resolvedCategory: Exclude<NovelCategory, 'Todas'> =
        latestItem.category ??
        matchedNovel?.category ??
        (projectMatchesRelease ? currentProject.category : 'Dark Romance');

      if (resolvedContent.trim().length > 0 || Boolean(matchedNovel)) {
        upsertPublishedChapterToCatalog({
          novelTitle: latestItem.novelTitle || matchedNovel?.title || currentProject.title,
          chapterTitle: latestItem.chapterTitle,
          content: resolvedContent,
          category: resolvedCategory,
          novelId: latestItem.novelId || matchedNovel?.id,
          sourceChapterId: latestItem.chapterId || matchedDraftChapter?.id,
          authorId:
            latestItem.authorId || matchedNovel?.authorId || currentUser.id,
          authorName:
            latestItem.authorName || matchedNovel?.authorName || currentUser.name,
          authorEmail:
            latestItem.authorEmail || matchedNovel?.authorEmail || currentUser.email,
          coAuthorName: latestItem.coAuthorName ?? matchedNovel?.coAuthorName,
          coAuthorEmail: latestItem.coAuthorEmail ?? matchedNovel?.coAuthorEmail,
          soundtrack: latestItem.soundtrack ?? matchedDraftChapter?.soundtrack,
          sceneDivider:
            latestItem.sceneDivider ??
            matchedNovel?.sceneDivider ??
            currentProject.sceneDivider,
          tropes: latestItem.tropes ?? matchedNovel?.tropes ?? currentProject.tropes,
          triggerWarnings:
            latestItem.triggerWarnings ??
            matchedNovel?.triggerWarnings ??
            currentProject.triggerWarnings,
          coverUrl:
            latestItem.coverUrl ||
            matchedNovel?.coverUrl ||
            (projectMatchesRelease ? currentProject.coverUrl : undefined),
          synopsis:
            latestItem.synopsis ||
            matchedNovel?.synopsis ||
            (projectMatchesRelease ? currentProject.synopsis : undefined),
          fallbackCharacters: projectMatchesRelease
            ? currentProject.characters
            : undefined,
          fallbackRelations: projectMatchesRelease
            ? currentProject.relations
            : undefined,
          fallbackGlossary: projectMatchesRelease
            ? currentProject.glossary
            : undefined,
          fallbackProjectId: projectMatchesRelease ? currentProject.id : undefined,
        });
      }

      // Mark draft chapter as published in the author's active writing project if it belongs to them
      const isUsersOwnDraft =
        isAuthenticatedRef.current &&
        projectMatchesRelease &&
        Boolean(matchedDraftChapter) &&
        (!latestItem.authorEmail ||
          !currentUser.email ||
          latestItem.authorEmail.trim().toLowerCase() ===
            currentUser.email.trim().toLowerCase() ||
          isCreatorEmailMatch(currentUser.email, creatorEmail));

      if (isUsersOwnDraft && matchedDraftChapter) {
        const updatedDraft: WritingProject = {
          ...currentProject,
          chapters: currentProject.chapters.map((c) =>
            c.id === matchedDraftChapter.id
              ? {
                  ...c,
                  isPublished: true,
                  updatedAt: new Date().toLocaleString('es-ES'),
                }
              : c,
          ),
        };
        handleUpdateWritingProject(updatedDraft);
      }

      const publishedAtIso = new Date().toISOString();
      const updatedRelease: ScheduledRelease = {
        ...latestItem,
        status: 'Publicado',
        publishedAtIso,
      };

      setSchedule((prev) => {
        const exists = prev.some((s) => s.id === updatedRelease.id);
        const next = exists
          ? prev.map((s) => (s.id === updatedRelease.id ? updatedRelease : s))
          : [updatedRelease, ...prev];
        saveSchedulesCacheToStorage(next);
        return next;
      });

      saveDocToFirestore(
        COLLECTIONS.SCHEDULES,
        updatedRelease.id,
        updatedRelease as unknown as Record<string, unknown>,
      ).catch(() => {});

      const releaseBannerTitle = `¡Se acaba de estrenar el capítulo programado: ${latestItem.chapterTitle}!`;
      const releaseBannerDetail = `"${latestItem.chapterTitle}" de "${latestItem.novelTitle}" ya está publicado en Inicio y en el Cronograma.`;

      triggerInAppVisualAlert({
        title: releaseBannerTitle,
        detail: releaseBannerDetail,
        type: 'chapter',
        playSound: true,
      });

      if (isAuthenticatedRef.current && currentUser.email) {
        enqueueNotificationForEmail(currentUser.email, {
          type: 'chapter',
          title: releaseBannerTitle,
          detail: releaseBannerDetail,
        });
      }

      const actorIsAuthorOrCreator =
        isAuthenticatedRef.current &&
        (isCreatorEmailMatch(currentUser.email, creatorEmail) ||
          (Boolean(latestItem.authorEmail) &&
            Boolean(currentUser.email) &&
            latestItem.authorEmail!.trim().toLowerCase() ===
              currentUser.email.trim().toLowerCase()) ||
          !options?.isAutomatic);

      if (actorIsAuthorOrCreator && isAuthenticatedRef.current) {
        if (isCreatorEmailMatch(currentUser.email, creatorEmail)) {
          dispatchWebPushAlert({
            title: releaseBannerTitle,
            body: releaseBannerDetail,
            targetAudience: 'all',
            actorEmail: currentUser.email,
            type: 'chapter',
          });
        }
        pushCreatorAlert(
          {
            type: 'chapter',
            title: releaseBannerTitle,
            detail: `${latestItem.authorName || currentUser.name} estrenó "${latestItem.chapterTitle}" en "${latestItem.novelTitle}" (${resolvedCategory}).`,
          },
          {
            senderName: latestItem.authorName || currentUser.name,
            replyToEmail: latestItem.authorEmail || currentUser.email,
          },
        );
      }
    },
    [
      creatorEmail,
      enqueueNotificationForEmail,
      handleUpdateWritingProject,
      upsertPublishedChapterToCatalog,
    ],
  );

  const checkDueScheduledReleases = useCallback(() => {
    const nowMs = Date.now();
    const list = scheduleRef.current;
    if (!Array.isArray(list) || list.length === 0) return;
    for (const item of list) {
      if (isScheduledReleaseDue(item, nowMs)) {
        executeScheduledRelease(item, { isAutomatic: true });
      }
    }
  }, [executeScheduledRelease]);

  // Verificación automática al cargar la app y ante cambios en el cronograma
  useEffect(() => {
    checkDueScheduledReleases();
  }, [checkDueScheduledReleases, schedule]);

  // Verificación automática periódica cada 15 segundos para publicar estrenos al instante
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      checkDueScheduledReleases();
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [checkDueScheduledReleases]);

  const handlePublishScheduledNow = useCallback(
    (scheduleId: string) => {
      const target = scheduleRef.current.find((s) => s.id === scheduleId);
      if (!target) return;
      executeScheduledRelease(target, { isAutomatic: false });
    },
    [executeScheduledRelease],
  );

  const handleUnpublishChapter = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      chapterId: string;
      chapterTitle?: string;
    }) => {
      const targetNovelTitle = (params.novelTitle || '').trim().toLowerCase();
      const targetChapterTitle = (params.chapterTitle || '').trim().toLowerCase();

      setNovels((prev) => {
        const nextNovels: Novel[] = [];
        for (const n of prev) {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetNovelTitle) &&
              n.title.trim().toLowerCase() === targetNovelTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === user.name.trim().toLowerCase() ||
                canAccessCreatorPanel);
          if (!matchesNovel) {
            nextNovels.push(n);
            continue;
          }
          const removedChapters = n.chapters.filter(
            (ch) =>
              ch.id === params.chapterId ||
              (Boolean(targetChapterTitle) &&
                ch.title.trim().toLowerCase() === targetChapterTitle),
          );
          removedChapters.forEach((rc) => markChapterDeletedLocally(n.id, rc.id, true));
          markChapterDeletedLocally(n.id, params.chapterId, true);
          touchLocalNovelTimestamp(n.id);

          const filteredChapters = n.chapters
            .filter(
              (ch) =>
                ch.id !== params.chapterId &&
                (!targetChapterTitle ||
                  ch.title.trim().toLowerCase() !== targetChapterTitle),
            )
            .map((ch, idx) => ({ ...ch, number: idx + 1 }));

          if (filteredChapters.length === 0) {
            markNovelDeletedLocally(n.id, true);
            deleteDocFromFirestore(COLLECTIONS.NOVELS, n.id).catch(() => {});
            continue;
          }

          const updatedNovel: Novel = { ...n, chapters: filteredChapters };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          nextNovels.push(updatedNovel);
        }

        saveNovelsCacheToStorage(nextNovels);
        return nextNovels;
      });

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const stillMatchesNovel = params.novelId
          ? prev.novel.id === params.novelId
          : Boolean(targetNovelTitle) &&
            prev.novel.title.trim().toLowerCase() === targetNovelTitle;
        if (!stillMatchesNovel) return prev;
        const remaining = prev.novel.chapters
          .filter(
            (ch) =>
              ch.id !== params.chapterId &&
              (!targetChapterTitle ||
                ch.title.trim().toLowerCase() !== targetChapterTitle),
          )
          .map((ch, idx) => ({ ...ch, number: idx + 1 }));
        if (remaining.length === 0) return null;
        return {
          novel: { ...prev.novel, chapters: remaining },
          chapterIdx: Math.max(0, Math.min(prev.chapterIdx, remaining.length - 1)),
        };
      });

      if (
        !targetNovelTitle ||
        writingProject.title.trim().toLowerCase() === targetNovelTitle ||
        writingProject.chapters.some((c) => c.id === params.chapterId)
      ) {
        const nextDraftChapters = writingProject.chapters.map((c) => {
          const isMatch =
            c.id === params.chapterId ||
            (Boolean(targetChapterTitle) &&
              c.title.trim().toLowerCase() === targetChapterTitle);
          return isMatch ? { ...c, isPublished: false } : c;
        });
        handleUpdateWritingProject({
          ...writingProject,
          chapters: nextDraftChapters,
        });
      }
    },
    [canAccessCreatorPanel, handleUpdateWritingProject, user.id, user.name, writingProject],
  );

  const handleDeleteChapter = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      chapterId: string;
      chapterTitle?: string;
    }) => {
      const targetNovelTitle = (params.novelTitle || '').trim().toLowerCase();
      const targetChapterTitle = (params.chapterTitle || '').trim().toLowerCase();

      setNovels((prev) => {
        const nextNovels: Novel[] = [];
        for (const n of prev) {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetNovelTitle) &&
              n.title.trim().toLowerCase() === targetNovelTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === user.name.trim().toLowerCase() ||
                canAccessCreatorPanel);
          if (!matchesNovel) {
            nextNovels.push(n);
            continue;
          }
          const removedChapters = n.chapters.filter(
            (ch) =>
              ch.id === params.chapterId ||
              (Boolean(targetChapterTitle) &&
                ch.title.trim().toLowerCase() === targetChapterTitle),
          );
          removedChapters.forEach((rc) => markChapterDeletedLocally(n.id, rc.id, true));
          markChapterDeletedLocally(n.id, params.chapterId, true);
          touchLocalNovelTimestamp(n.id);

          const filteredChapters = n.chapters
            .filter(
              (ch) =>
                ch.id !== params.chapterId &&
                (!targetChapterTitle ||
                  ch.title.trim().toLowerCase() !== targetChapterTitle),
            )
            .map((ch, idx) => ({ ...ch, number: idx + 1 }));

          if (filteredChapters.length === 0) {
            markNovelDeletedLocally(n.id, true);
            deleteDocFromFirestore(COLLECTIONS.NOVELS, n.id).catch(() => {});
            continue;
          }

          const updatedNovel: Novel = { ...n, chapters: filteredChapters };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          nextNovels.push(updatedNovel);
        }

        saveNovelsCacheToStorage(nextNovels);
        return nextNovels;
      });

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const stillMatchesNovel = params.novelId
          ? prev.novel.id === params.novelId
          : Boolean(targetNovelTitle) &&
            prev.novel.title.trim().toLowerCase() === targetNovelTitle;
        if (!stillMatchesNovel) return prev;
        const remaining = prev.novel.chapters
          .filter(
            (ch) =>
              ch.id !== params.chapterId &&
              (!targetChapterTitle ||
                ch.title.trim().toLowerCase() !== targetChapterTitle),
          )
          .map((ch, idx) => ({ ...ch, number: idx + 1 }));
        if (remaining.length === 0) return null;
        return {
          novel: { ...prev.novel, chapters: remaining },
          chapterIdx: Math.max(0, Math.min(prev.chapterIdx, remaining.length - 1)),
        };
      });

      if (
        !targetNovelTitle ||
        writingProject.title.trim().toLowerCase() === targetNovelTitle ||
        writingProject.chapters.some((c) => c.id === params.chapterId)
      ) {
        const nextDraftChapters = writingProject.chapters
          .filter(
            (c) =>
              c.id !== params.chapterId &&
              (!targetChapterTitle ||
                c.title.trim().toLowerCase() !== targetChapterTitle),
          )
          .map((c, idx) => ({ ...c, number: idx + 1 }));
        handleUpdateWritingProject({
          ...writingProject,
          chapters: nextDraftChapters,
        });
      }
    },
    [canAccessCreatorPanel, handleUpdateWritingProject, user.id, user.name, writingProject],
  );

  const handleUpdateNovelCover = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      coverUrl: string;
      title?: string;
      authorName?: string;
    }) => {
      const targetNovelTitle = (params.novelTitle || '').trim().toLowerCase();
      const nextCleanTitle = params.title?.trim();
      const matchedNovelIds = new Set<string>();
      const matchedTitles = new Set<string>();
      if (targetNovelTitle) matchedTitles.add(targetNovelTitle);
      if (nextCleanTitle) matchedTitles.add(nextCleanTitle.toLowerCase());

      setNovels((prev) => {
        const nextNovels = prev.map((n) => {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetNovelTitle) &&
              n.title.trim().toLowerCase() === targetNovelTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === user.name.trim().toLowerCase() ||
                canAccessCreatorPanel);
          if (!matchesNovel) return n;

          matchedNovelIds.add(n.id);
          matchedTitles.add(n.title.trim().toLowerCase());

          const updatedNovel: Novel = {
            ...n,
            coverUrl: params.coverUrl,
            title: nextCleanTitle || n.title,
          };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updatedNovel;
        });

        try {
          window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(nextNovels));
        } catch {
          // ignore quota errors
        }
        return nextNovels;
      });

      setLibrary((prev) =>
        prev.map((entry) => {
          const matchesEntry =
            (params.novelId && entry.novelId === params.novelId) ||
            (entry.novelId && matchedNovelIds.has(entry.novelId)) ||
            matchedTitles.has(entry.title.trim().toLowerCase());
          if (!matchesEntry) return entry;
          return {
            ...entry,
            coverUrl: params.coverUrl,
            title: nextCleanTitle || entry.title,
          };
        }),
      );

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const matchesReader =
          (params.novelId && prev.novel.id === params.novelId) ||
          matchedNovelIds.has(prev.novel.id) ||
          matchedTitles.has(prev.novel.title.trim().toLowerCase());
        if (!matchesReader) return prev;
        return {
          ...prev,
          novel: {
            ...prev.novel,
            coverUrl: params.coverUrl,
            title: nextCleanTitle || prev.novel.title,
          },
        };
      });

      if (
        !params.novelId ||
        (targetNovelTitle && writingProject.title.trim().toLowerCase() === targetNovelTitle)
      ) {
        handleUpdateWritingProject({
          ...writingProject,
          coverUrl: params.coverUrl,
          title: nextCleanTitle || writingProject.title,
        });
      }
    },
    [canAccessCreatorPanel, handleUpdateWritingProject, user.id, user.name, writingProject],
  );

  const handleUpdateNovelSynopsis = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      synopsis: string;
      category?: Exclude<NovelCategory, 'Todas'>;
    }) => {
      const cleanSynopsis = params.synopsis.trim().slice(0, 8000);
      const targetTitle = (params.novelTitle || '').trim().toLowerCase();
      const cleanUserName = user.name.trim().toLowerCase();

      setNovels((prev) => {
        let changed = false;
        const nextNovels = prev.map((n) => {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetTitle) &&
              n.title.trim().toLowerCase() === targetTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === cleanUserName ||
                canAccessCreatorPanel);
          if (!matchesNovel) return n;
          changed = true;
          const nextCat = params.category ?? n.category;
          const updated: Novel = {
            ...n,
            synopsis: cleanSynopsis,
            category: nextCat,
            isAdult: nextCat === '+18' || nextCat === 'Dark Romance',
          };
          touchLocalNovelTimestamp(updated.id);
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updated.id,
            updated as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updated;
        });

        if (changed) {
          saveNovelsCacheToStorage(nextNovels);
        }
        return changed ? nextNovels : prev;
      });

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const matchesReader = params.novelId
          ? prev.novel.id === params.novelId
          : Boolean(targetTitle) && prev.novel.title.trim().toLowerCase() === targetTitle;
        if (!matchesReader) return prev;
        const nextCat = params.category ?? prev.novel.category;
        return {
          ...prev,
          novel: {
            ...prev.novel,
            synopsis: cleanSynopsis,
            category: nextCat,
            isAdult: nextCat === '+18' || nextCat === 'Dark Romance',
          },
        };
      });

      if (
        !params.novelId ||
        (targetTitle && writingProject.title.trim().toLowerCase() === targetTitle)
      ) {
        handleUpdateWritingProject({
          ...writingProject,
          synopsis: cleanSynopsis,
          ...(params.category ? { category: params.category } : {}),
        });
      }
    },
    [canAccessCreatorPanel, handleUpdateWritingProject, user.id, user.name, writingProject],
  );

  const handleReorderChapters = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      orderedChapters: Array<{ id: string; title: string; prevTitle?: string }>;
    }) => {
      const targetTitle = (params.novelTitle || '').trim().toLowerCase();
      const cleanUserName = user.name.trim().toLowerCase();
      const orderById = new Map<string, { rank: number; newTitle: string }>();
      const orderByTitle = new Map<string, { rank: number; newTitle: string }>();

      params.orderedChapters.forEach((item, idx) => {
        if (item.id) orderById.set(item.id, { rank: idx, newTitle: item.title });
        const normPrev = (item.prevTitle || item.title).trim().toLowerCase();
        if (normPrev && !orderByTitle.has(normPrev)) {
          orderByTitle.set(normPrev, { rank: idx, newTitle: item.title });
        }
        const normCur = item.title.trim().toLowerCase();
        if (normCur && !orderByTitle.has(normCur)) {
          orderByTitle.set(normCur, { rank: idx, newTitle: item.title });
        }
      });

      const reorderList = <T extends { id: string; title: string; number: number }>(
        list: T[],
        syncTitles: boolean,
      ): T[] => {
        const indexed = list.map((ch, origIdx) => {
          const match =
            orderById.get(ch.id) ?? orderByTitle.get(ch.title.trim().toLowerCase());
          return {
            ch,
            rank: match ? match.rank : Number.MAX_SAFE_INTEGER,
            newTitle: match?.newTitle,
            origIdx,
          };
        });
        indexed.sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.origIdx - b.origIdx));
        return indexed.map((item, idx) => ({
          ...item.ch,
          number: idx + 1,
          ...(syncTitles && item.newTitle ? { title: item.newTitle } : {}),
        }));
      };

      setNovels((prev) => {
        let changed = false;
        const nextNovels = prev.map((n) => {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetTitle) &&
              n.title.trim().toLowerCase() === targetTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === cleanUserName ||
                canAccessCreatorPanel);
          if (!matchesNovel) return n;
          changed = true;
          const reordered = reorderList(n.chapters, true);
          const updated: Novel = { ...n, chapters: reordered };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updated.id,
            updated as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updated;
        });

        if (changed) {
          try {
            window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(nextNovels));
          } catch {
            // ignore quota errors
          }
        }
        return changed ? nextNovels : prev;
      });

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const matchesReader = params.novelId
          ? prev.novel.id === params.novelId
          : Boolean(targetTitle) && prev.novel.title.trim().toLowerCase() === targetTitle;
        if (!matchesReader) return prev;
        const currentChapterId = prev.novel.chapters[prev.chapterIdx]?.id;
        const reordered = reorderList(prev.novel.chapters, true);
        const newIdx = currentChapterId
          ? Math.max(0, reordered.findIndex((c) => c.id === currentChapterId))
          : 0;
        return {
          novel: { ...prev.novel, chapters: reordered },
          chapterIdx: newIdx,
        };
      });

      if (
        params.novelId &&
        targetTitle &&
        writingProject.title.trim().toLowerCase() === targetTitle
      ) {
        const reorderedDraft = reorderList(writingProject.chapters, true);
        handleUpdateWritingProject({
          ...writingProject,
          chapters: reorderedDraft,
        });
      }
    },
    [canAccessCreatorPanel, handleUpdateWritingProject, user.id, user.name, writingProject],
  );

  const handleLoadNovelIntoWriter = useCallback(
    (novel: Novel) => {
      const convertedChapters = novel.chapters.map((ch, idx) => ({
        id: ch.id || `w_ch_${Date.now()}_${idx}`,
        number: idx + 1,
        title: ch.title,
        content: ch.paragraphs.join('\n\n'),
        soundtrack: ch.soundtrack,
        isPublished: true,
        reads: ch.reads ?? 0,
        likesCount: ch.likesCount ?? 0,
        highlightsCount: ch.highlightsCount ?? 0,
        quotesSharedCount: ch.quotesSharedCount ?? 0,
        commentsCount: ch.comments?.length ?? 0,
        updatedAt: ch.publishedAt || new Date().toLocaleString('es-ES'),
      }));

      const savedTree = loadSavedTreeState(novel.id);
      handleUpdateWritingProject({
        ...writingProject,
        id: `proj_novel_${novel.id}`,
        title: novel.title,
        category: novel.category,
        synopsis: novel.synopsis ?? '',
        coverUrl: novel.coverUrl,
        tropes: novel.tropes ?? [],
        triggerWarnings: novel.triggerWarnings ?? [],
        coAuthorName: novel.coAuthorName,
        coAuthorEmail: novel.coAuthorEmail,
        sceneDivider: novel.sceneDivider ?? 'luna',
        chapters: convertedChapters,
        characters: savedTree ? savedTree.characters : (novel.characters ?? []),
        relations: savedTree ? savedTree.relations : (novel.relations ?? []),
        glossary: (novel.glossary ?? []).map((g) => {
          const cat: 'Linaje' | 'Lugar' | 'Magia / Regla' | 'Objeto' =
            g.category === 'Linaje' ||
            g.category === 'Lugar' ||
            g.category === 'Magia / Regla' ||
            g.category === 'Objeto'
              ? g.category
              : 'Lugar';
          return {
            id: g.id,
            term: g.term,
            category: cat,
            description: g.definition,
          };
        }),
      });
      setActiveNav('escribir');
    },
    [handleUpdateWritingProject, writingProject],
  );

  const handleSendIdeaToNovel = useCallback(
    (params: {
      targetNovel: Novel;
      idea: PrivateIdeaNote;
      keepIdeaInNotebook: boolean;
    }): string => {
      const { targetNovel, idea, keepIdeaInNotebook } = params;
      const num = targetNovel.chapters.length + 1;
      const rawTitle = idea.title.trim();
      const chTitle = rawTitle
        ? /^cap[ií]tulo\s+\d+/i.test(rawTitle)
          ? rawTitle
          : `Capítulo ${num}: ${rawTitle}`
        : `Capítulo ${num}: Borrador desde ideas`;
      const newChapterId = `w_ch_${Date.now()}`;

      const convertedChapters = [
        ...targetNovel.chapters.map((ch, idx) => ({
          id: ch.id || `w_ch_${Date.now()}_${idx}`,
          number: idx + 1,
          title: ch.title,
          content: ch.paragraphs.join('\n\n'),
          soundtrack: ch.soundtrack,
          isPublished: true,
          reads: ch.reads ?? 0,
          likesCount: ch.likesCount ?? 0,
          highlightsCount: ch.highlightsCount ?? 0,
          quotesSharedCount: ch.quotesSharedCount ?? 0,
          commentsCount: ch.comments?.length ?? 0,
          updatedAt: ch.publishedAt || new Date().toLocaleString('es-ES'),
        })),
        {
          id: newChapterId,
          number: num,
          title: chTitle,
          content: idea.content,
          isPublished: false,
          reads: 0,
          highlightsCount: 0,
          commentsCount: 0,
          updatedAt: new Date().toLocaleString('es-ES'),
        },
      ];

      const nextIdeas = keepIdeaInNotebook
        ? writingProject.privateIdeas ?? []
        : (writingProject.privateIdeas ?? []).filter((item) => item.id !== idea.id);

      const savedTargetTree = loadSavedTreeState(targetNovel.id);
      handleUpdateWritingProject({
        ...writingProject,
        id: `proj_novel_${targetNovel.id}`,
        title: targetNovel.title,
        category: targetNovel.category,
        synopsis: targetNovel.synopsis ?? '',
        coverUrl: targetNovel.coverUrl,
        tropes: targetNovel.tropes ?? [],
        triggerWarnings: targetNovel.triggerWarnings ?? [],
        coAuthorName: targetNovel.coAuthorName,
        coAuthorEmail: targetNovel.coAuthorEmail,
        sceneDivider: targetNovel.sceneDivider ?? 'luna',
        chapters: convertedChapters,
        characters: savedTargetTree ? savedTargetTree.characters : (targetNovel.characters ?? []),
        relations: savedTargetTree ? savedTargetTree.relations : (targetNovel.relations ?? []),
        privateIdeas: nextIdeas,
        glossary: (targetNovel.glossary ?? []).map((g) => {
          const cat: 'Linaje' | 'Lugar' | 'Magia / Regla' | 'Objeto' =
            g.category === 'Linaje' ||
            g.category === 'Lugar' ||
            g.category === 'Magia / Regla' ||
            g.category === 'Objeto'
              ? g.category
              : 'Lugar';
          return {
            id: g.id,
            term: g.term,
            category: cat,
            description: g.definition,
          };
        }),
      });

      return newChapterId;
    },
    [handleUpdateWritingProject, writingProject],
  );

  const handleSyncProjectCharacters = useCallback(
    (params: {
      novelId?: string;
      novelTitle?: string;
      characters: CharacterProfile[];
      relations: CharacterRelation[];
    }) => {
      const targetTitle = (params.novelTitle || '').trim().toLowerCase();
      const cleanUserName = user.name.trim().toLowerCase();

      setNovels((prev) => {
        let changed = false;
        const nextNovels = prev.map((n) => {
          const matchesNovel = params.novelId
            ? n.id === params.novelId
            : Boolean(targetTitle) &&
              n.title.trim().toLowerCase() === targetTitle &&
              (n.authorId === user.id ||
                n.authorName.trim().toLowerCase() === cleanUserName ||
                canAccessCreatorPanel);
          if (!matchesNovel) return n;
          changed = true;
          const syncedChars = params.characters.map((ch) => ({
            ...ch,
            novelId: n.id,
          }));
          const updated: Novel = {
            ...n,
            characters: syncedChars,
            relations: params.relations,
          };
          saveTreeStateToStorage(updated.id, {
            characters: updated.characters,
            relations: updated.relations,
          });
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updated.id,
            updated as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updated;
        });

        if (changed) {
          try {
            window.localStorage.setItem(NOVELS_CACHE_KEY, JSON.stringify(nextNovels));
          } catch {
            // ignore quota errors
          }
        }
        return changed ? nextNovels : prev;
      });

      setReaderTarget((prev) => {
        if (!prev) return prev;
        const matchesReader = params.novelId
          ? prev.novel.id === params.novelId
          : Boolean(targetTitle) && prev.novel.title.trim().toLowerCase() === targetTitle;
        if (!matchesReader) return prev;
        return {
          ...prev,
          novel: {
            ...prev.novel,
            characters: params.characters.map((ch) => ({
              ...ch,
              novelId: prev.novel.id,
            })),
            relations: params.relations,
          },
        };
      });
    },
    [canAccessCreatorPanel, user.id, user.name],
  );

  const handleAccountSuspended = (law: string, reason: string) => {
    markSuspendedLocal(user.email, reason, law);
    if (user.email) {
      updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(user.email), { suspended: true }).catch(
        () => {},
      );
    }
    setSuspendedInfo({ law, reason });
    pushCreatorAlert({
      type: 'report',
      title: 'Suspensión automática por Moderación IA',
      detail: `Cuenta de ${user.name} bloqueada por incumplir ${law}.`,
    });
  };

  const handleReportSubmitted = (
    targetType: 'chapter' | 'profile' | 'comment',
    targetId: string,
    title: string,
    reason: string,
  ) => {
    const newRep: ModerationReport = {
      id: `rep_${Date.now()}`,
      targetType,
      targetId,
      targetTitle: title,
      reporterEmail: user.email,
      reason,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'Pendiente',
    };
    setReports((prev) => [newRep, ...prev]);
    saveDocToFirestore(
      COLLECTIONS.REPORTS,
      newRep.id,
      newRep as unknown as Record<string, unknown>,
    ).catch(() => {});

    const lowerReason = reason.toLowerCase();
    const isCopyrightInfringement =
      targetType !== 'comment' &&
      (lowerReason.includes('copyright') ||
        lowerReason.includes('pirateada') ||
        lowerReason.includes('plagio') ||
        lowerReason.includes('copiada'));

    if (isCopyrightInfringement) {
      setNovels((prev) =>
        prev.map((n) => {
          const matchesNovel =
            n.id === targetId || n.chapters.some((c) => c.id === targetId);
          if (!matchesNovel) return n;
          const updatedNovel: Novel = {
            ...n,
            copyrightHidden: true,
            copyrightReportReason: reason,
          };
          saveDocToFirestore(
            COLLECTIONS.NOVELS,
            updatedNovel.id,
            updatedNovel as unknown as Record<string, unknown>,
          ).catch(() => {});
          return updatedNovel;
        }),
      );
    }

    // Identify target author account so she receives the real report notification in her bell
    let targetAuthorEmail: string | null = null;
    if (targetType === 'chapter') {
      const targetNovel = novels.find(
        (n) => n.id === targetId || n.chapters.some((c) => c.id === targetId),
      );
      if (targetNovel) {
        const matchedAuthor = usersDirectory.find(
          (u) =>
            u.id === targetNovel.authorId ||
            u.name.toLowerCase() === targetNovel.authorName.toLowerCase(),
        );
        if (matchedAuthor?.email) {
          targetAuthorEmail = matchedAuthor.email.toLowerCase();
        }
      }
    } else if (targetType === 'comment') {
      const commentAuthorMatch = title.match(/^Comentario de\s+([^:]+):/i);
      const commentAuthorName = commentAuthorMatch ? commentAuthorMatch[1].trim().toLowerCase() : '';
      if (commentAuthorName) {
        const matchedCommentUser = usersDirectory.find(
          (u) => u.name.toLowerCase() === commentAuthorName,
        );
        if (matchedCommentUser?.email) {
          targetAuthorEmail = matchedCommentUser.email.toLowerCase();
        }
      }
    } else {
      const cleanProfileName = title.replace(/^Perfil de\s+/i, '').trim().toLowerCase();
      const matchedProfileUser = usersDirectory.find(
        (u) => u.id === targetId || u.name.toLowerCase() === cleanProfileName,
      );
      if (matchedProfileUser?.email) {
        targetAuthorEmail = matchedProfileUser.email.toLowerCase();
      }
    }

    if (targetAuthorEmail) {
      const notifTitle = isCopyrightInfringement
        ? 'Denuncia de copyright recibida'
        : targetType === 'comment'
          ? 'Denuncia recibida sobre un comentario'
          : 'Denuncia recibida sobre tu contenido';
      const notifDetail = `Se registró una denuncia sobre "${title}": ${reason}`;
      enqueueNotificationForEmail(targetAuthorEmail, {
        type: 'report',
        title: notifTitle,
        detail: notifDetail,
      });
      dispatchWebPushAlert({
        title: notifTitle,
        body: notifDetail,
        targetAudience: 'user',
        targetEmail: targetAuthorEmail,
        type: 'report',
        critical: true,
      });
    }

    pushCreatorAlert(
      {
        type: 'report',
        title: isCopyrightInfringement
          ? 'Denuncia de copyright · Obra ocultada preventivamente'
          : targetType === 'comment'
            ? 'Nueva denuncia de comentario'
            : 'Nueva denuncia recibida',
        detail: `Reporte sobre "${title}" por ${user.name}: ${reason}`,
      },
      { senderName: user.name, replyToEmail: user.email },
    );

    if (
      isCopyrightInfringement &&
      user.email.toLowerCase() !== targetAuthorEmail &&
      !isPrimaryCreator
    ) {
      pushNotification({
        type: 'report',
        title: 'Obra ocultada preventivamente por copyright',
        detail: `"${title}" quedó oculta del catálogo público hasta que el/la Creador/a revise la denuncia.`,
      });
    }
  };

  const handleReportComment = (commentId: string, authorName: string, excerpt: string) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    const cleanExcerpt = excerpt.trim().slice(0, 80);
    setReportTarget({
      type: 'comment',
      id: commentId,
      title: `Comentario de ${authorName}: "${cleanExcerpt}${excerpt.trim().length > 80 ? '...' : ''}"`,
    });
  };

  const handleSendHelpMessage = async (payload: {
    category: HelpInboxCategory;
    subject: string;
    message: string;
  }) => {
    if (!isAuthenticated || !user.email) {
      setShowAuthModal(true);
      return;
    }
    const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newMsg: HelpInboxMessage = {
      id: `help_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderName: user.name,
      senderEmail: user.email.trim().toLowerCase(),
      category: payload.category,
      subject: payload.subject,
      message: payload.message,
      createdAt: nowLabel,
      createdAtMs: Date.now(),
      status: 'Pendiente',
    };
    setHelpMessages((prev) => [newMsg, ...prev]);
    await saveDocToFirestore(
      COLLECTIONS.HELP_MESSAGES,
      newMsg.id,
      newMsg as unknown as Record<string, unknown>,
    ).catch(() => {});

    const catTag =
      payload.category === 'funcion'
        ? 'Pedido de función'
        : payload.category === 'error'
          ? 'Reporte de error'
          : payload.category === 'colaboracion'
            ? 'Propuesta'
            : 'Mensaje directo';

    pushCreatorAlert(
      {
        type: 'help_inbox',
        title: `Pedidos y Propuestas (${catTag}): ${payload.subject}`,
        detail: `De ${user.name} (${user.email}): "${payload.message}"`,
      },
      { senderName: user.name, replyToEmail: user.email },
    );
  };

  const handleReplyHelpMessage = (msgId: string, replyText: string) => {
    const target = helpMessages.find((m) => m.id === msgId);
    if (!target) return;
    const repliedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setHelpMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, status: 'Respondido', creatorReply: replyText, repliedAt }
          : m,
      ),
    );
    updateDocInFirestore(COLLECTIONS.HELP_MESSAGES, msgId, {
      status: 'Respondido',
      creatorReply: replyText,
      repliedAt,
    }).catch(() => {});

    if (target.senderEmail) {
      const replyTitle = `Respuesta de la Creadora: ${target.subject}`;
      enqueueNotificationForEmail(target.senderEmail, {
        type: 'help_inbox',
        title: replyTitle,
        detail: replyText,
      });
      dispatchWebPushAlert({
        title: replyTitle,
        body: replyText,
        targetAudience: 'user',
        targetEmail: target.senderEmail,
        type: 'help_inbox',
        critical: false,
      });
    }
  };

  const handleGenerateFounderCode = (): FounderCode => {
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    const created: FounderCode = {
      id: `fc_${Date.now()}`,
      code: `NOCTA-FUND-${randomPart}`,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setFounderCodes((prev) => [created, ...prev]);
    saveDocToFirestore(
      COLLECTIONS.FOUNDER_CODES,
      created.id,
      created as unknown as Record<string, unknown>,
    ).catch(() => {});
    return created;
  };

  const handleRedeemFounderCode = (rawCode: string): { ok: boolean; message: string } => {
    const normalized = rawCode.trim().toUpperCase();
    const match = founderCodes.find((fc) => fc.code === normalized);
    if (!match) {
      return { ok: false, message: 'Código no válido. Verificá los caracteres enviados por el/la Creador/a.' };
    }
    if (match.redeemedByEmail) {
      return { ok: false, message: `Este código ya fue canjeado por ${match.redeemedByName}.` };
    }
    const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const redeemedCode: FounderCode = {
      ...match,
      redeemedByName: user.name,
      redeemedByEmail: user.email,
      redeemedAt: nowLabel,
    };
    setFounderCodes((prev) =>
      prev.map((fc) => (fc.id === match.id ? redeemedCode : fc)),
    );
    saveDocToFirestore(
      COLLECTIONS.FOUNDER_CODES,
      redeemedCode.id,
      redeemedCode as unknown as Record<string, unknown>,
    ).catch(() => {});

    const updatedUser: UserAccount = { ...user, isFounder: true };
    setUser(updatedUser);
    if (updatedUser.email) {
      saveDocToFirestore(
        COLLECTIONS.USERS,
        emailToDocId(updatedUser.email),
        updatedUser as unknown as Record<string, unknown>,
      ).catch(() => {});
    }
    setUsersDirectory((prev) =>
      prev.map((u) =>
        u.email.toLowerCase() === user.email.toLowerCase() ? { ...u, isFounder: true } : u,
      ),
    );
    setFounders((prev) => {
      if (prev.some((f) => f.name.toLowerCase() === user.name.toLowerCase())) return prev;
      const newFounder: FounderAuthor = {
        id: `auth_${user.id}`,
        name: user.name,
        specialty: 'Autor/a Fundador/a Noctabooks',
        bio: user.bio || 'Escritor/a verificado/a con insignia dorada de Noctabooks.',
        followers: 0,
        novelsCount: novels.filter((n) => n.authorName === user.name).length,
        isFollowing: false,
      };
      saveDocToFirestore(
        COLLECTIONS.FOUNDERS,
        newFounder.id,
        newFounder as unknown as Record<string, unknown>,
      ).catch(() => {});
      return [newFounder, ...prev];
    });
    pushCreatorAlert({
      type: 'founder_app',
      title: 'Código de Autor/a Fundador/a canjeado',
      detail: `${user.name} activó la insignia dorada con el código ${normalized} y ya figura en Inicio.`,
    });
    return {
      ok: true,
      message: '¡Insignia de Autor/a Fundador/a activada! Ya aparecés en la sección destacada de Inicio.',
    };
  };

  const handleConfigureCreatorAccess = (newEmail: string, newName?: string) => {
    if (!isPrimaryCreator) return;
    const cleanEmail = newEmail.trim().toLowerCase();
    setCreatorEmail(cleanEmail);
    saveDocToFirestore(COLLECTIONS.PLATFORM, 'config', {
      config: platformConfig,
      creatorEmail: cleanEmail,
      launchCleaned: launchCleanedRef.current,
    }).catch(() => {});

    const existingMatch = usersDirectory.find(
      (u) => u.email.toLowerCase() === cleanEmail,
    );
    const resolvedId =
      existingMatch?.id ??
      (usersDirectory.some((u) => u.id === user.id && u.email.toLowerCase() !== cleanEmail)
        ? `usr_creator_${Date.now()}`
        : user.id);

    const updatedUser: UserAccount = {
      ...user,
      id: resolvedId,
      email: cleanEmail,
      name: newName?.trim() || existingMatch?.name || user.name,
      isCreator: true,
      isFounder: true,
      hasAdminDelegation: true,
      hasPlus: true,
      role: 'Creador/a de Noctabooks',
    };
    setUser(updatedUser);
    saveDocToFirestore(
      COLLECTIONS.USERS,
      emailToDocId(cleanEmail),
      updatedUser as unknown as Record<string, unknown>,
    ).catch(() => {});

    try {
      window.localStorage.setItem(SESSION_EMAIL_KEY, cleanEmail);
    } catch {
      // ignore
    }
    setSessionEmail(cleanEmail);

    setUsersDirectory((prev) => {
      const exists = prev.some((u) => u.email.toLowerCase() === cleanEmail);
      const mapped = prev.map((u) => {
        const lower = u.email.toLowerCase();
        if (lower === cleanEmail || PRIMARY_CREATOR_EMAILS.has(lower)) {
          return {
            ...u,
            name: lower === cleanEmail ? updatedUser.name : u.name,
            isCreator: true,
            isFounder: true,
            hasAdminDelegation: true,
            hasPlus: true,
          };
        }
        if (u.isCreator) {
          updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(lower), { isCreator: false }).catch(
            () => {},
          );
        }
        return { ...u, isCreator: false };
      });
      return exists ? mapped : [updatedUser, ...mapped];
    });
  };

  const handleToggleUserDelegation = async (userId: string) => {
    if (!isPrimaryCreator) return;
    let targetAccount: UserAccount | undefined;
    let nextGrant = false;
    setUsersDirectory((prev) =>
      prev.map((u) => {
        if (u.id !== userId || u.isCreator) return u;
        nextGrant = !u.hasAdminDelegation;
        targetAccount = { ...u, hasAdminDelegation: nextGrant };
        return targetAccount;
      }),
    );
    if (targetAccount) {
      updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(targetAccount.email), {
        hasAdminDelegation: nextGrant,
      }).catch(() => {});
      try {
        await fetch('/api/platform/delegate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorEmail: creatorEmail,
            targetEmail: targetAccount.email,
            grant: nextGrant,
          }),
        });
      } catch {
        // Static Vercel deployment relies on Firestore
      }
      pushCreatorAlert({
        type: 'report',
        title: nextGrant ? 'Permiso de moderación otorgado' : 'Permiso de moderación revocado',
        detail: `${targetAccount.name} ${nextGrant ? 'recibió permiso explícito de moderación del/de la Creador/a.' : 'ya no tiene acceso de moderación.'}`,
      });
    }
  };

  const handleRestoreCopyrightNovel = (novelId: string) => {
    if (!canAccessCreatorPanel) return;
    const targetNovel = novels.find((n) => n.id === novelId);
    setNovels((prev) =>
      prev.map((n) =>
        n.id === novelId
          ? { ...n, copyrightHidden: false, copyrightReportReason: '' }
          : n,
      ),
    );
    updateDocInFirestore(COLLECTIONS.NOVELS, novelId, {
      copyrightHidden: false,
      copyrightReportReason: '',
    }).catch(() => {});

    const actionNote = 'Obra verificada y restaurada por el/la Creador/a.';
    setReports((prev) =>
      prev.map((r) => {
        const matches =
          r.targetId === novelId || targetNovel?.chapters.some((c) => c.id === r.targetId);
        if (!matches) return r;
        updateDocInFirestore(COLLECTIONS.REPORTS, r.id, {
          status: 'Resuelta',
          actionNote,
        }).catch(() => {});
        return { ...r, status: 'Resuelta', actionNote };
      }),
    );
  };

  const handleSendGlobalPush = async (title: string, body: string) => {
    if (!isPrimaryCreator) {
      return { ok: false, error: 'Solo el/la Creador/a principal puede emitir avisos globales.' };
    }
    const result = await dispatchWebPushAlert({
      title,
      body,
      targetAudience: 'all',
      actorEmail: creatorEmail,
      type: 'chapter',
      critical: true,
    });
    if (result.ok) {
      const allEmails = new Set<string>([
        creatorEmail.toLowerCase(),
        ...usersDirectory.map((u) => u.email.trim().toLowerCase()).filter(Boolean),
      ]);
      allEmails.forEach((em) => {
        enqueueNotificationForEmail(em, {
          type: 'chapter',
          title,
          detail: body,
        });
      });
    }
    return result;
  };

  const handleReportQuickAction = (reportId: string, action: ReportQuickAction) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    const timestamp = new Date().toISOString().slice(0, 16).replace('T', ' ');

    if (action === 'advertencia') {
      const actionNote = `Advertencia interna enviada (${timestamp}).`;
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, status: 'Advertida', actionNote }
            : r,
        ),
      );
      updateDocInFirestore(COLLECTIONS.REPORTS, reportId, {
        status: 'Advertida',
        actionNote,
      }).catch(() => {});

      const targetOwnerEmail = (() => {
        if (target.targetType === 'chapter') {
          const ownerNovel = novels.find(
            (n) => n.id === target.targetId || n.chapters.some((c) => c.id === target.targetId),
          );
          if (!ownerNovel) return null;
          return (
            usersDirectory.find(
              (u) =>
                u.id === ownerNovel.authorId ||
                u.name.toLowerCase() === ownerNovel.authorName.toLowerCase(),
            )?.email ?? null
          );
        }
        if (target.targetType === 'comment') {
          const commentAuthorMatch = target.targetTitle.match(/^Comentario de\s+([^:]+):/i);
          const commentAuthorName = commentAuthorMatch
            ? commentAuthorMatch[1].trim().toLowerCase()
            : '';
          if (!commentAuthorName) return null;
          return (
            usersDirectory.find((u) => u.name.toLowerCase() === commentAuthorName)?.email ?? null
          );
        }
        const cleanName = target.targetTitle.replace(/^Perfil de\s+/i, '').trim().toLowerCase();
        return (
          usersDirectory.find(
            (u) => u.id === target.targetId || u.name.toLowerCase() === cleanName,
          )?.email ?? null
        );
      })();
      if (targetOwnerEmail) {
        const warnTitle = 'Advertencia recibida por denuncia';
        const warnDetail = `La moderación emitió una advertencia sobre "${target.targetTitle}": ${target.reason}`;
        enqueueNotificationForEmail(targetOwnerEmail, {
          type: 'report',
          title: warnTitle,
          detail: warnDetail,
        });
        dispatchWebPushAlert({
          title: warnTitle,
          body: warnDetail,
          targetAudience: 'user',
          targetEmail: targetOwnerEmail,
          type: 'report',
          critical: true,
        });
      }
      pushCreatorAlert({
        type: 'report',
        title: 'Advertencia interna aplicada',
        detail: `Se emitió un aviso interno por "${target.targetTitle}".`,
      });
      return;
    }

    if (action === 'eliminar_contenido') {
      if (target.targetType === 'chapter') {
        setNovels((prev) =>
          prev
            .map((n) => {
              const hasChapter = n.chapters.some((c) => c.id === target.targetId);
              if (!hasChapter) return n;
              const remainingChapters = n.chapters.filter((c) => c.id !== target.targetId);
              if (remainingChapters.length === 0) {
                deleteDocFromFirestore(COLLECTIONS.NOVELS, n.id).catch(() => {});
              } else {
                updateDocInFirestore(COLLECTIONS.NOVELS, n.id, {
                  chapters: remainingChapters,
                }).catch(() => {});
              }
              return {
                ...n,
                chapters: remainingChapters,
              };
            })
            .filter((n) => n.chapters.length > 0),
        );
      } else {
        const cleanName = target.targetTitle.replace(/^Perfil de\s+/i, '').trim().toLowerCase();
        setNovels((prev) => {
          prev.forEach((n) => {
            if (n.authorId === target.targetId || n.authorName.toLowerCase() === cleanName) {
              deleteDocFromFirestore(COLLECTIONS.NOVELS, n.id).catch(() => {});
            }
          });
          return prev.filter(
            (n) =>
              n.authorId !== target.targetId &&
              n.authorName.toLowerCase() !== cleanName,
          );
        });
      }

      const actionNote = `Contenido retirado por Moderación (${timestamp}).`;
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, status: 'Contenido eliminado', actionNote }
            : r,
        ),
      );
      updateDocInFirestore(COLLECTIONS.REPORTS, reportId, {
        status: 'Contenido eliminado',
        actionNote,
      }).catch(() => {});
      pushCreatorAlert({
        type: 'report',
        title: 'Contenido eliminado',
        detail: `Se retiró "${target.targetTitle}" tras revisión de denuncia.`,
      });
      return;
    }

    if (action === 'suspender_usuario') {
      const cleanName = target.targetTitle.replace(/^Perfil de\s+/i, '').trim().toLowerCase();
      let matchedAuthorName = cleanName;
      if (target.targetType === 'chapter') {
        const ownerNovel = novels.find((n) => n.chapters.some((c) => c.id === target.targetId));
        if (ownerNovel) {
          matchedAuthorName = ownerNovel.authorName.toLowerCase();
        }
      } else if (target.targetType === 'comment') {
        const commentAuthorMatch = target.targetTitle.match(/^Comentario de\s+([^:]+):/i);
        if (commentAuthorMatch) {
          matchedAuthorName = commentAuthorMatch[1].trim().toLowerCase();
        }
      }

      setUsersDirectory((prev) =>
        prev.map((u) => {
          if (u.isCreator) return u;
          const matchesId = u.id === target.targetId;
          const matchesName = u.name.toLowerCase() === matchedAuthorName;
          if (matchesId || matchesName) {
            markSuspendedLocal(u.email, `Suspensión desde Gestión de Denuncias: ${target.reason}`, 'Moderación de Creador/a');
            updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(u.email), {
              suspended: true,
            }).catch(() => {});
            if (u.email.toLowerCase() === user.email.toLowerCase()) {
              setSuspendedInfo({
                law: 'Moderación de Creador/a',
                reason: `Cuenta suspendida por reporte: ${target.reason}`,
              });
            }
            return { ...u, suspended: true };
          }
          return u;
        }),
      );

      setFounders((prev) => {
        prev.forEach((f) => {
          if (f.id === target.targetId || f.name.toLowerCase() === matchedAuthorName) {
            deleteDocFromFirestore(COLLECTIONS.FOUNDERS, f.id).catch(() => {});
          }
        });
        return prev.filter(
          (f) => f.id !== target.targetId && f.name.toLowerCase() !== matchedAuthorName,
        );
      });

      const actionNote = `Usuario/a suspendido/a permanentemente (${timestamp}).`;
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, status: 'Usuario suspendido', actionNote }
            : r,
        ),
      );
      updateDocInFirestore(COLLECTIONS.REPORTS, reportId, {
        status: 'Usuario suspendido',
        actionNote,
      }).catch(() => {});
      pushCreatorAlert({
        type: 'report',
        title: 'Usuario/a suspendido/a',
        detail: `Cuenta asociada a "${target.targetTitle}" suspendida por el/la Creador/a.`,
      });
      return;
    }

    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'Resuelta' } : r)),
    );
    updateDocInFirestore(COLLECTIONS.REPORTS, reportId, { status: 'Resuelta' }).catch(() => {});
  };

  const handleUpdatePlatformConfig = useCallback(
    async (next: PlatformConfig, options?: { silent?: boolean }) => {
      if (!isPrimaryCreator) return;
      setPlatformConfig(next);
      saveDocToFirestore(COLLECTIONS.PLATFORM, 'config', {
        config: next,
        creatorEmail,
        launchCleaned: launchCleanedRef.current,
      }).catch(() => {});
      try {
        await fetch('/api/platform/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actorEmail: creatorEmail,
            creatorEmail,
            publicRegistrationEnabled: next.publicRegistrationEnabled,
            maintenanceMessage: next.maintenanceMessage,
            lawsText: next.lawsText,
          }),
        });
      } catch {
        // Static Vercel deployment relies on Firestore
      }
      if (!options?.silent) {
        pushCreatorAlert({
          type: 'report',
          title: 'Configuración de plataforma actualizada',
          detail: next.publicRegistrationEnabled
            ? 'Registro público activo y Leyes de Noctabooks actualizadas.'
            : 'Modo Mantenimiento activado: registro público pausado.',
        });
      }
    },
    [creatorEmail, isPrimaryCreator],
  );

  const handleClearTestData = useCallback(() => {
    if (!isPrimaryCreator) return;
    launchCleanedRef.current = true;
    saveNovelsCacheToStorage([]);
    setNovels([]);
    setFounders([]);
    setAwards([]);
    setLibrary([]);
    setLiveRooms([]);
    setSchedule([]);
    setReports([]);
    setReviews([]);
    setFanClubPosts([]);
    setHighlights([]);
    setBookmarks({});
    setPrivateNotes({});
    setDownloadedNovelIds([]);
    setReadingProgress({});
    setReadingLists([]);
    setChapterReactions({});
    setFounderCodes([]);
    setCreatorNotifications([]);
    setHelpMessages([]);
    setUserNotificationsMap({});
    setReadingStreak(INITIAL_READING_STREAK);
    setWritingProject(INITIAL_WRITING_PROJECT);

    const creatorEntry = usersDirectory.find(
      (u) =>
        u.email.toLowerCase() === MASTER_CREATOR_EMAIL ||
        isCreatorEmailMatch(u.email, creatorEmail),
    );
    const baseCreator: UserAccount = buildMasterCreatorAccount({
      ...(creatorEntry ?? user),
      email: MASTER_CREATOR_EMAIL,
      referredEmails: [],
    });

    setUsersDirectory([baseCreator]);
    saveUsersDirectoryToStorage([baseCreator]);
    setUser((prev) => ({ ...prev, referredEmails: [] }));

    saveDocToFirestore(COLLECTIONS.PLATFORM, 'config', {
      config: platformConfig,
      creatorEmail,
      launchCleaned: true,
    }).catch(() => {});

    clearCloudCollections([
      COLLECTIONS.NOVELS,
      COLLECTIONS.FOUNDERS,
      COLLECTIONS.AWARDS,
      COLLECTIONS.LIVE_ROOMS,
      COLLECTIONS.SCHEDULES,
      COLLECTIONS.REPORTS,
      COLLECTIONS.REVIEWS,
      COLLECTIONS.FAN_CLUB,
      COLLECTIONS.READING_LISTS,
      COLLECTIONS.CHAPTER_REACTIONS,
      COLLECTIONS.FOUNDER_CODES,
      COLLECTIONS.CREATOR_NOTIFICATIONS,
      COLLECTIONS.USER_NOTIFICATIONS,
      COLLECTIONS.USER_WORKSPACES,
      COLLECTIONS.READING_STATES,
      COLLECTIONS.HELP_MESSAGES,
      COLLECTIONS.USERS,
    ])
      .then(() =>
        saveDocToFirestore(
          COLLECTIONS.USERS,
          emailToDocId(baseCreator.email),
          baseCreator as unknown as Record<string, unknown>,
        ),
      )
      .catch(() => {});

    saveOfflineState('launch_cleanup_v1', true);
  }, [creatorEmail, isPrimaryCreator, platformConfig, user, usersDirectory]);

  const handleRescanAllAccounts = useCallback(async (): Promise<number> => {
    const localRecovered = migrateAndLoadUsersDirectory(INITIAL_USERS_DIRECTORY, creatorEmail);
    const domainRecovered = recoverAccountsFromDomainRecords(
      [novels, schedule, liveRooms, reviews, fanClubPosts, helpMessages, founderCodes, reports],
      creatorEmail,
    );
    const [idbRecovered, cloudRecovered, serverRecovered] = await Promise.all([
      scanIndexedDbForAccounts(creatorEmail).catch(() => [] as UserAccount[]),
      recoverAllAccountsFromFirestore(creatorEmail).catch(() => [] as UserAccount[]),
      fetchUsersFromServer(creatorEmail).catch(() => [] as UserAccount[]),
    ]);

    const combined = mergeUsersDirectoryLists(
      mergeUsersDirectoryLists(usersDirectory, localRecovered, creatorEmail),
      [...domainRecovered, ...idbRecovered, ...cloudRecovered, ...serverRecovered],
      creatorEmail,
    );

    setUsersDirectory(combined);
    saveUsersDirectoryToStorage(combined);
    saveOfflineState(USERS_DIRECTORY_OFFLINE_KEY, combined);
    syncUsersToServer(combined).catch(() => {});
    for (const account of combined) {
      saveUserAccountToFirestore(account).catch(() => {});
    }
    return combined.length;
  }, [
    creatorEmail,
    fanClubPosts,
    founderCodes,
    helpMessages,
    liveRooms,
    novels,
    reports,
    reviews,
    schedule,
    usersDirectory,
  ]);

  const handleRestoreAccountByEmail = useCallback(
    async ({ name, email }: { name: string; email: string }): Promise<UserAccount | null> => {
      const cleanEmail = normalizeEmail(email);
      if (!isLikelyEmail(cleanEmail)) return null;
      const cleanName = name.trim() || cleanEmail.split('@')[0] || 'Lector/a Nocturno/a';
      const candidate = normalizeUserAccountRecord(
        {
          name: cleanName,
          email: cleanEmail,
          gmailVerified: true,
          acceptedLaws: true,
          acceptedCopyrightDeclaration: true,
        },
        creatorEmail,
      );
      if (!candidate) return null;

      const nextList = mergeUsersDirectoryLists(usersDirectory, [candidate], creatorEmail);
      const savedRecord =
        findUserByEmailInList(nextList, cleanEmail) ?? candidate;

      setUsersDirectory(nextList);
      saveUsersDirectoryToStorage(nextList);
      saveOfflineState(USERS_DIRECTORY_OFFLINE_KEY, nextList);
      await Promise.all([
        saveUserAccountToFirestore(savedRecord).catch(() => {}),
        syncUsersToServer([savedRecord]).catch(() => {}),
      ]);
      return savedRecord;
    },
    [creatorEmail, usersDirectory],
  );

  const unreadCount = notifications.filter((n) => !n.read).length;
  const studioNovel = studioNovelId ? novels.find((n) => n.id === studioNovelId) ?? null : null;

  const fanClubLiveProposals = fanClubPosts.filter((p) => p.type === 'vivo_propuesta');

  const handleAddFanClubPost = (post: FanClubPost) => {
    const postWithTs: FanClubPost = {
      ...post,
      createdAtMs: post.createdAtMs ?? Date.now(),
    };
    setFanClubPosts((prev) => [postWithTs, ...prev]);
    saveDocToFirestore(
      COLLECTIONS.FAN_CLUB,
      postWithTs.id,
      postWithTs as unknown as Record<string, unknown>,
    ).catch(() => {});
  };

  const handleVoteFanClubPoll = (postId: string, optionId: string) => {
    setFanClubPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId || !p.pollOptions || p.votedOptionId) return p;
        const updatedPost: FanClubPost = {
          ...p,
          votedOptionId: optionId,
          pollOptions: p.pollOptions.map((o) =>
            o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
          ),
        };
        saveDocToFirestore(
          COLLECTIONS.FAN_CLUB,
          postId,
          updatedPost as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedPost;
      }),
    );
  };

  const handleToggleLikeFanClubPost = (postId: string) => {
    setFanClubPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const currentLikers = p.likedByNames ?? [];
        const alreadyLiked = currentLikers.includes(user.name);
        const nextLikers = alreadyLiked
          ? currentLikers.filter((n) => n !== user.name)
          : [...currentLikers, user.name];
        const updatedPost: FanClubPost = {
          ...p,
          likedByNames: nextLikers,
          likesCount: nextLikers.length,
        };
        saveDocToFirestore(
          COLLECTIONS.FAN_CLUB,
          postId,
          updatedPost as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedPost;
      }),
    );
  };

  const handleReplyFanClubPost = (postId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const nowMs = Date.now();
    const newReply = {
      id: `fcrep_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      authorName: user.name,
      text: clean,
      createdAt: 'Ahora mismo',
    };
    setFanClubPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextReplies = [...(p.replies ?? []), newReply];
        const updatedPost: FanClubPost = {
          ...p,
          replies: nextReplies,
          repliesCount: Math.max((p.repliesCount || 0) + 1, nextReplies.length),
        };
        saveDocToFirestore(
          COLLECTIONS.FAN_CLUB,
          postId,
          updatedPost as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedPost;
      }),
    );
  };

  const handleToggleProposalReminder = (postId: string) => {
    setFanClubPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const current = p.remindedByNames ?? [];
        const alreadyReminded = current.includes(user.name);
        const next = alreadyReminded
          ? current.filter((n) => n !== user.name)
          : [...current, user.name];
        const updatedPost: FanClubPost = {
          ...p,
          remindedByNames: next,
        };
        saveDocToFirestore(
          COLLECTIONS.FAN_CLUB,
          postId,
          updatedPost as unknown as Record<string, unknown>,
        ).catch(() => {});
        return updatedPost;
      }),
    );
  };

  const handleProposeLive = (proposal: {
    title: string;
    bookTitle?: string;
    topic: string;
    mode: 'Video' | 'Audio';
    scheduledDate: string;
  }) => {
    const nowMs = Date.now();
    const post: FanClubPost = {
      id: `fc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'vivo_propuesta',
      authorName: user.name,
      bookTitle: proposal.bookTitle,
      title: proposal.title,
      body: proposal.topic,
      liveFormat: proposal.mode,
      scheduledDate: proposal.scheduledDate,
      remindedByNames: [user.name],
      createdAt: 'Ahora mismo',
      createdAtMs: nowMs,
      repliesCount: 0,
      replies: [],
      likesCount: 0,
      likedByNames: [],
    };
    handleAddFanClubPost(post);
  };

  const themeAccentBg = 'bg-[#0B090A]';

  // Fullscreen Reader Mode (solo usuarias autenticadas +18)
  if (readerTarget && isAuthenticated) {
    return (
      <div className="nb-main-container overscroll-y-none min-h-screen bg-[#0B090A] text-[#F5EFE6]">
        <OfflineIndicator />
        <ReaderView
          novel={readerTarget.novel}
          initialChapterIndex={readerTarget.chapterIdx}
          highlights={highlights}
          chapterReactions={chapterReactions}
          isOfflineDownloaded={downloadedNovelIds.includes(readerTarget.novel.id)}
          appTheme={appTheme}
          onChangeAppTheme={handleChangeAppTheme}
          readerName={user.name}
          isPlusUser={Boolean(user.hasPlus)}
          plusWaitlistJoined={user.plusWaitlistJoined}
          savedBookmark={bookmarks[readerTarget.novel.id]}
          privateNote={privateNotes[readerTarget.novel.id] ?? ''}
          readingStreak={readingStreak}
          reviewsCount={reviews.filter((r) => r.novelId === readerTarget.novel.id).length}
          onBack={() => setReaderTarget(null)}
          onJoinPlusWaitlist={() => {
            setUser((prev) => ({ ...prev, plusWaitlistJoined: true }));
            if (user.email) {
              updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(user.email), {
                plusWaitlistJoined: true,
              }).catch(() => {});
            }
            setUsersDirectory((prev) =>
              prev.map((u) =>
                u.email.toLowerCase() === user.email.toLowerCase()
                  ? { ...u, plusWaitlistJoined: true }
                  : u,
              ),
            );
          }}
          onGoToReferrals={() => {
            setReaderTarget(null);
            setActiveNav('perfil');
            setTimeout(() => {
              window.dispatchEvent(new CustomEvent('noctabooks:open-referrals'));
              setTimeout(() => {
                document.getElementById('referidos-plus')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }, 120);
          }}
          onChapterProgress={(nId, chNum) => {
            setReadingProgress((prev) => ({
              ...prev,
              [nId]: Math.max(prev[nId] ?? 1, chNum),
            }));
            const targetNovel =
              readerTarget?.novel.id === nId
                ? readerTarget.novel
                : novels.find((n) => n.id === nId);
            if (targetNovel) {
              const chIdx = Math.max(
                0,
                targetNovel.chapters.findIndex((c) => c.number === chNum),
              );
              setReaderTarget((prev) =>
                prev && prev.novel.id === nId && prev.chapterIdx !== chIdx
                  ? { ...prev, chapterIdx: chIdx }
                  : prev,
              );
              const matchedBm = bookmarks[nId];
              persistReadingState(
                targetNovel,
                chIdx,
                matchedBm?.chapterIndex === chIdx ? matchedBm.paragraphIndex : undefined,
              );
            }
          }}
          onSaveBookmark={handleSaveBookmark}
          onUpdatePrivateNote={handleUpdatePrivateNote}
          onRecordReadingMinutes={handleRecordReadingMinutes}
          onOpenReviews={(novel) => setReviewsTargetNovel(novel)}
          onToggleChapterReaction={handleToggleChapterReaction}
          onDownloadOffline={handleDownloadOffline}
          onAddHighlight={handleAddHighlight}
          onAddComment={handleAddComment}
          onVotePoll={handleVotePoll}
          onSaveQuoteCard={(card) => {
            setSavedQuoteCards((prev) => {
              const exists = prev.some((c) => c.id === card.id);
              return exists ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev];
            });
          }}
          currentUserId={user.id}
          onRecordChapterView={handleRecordChapterView}
          onToggleChapterLike={handleToggleChapterLike}
          onRecordQuoteCardShare={handleRecordQuoteCardShare}
          onOpenCharacterStudio={(nId) => setStudioNovelId(nId)}
          onReportChapter={(cId, cTitle) =>
            setReportTarget({ type: 'chapter', id: cId, title: cTitle })
          }
          onReportComment={handleReportComment}
          onAccountSuspended={handleAccountSuspended}
        />

        {studioNovel && (
          <CharacterStudioModal
            novel={studioNovel}
            currentReadingChapter={readingProgress[studioNovel.id] ?? 1}
            onClose={() => setStudioNovelId(null)}
            onAddCharacter={handleAddCharacter}
            onAddRelation={handleAddRelation}
            onUpdateCharacterPortraits={handleUpdateCharacterPortraits}
            currentUser={isAuthenticated ? user : undefined}
            isAuthorOrCreator={
              isAuthenticated &&
              user.id !== 'guest' &&
              (user.id === studioNovel.authorId ||
                (Boolean(studioNovel.authorEmail) &&
                  user.email.trim().toLowerCase() === studioNovel.authorEmail!.trim().toLowerCase()) ||
                (Boolean(studioNovel.coAuthorEmail) &&
                  user.email.trim().toLowerCase() === studioNovel.coAuthorEmail!.trim().toLowerCase()) ||
                Boolean(user.isCreator) ||
                isPrimaryCreator)
            }
          />
        )}

        {reviewsTargetNovel && (
          <BookReviewsModal
            novel={reviewsTargetNovel}
            reviews={reviews}
            readerName={user.name}
            onClose={() => setReviewsTargetNovel(null)}
            onAddReview={handleAddReview}
            onReportComment={handleReportComment}
            onAccountSuspended={handleAccountSuspended}
          />
        )}

        {reportTarget && (
          <ReportModal
            targetType={reportTarget.type}
            targetId={reportTarget.id}
            targetTitle={reportTarget.title}
            reporterEmail={user.email}
            onClose={() => setReportTarget(null)}
            onSubmitted={(title, reason) =>
              handleReportSubmitted(reportTarget.type, reportTarget.id, title, reason)
            }
          />
        )}
      </div>
    );
  }

  return (
    <div className={`nb-main-container overscroll-y-none min-h-screen ${themeAccentBg} text-[#F5EFE6] pb-24 transition-colors`}>
      <OfflineIndicator />

      {/* Minimalist Top Bar (3 zones) */}
      <header className="sticky top-0 z-30 border-b border-[#3B161E] bg-[#0B090A]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-14 py-2 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => setActiveNav('inicio')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4AF37]/50 bg-[#5C1624]">
              <Moon className="w-4 h-4 text-[#D4AF37]" />
            </span>
            <span className="font-display text-lg sm:text-2xl font-semibold tracking-tight text-[#F5EFE6]">
              Noctabooks
            </span>
          </button>

          {/* Zone 2: Quiet Editorial Context */}
          <div className="hidden lg:flex items-center gap-6 text-xs text-[#C9BFAF]">
            <span>Literatura Nocturna</span>
            <span aria-hidden="true">·</span>
            <span>
              {!isAuthenticated
                ? 'Modo Visitante · Iniciá sesión para leer y escribir'
                : isPrimaryCreator
                  ? 'Creador/a de Noctabooks'
                  : 'Lector/a y Escritor/a +18'}
            </span>
          </div>

          {/* Zone 3: Actions */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2 ml-auto shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setShowHelpCenter(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap min-h-[38px]"
              title="Centro de Ayuda, Normas, Pedidos y Propuestas"
            >
              <LifeBuoy className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span className="hidden md:inline">Centro de Ayuda</span>
              <span className="hidden sm:inline md:hidden">Ayuda</span>
            </button>

            {canAccessCreatorPanel && (
              <button
                type="button"
                onClick={() => {
                  setCreatorPanelInitialTab('usuarias');
                  setShowCreatorPanel(true);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#5C1624] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-[#D4AF37] hover:bg-[#701B2D] whitespace-nowrap min-h-[38px] shadow-[0_0_12px_rgba(212,175,55,0.2)]"
                title="Abrir Panel Exclusivo de Creador/a para editar la app"
              >
                <Crown className="w-4 h-4 shrink-0 fill-[#D4AF37]/25" />
                <span className="hidden sm:inline">Panel de Creador/a</span>
                <span className="sm:hidden">Creador/a</span>
              </button>
            )}

            <button
              onClick={() => setShowAuthModal(true)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-2 text-xs whitespace-nowrap min-h-[38px] sm:min-h-[40px] ${
                isAuthenticated
                  ? 'border border-[#3B161E] bg-[#140F11] font-medium text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6]'
                  : 'bg-[#D4AF37] font-semibold text-[#0B090A] hover:bg-[#E0BE4C]'
              }`}
              title="Registro obligatorio (+18) y Leyes de Noctabooks"
            >
              <ShieldCheck className={`w-4 h-4 ${isAuthenticated ? 'text-[#D4AF37]' : 'text-[#0B090A]'}`} />
              <span className="hidden sm:inline">
                {isAuthenticated ? 'Cuenta / Leyes' : 'Iniciar sesión / Crear cuenta'}
              </span>
              {!isAuthenticated && <span className="sm:hidden">Entrar</span>}
            </button>

            <div ref={themePopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setShowThemePopover((prev) => !prev)}
                className={`p-2 sm:px-2.5 sm:py-2 rounded-lg border text-xs font-medium whitespace-nowrap min-h-[38px] sm:min-h-[40px] flex items-center gap-1.5 transition-colors ${
                  showThemePopover || appTheme !== 'original'
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                    : 'border-[#3B161E] bg-[#140F11] text-[#D4AF37] hover:border-[#D4AF37]'
                }`}
                aria-expanded={showThemePopover}
                aria-label="Tonalidad y accesibilidad visual"
                title="Tonalidad y accesibilidad visual"
              >
                <Palette className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span className="hidden lg:inline">Tema</span>
              </button>

              {showThemePopover && (
                <div className="absolute right-0 mt-2 w-[min(92vw,340px)] rounded-2xl border border-[#D4AF37]/50 bg-[#140F11] p-3.5 shadow-2xl z-50">
                  <ThemeAccessibilitySelector
                    value={appTheme}
                    onChange={(next) => {
                      handleChangeAppTheme(next);
                      setShowThemePopover(false);
                    }}
                    variant="compact"
                    compactGridClassName="grid-cols-2"
                    title="Tonalidad y Accesibilidad Visual"
                  />
                </div>
              )}
            </div>

            <button
              onClick={() => setShowNotifications(true)}
              className="relative p-2 sm:p-2.5 rounded-lg border border-[#3B161E] bg-[#140F11] text-[#D4AF37] hover:border-[#D4AF37] min-h-[38px] sm:min-h-[40px] min-w-[38px] sm:min-w-[40px] flex items-center justify-center"
              aria-label="Centro de notificaciones"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[10px] font-bold text-[#0B090A] font-mono-tabular">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {firestoreError && (
          <div className="mb-4 rounded-xl border border-[#8E2438] bg-[#1A0D11] px-4 py-3 text-xs text-[#F5EFE6] flex items-center justify-between gap-3">
            <span>{firestoreError}</span>
            <button
              type="button"
              onClick={() => setFirestoreError(null)}
              className="text-[#D4AF37] font-semibold hover:underline shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {activeNav === 'inicio' && (
          <ExploreView
            novels={novels}
            searchQuery={exploreSearchQuery}
            onSearchChange={setExploreSearchQuery}
            founders={founders.map((f) => ({
              ...f,
              isFollowing: followingFounderIds.includes(f.id),
            }))}
            awards={awards}
            downloadedNovelIds={downloadedNovelIds}
            reviews={reviews}
            readingStreak={readingStreak}
            bookmarks={bookmarks}
            readingLists={readingLists}
            isAuthenticated={isAuthenticated}
            canAccessCreatorPanel={canAccessCreatorPanel}
            onOpenCreatorPanel={() => setShowCreatorPanel(true)}
            onRequireAuth={() => setShowAuthModal(true)}
            onOpenReader={(novelId) => handleOpenReader(novelId)}
            onOpenReviews={(novel) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setReviewsTargetNovel(novel);
            }}
            onOpenSharedList={(list) => setSharedListTarget(list)}
            onToggleLikeReadingList={(listId) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              handleToggleLikeReadingList(listId);
            }}
            onOpenCharacterStudio={(nId) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setStudioNovelId(nId);
            }}
            onDownloadOffline={handleDownloadOffline}
            onToggleFollowFounder={(fId) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              const isCurrentlyFollowing = followingFounderIds.includes(fId);
              const nextFollowing = isCurrentlyFollowing
                ? followingFounderIds.filter((id) => id !== fId)
                : [...followingFounderIds, fId];
              setFollowingFounderIds(nextFollowing);
              if (user.email) {
                try {
                  window.localStorage.setItem(
                    `siguiendo_${user.email.trim().toLowerCase()}`,
                    JSON.stringify(nextFollowing),
                  );
                  if (user.id) {
                    window.localStorage.setItem(
                      `siguiendo_${user.id}`,
                      JSON.stringify(nextFollowing),
                    );
                  }
                } catch {}
              }
              setFounders((prev) =>
                prev.map((f) => {
                  if (f.id !== fId) return f;
                  const nextFollowers = Math.max(0, f.followers + (isCurrentlyFollowing ? -1 : 1));
                  const updatedFounder: FounderAuthor = {
                    ...f,
                    followers: nextFollowers,
                  };
                  saveDocToFirestore(
                    COLLECTIONS.FOUNDERS,
                    fId,
                    updatedFounder as unknown as Record<string, unknown>,
                  ).catch(() => {});
                  return updatedFounder;
                }),
              );
            }}
            onVoteAward={(catId, nomId) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setAwards((prev) =>
                prev.map((cat) => {
                  if (cat.id !== catId || cat.votedNomineeId === nomId) return cat;
                  const updatedCat: AwardCategory = {
                    ...cat,
                    votedNomineeId: nomId,
                    nominees: cat.nominees.map((nom) => {
                      if (nom.id === nomId) return { ...nom, votes: nom.votes + 1 };
                      if (nom.id === cat.votedNomineeId) return { ...nom, votes: nom.votes - 1 };
                      return nom;
                    }),
                  };
                  saveDocToFirestore(
                    COLLECTIONS.AWARDS,
                    catId,
                    updatedCat as unknown as Record<string, unknown>,
                  ).catch(() => {});
                  return updatedCat;
                }),
              );
            }}
            onReportProfile={(aId, aName) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setReportTarget({ type: 'profile', id: aId, title: `Perfil de ${aName}` });
            }}
            onReportNovel={(nId, nTitle) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setReportTarget({ type: 'chapter', id: nId, title: nTitle });
            }}
            onApplyFounder={(pitch, sampleTitle) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              pushCreatorAlert({
                type: 'founder_app',
                title: 'Nueva postulación a Fundador/a',
                detail: `${user.name} se postuló con "${sampleTitle}": ${pitch.slice(0, 100)}`,
              });
            }}
            onGoToWrite={() => setActiveNav('escribir')}
          />
        )}

        {activeNav !== 'inicio' && !isAuthenticated && (
          <section className="max-w-xl mx-auto my-10 rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-7 sm:p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl border border-[#D4AF37]/50 bg-[#5C1624] flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">
              Acceso Exclusivo · Verificación +18 y Derechos de Autor
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F5EFE6]">
              Iniciá sesión o creá tu cuenta gratis
            </h2>
            <p className="text-xs leading-relaxed text-[#C9BFAF]">
              Para acceder a Mi Biblioteca privada, entrar al Club de Fans, ir a Escribir, participar en Salas En Vivo o leer capítulos completos debés verificar ser mayor de 18 años y aceptar las Leyes y Derechos de Autor de Noctabooks.
            </p>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
            >
              Iniciá sesión o creá tu cuenta gratis para continuar
            </button>
          </section>
        )}

        {activeNav === 'biblioteca' && isAuthenticated && (
          <LibraryView
            entries={library}
            novels={novels}
            readingLists={readingLists}
            savedCards={savedQuoteCards}
            readingStreak={readingStreak}
            readingGoal={user.readingGoal}
            currentUserName={user.name}
            onUpdateReadingGoal={handleUpdateReadingGoal}
            onAddEntry={(entry) => setLibrary((prev) => [entry, ...prev])}
            onUpdateEntry={(updated) =>
              setLibrary((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
            }
            onDeleteEntry={(id) =>
              setLibrary((prev) => prev.filter((e) => e.id !== id))
            }
            onOpenEntryInReader={handleOpenLibraryEntryInReader}
            onCreateReadingList={handleCreateReadingList}
            onDeleteReadingList={(listId) => {
              setReadingLists((prev) => prev.filter((l) => l.id !== listId));
              deleteDocFromFirestore(COLLECTIONS.READING_LISTS, listId).catch(() => {});
            }}
            onToggleListPublic={(listId) =>
              setReadingLists((prev) =>
                prev.map((l) => {
                  if (l.id !== listId) return l;
                  const nextPublic = !l.isPublic;
                  updateDocInFirestore(COLLECTIONS.READING_LISTS, listId, {
                    isPublic: nextPublic,
                  }).catch(() => {});
                  return { ...l, isPublic: nextPublic };
                }),
              )
            }
            onOpenSharedList={(list) => setSharedListTarget(list)}
            onToggleLikeReadingList={handleToggleLikeReadingList}
            onSaveQuoteCard={(card) => {
              setSavedQuoteCards((prev) => {
                const exists = prev.some((c) => c.id === card.id);
                return exists ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev];
              });
            }}
            onDuplicateQuoteCard={(card) => {
              const duplicated: SavedQuoteCard = {
                ...card,
                id: `qcard_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };
              setSavedQuoteCards((prev) => [duplicated, ...prev]);
            }}
            onDeleteQuoteCard={(cardId) => {
              setSavedQuoteCards((prev) => prev.filter((c) => c.id !== cardId));
            }}
          />
        )}

        {activeNav === 'clubfans' && isAuthenticated && (
          <FanClubView
            posts={fanClubPosts}
            novels={novels}
            liveRooms={liveRooms}
            userName={user.name}
            onAddPost={handleAddFanClubPost}
            onVotePoll={handleVoteFanClubPoll}
            onToggleLikePost={handleToggleLikeFanClubPost}
            onReplyPost={handleReplyFanClubPost}
            onToggleProposalReminder={handleToggleProposalReminder}
            onProposeLive={handleProposeLive}
            onOpenLive={() => setActiveNav('envivo')}
            onOpenReader={(nId, chIdx) => handleOpenReader(nId, chIdx)}
            onReportComment={handleReportComment}
            onAccountSuspended={handleAccountSuspended}
          />
        )}

        {activeNav === 'escribir' && isAuthenticated && (
          <WriteView
            project={writingProject}
            authorId={user.id}
            authorName={user.name}
            authorEmail={user.email}
            novels={novels}
            chapterReactions={chapterReactions}
            canAccessCreatorPanel={canAccessCreatorPanel}
            onOpenReader={(nId, chIdx) => handleOpenReader(nId, chIdx)}
            onUpdateProject={handleUpdateWritingProject}
            onUpdateNovelCover={handleUpdateNovelCover}
            onUpdateNovelSynopsis={handleUpdateNovelSynopsis}
            onSyncCharactersAndRelations={handleSyncProjectCharacters}
            onOpenCharacterStudio={(nId) => setStudioNovelId(nId)}
            onReorderChapters={handleReorderChapters}
            onSendIdeaToNovel={handleSendIdeaToNovel}
            onPublishChapter={handlePublishChapter}
            onUnpublishChapter={handleUnpublishChapter}
            onDeleteChapter={handleDeleteChapter}
            scheduledReleases={schedule}
            onPublishScheduledNow={handlePublishScheduledNow}
            onScheduleRelease={(rel) => {
              setSchedule((prev) => {
                const existingIdx = prev.findIndex(
                  (item) =>
                    item.id === rel.id ||
                    (String(item.status || '').trim().toLowerCase() === 'programado' &&
                      ((rel.chapterId && item.chapterId === rel.chapterId) ||
                        (item.novelTitle.trim().toLowerCase() ===
                          rel.novelTitle.trim().toLowerCase() &&
                          item.chapterTitle.trim().toLowerCase() ===
                            rel.chapterTitle.trim().toLowerCase()))),
                );
                const nextRel: ScheduledRelease =
                  existingIdx >= 0 ? { ...rel, id: prev[existingIdx].id } : rel;
                const nextList =
                  existingIdx >= 0
                    ? prev.map((item, idx) => (idx === existingIdx ? nextRel : item))
                    : [nextRel, ...prev];
                saveSchedulesCacheToStorage(nextList);
                saveDocToFirestore(
                  COLLECTIONS.SCHEDULES,
                  nextRel.id,
                  nextRel as unknown as Record<string, unknown>,
                ).catch(() => {});
                return nextList;
              });
              const formattedWhen = formatScheduledDateTimeEs(
                rel.scheduledFor,
                rel.scheduledAtIso,
              );
              pushNotification({
                type: 'chapter',
                title: 'Estreno programado',
                detail: `${rel.chapterTitle} se estrenará el ${formattedWhen}.`,
              });
            }}
            onSaveQuoteCard={(card) => {
              setSavedQuoteCards((prev) => {
                const exists = prev.some((c) => c.id === card.id);
                return exists ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev];
              });
            }}
            onAccountSuspended={handleAccountSuspended}
          />
        )}

        {activeNav === 'envivo' && isAuthenticated && (
          <LiveView
            rooms={liveRooms}
            novels={novels}
            initialMessages={INITIAL_LIVE_MESSAGES}
            userName={user.name}
            userEmail={user.email}
            userIsFounder={user.isFounder}
            isCreator={canAccessCreatorPanel}
            fanClubLiveProposals={fanClubLiveProposals}
            onCreateRoom={(room) => {
              setLiveRooms((prev) => [room, ...prev]);
              saveDocToFirestore(
                COLLECTIONS.LIVE_ROOMS,
                room.id,
                room as unknown as Record<string, unknown>,
              ).catch(() => {});
            }}
            onEndRoom={(roomId) => {
              setLiveRooms((prev) => prev.filter((r) => r.id !== roomId));
              updateDocInFirestore(COLLECTIONS.LIVE_ROOMS, roomId, {
                status: 'Finalizada',
              }).catch(() => {});
            }}
            onProposeLive={handleProposeLive}
            onToggleProposalReminder={handleToggleProposalReminder}
            onOpenFanClub={() => setActiveNav('clubfans')}
            onReportRoom={(room) => {
              if (!isAuthenticated) {
                setShowAuthModal(true);
                return;
              }
              setReportTarget({
                type: 'comment',
                id: room.id,
                title: `Sala En Vivo "${room.title}" (${room.hostName})`,
              });
            }}
            onReportComment={handleReportComment}
            onAccountSuspended={handleAccountSuspended}
          />
        )}

        {activeNav === 'perfil' && isAuthenticated && (
          <ProfileView
            user={user}
            canAccessCreatorPanel={canAccessCreatorPanel}
            publishedNovels={novels}
            chapterReactions={chapterReactions}
            schedule={schedule}
            onPublishScheduledNow={handlePublishScheduledNow}
            fanClubPosts={fanClubPosts}
            readingStreak={readingStreak}
            library={library}
            appTheme={appTheme}
            onChangeAppTheme={handleChangeAppTheme}
            onResetReadingStats={handleResetReadingStats}
            onUpdateUser={(updated) => {
              setUser(updated);
              if (updated.themePreference) {
                const normalized = normalizeAppTheme(updated.themePreference);
                if (normalized !== appTheme) {
                  setAppTheme(normalized);
                  saveAppTheme(normalized);
                }
              }
              if (updated.email) {
                saveDocToFirestore(
                  COLLECTIONS.USERS,
                  emailToDocId(updated.email),
                  updated as unknown as Record<string, unknown>,
                ).catch(() => {});
              }
              setUsersDirectory((prev) =>
                prev.map((u) =>
                  u.email.toLowerCase() === updated.email.toLowerCase()
                    ? {
                        ...u,
                        bio: updated.bio,
                        themePreference: updated.themePreference,
                        notificationPreferences: updated.notificationPreferences,
                        plusWaitlistJoined: updated.plusWaitlistJoined,
                      }
                    : u,
                ),
              );
            }}
            onOpenReader={(nId, chIdx) => handleOpenReader(nId, chIdx)}
            onOpenCharacterStudio={(nId) => setStudioNovelId(nId)}
            onUpdateNovelCover={handleUpdateNovelCover}
            onUpdateNovelSynopsis={handleUpdateNovelSynopsis}
            onReorderChapters={handleReorderChapters}
            onOpenInWriter={handleLoadNovelIntoWriter}
            onUnpublishChapter={handleUnpublishChapter}
            onDeleteChapter={handleDeleteChapter}
            onAddFanClubPost={handleAddFanClubPost}
            onVoteFanClubPoll={handleVoteFanClubPoll}
            onOpenFanClub={() => setActiveNav('clubfans')}
            onOpenCreatorPanel={() => setShowCreatorPanel(true)}
            onOpenHelpCenter={() => setShowHelpCenter(true)}
            onReportComment={handleReportComment}
            onAccountSuspended={handleAccountSuspended}
            onRedeemFounderCode={handleRedeemFounderCode}
            onLogout={handleLogout}
          />
        )}

        {/* Official Legal & Copyright Footer */}
        <footer className="mt-12 pt-6 pb-4 border-t border-[#3B161E]/80 text-center space-y-1.5">
          <p className="text-[11px] leading-relaxed text-[#A89A8E] max-w-3xl mx-auto">
            © 2026 Noctabooks. Todos los derechos reservados sobre el diseño, marca y estructura de la plataforma. Cada obra publicada pertenece exclusivamente a su autor/a registrado/a.
          </p>
        </footer>
      </main>

      {/* Fixed 6-Section Bottom Navigation Bar */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#5C1624] bg-[#0B090A]/95 backdrop-blur-md"
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between sm:grid sm:grid-cols-6 h-16 px-1 sm:px-2 gap-0.5 sm:gap-1">
          {[
            { id: 'inicio', label: 'Inicio', icon: Compass },
            { id: 'biblioteca', label: 'Mi Biblioteca', icon: BookMarked },
            { id: 'clubfans', label: 'Club de Fans', icon: Sparkles },
            { id: 'escribir', label: 'Escribir', icon: Feather },
            { id: 'envivo', label: 'En Vivo', icon: Radio },
            { id: 'perfil', label: 'Perfil', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveNav(item.id as NavSection)}
                className={`flex-auto sm:flex-initial flex flex-col items-center justify-center h-full px-1 sm:px-1 transition-colors min-w-0 ${
                  active ? 'text-[#D4AF37]' : 'text-[#A89A8E] hover:text-[#F5EFE6]'
                }`}
              >
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${active ? 'stroke-[2.25]' : ''}`} />
                <span className="text-[10px] sm:text-[11px] leading-tight font-medium tracking-[-0.01em] mt-1 text-center whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Drawers */}
      {studioNovel && (
        <CharacterStudioModal
          novel={studioNovel}
          currentReadingChapter={readingProgress[studioNovel.id] ?? 1}
          onClose={() => setStudioNovelId(null)}
          onAddCharacter={handleAddCharacter}
          onAddRelation={handleAddRelation}
          onUpdateCharacterPortraits={handleUpdateCharacterPortraits}
          currentUser={isAuthenticated ? user : undefined}
          isAuthorOrCreator={
            isAuthenticated &&
            user.id !== 'guest' &&
            (user.id === studioNovel.authorId ||
              (Boolean(studioNovel.authorEmail) &&
                user.email.trim().toLowerCase() === studioNovel.authorEmail!.trim().toLowerCase()) ||
              (Boolean(studioNovel.coAuthorEmail) &&
                user.email.trim().toLowerCase() === studioNovel.coAuthorEmail!.trim().toLowerCase()) ||
              Boolean(user.isCreator) ||
              isPrimaryCreator)
          }
        />
      )}

      {reviewsTargetNovel && (
        <BookReviewsModal
          novel={reviewsTargetNovel}
          reviews={reviews}
          readerName={user.name}
          onClose={() => setReviewsTargetNovel(null)}
          onAddReview={handleAddReview}
          onReportComment={handleReportComment}
          onAccountSuspended={handleAccountSuspended}
        />
      )}

      {sharedListTarget && (
        <SharedListModal
          list={sharedListTarget}
          novels={novels}
          onClose={() => setSharedListTarget(null)}
          onOpenReader={(novelId) => handleOpenReader(novelId)}
          onToggleLike={handleToggleLikeReadingList}
        />
      )}

      <NotificationsDrawer
        open={showNotifications}
        notifications={notifications}
        userEmail={isAuthenticated ? user.email : undefined}
        isCreator={isPrimaryCreator}
        gmailConnected={true}
        gmailEmail={gmailSession.email || creatorEmail}
        onOpenCreatorGmailSettings={() => {
          setShowNotifications(false);
          setCreatorPanelInitialTab('avisos');
          setShowCreatorPanel(true);
        }}
        onClose={() => setShowNotifications(false)}
        onMarkAllRead={() => {
          if (!activeUserEmailKey) return;
          setUserNotificationsMap((prev) => {
            const nextList = (prev[activeUserEmailKey] ?? []).map((n) => ({
              ...n,
              read: true,
            }));
            saveUserNotifications(activeUserEmailKey, nextList).catch(() => {});
            return {
              ...prev,
              [activeUserEmailKey]: nextList,
            };
          });
        }}
        onMarkNotificationRead={(id) => {
          if (!activeUserEmailKey) return;
          setUserNotificationsMap((prev) => {
            const nextList = (prev[activeUserEmailKey] ?? []).map((n) =>
              n.id === id ? { ...n, read: true } : n,
            );
            saveUserNotifications(activeUserEmailKey, nextList).catch(() => {});
            return {
              ...prev,
              [activeUserEmailKey]: nextList,
            };
          });
        }}
        onDeleteNotification={(id) => {
          if (!activeUserEmailKey) return;
          setUserNotificationsMap((prev) => {
            const nextList = (prev[activeUserEmailKey] ?? []).filter((n) => n.id !== id);
            saveUserNotifications(activeUserEmailKey, nextList).catch(() => {});
            return {
              ...prev,
              [activeUserEmailKey]: nextList,
            };
          });
        }}
        onClearCategory={(typesToClear) => {
          if (!activeUserEmailKey) return;
          const typeSet = new Set(typesToClear);
          setUserNotificationsMap((prev) => {
            const nextList = (prev[activeUserEmailKey] ?? []).filter(
              (n) => !typeSet.has(n.type),
            );
            saveUserNotifications(activeUserEmailKey, nextList).catch(() => {});
            return {
              ...prev,
              [activeUserEmailKey]: nextList,
            };
          });
        }}
        onClearAll={() => {
          if (!activeUserEmailKey) return;
          setUserNotificationsMap((prev) => {
            saveUserNotifications(activeUserEmailKey, []).catch(() => {});
            return {
              ...prev,
              [activeUserEmailKey]: [],
            };
          });
        }}
      />

      {reportTarget && isAuthenticated && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetTitle={reportTarget.title}
          reporterEmail={user.email}
          onClose={() => setReportTarget(null)}
          onSubmitted={(title, reason) =>
            handleReportSubmitted(reportTarget.type, reportTarget.id, title, reason)
          }
        />
      )}

      <HelpCenterModal
        open={showHelpCenter}
        user={user}
        isAuthenticated={isAuthenticated}
        platformConfig={platformConfig}
        userMessages={helpMessages.filter(
          (m) =>
            isAuthenticated &&
            (m.senderEmail || '').toLowerCase() === user.email.trim().toLowerCase(),
        )}
        onClose={() => setShowHelpCenter(false)}
        onRequireAuth={() => {
          setShowHelpCenter(false);
          setShowAuthModal(true);
        }}
        onSendHelpMessage={handleSendHelpMessage}
      />

      {showCreatorPanel && canAccessCreatorPanel && (
        <CreatorPanelModal
          creatorEmail={creatorEmail}
          isPrimaryCreator={isPrimaryCreator}
          usersDirectory={usersDirectory}
          novels={novels}
          chapterReactions={chapterReactions}
          reports={reports}
          founderCodes={founderCodes}
          creatorNotifications={creatorNotifications}
          helpMessages={helpMessages}
          platformConfig={platformConfig}
          initialTab={creatorPanelInitialTab}
          gmailSession={gmailSession}
          gmailBusy={gmailBusy}
          gmailStatusMsg={gmailStatusMsg}
          onConnectCreatorGmail={handleConnectCreatorGmail}
          onDisconnectCreatorGmail={handleDisconnectCreatorGmail}
          onSendPendingNotificationsToGmail={handleSendPendingNotificationsToGmail}
          onSendTestNotificationToGmail={handleSendTestNotificationToGmail}
          onClose={() => setShowCreatorPanel(false)}
          onUpdateCreatorEmail={(email) => handleConfigureCreatorAccess(email)}
          onToggleUserPlus={(userId) => {
            if (!isPrimaryCreator) return;
            const target = usersDirectory.find((u) => u.id === userId);
            if (!target) return;
            const nextPlus = !target.hasPlus;
            setUsersDirectory((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, hasPlus: nextPlus } : u)),
            );
            updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(target.email), {
              hasPlus: nextPlus,
            }).catch(() => {});
            if (target.email.toLowerCase() === user.email.toLowerCase()) {
              setUser((curr) => ({ ...curr, hasPlus: nextPlus }));
            }
          }}
          onToggleUserFounder={(userId) => {
            if (!isPrimaryCreator) return;
            const target = usersDirectory.find((u) => u.id === userId);
            if (!target) return;
            const nextFounder = !target.isFounder;
            setUsersDirectory((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, isFounder: nextFounder } : u)),
            );
            updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(target.email), {
              isFounder: nextFounder,
            }).catch(() => {});
            if (target.email.toLowerCase() === user.email.toLowerCase()) {
              setUser((curr) => ({ ...curr, isFounder: nextFounder }));
            }
            if (nextFounder) {
              setFounders((fPrev) => {
                if (fPrev.some((f) => f.name.toLowerCase() === target.name.toLowerCase())) {
                  return fPrev;
                }
                const newFounder: FounderAuthor = {
                  id: `auth_${target.id}`,
                  name: target.name,
                  specialty: 'Escritor/a Fundador/a',
                  bio: target.bio,
                  followers: 0,
                  novelsCount: novels.filter((n) => n.authorName === target.name).length,
                  isFollowing: false,
                };
                saveDocToFirestore(
                  COLLECTIONS.FOUNDERS,
                  newFounder.id,
                  newFounder as unknown as Record<string, unknown>,
                ).catch(() => {});
                return [newFounder, ...fPrev];
              });
            }
          }}
          onToggleUserDelegation={handleToggleUserDelegation}
          onToggleUserSuspend={(userId) => {
            const target = usersDirectory.find((u) => u.id === userId);
            if (!target) return;
            const nextSuspended = !target.suspended;
            setUsersDirectory((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, suspended: nextSuspended } : u)),
            );
            updateDocInFirestore(COLLECTIONS.USERS, emailToDocId(target.email), {
              suspended: nextSuspended,
            }).catch(() => {});
          }}
          onToggleNovelFeatured={(novelId) => {
            const targetNovel = novels.find((n) => n.id === novelId);
            if (!targetNovel) return;
            const nextFeatured = !targetNovel.isFeatured;
            touchLocalNovelTimestamp(novelId);
            setNovels((prev) => {
              const next = prev.map((n) =>
                n.id === novelId ? { ...n, isFeatured: nextFeatured } : n,
              );
              saveNovelsCacheToStorage(next);
              return next;
            });
            updateDocInFirestore(COLLECTIONS.NOVELS, novelId, {
              isFeatured: nextFeatured,
            }).catch(() => {});
          }}
          onRestoreCopyrightNovel={handleRestoreCopyrightNovel}
          onDeleteNovel={(novelId) => {
            markNovelDeletedLocally(novelId, true);
            setNovels((prev) => {
              const next = prev.filter((n) => n.id !== novelId);
              saveNovelsCacheToStorage(next);
              return next;
            });
            deleteDocFromFirestore(COLLECTIONS.NOVELS, novelId).catch(() => {});
          }}
          onReportQuickAction={handleReportQuickAction}
          onReplyHelpMessage={handleReplyHelpMessage}
          onGenerateFounderCode={handleGenerateFounderCode}
          onUpdatePlatformConfig={handleUpdatePlatformConfig}
          onClearTestData={handleClearTestData}
          onSendGlobalPush={handleSendGlobalPush}
          onRescanAllAccounts={handleRescanAllAccounts}
          onRestoreAccountByEmail={handleRestoreAccountByEmail}
        />
      )}

      {(showAuthModal || suspendedInfo) && (
        <AuthGateModal
          suspendedInfo={suspendedInfo}
          platformConfig={platformConfig}
          creatorEmail={creatorEmail}
          usersDirectory={usersDirectory}
          domainRecords={[novels, schedule, liveRooms, reviews, fanClubPosts, helpMessages, founderCodes, reports]}
          canDismiss={!suspendedInfo}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={(newUser, referralCodeUsed) => {
            const cleanNewEmail = newUser.email.trim().toLowerCase();
            const canonicalizeEmail = (em: string) => {
              const [local, domain] = em.trim().toLowerCase().split('@');
              if (!domain) return em.trim().toLowerCase();
              return `${local.split('+')[0]}@${domain}`;
            };
            const canonicalNewEmail = canonicalizeEmail(cleanNewEmail);
            const isMatchingCreator = isCreatorEmailMatch(cleanNewEmail, creatorEmail);
            const existingAccount = findUserByEmailInList(usersDirectory, cleanNewEmail);
            const idCollides =
              !existingAccount && usersDirectory.some((u) => u.id === newUser.id);
            const uniqueNewId = idCollides
              ? `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
              : newUser.id;
            const resolvedAccountEmail = existingAccount
              ? normalizeEmail(existingAccount.email) || cleanNewEmail
              : cleanNewEmail;

            const enrichedUser: UserAccount = existingAccount
              ? {
                  ...existingAccount,
                  name: newUser.name.trim() || existingAccount.name,
                  legalFirstName: newUser.legalFirstName?.trim() || existingAccount.legalFirstName,
                  legalLastName: newUser.legalLastName?.trim() || existingAccount.legalLastName,
                  securityQuestion: newUser.securityQuestion || existingAccount.securityQuestion,
                  securityAnswerHash:
                    newUser.securityAnswerHash || existingAccount.securityAnswerHash,
                  recoveryCodeHash: newUser.recoveryCodeHash || existingAccount.recoveryCodeHash,
                  gmailVerified: newUser.gmailVerified ?? existingAccount.gmailVerified,
                  passwordHash: newUser.passwordHash || existingAccount.passwordHash,
                  acceptedCopyrightDeclaration: true,
                  isCreator: isMatchingCreator,
                  isFounder: isMatchingCreator || existingAccount.isFounder,
                  hasPlus: isMatchingCreator || existingAccount.hasPlus,
                  hasAdminDelegation:
                    isMatchingCreator || Boolean(existingAccount.hasAdminDelegation),
                  role: isMatchingCreator
                    ? 'Creador/a de Noctabooks'
                    : existingAccount.role === 'Creador/a de Noctabooks'
                      ? 'Lector/a y Escritor/a'
                      : existingAccount.role,
                }
              : isMatchingCreator
                ? {
                    ...newUser,
                    id: uniqueNewId,
                    email: cleanNewEmail,
                    isCreator: true,
                    isFounder: true,
                    hasPlus: true,
                    hasAdminDelegation: true,
                    role: 'Creador/a de Noctabooks',
                  }
                : {
                    ...newUser,
                    id: uniqueNewId,
                    email: cleanNewEmail,
                    isCreator: false,
                    isFounder: false,
                    hasPlus: false,
                    hasAdminDelegation: false,
                    role: 'Lector/a y Escritor/a',
                  };

            // Process referral reward only for genuinely new distinct emails (anti-cheat)
            const normalizedRef = referralCodeUsed?.trim().toUpperCase();
            let unlockedInviterName: string | null = null;
            let unlockedInviterEmail: string | null = null;
            let inviterProgressMsg: string | null = null;

            const updatedDirWithNew = existingAccount
              ? usersDirectory.map((u) =>
                  normalizeEmail(u.email) === resolvedAccountEmail ? enrichedUser : u,
                )
              : [enrichedUser, ...usersDirectory];

            const finalDirectory =
              !existingAccount && normalizedRef
                ? updatedDirWithNew.map((u) => {
                    if ((u.referralCode || '').toUpperCase() !== normalizedRef) return u;
                    if (canonicalizeEmail(u.email) === canonicalNewEmail) return u;
                    const existingRefs = u.referredEmails ?? [];
                    if (existingRefs.some((em) => canonicalizeEmail(em) === canonicalNewEmail)) {
                      return u;
                    }
                    const nextRefs = [...existingRefs, cleanNewEmail];
                    const unlockedNow = nextRefs.length >= 3 && !u.hasPlus;
                    if (unlockedNow) {
                      unlockedInviterName = u.name;
                      unlockedInviterEmail = u.email;
                    } else {
                      inviterProgressMsg = `${u.name} sumó 1 persona invitada con su código (${Math.min(3, nextRefs.length)}/3).`;
                    }
                    return {
                      ...u,
                      referredEmails: nextRefs,
                      hasPlus: u.hasPlus || nextRefs.length >= 3,
                    };
                  })
                : updatedDirWithNew;

            const normalizedFinalDirectory = mergeUsersDirectoryLists(
              finalDirectory,
              [enrichedUser],
              creatorEmail,
            );
            const protectedCurrentUser =
              findUserByEmailInList(normalizedFinalDirectory, resolvedAccountEmail) ??
              enrichedUser;

            try {
              window.localStorage.setItem(SESSION_EMAIL_KEY, resolvedAccountEmail);
            } catch {
              // ignore
            }
            setFirestoreErrorSessionEmail(resolvedAccountEmail);
            setSessionEmail(resolvedAccountEmail);
            setUsersDirectory(normalizedFinalDirectory);
            saveUsersDirectoryToStorage(normalizedFinalDirectory);
            setUser(protectedCurrentUser);
            writeCachedSessionUser(protectedCurrentUser);
            setIsAuthenticated(true);
            setShowAuthModal(false);

            saveUserAccountToFirestore(protectedCurrentUser).catch(() => {});
            syncUsersToServer(normalizedFinalDirectory).catch(() => {});

            if (!existingAccount && normalizedRef) {
              finalDirectory.forEach((u) => {
                if (
                  u.email.toLowerCase() !== cleanNewEmail &&
                  (u.referralCode || '').toUpperCase() === normalizedRef
                ) {
                  saveUserAccountToFirestore(u).catch(() => {});
                }
              });
            }

            const hasExistingBellItems = (userNotificationsMap[cleanNewEmail] ?? []).length > 0;
            if (!existingAccount || !hasExistingBellItems) {
              enqueueNotificationForEmail(cleanNewEmail, {
                type: 'new_user',
                title: 'Cuenta +18 verificada en Noctabooks',
                detail: `¡Te damos la bienvenida, ${enrichedUser.name}! Verificaste tu mayoría de edad (+18) y aceptaste las Leyes y Derechos de Autor.`,
              });
            }

            if (!existingAccount) {
              pushCreatorAlert(
                {
                  type: 'new_user',
                  title: 'Nuevo usuario/a registrado/a (+18)',
                  detail: `${enrichedUser.name} creó una cuenta nueva y aceptó las Leyes y Derechos de Autor de Noctabooks.${inviterProgressMsg ? ` ${inviterProgressMsg}` : ''}`,
                },
                { senderName: enrichedUser.name, replyToEmail: cleanNewEmail },
              );
            }

            if (unlockedInviterName && unlockedInviterEmail) {
              const unlockTitle = '¡Felicitaciones! Noctabooks Plus desbloqueado gratis';
              const unlockDetail = `¡Felicitaciones, ${unlockedInviterName}! Alcanzaste 3 amigos o amigas invitados con tu código y activaste Noctabooks Plus GRATIS con tu insignia dorada.`;
              enqueueNotificationForEmail(unlockedInviterEmail, {
                type: 'follower',
                title: unlockTitle,
                detail: unlockDetail,
              });
              dispatchWebPushAlert({
                title: unlockTitle,
                body: unlockDetail,
                targetAudience: 'user',
                targetEmail: unlockedInviterEmail,
                type: 'follower',
                critical: true,
              });
            }
          }}
        />
      )}

      {activeVisualAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-[80] w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#D4AF37]/60 bg-[#170B10]/95 p-4 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-[#5C1624] text-[#D4AF37]">
              <Volume2 className="w-4 h-4" />
            </div>
            <div
              className="min-w-0 flex-1 cursor-pointer"
              onClick={() => {
                setActiveVisualAlert(null);
                setShowNotifications(true);
              }}
            >
              <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                Alerta Noctabooks
              </p>
              <p className="text-xs font-semibold text-[#F5EFE6] mt-0.5 truncate">
                {activeVisualAlert.title}
              </p>
              <p className="text-[11px] text-[#E3D8CA] mt-1 line-clamp-2 leading-relaxed">
                {activeVisualAlert.detail}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveVisualAlert(null)}
              className="p-1 text-[#A89A8E] hover:text-[#F5EFE6]"
              aria-label="Cerrar alerta visual"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
