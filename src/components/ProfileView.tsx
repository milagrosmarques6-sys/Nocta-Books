import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Crown,
  EyeOff,
  FileText,
  Flag,
  Flame,
  Gift,
  GitFork,
  History,
  ImagePlus,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Play,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { generateReferralCode } from '../data/seedData';
import type {
  ChapterReactionsMap,
  FanClubPost,
  LibraryEntry,
  NotificationPreferences,
  Novel,
  NovelCategory,
  ReadingStateRecord,
  ReadingStreakState,
  ScheduledRelease,
  UserAccount,
} from '../types';
import { resolveSafeCoverUrl } from '../utils/fallbackImages';
import {
  fetchRecentReadingStates,
  subscribeToUserReadingStates,
} from '../utils/firestoreSync';
import {
  fetchSubscribedPushDevices,
  removeSubscribedPushDevice,
  subscribeToWebPush,
  type PushDeviceInfo,
  type PushSubscribeReason,
} from '../utils/pushNotifications';
import {
  COMMENT_MODERATION_REMINDER,
  moderateCommentText,
} from '../utils/commentModeration';
import { AnnualReadingSummary } from './AnnualReadingSummary';
import { ChapterStatsPanel } from './ChapterStatsPanel';
import { CoverEditorModal } from './CoverEditorModal';
import { PushPermissionHelpCard } from './PushPermissionHelpCard';
import { ThemeAccessibilitySelector } from './ThemeAccessibilitySelector';
import { computeNovelStatsSummary } from '../utils/chapterStats';
import { type AppThemeId, normalizeAppTheme } from '../utils/appTheme';
import {
  evaluateAchievements,
  type AchievementCategory,
  type AchievementIconKey,
} from '../utils/achievements';
import { formatScheduledDateTimeEs } from '../utils/scheduledPublishing';

interface ProfileViewProps {
  user: UserAccount;
  canAccessCreatorPanel: boolean;
  readingStreak: ReadingStreakState;
  library: LibraryEntry[];
  publishedNovels: Novel[];
  chapterReactions?: ChapterReactionsMap;
  schedule: ScheduledRelease[];
  onPublishScheduledNow?: (scheduleId: string) => void;
  fanClubPosts: FanClubPost[];
  onUpdateUser: (updated: UserAccount) => void;
  onOpenReader: (novelId: string, chapterIndex?: number) => void;
  onOpenCharacterStudio: (novelId: string) => void;
  onUpdateNovelCover?: (params: {
    novelId?: string;
    novelTitle?: string;
    coverUrl: string;
    title?: string;
    authorName?: string;
  }) => void;
  onUpdateNovelSynopsis?: (params: {
    novelId?: string;
    novelTitle?: string;
    synopsis: string;
    category?: Exclude<NovelCategory, 'Todas'>;
  }) => void;
  onReorderChapters?: (params: {
    novelId?: string;
    novelTitle?: string;
    orderedChapters: Array<{ id: string; title: string; prevTitle?: string }>;
  }) => void;
  onOpenInWriter?: (novel: Novel) => void;
  onUnpublishChapter?: (params: {
    novelId?: string;
    novelTitle?: string;
    chapterId: string;
    chapterTitle?: string;
  }) => void;
  onDeleteChapter?: (params: {
    novelId?: string;
    novelTitle?: string;
    chapterId: string;
    chapterTitle?: string;
  }) => void;
  onAddFanClubPost: (post: FanClubPost) => void;
  onVoteFanClubPoll: (postId: string, optionId: string) => void;
  onOpenCreatorPanel: () => void;
  onOpenHelpCenter?: () => void;
  onReportComment?: (postId: string, authorName: string, excerpt: string) => void;
  onAccountSuspended?: (law: string, reason: string) => void;
  onRedeemFounderCode: (code: string) => { ok: boolean; message: string };
  onLogout: () => void;
  onOpenFanClub?: () => void;
  onResetReadingStats?: () => void;
  appTheme?: AppThemeId;
  onChangeAppTheme?: (theme: AppThemeId) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  canAccessCreatorPanel,
  readingStreak,
  library,
  publishedNovels,
  chapterReactions = {},
  schedule,
  onPublishScheduledNow,
  fanClubPosts,
  onUpdateUser,
  onOpenReader,
  onOpenCharacterStudio,
  onUpdateNovelCover,
  onUpdateNovelSynopsis,
  onReorderChapters,
  onOpenInWriter,
  onUnpublishChapter,
  onDeleteChapter,
  onAddFanClubPost,
  onVoteFanClubPoll,
  onOpenCreatorPanel,
  onOpenHelpCenter,
  onReportComment,
  onAccountSuspended,
  onRedeemFounderCode,
  onLogout,
  onOpenFanClub,
  onResetReadingStats,
  appTheme,
  onChangeAppTheme,
}) => {
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(user.bio);
  const [confirmingStatsReset, setConfirmingStatsReset] = useState(false);
  const [statsResetMsg, setStatsResetMsg] = useState<string | null>(null);
  const [expandedNovelId, setExpandedNovelId] = useState<string | null>(null);
  const [novelEditingCover, setNovelEditingCover] = useState<Novel | null>(null);
  const [novelEditingSynopsis, setNovelEditingSynopsis] = useState<Novel | null>(null);
  const [synopsisDraft, setSynopsisDraft] = useState('');
  const [synopsisCategoryDraft, setSynopsisCategoryDraft] = useState<Exclude<NovelCategory, 'Todas'>>('Dark Romance');
  const [statsNovel, setStatsNovel] = useState<Novel | null>(null);
  const [chapterManageFeedback, setChapterManageFeedback] = useState<string | null>(null);
  const [profileChapterPendingDelete, setProfileChapterPendingDelete] = useState<{
    novelId: string;
    novelTitle: string;
    chapterId: string;
    chapterTitle: string;
  } | null>(null);

  useEffect(() => {
    setBioDraft(user.bio);
  }, [user.bio]);
  const [founderCodeInput, setFounderCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostBody, setNewPostBody] = useState('');
  const [newPostType, setNewPostType] = useState<FanClubPost['type']>('debate');
  const [fanClubModError, setFanClubModError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [notifSavedHint, setNotifSavedHint] = useState(false);
  const [pushDevices, setPushDevices] = useState<PushDeviceInfo[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [devicesStatusMsg, setDevicesStatusMsg] = useState<string | null>(null);
  const [devicesIssueReason, setDevicesIssueReason] = useState<PushSubscribeReason | null>(null);
  const [removingDeviceId, setRemovingDeviceId] = useState<string | null>(null);
  const [subscribingDevice, setSubscribingDevice] = useState(false);
  const [recentHistory, setRecentHistory] = useState<ReadingStateRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  // Acordeones colapsables para mantener el perfil limpio y ordenado
  const [openSummary, setOpenSummary] = useState(false);
  const [openReferralsPlus, setOpenReferralsPlus] = useState(false);
  const [openFanClub, setOpenFanClub] = useState(false);
  const [openSchedule, setOpenSchedule] = useState(false);
  const [openFounderCode, setOpenFounderCode] = useState(false);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [achievementFilter, setAchievementFilter] = useState<
    'all' | AchievementCategory | 'unlocked'
  >('all');

  useEffect(() => {
    const handleOpenReferrals = () => {
      setOpenReferralsPlus(true);
    };
    window.addEventListener('noctabooks:open-referrals', handleOpenReferrals);
    if (window.location.hash === '#referidos-plus') {
      setOpenReferralsPlus(true);
    }
    return () => {
      window.removeEventListener('noctabooks:open-referrals', handleOpenReferrals);
    };
  }, []);

  const loadRecentHistory = async () => {
    if (!user.email) {
      setRecentHistory([]);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await fetchRecentReadingStates(user.email, 10);
      setRecentHistory(items);
    } catch {
      setHistoryError('No se pudo consultar tu historial reciente en Firestore.');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!user.email) {
      setRecentHistory([]);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(null);
    const unsub = subscribeToUserReadingStates(
      user.email,
      (items) => {
        setRecentHistory(items.slice(0, 10));
        setHistoryLoading(false);
      },
      () => {
        setHistoryError('No se pudo leer la colección de estados de lectura en Firestore.');
        setHistoryLoading(false);
      },
    );
    return () => unsub();
  }, [user.email]);

  const loadPushDevices = async () => {
    if (!user.email) return;
    setDevicesLoading(true);
    setDevicesError(null);
    const res = await fetchSubscribedPushDevices(user.email);
    if (res.ok) {
      setPushDevices(res.devices);
    } else {
      setDevicesError(res.error || 'No se pudieron consultar tus dispositivos.');
    }
    setDevicesLoading(false);
  };

  useEffect(() => {
    loadPushDevices();
  }, [user.email]);

  const handleSubscribeCurrentDevice = async () => {
    setSubscribingDevice(true);
    setDevicesError(null);
    setDevicesStatusMsg(null);
    setDevicesIssueReason(null);
    const res = await subscribeToWebPush(user.email);
    setSubscribingDevice(false);
    if (res.ok && res.subscribed) {
      setDevicesIssueReason(null);
      setDevicesStatusMsg(res.message);
      await loadPushDevices();
    } else {
      setDevicesIssueReason(res.reason || 'blocked_browser');
      setDevicesError(res.message);
    }
  };

  const handleRemoveDevice = async (device: PushDeviceInfo) => {
    setRemovingDeviceId(device.deviceId);
    setDevicesError(null);
    setDevicesStatusMsg(null);
    const res = await removeSubscribedPushDevice(user.email, device.deviceId, device.isCurrent);
    setRemovingDeviceId(null);
    if (res.ok) {
      setPushDevices((prev) => prev.filter((d) => d.deviceId !== device.deviceId));
      setDevicesStatusMsg(`Dispositivo "${device.deviceLabel}" eliminado de tus suscripciones push.`);
    } else {
      setDevicesError(res.error || 'No se pudo eliminar el dispositivo.');
    }
  };

  const notificationPrefs: NotificationPreferences = {
    newChapters: user.notificationPreferences?.newChapters ?? true,
    commentsOnOwnWorks: user.notificationPreferences?.commentsOnOwnWorks ?? true,
    systemAlerts: user.notificationPreferences?.systemAlerts ?? true,
  };

  const handleToggleNotificationPref = (key: keyof NotificationPreferences) => {
    const nextPrefs: NotificationPreferences = {
      ...notificationPrefs,
      [key]: !notificationPrefs[key],
    };
    onUpdateUser({
      ...user,
      notificationPreferences: nextPrefs,
    });
    setNotifSavedHint(true);
    setTimeout(() => setNotifSavedHint(false), 1800);
  };

  const myNovels = publishedNovels;
  const userReferralCode = user.referralCode || generateReferralCode(user.name);
  const referredEmails = Array.from(new Set(user.referredEmails ?? []));
  const referredCount = referredEmails.length;
  const referralProgressPct = Math.min(100, Math.round((Math.min(3, referredCount) / 3) * 100));
  const referralLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${encodeURIComponent(userReferralCode)}`
      : `/?ref=${encodeURIComponent(userReferralCode)}`;

  const copyTextSafe = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback
    }
    if (which === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedInviteLink(true);
      setTimeout(() => setCopiedInviteLink(false), 1800);
    }
  };

  const visibleHistory = showAllHistory ? recentHistory.slice(0, 10) : recentHistory.slice(0, 4);

  const evaluatedAchievements = evaluateAchievements(readingStreak);
  const unlockedAchievementsCount = evaluatedAchievements.filter((a) => a.unlocked).length;
  const achievementsCompletionPct = Math.round(
    (unlockedAchievementsCount / Math.max(1, evaluatedAchievements.length)) * 100,
  );
  const filteredAchievements = evaluatedAchievements.filter((item) => {
    if (achievementFilter === 'unlocked') return item.unlocked;
    if (achievementFilter === 'racha' || achievementFilter === 'tiempo') {
      return item.category === achievementFilter;
    }
    return true;
  });

  const renderAchievementIcon = (icon: AchievementIconKey) => {
    switch (icon) {
      case 'moon':
      case 'owl':
        return <Moon className="w-4 h-4" />;
      case 'shield':
        return <Shield className="w-4 h-4" />;
      case 'flame':
        return <Flame className="w-4 h-4" />;
      case 'clock':
        return <Clock className="w-4 h-4" />;
      case 'book':
        return <BookOpen className="w-4 h-4" />;
      case 'compass':
        return <Compass className="w-4 h-4" />;
      case 'crown':
        return <Crown className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Author Header */}
      <section className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
                {user.name}
              </h2>
              {user.isCreator && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#5C1624] px-3 py-1 text-xs font-semibold text-[#D4AF37]">
                  <ShieldCheck className="w-3.5 h-3.5 fill-[#D4AF37]/20" />
                  Creador/a de Noctabooks
                </span>
              )}
              {user.isFounder && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#5C1624] px-2.5 py-1 text-xs font-semibold text-[#D4AF37]">
                  <Crown className="w-3.5 h-3.5 fill-[#D4AF37]/30" />
                  Autor/a Fundador/a
                </span>
              )}
              {user.hasPlus && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37]/15 px-2.5 py-1 text-xs font-semibold text-[#D4AF37]">
                  <Sparkles className="w-3.5 h-3.5 fill-[#D4AF37]/30" />
                  Noctabooks Plus
                </span>
              )}
            </div>
            <p className="text-xs text-[#C9BFAF] font-mono-tabular">
              {user.role} · Privacidad activa (nombre, apellido y Gmail privados · solo se muestra tu apodo)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
            {(canAccessCreatorPanel || user.isCreator) && (
              <button
                onClick={onOpenCreatorPanel}
                className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px] whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Panel de Creador/a</span>
              </button>
            )}
            {onOpenHelpCenter && (
              <button
                type="button"
                onClick={onOpenHelpCenter}
                className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px] whitespace-nowrap"
              >
                <LifeBuoy className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Ayuda y Pedidos</span>
              </button>
            )}
            <button
              onClick={() => {
                if (editingBio) {
                  onUpdateUser({ ...user, bio: bioDraft });
                }
                setEditingBio(!editingBio);
              }}
              className="rounded-lg border border-[#D4AF37]/50 bg-[#0B090A] px-3.5 py-2 text-xs font-medium text-[#D4AF37] hover:bg-[#5C1624] min-h-[40px] whitespace-nowrap"
            >
              {editingBio ? 'Guardar bio' : 'Editar bio'}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2 text-xs font-medium text-[#C9BFAF] hover:border-red-400/50 hover:text-red-300 min-h-[40px] whitespace-nowrap"
              title="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>

        <div className="mt-4">
          {editingBio ? (
            <textarea
              rows={3}
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              className="w-full rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
            />
          ) : (
            <p className="text-sm leading-relaxed text-[#E3D8CA] max-w-3xl">{user.bio}</p>
          )}
        </div>
      </section>

      {/* Racha de Lectura Nocturna e Insignias de Madrugada */}
      <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
            <Moon className="w-5 h-5 text-[#D4AF37]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
              Racha de Lectura Nocturna
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6]">
              {readingStreak.consecutiveNights} noches seguidas leyendo
            </h3>
            <p className="text-xs text-[#C9BFAF] font-mono-tabular">
              {Math.floor(readingStreak.midnightMinutes / 60)} h {readingStreak.midnightMinutes % 60} min de madrugada · {Math.floor(readingStreak.totalReadingMinutes / 60)} h {readingStreak.totalReadingMinutes % 60} min totales
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 ml-auto">
          {readingStreak.unlockedBadges.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {readingStreak.unlockedBadges.map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#0B090A] px-2.5 py-1 font-semibold text-[#D4AF37]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {badge}
                </span>
              ))}
            </div>
          )}

          {onResetReadingStats && (
            <div className="flex flex-wrap items-center gap-1.5">
              {confirmingStatsReset ? (
                <>
                  <span className="text-[11px] text-[#E3D8CA]">¿Poner en 0 min y 0 noches?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetReadingStats();
                      setConfirmingStatsReset(false);
                      setStatsResetMsg('Estadísticas de lectura reiniciadas a 0.');
                      window.setTimeout(() => setStatsResetMsg(null), 3500);
                    }}
                    className="rounded-lg border border-red-500/45 bg-red-950/40 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-900/50 transition-colors"
                  >
                    Sí, reiniciar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingStatsReset(false)}
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] font-medium text-[#C9BFAF] hover:text-[#F5EFE6] transition-colors"
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStatsResetMsg(null);
                    setConfirmingStatsReset(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A]/80 px-2.5 py-1.5 text-[11px] font-medium text-[#9C8D80] hover:border-[#D4AF37]/45 hover:text-[#D4AF37] transition-colors"
                  title="Reiniciar tiempo de lectura y racha nocturna a cero"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Reiniciar estadísticas de lectura</span>
                </button>
              )}
            </div>
          )}
        </div>

        {statsResetMsg && (
          <p className="w-full text-[11px] text-[#D4AF37] font-medium pt-1 border-t border-[#251116]">
            {statsResetMsg}
          </p>
        )}
      </section>

      {/* Logros e Insignias de Lectura */}
      <section
        aria-label="Logros de lectura"
        className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#251116] pb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
              <Trophy className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                Insignias de Lectura
              </p>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Logros
              </h3>
              <p className="text-xs text-[#C9BFAF] mt-0.5 font-mono-tabular">
                {unlockedAchievementsCount} de {evaluatedAchievements.length} desbloqueados ·{' '}
                {achievementsCompletionPct}% completado
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar logros"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[#2B141A] bg-[#0B090A] p-1 self-start lg:self-auto"
          >
            {[
              { id: 'all' as const, label: 'Todos' },
              { id: 'racha' as const, label: 'Racha Nocturna' },
              { id: 'tiempo' as const, label: 'Tiempo de Lectura' },
              { id: 'unlocked' as const, label: `Desbloqueados (${unlockedAchievementsCount})` },
            ].map((tab) => {
              const active = achievementFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAchievementFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    active
                      ? 'bg-[#5C1624] text-[#D4AF37] border border-[#D4AF37]/50'
                      : 'text-[#C9BFAF] hover:text-[#F5EFE6] border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-[#241015] border border-[#3B161E] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8E2438] via-[#D4AF37] to-[#F3D778] transition-all duration-300"
              style={{ width: `${achievementsCompletionPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9C8D80] font-mono-tabular">
            <span>
              Racha actual: {readingStreak.consecutiveNights}{' '}
              {readingStreak.consecutiveNights === 1 ? 'noche' : 'noches'} · Madrugada:{' '}
              {readingStreak.midnightMinutes} min
            </span>
            <span>Tiempo total: {readingStreak.totalReadingMinutes} min</span>
          </div>
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="rounded-xl border border-[#251116] bg-[#0B090A] p-6 text-center space-y-3">
            <Trophy className="w-6 h-6 text-[#D4AF37] mx-auto opacity-75" />
            <p className="text-xs text-[#C9BFAF] max-w-md mx-auto leading-relaxed">
              Todavía no desbloqueaste insignias en esta vista. Abrí cualquier capítulo en el Lector para sumar tiempo real de lectura y noches consecutivas.
            </p>
            <button
              type="button"
              onClick={() => setAchievementFilter('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3.5 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] whitespace-nowrap"
            >
              Ver todos los logros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredAchievements.map((item) => (
              <article
                key={item.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  item.unlocked
                    ? 'border-[#D4AF37]/60 bg-[#0B090A]'
                    : 'border-[#2B141A] bg-[#0B090A]/80'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border shrink-0 ${
                        item.unlocked
                          ? 'border-[#D4AF37]/60 bg-[#5C1624] text-[#D4AF37]'
                          : 'border-[#3B161E] bg-[#140F11] text-[#9C8D80]'
                      }`}
                    >
                      {renderAchievementIcon(item.icon)}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                        item.unlocked ? 'text-[#D4AF37]' : 'text-[#9C8D80]'
                      }`}
                    >
                      {item.unlocked ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Desbloqueada</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Pendiente</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-[11px] text-[#9C8D80]">{item.categoryLabel}</p>
                    <h4
                      className={`font-display text-lg font-semibold leading-snug ${
                        item.unlocked ? 'text-[#F5EFE6]' : 'text-[#C9BFAF]'
                      }`}
                    >
                      {item.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-[#9C8D80]">{item.description}</p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[#251116]">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                    <span className={item.unlocked ? 'text-[#E3D8CA]' : 'text-[#9C8D80]'}>
                      {Math.min(item.current, item.target)} / {item.target} {item.unitLabel}
                    </span>
                    <span className={item.unlocked ? 'text-[#D4AF37] font-semibold' : 'text-[#9C8D80]'}>
                      {item.progressPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#241015] border border-[#3B161E] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        item.unlocked
                          ? 'bg-[#D4AF37]'
                          : 'bg-gradient-to-r from-[#8E2438] to-[#D4AF37]/80'
                      }`}
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                  {!item.unlocked && (
                    <p className="text-[10px] text-[#9C8D80] font-mono-tabular">
                      Faltan {item.remaining} {item.unitLabel}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Historial Reciente (en primer plano, compacto con ver más) */}
      <section
        aria-label="Historial Reciente"
        className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#251116] pb-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
              <History className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                Estados de Lectura
              </p>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Historial Reciente
              </h3>
              <p className="text-xs text-[#C9BFAF] mt-0.5 font-mono-tabular">
                {historyLoading
                  ? 'Consultando tus lecturas...'
                  : `${recentHistory.length} obra(s) reciente(s) con progreso guardado`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {recentHistory.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/50 min-h-[40px] whitespace-nowrap"
              >
                <span>{showAllHistory ? 'Ver menos' : `Ver todas (${Math.min(10, recentHistory.length)})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadRecentHistory}
              disabled={historyLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] disabled:opacity-50 min-h-[40px] whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#D4AF37] ${historyLoading ? 'animate-spin' : ''}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {historyError && <p className="text-xs text-red-300">{historyError}</p>}

        {historyLoading && recentHistory.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="h-24 rounded-xl border border-[#251116] bg-[#0B090A] animate-pulse" />
            <div className="h-24 rounded-xl border border-[#251116] bg-[#0B090A] animate-pulse" />
          </div>
        ) : recentHistory.length === 0 ? (
          <div className="rounded-xl border border-[#251116] bg-[#0B090A] p-6 text-center space-y-2">
            <BookOpen className="w-6 h-6 text-[#D4AF37] mx-auto opacity-80" />
            <p className="text-xs text-[#C9BFAF]">
              Todavía no tenés obras en tu historial reciente. Empezá a leer cualquier novela para guardar tu capítulo y progreso exacto aquí.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {visibleHistory.map((item) => {
              const matchedNovel = publishedNovels.find((n) => n.id === item.novelId);
              const safeCover = resolveSafeCoverUrl(
                matchedNovel?.coverUrl || item.coverUrl,
                item.novelTitle,
                item.authorName,
                matchedNovel?.category,
              );
              const pct = Math.max(0, Math.min(100, Math.round(item.progressPercent)));

              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5 flex gap-3.5 items-center hover:border-[#D4AF37]/50 transition-colors"
                >
                  <img
                    src={safeCover}
                    alt={item.novelTitle}
                    className="w-14 h-20 rounded-lg object-cover border border-[#3B161E] shrink-0 bg-[#140F11]"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-display text-lg font-semibold text-[#F5EFE6] truncate">
                          {item.novelTitle}
                        </h4>
                        <p className="text-[11px] text-[#C9BFAF] truncate">{item.authorName}</p>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#D4AF37] shrink-0">
                        {pct}%
                      </span>
                    </div>

                    <p className="text-[11px] text-[#E3D8CA] truncate">
                      Cap. {item.chapterNumber} de {item.totalChapters} · {item.chapterTitle}
                      {item.paragraphIndex !== undefined
                        ? ` · Párrafo ${item.paragraphIndex + 1}`
                        : ''}
                    </p>

                    <div className="h-1.5 w-full rounded-full bg-[#241015] border border-[#3B161E] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#8E2438] via-[#D4AF37] to-[#F3D778] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#9C8D80] font-mono-tabular">
                        <Clock className="w-3 h-3 text-[#D4AF37]" />
                        {item.lastReadAt}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenReader(item.novelId, item.chapterIndex)}
                        disabled={!matchedNovel}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1 text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-40"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{matchedNovel ? 'Continuar' : 'No disponible'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Novelas publicadas y Estudio */}
      <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
            Novelas Publicadas y Estudio ({myNovels.length})
          </h3>
        </div>
        {chapterManageFeedback && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-200">
            {chapterManageFeedback}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {myNovels.map((novel) => {
            const isOwnNovel =
              novel.authorId === user.id ||
              novel.authorName.trim().toLowerCase() === user.name.trim().toLowerCase() ||
              canAccessCreatorPanel;
            const isExpanded = expandedNovelId === novel.id;

            return (
              <div
                key={novel.id}
                className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveSafeCoverUrl(
                        novel.coverUrl,
                        novel.title,
                        novel.authorName,
                        novel.category,
                      )}
                      alt={novel.title}
                      className="w-11 h-16 rounded-md object-cover border border-[#3B161E] shrink-0 bg-[#140F11]"
                    />
                    <div className="min-w-0">
                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6] truncate">
                        {novel.title}
                      </h4>
                      <p className="text-xs text-[#C9BFAF]">
                        {novel.category} · {novel.chapters.length}{' '}
                        {novel.chapters.length === 1 ? 'capítulo' : 'capítulos'} ·{' '}
                        {novel.characters.length} personajes
                      </p>
                      {novel.synopsis && (
                        <p className="mt-1.5 text-xs text-[#A89A8E] line-clamp-2 whitespace-pre-line">
                          {novel.synopsis}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      onClick={() => onOpenReader(novel.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#0B090A] min-h-[36px]"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Leer</span>
                    </button>
                    {isOwnNovel && onOpenInWriter && (
                      <button
                        type="button"
                        onClick={() => onOpenInWriter(novel)}
                        className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/55 bg-[#140F11] px-3 py-1.5 text-xs font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:bg-[#1E0F14] min-h-[36px]"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Editar en Escribir</span>
                      </button>
                    )}
                    {isOwnNovel && onUpdateNovelSynopsis && (
                      <button
                        type="button"
                        onClick={() => {
                          setNovelEditingSynopsis(novel);
                          setSynopsisDraft((novel.synopsis ?? '').slice(0, 1500));
                          setSynopsisCategoryDraft(novel.category);
                        }}
                        className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/55 bg-[#140F11] px-3 py-1.5 text-xs font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:bg-[#1E0F14] min-h-[36px]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Editar sinopsis</span>
                      </button>
                    )}
                    {isOwnNovel && (
                      <button
                        type="button"
                        onClick={() => setStatsNovel(novel)}
                        className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/55 bg-[#5C1624]/80 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#5C1624] min-h-[36px]"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Estadísticas</span>
                      </button>
                    )}
                    {isOwnNovel && onUpdateNovelCover && (
                      <button
                        type="button"
                        onClick={() => setNovelEditingCover(novel)}
                        className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/55 bg-[#140F11] px-3 py-1.5 text-xs font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:bg-[#1E0F14] min-h-[36px]"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Editar Portada / Subir Foto</span>
                      </button>
                    )}
                    <button
                      onClick={() => onOpenCharacterStudio(novel.id)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#5C1624] px-3 py-1.5 text-xs font-medium text-[#F5EFE6] min-h-[36px]"
                    >
                      <GitFork className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Árbol</span>
                    </button>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedNovelId((prev) => (prev === novel.id ? null : novel.id))
                      }
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px] transition-colors ${
                        isExpanded
                          ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                          : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <span>Capítulos ({novel.chapters.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#9C8D80]" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-[#251116] pt-3 space-y-2">
                    {novel.chapters.map((ch, idx) => (
                      <div
                        key={ch.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#F5EFE6] truncate">
                            Cap. {ch.number} · {ch.title}
                          </p>
                          <p className="text-[11px] text-[#9C8D80] font-mono-tabular">
                            {ch.wordCount} palabras
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isOwnNovel && onReorderChapters && novel.chapters.length > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => {
                                  const nextList = [...novel.chapters];
                                  const [moved] = nextList.splice(idx, 1);
                                  nextList.splice(idx - 1, 0, moved);
                                  onReorderChapters({
                                    novelId: novel.id,
                                    novelTitle: novel.title,
                                    orderedChapters: nextList.map((item, newIdx) => {
                                      const prevNum = novel.chapters.findIndex((x) => x.id === item.id) + 1;
                                      let nextTitle = item.title;
                                      const bare = new RegExp(`^cap[ií]tulo\\s+${prevNum}$`, 'i');
                                      const pref = new RegExp(`^cap[ií]tulo\\s+${prevNum}(\\s*[:\\-·]\\s*)(.+)$`, 'i');
                                      if (bare.test(item.title.trim())) {
                                        nextTitle = `Capítulo ${newIdx + 1}`;
                                      } else {
                                        const m = item.title.trim().match(pref);
                                        if (m) nextTitle = `Capítulo ${newIdx + 1}${m[1]}${m[2]}`;
                                      }
                                      return { id: item.id, title: nextTitle, prevTitle: item.title };
                                    }),
                                  });
                                  const msg = `Se subió "${moved.title}" a la posición ${idx}.`;
                                  setChapterManageFeedback(msg);
                                  window.setTimeout(() => {
                                    setChapterManageFeedback((prev) => (prev === msg ? null : prev));
                                  }, 3500);
                                }}
                                title="Subir orden"
                                aria-label={`Subir orden de ${ch.title}`}
                                className="inline-flex items-center gap-0.5 rounded-md border border-[#3B161E] bg-[#0B090A] px-2 py-1 text-[11px] text-[#FAF3E0] hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-30 disabled:pointer-events-none"
                              >
                                <ArrowUp className="w-3 h-3" />
                                <span>Subir</span>
                              </button>
                              <button
                                type="button"
                                disabled={idx === novel.chapters.length - 1}
                                onClick={() => {
                                  const nextList = [...novel.chapters];
                                  const [moved] = nextList.splice(idx, 1);
                                  nextList.splice(idx + 1, 0, moved);
                                  onReorderChapters({
                                    novelId: novel.id,
                                    novelTitle: novel.title,
                                    orderedChapters: nextList.map((item, newIdx) => {
                                      const prevNum = novel.chapters.findIndex((x) => x.id === item.id) + 1;
                                      let nextTitle = item.title;
                                      const bare = new RegExp(`^cap[ií]tulo\\s+${prevNum}$`, 'i');
                                      const pref = new RegExp(`^cap[ií]tulo\\s+${prevNum}(\\s*[:\\-·]\\s*)(.+)$`, 'i');
                                      if (bare.test(item.title.trim())) {
                                        nextTitle = `Capítulo ${newIdx + 1}`;
                                      } else {
                                        const m = item.title.trim().match(pref);
                                        if (m) nextTitle = `Capítulo ${newIdx + 1}${m[1]}${m[2]}`;
                                      }
                                      return { id: item.id, title: nextTitle, prevTitle: item.title };
                                    }),
                                  });
                                  const msg = `Se bajó "${moved.title}" a la posición ${idx + 2}.`;
                                  setChapterManageFeedback(msg);
                                  window.setTimeout(() => {
                                    setChapterManageFeedback((prev) => (prev === msg ? null : prev));
                                  }, 3500);
                                }}
                                title="Bajar orden"
                                aria-label={`Bajar orden de ${ch.title}`}
                                className="inline-flex items-center gap-0.5 rounded-md border border-[#3B161E] bg-[#0B090A] px-2 py-1 text-[11px] text-[#FAF3E0] hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-30 disabled:pointer-events-none"
                              >
                                <ArrowDown className="w-3 h-3" />
                                <span>Bajar</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReader(novel.id, idx)}
                            className="rounded-md border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] text-[#D4AF37] hover:border-[#D4AF37]"
                          >
                            Leer
                          </button>
                          {isOwnNovel && onUnpublishChapter && (
                            <button
                              type="button"
                              onClick={() => {
                                onUnpublishChapter({
                                  novelId: novel.id,
                                  novelTitle: novel.title,
                                  chapterId: ch.id,
                                  chapterTitle: ch.title,
                                });
                                const msg = `"${ch.title}" pasó a borrador privado y se ocultó del catálogo.`;
                                setChapterManageFeedback(msg);
                                window.setTimeout(() => {
                                  setChapterManageFeedback((prev) =>
                                    prev === msg ? null : prev,
                                  );
                                }, 4000);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]"
                              title="Ocultar del catálogo y pasar a borrador"
                            >
                              <EyeOff className="w-3 h-3 text-[#D4AF37]" />
                              <span>Pasar a borrador</span>
                            </button>
                          )}
                          {isOwnNovel && onDeleteChapter && (
                            <button
                              type="button"
                              onClick={() =>
                                setProfileChapterPendingDelete({
                                  novelId: novel.id,
                                  novelTitle: novel.title,
                                  chapterId: ch.id,
                                  chapterTitle: ch.title,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#6E1B2B] bg-[#2D0D14] px-2.5 py-1 text-[11px] text-red-200 hover:bg-[#5C1624]"
                              title="Eliminar capítulo"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Eliminar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {profileChapterPendingDelete && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#6E1B2B] bg-[#2D0D14] text-red-200 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                    {profileChapterPendingDelete.novelTitle}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] truncate">
                    {profileChapterPendingDelete.chapterTitle}
                  </h3>
                  <p className="text-xs text-[#E3D8CA] leading-relaxed pt-1">
                    ¿Estás segura de que querés eliminar este capítulo? Esta acción no se puede deshacer
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setProfileChapterPendingDelete(null)}
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = profileChapterPendingDelete;
                    setProfileChapterPendingDelete(null);
                    onDeleteChapter?.({
                      novelId: target.novelId,
                      novelTitle: target.novelTitle,
                      chapterId: target.chapterId,
                      chapterTitle: target.chapterTitle,
                    });
                    const msg = `"${target.chapterTitle}" eliminado de tus borradores, Inicio, Lector y Perfil.`;
                    setChapterManageFeedback(msg);
                    window.setTimeout(() => {
                      setChapterManageFeedback((prev) => (prev === msg ? null : prev));
                    }, 4000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-[#701B2D] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#8E2438]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Sí, eliminar</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {novelEditingCover && onUpdateNovelCover && (
          <CoverEditorModal
            initialTitle={novelEditingCover.title}
            initialAuthorName={novelEditingCover.authorName}
            initialCoverUrl={novelEditingCover.coverUrl}
            category={novelEditingCover.category}
            onClose={() => setNovelEditingCover(null)}
            onSaveCover={(coverUrl, meta) => {
              const target = novelEditingCover;
              setNovelEditingCover(null);
              onUpdateNovelCover({
                novelId: target.id,
                novelTitle: target.title,
                coverUrl,
                title: meta.title,
                authorName: meta.authorName,
              });
              const msg = `Portada de "${meta.title || target.title}" actualizada al instante en Inicio, Mi Biblioteca y Perfil.`;
              setChapterManageFeedback(msg);
              window.setTimeout(() => {
                setChapterManageFeedback((prev) => (prev === msg ? null : prev));
              }, 4500);
            }}
          />
        )}

        {novelEditingSynopsis && onUpdateNovelSynopsis && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Editar sinopsis de ${novelEditingSynopsis.title}`}
            className="fixed inset-0 z-[88] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
          >
            <div className="w-full max-w-xl rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-6 shadow-2xl space-y-4 my-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                    Datos de la historia
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                    {novelEditingSynopsis.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setNovelEditingSynopsis(null)}
                  className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6]"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                  Categoría
                </label>
                <select
                  value={synopsisCategoryDraft}
                  onChange={(e) =>
                    setSynopsisCategoryDraft(e.target.value as Exclude<NovelCategory, 'Todas'>)
                  }
                  className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                >
                  {[
                    'Romance',
                    'Dark Romance',
                    'Fantasía',
                    'Thriller',
                    'Misterio',
                    'Paranormal',
                    'Terror',
                    '+18',
                    'Poesía',
                  ].map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#D4AF37]">
                    Sinopsis de la historia
                  </label>
                  <span
                    className={`font-mono-tabular text-xs ${
                      synopsisDraft.length >= 1500
                        ? 'text-red-400'
                        : synopsisDraft.length >= 1350
                          ? 'text-amber-300'
                          : 'text-[#C9BFAF]'
                    }`}
                  >
                    {synopsisDraft.length.toLocaleString('es-AR')} / 1.500 caracteres
                  </span>
                </div>
                <textarea
                  rows={6}
                  maxLength={1500}
                  value={synopsisDraft}
                  onChange={(e) => setSynopsisDraft(e.target.value.slice(0, 1500))}
                  placeholder="Escribí la sinopsis de tu novela..."
                  className="w-full rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 text-sm leading-relaxed text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#251116]">
                <button
                  type="button"
                  onClick={() => setNovelEditingSynopsis(null)}
                  className="rounded-lg border border-[#3B161E] px-4 py-2 text-xs text-[#C9BFAF]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = novelEditingSynopsis;
                    const trimmed = synopsisDraft.slice(0, 1500);
                    setNovelEditingSynopsis(null);
                    onUpdateNovelSynopsis({
                      novelId: target.id,
                      novelTitle: target.title,
                      synopsis: trimmed,
                      category: synopsisCategoryDraft,
                    });
                    const msg = `Sinopsis de "${target.title}" actualizada al instante en Inicio, Mi Biblioteca y Perfil ✓`;
                    setChapterManageFeedback(msg);
                    window.setTimeout(() => {
                      setChapterManageFeedback((prev) => (prev === msg ? null : prev));
                    }, 4500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Guardar sinopsis</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {statsNovel && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Estadísticas de ${statsNovel.title}`}
            className="fixed inset-0 z-[88] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          >
            <div className="w-full max-w-4xl rounded-2xl border border-[#D4AF37]/45 bg-[#0B090A] text-[#F5EFE6] shadow-2xl overflow-hidden my-auto">
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#3B161E] bg-[#140F11]">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D4AF37]">
                  <BarChart3 className="w-4 h-4" />
                  <span>Panel Privado de Estadísticas</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStatsNovel(null)}
                  className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6]"
                  aria-label="Cerrar estadísticas"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto">
                <ChapterStatsPanel
                  novelTitle={statsNovel.title}
                  authorName={statsNovel.authorName}
                  category={statsNovel.category}
                  summary={computeNovelStatsSummary(statsNovel, chapterReactions)}
                  isPublishedNovel
                  onOpenReaderChapter={(chIdx) => {
                    const id = statsNovel.id;
                    setStatsNovel(null);
                    onOpenReader(id, chIdx);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Apariencia y Accesibilidad Visual (Tonalidades globales para descanso visual) */}
      <section
        id="apariencia-accesibilidad"
        className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 sm:p-6"
      >
        <ThemeAccessibilitySelector
          value={appTheme ?? normalizeAppTheme(user.themePreference)}
          onChange={(nextTheme) => {
            if (onChangeAppTheme) {
              onChangeAppTheme(nextTheme);
            } else {
              onUpdateUser({
                ...user,
                themePreference: nextTheme,
              });
            }
          }}
          variant="cards"
          title="Tonalidad y Accesibilidad Visual"
          subtitle="Elegí entre el Noctabooks Original o tonalidades suaves diseñadas para leer y navegar sin fatiga visual."
        />
      </section>

      {/* Bloques secundarios organizados en acordeones limpios */}
      <div className="space-y-3">
        {/* 1. Programa de Referidos y Noctabooks Plus */}
        <section
          id="referidos-plus"
          className="rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#1B0B10] via-[#140F11] to-[#0B090A] overflow-hidden"
        >
          <button
            type="button"
            aria-expanded={openReferralsPlus}
            onClick={() => setOpenReferralsPlus((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#5C1624] shrink-0">
                <Gift className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  Noctabooks Plus y Referidos · {Math.min(3, referredCount)}/3
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Invitar amigas/os para Noctabooks Plus
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-block rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] text-[#D4AF37] font-mono-tabular">
                {user.hasPlus ? 'Plus Activo' : 'Gratis con 3 invitaciones'}
              </span>
              {openReferralsPlus ? (
                <ChevronUp className="w-5 h-5 text-[#D4AF37]" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[#9C8D80]" />
              )}
            </div>
          </button>

          {openReferralsPlus && (
            <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-[#251116] space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                    Invitá a 3 amigos o amigas y ganá Noctabooks Plus Gratis
                  </h4>
                  <p className="text-xs text-[#E3D8CA] mt-1 max-w-2xl leading-relaxed">
                    La lectura sin internet, los árboles genealógicos, los retratos y todas las herramientas de escritura son <strong>100 % GRATIS</strong>. Invitá a 3 personas con tu código y desbloqueá <strong>Noctabooks Plus GRATIS</strong> (Modo Audiolibro con selector de acento, temas visuales opcionales y acceso anticipado).
                  </p>
                </div>

                {user.hasPlus ? (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37] bg-[#5C1624]/60 px-4 py-2 text-xs font-semibold text-[#D4AF37] shrink-0">
                    <Check className="w-4 h-4" />
                    <span>Noctabooks Plus Activo</span>
                  </div>
                ) : (
                  <button
                    onClick={() => onUpdateUser({ ...user, plusWaitlistJoined: true })}
                    className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors shrink-0 ${
                      user.plusWaitlistJoined
                        ? 'border border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                        : 'bg-[#D4AF37] text-[#0B090A] hover:bg-[#E0BE4C]'
                    }`}
                  >
                    {user.plusWaitlistJoined ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    <span>
                      {user.plusWaitlistJoined ? 'En lista de espera' : 'Unirme a la lista de espera'}
                    </span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="h-2.5 w-full rounded-full bg-[#241015] border border-[#3B161E] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#8E2438] via-[#D4AF37] to-[#F3D778] transition-all duration-500"
                    style={{ width: `${referralProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
                  <span>
                    {user.hasPlus
                      ? 'Plus desbloqueado'
                      : `Faltan ${Math.max(0, 3 - referredCount)} persona(s)`}
                  </span>
                  <span className="font-mono-tabular text-[#D4AF37]">
                    {referredCount} cuenta(s) distinta(s) verificada(s) ({Math.min(3, referredCount)}/3)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-[#9C8D80]">Tu código único</p>
                    <p className="font-mono-tabular text-base font-bold text-[#D4AF37] truncate">
                      {userReferralCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyTextSafe(userReferralCode, 'code')}
                    className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] shrink-0"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                  </button>
                </div>

                <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-[#9C8D80]">Enlace directo de invitación</p>
                    <p className="font-mono-tabular text-xs text-[#E3D8CA] truncate">
                      {referralLink}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyTextSafe(referralLink, 'link')}
                    className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] shrink-0"
                  >
                    {copiedInviteLink ? <Check className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Users className="w-3.5 h-3.5 text-[#D4AF37]" />}
                    <span>{copiedInviteLink ? 'Enlace copiado' : 'Copiar link'}</span>
                  </button>
                </div>
              </div>

              {user.hasPlus && referredCount >= 3 && (
                <p className="text-xs text-[#D4AF37] font-medium">
                  ¡Felicitaciones! Ya desbloqueaste Noctabooks Plus gratis y tenés tu insignia dorada activa.
                </p>
              )}
            </div>
          )}
        </section>

        {/* 2. Club de Fans y Club de Lectura */}
        <section className="rounded-2xl border border-[#5C1624] bg-[#140F11] overflow-hidden">
          <button
            type="button"
            aria-expanded={openFanClub}
            onClick={() => setOpenFanClub((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <MessageSquare className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  Comunidad Privada · {fanClubPosts.length} publicaciones
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Club de Fans y Club de Lectura
                </h3>
              </div>
            </div>
            {openFanClub ? (
              <ChevronUp className="w-5 h-5 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {openFanClub && (
            <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-[#251116] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#C9BFAF]">
                  Muro de debates, teorías, encuestas exclusivas, trivias y adelantos de capítulos.
                </p>
                {onOpenFanClub && (
                  <button
                    type="button"
                    onClick={onOpenFanClub}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Abrir Club de Fans completo</span>
                  </button>
                )}
              </div>

              <p className="rounded-xl border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#C9BFAF]">
                {COMMENT_MODERATION_REMINDER}
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFanClubModError(null);
                  if (!newPostTitle.trim() || !newPostBody.trim()) return;
                  const check = moderateCommentText(`${newPostTitle.trim()} ${newPostBody.trim()}`);
                  if (!check.allowed) {
                    setFanClubModError(check.reason);
                    if (check.severity === 'zero_tolerance' && onAccountSuspended) {
                      onAccountSuspended(check.violatedLaw, check.reason);
                    }
                    return;
                  }
                  onAddFanClubPost({
                    id: `fc_${Date.now()}`,
                    type: newPostType,
                    authorName: user.name,
                    title: newPostTitle.trim(),
                    body: newPostBody.trim(),
                    createdAt: 'Ahora mismo',
                    createdAtMs: Date.now(),
                    repliesCount: 0,
                  });
                  setNewPostTitle('');
                  setNewPostBody('');
                }}
                className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
              >
                <select
                  value={newPostType}
                  onChange={(e) => setNewPostType(e.target.value as FanClubPost['type'])}
                  className="rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6]"
                >
                  <option value="debate">Debate</option>
                  <option value="teoria">Teoría</option>
                  <option value="adelanto">Adelanto</option>
                  <option value="novedad">Novedad</option>
                </select>
                <input
                  type="text"
                  value={newPostTitle}
                  onChange={(e) => {
                    setNewPostTitle(e.target.value);
                    if (fanClubModError) setFanClubModError(null);
                  }}
                  placeholder="Título del tema o adelanto"
                  className="rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6]"
                />
                <input
                  type="text"
                  value={newPostBody}
                  onChange={(e) => {
                    setNewPostBody(e.target.value);
                    if (fanClubModError) setFanClubModError(null);
                  }}
                  placeholder="Escribí tu mensaje para el club..."
                  className="rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
                >
                  Publicar en el Club
                </button>
              </form>

              {fanClubModError && (
                <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200">
                  {fanClubModError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {fanClubPosts.map((post) => (
                  <article key={post.id} className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#D4AF37]">
                      <span className="capitalize">{post.type}</span>
                      <span className="text-[#9C8D80]">{post.createdAt}</span>
                    </div>
                    <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">{post.title}</h4>
                    <p className="text-xs leading-relaxed text-[#C9BFAF]">{post.body}</p>

                    {post.pollOptions && (
                      <div className="space-y-2 pt-1">
                        {post.pollOptions.map((opt) => {
                          const total = post.pollOptions!.reduce((s, o) => s + o.votes, 0);
                          const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
                          const voted = post.votedOptionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => onVoteFanClubPoll(post.id, opt.id)}
                              className={`w-full text-left rounded-lg border px-3 py-2 text-xs flex justify-between ${
                                voted ? 'border-[#D4AF37] bg-[#5C1624]/40' : 'border-[#251116]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              <span className="font-mono-tabular text-[#D4AF37]">{pct}%</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#251116] text-[11px] text-[#9C8D80]">
                      <span>{post.authorName}</span>
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-[#D4AF37]" />
                          {post.repliesCount}
                        </span>
                        {onReportComment && (
                          <button
                            type="button"
                            onClick={() =>
                              onReportComment(post.id, post.authorName, `${post.title}: ${post.body}`)
                            }
                            className="inline-flex items-center gap-1 rounded border border-[#3B161E] px-2 py-0.5 text-[10px] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                            title="Denunciar comentario"
                          >
                            <Flag className="w-2.5 h-2.5" />
                            <span>Denunciar comentario</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3. Resumen Anual de Lectura */}
        <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] overflow-hidden">
          <button
            type="button"
            aria-expanded={openSummary}
            onClick={() => setOpenSummary((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <Sparkles className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  Estadísticas y Gráficos
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Resumen Anual de Lectura
                </h3>
              </div>
            </div>
            {openSummary ? (
              <ChevronUp className="w-5 h-5 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {openSummary && (
            <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-[#251116]">
              <AnnualReadingSummary
                readingStreak={readingStreak}
                library={library}
                novels={publishedNovels}
              />
            </div>
          )}
        </section>

        {/* 4. Cronograma de Publicación */}
        <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] overflow-hidden">
          <button
            type="button"
            aria-expanded={openSchedule}
            onClick={() => setOpenSchedule((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <CalendarClock className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  Estrenos ·{' '}
                  {
                    schedule.filter(
                      (s) => String(s.status || '').trim().toLowerCase() === 'programado',
                    ).length
                  }{' '}
                  programado(s) · {schedule.length} total
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Cronograma de Publicación
                </h3>
              </div>
            </div>
            {openSchedule ? (
              <ChevronUp className="w-5 h-5 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {openSchedule && (
            <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-[#251116] space-y-3">
              {schedule.length === 0 ? (
                <p className="text-xs text-[#C9BFAF]">
                  No tenés estrenos programados todavía. Podés programarlos desde la pestaña Escribir → Publicar / Estreno.
                </p>
              ) : (
                schedule.map((item) => {
                  const isPublishedItem =
                    String(item.status || '').trim().toLowerCase() === 'publicado';
                  const formattedWhen = formatScheduledDateTimeEs(
                    item.scheduledFor,
                    item.scheduledAtIso,
                  );
                  const canPublishThisItem =
                    !isPublishedItem &&
                    Boolean(onPublishScheduledNow) &&
                    (canAccessCreatorPanel ||
                      (Boolean(item.authorId) && item.authorId === user.id) ||
                      (Boolean(item.authorEmail) &&
                        Boolean(user.email) &&
                        item.authorEmail!.trim().toLowerCase() ===
                          user.email.trim().toLowerCase()) ||
                      (typeof item.authorName === 'string' &&
                        item.authorName.trim().toLowerCase() ===
                          user.name.trim().toLowerCase()) ||
                      (!item.authorId && !item.authorEmail && !item.authorName));

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#D4AF37]">
                            {item.novelTitle}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              isPublishedItem
                                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                                : 'border-[#D4AF37]/45 bg-[#5C1624]/60 text-[#FAF3E0]'
                            }`}
                          >
                            {isPublishedItem ? '✓ Completado · Publicado' : 'Programado'}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#F5EFE6]">{item.chapterTitle}</p>
                        <p className="text-xs font-mono-tabular text-[#C9BFAF]">
                          {isPublishedItem
                            ? `Publicado · Programado para el ${formattedWhen}`
                            : `Programado para el ${formattedWhen}`}
                        </p>
                      </div>

                      {canPublishThisItem && onPublishScheduledNow && (
                        <button
                          type="button"
                          onClick={() => onPublishScheduledNow(item.id)}
                          title="Publicar ahora mismo"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors shrink-0 whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Publicar ya</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>

        {/* 5. Canjear Código de Fundadores (NOCTA-FUND-XXXX) */}
        <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] overflow-hidden">
          <button
            type="button"
            aria-expanded={openFounderCode}
            onClick={() => setOpenFounderCode((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <KeyRound className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  Insignia Dorada
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Canjear Código de Autor/a Fundador/a
                </h3>
              </div>
            </div>
            {openFounderCode ? (
              <ChevronUp className="w-5 h-5 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {openFounderCode && (
            <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-[#251116] space-y-3">
              <p className="text-xs text-[#C9BFAF]">
                Si el/la Creador/a de Noctabooks te envió un código (ej. <span className="font-mono-tabular text-[#D4AF37]">NOCTA-FUND-XXXX</span>), ingresalo aquí para activar automáticamente tu insignia dorada y aparecer en Inicio.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!founderCodeInput.trim()) return;
                  const result = onRedeemFounderCode(founderCodeInput.trim().toUpperCase());
                  setCodeFeedback(result);
                  if (result.ok) setFounderCodeInput('');
                }}
                className="flex flex-col sm:flex-row gap-2 pt-1"
              >
                <input
                  type="text"
                  value={founderCodeInput}
                  onChange={(e) => setFounderCodeInput(e.target.value)}
                  placeholder="NOCTA-FUND-XXXX"
                  className="flex-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2 text-xs text-[#F5EFE6] font-mono-tabular uppercase"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] whitespace-nowrap"
                >
                  Activar insignia
                </button>
              </form>
              {codeFeedback && (
                <p className={`text-xs ${codeFeedback.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                  {codeFeedback.message}
                </p>
              )}
            </div>
          )}
        </section>

        {/* 6. Notificaciones y Dispositivos Push */}
        <section
          aria-label="Notificaciones y dispositivos"
          className="rounded-2xl border border-[#3B161E] bg-[#140F11] overflow-hidden"
        >
          <button
            type="button"
            aria-expanded={openNotifications}
            onClick={() => setOpenNotifications((prev) => !prev)}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <Bell className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37]">
                  Centro de Avisos · {pushDevices.length} {pushDevices.length === 1 ? 'dispositivo' : 'dispositivos'}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] truncate">
                  Notificaciones y Dispositivos Push
                </h3>
              </div>
            </div>
            {openNotifications ? (
              <ChevronUp className="w-5 h-5 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {openNotifications && (
            <div className="px-4 sm:px-6 pb-6 pt-3 border-t border-[#251116] space-y-6">
              {/* Preferencias de Notificación */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                      Preferencias de Notificación
                    </h4>
                    <p className="text-xs text-[#C9BFAF]">
                      Elegí qué avisos querés recibir en tu campana y alertas de cuenta.
                    </p>
                  </div>
                  {notifSavedHint && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF37]">
                      <Check className="w-3.5 h-3.5" />
                      Preferencias guardadas
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#251116] rounded-xl border border-[#251116] bg-[#0B090A] px-4">
                  {[
                    {
                      key: 'newChapters' as const,
                      title: 'Nuevos capítulos',
                      description:
                        'Avisos cuando se publican nuevos capítulos, estrenos programados o descargas sin conexión.',
                      icon: BookOpen,
                    },
                    {
                      key: 'commentsOnOwnWorks' as const,
                      title: 'Comentarios en obras propias',
                      description:
                        'Notificaciones cuando lectores o lectoras comentan en capítulos de tus novelas.',
                      icon: MessageSquare,
                    },
                    {
                      key: 'systemAlerts' as const,
                      title: 'Alertas del sistema',
                      description:
                        'Avisos de moderación, reportes, verificaciones de cuenta +18 y anuncios importantes.',
                      icon: ShieldAlert,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const enabled = notificationPrefs[item.key];
                    return (
                      <div
                        key={item.key}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#F5EFE6]">{item.title}</p>
                            <p className="text-xs text-[#C9BFAF] leading-relaxed">{item.description}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${item.title}: ${enabled ? 'Activado' : 'Desactivado'}`}
                          onClick={() => handleToggleNotificationPref(item.key)}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors shrink-0 min-h-[40px] whitespace-nowrap ${
                            enabled
                              ? 'border-[#D4AF37]/60 bg-[#5C1624] text-[#F5EFE6]'
                              : 'border-[#3B161E] bg-[#140F11] text-[#9C8D80] hover:text-[#C9BFAF]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                              enabled ? 'bg-[#D4AF37]' : 'bg-[#2B141A]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3 w-3 transform rounded-full bg-[#0B090A] transition-transform ${
                                enabled ? 'translate-x-3.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                          <span className="hidden sm:inline">{enabled ? 'Activado' : 'Desactivado'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gestionar Dispositivos (Suscripciones Web Push) */}
              <div className="space-y-3 pt-4 border-t border-[#251116]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                      Gestionar Dispositivos Push
                    </h4>
                    <p className="text-xs text-[#C9BFAF] font-mono-tabular">
                      {devicesLoading
                        ? 'Consultando dispositivos...'
                        : `${pushDevices.length} ${pushDevices.length === 1 ? 'dispositivo suscrito' : 'dispositivos suscritos'} en tu cuenta`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={loadPushDevices}
                      disabled={devicesLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] disabled:opacity-50 min-h-[40px] whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${devicesLoading ? 'animate-spin' : ''}`} />
                      <span>Actualizar</span>
                    </button>

                    {!pushDevices.some((d) => d.isCurrent) && (
                      <button
                        type="button"
                        onClick={handleSubscribeCurrentDevice}
                        disabled={subscribingDevice}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-50 min-h-[40px] whitespace-nowrap"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{subscribingDevice ? 'Activando...' : 'Suscribir este dispositivo'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {devicesIssueReason ? (
                  <PushPermissionHelpCard
                    reason={devicesIssueReason}
                    statusMessage={devicesError}
                    onRetryPush={handleSubscribeCurrentDevice}
                  />
                ) : (
                  <>
                    {devicesError && <p className="text-xs text-red-300">{devicesError}</p>}
                    {devicesStatusMsg && <p className="text-xs text-[#D4AF37]">{devicesStatusMsg}</p>}
                  </>
                )}

                {devicesLoading ? (
                  <div className="space-y-2.5">
                    <div className="h-14 rounded-xl border border-[#251116] bg-[#0B090A] animate-pulse" />
                  </div>
                ) : pushDevices.length === 0 ? (
                  <div className="rounded-xl border border-[#251116] bg-[#0B090A] p-5 text-center space-y-2">
                    <p className="text-xs text-[#C9BFAF]">
                      No tenés ningún dispositivo suscrito a notificaciones push en este momento.
                    </p>
                    <button
                      type="button"
                      onClick={handleSubscribeCurrentDevice}
                      disabled={subscribingDevice}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#5C1624] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-50"
                    >
                      <BellRing className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>{subscribingDevice ? 'Activando...' : 'Activar notificaciones en este dispositivo'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#251116] rounded-xl border border-[#251116] bg-[#0B090A] px-4">
                    {pushDevices.map((device) => {
                      const isMobile = /iphone|ipad|android/i.test(device.deviceLabel);
                      const DeviceIcon = isMobile ? Smartphone : Monitor;
                      const formattedDate = (() => {
                        const parsed = new Date(device.updatedAt);
                        if (Number.isNaN(parsed.getTime())) return device.updatedAt;
                        return parsed.toLocaleString('es-AR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                      })();
                      const isRemoving = removingDeviceId === device.deviceId;

                      return (
                        <div
                          key={device.deviceId}
                          className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <DeviceIcon className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F5EFE6] truncate">
                                {device.deviceLabel}
                                {device.isCurrent && (
                                  <span className="text-xs font-normal text-[#D4AF37]"> · Este dispositivo</span>
                                )}
                              </p>
                              <p className="text-xs text-[#9C8D80] font-mono-tabular">
                                {device.providerHost} · Última actividad: {formattedDate}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveDevice(device)}
                            disabled={isRemoving}
                            aria-label={`Eliminar dispositivo ${device.deviceLabel}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs font-medium text-[#C9BFAF] hover:border-red-400/50 hover:text-red-300 disabled:opacity-50 min-h-[40px] whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{isRemoving ? 'Eliminando...' : 'Eliminar'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
