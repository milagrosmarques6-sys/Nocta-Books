import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenText,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  Eye,
  EyeOff,
  Flag,
  GitFork,
  Headphones,
  Heart,
  Highlighter,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Music2,
  NotebookPen,
  Pause,
  Play,
  Quote,
  Share2,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AUDIOBOOK_ACCENTS, CHAPTER_REACTION_META, SCENE_DIVIDERS } from '../data/seedData';
import type {
  Chapter,
  ChapterReactionKey,
  ChapterReactionsMap,
  HighlightColor,
  Novel,
  NovelGlossaryTerm,
  ReadingBookmark,
  ReadingStreakState,
  SavedQuoteCard,
  TextHighlight,
} from '../types';
import { ambientAudio, type AmbientMode } from '../utils/ambientAudio';
import {
  COMMENT_MODERATION_REMINDER,
  moderateCommentText,
} from '../utils/commentModeration';
import { motion } from 'motion/react';
import { extractStructuredSelectionText } from '../utils/richEditorial';
import { QuoteCardEditorModal, type QuoteCardDraftInput } from './QuoteCardEditorModal';
import {
  type OutgoingPageSnapshot,
  PAGE_TURN_EFFECT_OPTIONS,
  type PageTurnEffect,
  PageTurnTransitionStage,
} from './PageTurnTransitionStage';
import { ThemeAccessibilitySelector } from './ThemeAccessibilitySelector';
import { APP_THEME_OPTIONS, type AppThemeId } from '../utils/appTheme';
import { isManualPageBreakLine, paginateReaderParagraphs } from '../utils/chapterPagination';
import {
  parseStoredParagraphBlock,
  stripEditorialMarkupToPlainText,
} from '../utils/richEditorial';

interface ReaderViewProps {
  novel: Novel;
  initialChapterIndex?: number;
  highlights: TextHighlight[];
  chapterReactions: ChapterReactionsMap;
  isOfflineDownloaded: boolean;
  readerName: string;
  isPlusUser: boolean;
  plusWaitlistJoined?: boolean;
  savedBookmark?: ReadingBookmark;
  privateNote: string;
  readingStreak: ReadingStreakState;
  reviewsCount: number;
  onBack: () => void;
  onJoinPlusWaitlist: () => void;
  onGoToReferrals: () => void;
  onChapterProgress: (novelId: string, chapterNumber: number) => void;
  onSaveBookmark: (bookmark: ReadingBookmark) => void;
  onUpdatePrivateNote: (novelId: string, text: string) => void;
  onRecordReadingMinutes: (minutes: number, isMidnight: boolean) => void;
  onOpenReviews: (novel: Novel) => void;
  onToggleChapterReaction: (chapterId: string, reactionKey: ChapterReactionKey) => void;
  onDownloadOffline: (novel: Novel) => void;
  onAddHighlight: (highlight: TextHighlight) => void;
  onAddComment: (
    novelId: string,
    chapterId: string,
    paragraphIndex: number,
    text: string,
    quoteSnippet?: string,
    isSpoilerOrReread?: boolean,
  ) => void;
  onVotePoll: (novelId: string, chapterId: string, optionId: string) => void;
  onOpenCharacterStudio: (novelId: string) => void;
  onReportChapter: (chapterId: string, chapterTitle: string) => void;
  onReportComment?: (commentId: string, authorName: string, commentExcerpt: string) => void;
  onAccountSuspended?: (law: string, reason: string) => void;
  onSaveQuoteCard?: (card: SavedQuoteCard) => void;
  currentUserId?: string;
  onRecordChapterView?: (novelId: string, chapterId: string) => void;
  onToggleChapterLike?: (novelId: string, chapterId: string) => void;
  onRecordQuoteCardShare?: (novelId: string, chapterId: string) => void;
  appTheme?: AppThemeId;
  onChangeAppTheme?: (theme: AppThemeId) => void;
}

type PaperTheme = 'dark' | 'burgundy' | 'parchment' | 'ivory';
type FontChoice = 'lora' | 'cormorant' | 'sans';

const HIGHLIGHT_SWATCHES: Array<{ color: HighlightColor; label: string; bg: string; hex: string }> = [
  { color: 'gold', label: 'Dorado', bg: 'bg-[#D4AF37]/30', hex: '#D4AF37' },
  { color: 'burgundy', label: 'Borgoña suave', bg: 'bg-[#9E2A42]/45', hex: '#9E2A42' },
  { color: 'mint', label: 'Verde menta', bg: 'bg-[#6EE7B7]/35', hex: '#6EE7B7' },
  { color: 'sky', label: 'Celeste', bg: 'bg-[#7DD3FC]/35', hex: '#7DD3FC' },
  { color: 'pink', label: 'Rosa pastel', bg: 'bg-[#F9A8D4]/35', hex: '#F9A8D4' },
];

export const ReaderView: React.FC<ReaderViewProps> = ({
  novel,
  initialChapterIndex = 0,
  highlights,
  chapterReactions,
  isOfflineDownloaded,
  readerName,
  isPlusUser,
  plusWaitlistJoined,
  savedBookmark,
  privateNote,
  readingStreak,
  reviewsCount,
  onBack,
  onJoinPlusWaitlist,
  onGoToReferrals,
  onChapterProgress,
  onSaveBookmark,
  onUpdatePrivateNote,
  onRecordReadingMinutes,
  onOpenReviews,
  onToggleChapterReaction,
  onDownloadOffline,
  onAddHighlight,
  onAddComment,
  onVotePoll,
  onOpenCharacterStudio,
  onReportChapter,
  onReportComment,
  onAccountSuspended,
  onSaveQuoteCard,
  currentUserId = '',
  onRecordChapterView,
  onToggleChapterLike,
  onRecordQuoteCardShare,
  appTheme = 'original',
  onChangeAppTheme,
}) => {
  const synopsisParagraphs = useMemo(() => {
    if (!novel.synopsis) return [];
    return novel.synopsis.split('\n\n').filter(Boolean);
  }, [novel.synopsis]);

  const effectiveChapters = useMemo(() => {
    if (!novel.synopsis) return novel.chapters;
    const synopsisChapter: Chapter = {
      id: `synopsis_intro_${novel.id}`,
      number: 0,
      title: 'Sinopsis / Presentación',
      paragraphs: synopsisParagraphs.length > 0 ? synopsisParagraphs : [novel.synopsis],
      publishedAt: novel.publishedAt || new Date().toISOString(),
      wordCount: novel.synopsis.split(/\s+/).length,
      reads: novel.readsCount || 0,
      comments: [],
    };
    return [synopsisChapter, ...novel.chapters];
  }, [novel, synopsisParagraphs]);

  const [chapterIndex, setChapterIndex] = useState(
    Math.min(initialChapterIndex, Math.max(0, effectiveChapters.length - 1)),
  );
  const [chapterPageIndex, setChapterPageIndex] = useState(0);
  const [marathonMode, setMarathonMode] = useState(false);
  const [immersiveMode, setImmersiveMode] = useState(false);
  const [immersiveControlsVisible, setImmersiveControlsVisible] = useState(true);
  const [chapterTransitioning, setChapterTransitioning] = useState(false);
  const [pageTurnEffect, setPageTurnEffect] = useState<PageTurnEffect>(() => {
    if (typeof window === 'undefined') return 'realistic';
    try {
      const saved = localStorage.getItem('noctabooks_page_turn_effect') as PageTurnEffect | null;
      if (
        saved === 'realistic' ||
        saved === 'torn' ||
        saved === 'crumple' ||
        saved === 'fire' ||
        saved === 'smooth'
      ) {
        return saved;
      }
      return 'realistic';
    } catch {
      return 'realistic';
    }
  });
  const [outgoingPage, setOutgoingPage] = useState<OutgoingPageSnapshot | null>(null);
  const [transitionDirection, setTransitionDirection] = useState<'forward' | 'backward'>('forward');
  const [pageTransitionKey, setPageTransitionKey] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [commandsTab, setCommandsTab] = useState<'texto' | 'audio' | 'herramientas'>('texto');
  const [showNotebook, setShowNotebook] = useState(false);
  const [noSpoilersMode, setNoSpoilersMode] = useState(true);
  const [activeGlossaryEntry, setActiveGlossaryEntry] = useState<NovelGlossaryTerm | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);
  const [copyGuardToast, setCopyGuardToast] = useState<string | null>(null);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [paperTheme, setPaperTheme] = useState<PaperTheme>(() => {
    const matched = APP_THEME_OPTIONS.find((opt) => opt.id === appTheme);
    return matched?.suggestedReaderPaper ?? 'dark';
  });
  const [fontChoice, setFontChoice] = useState<FontChoice>('lora');
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [decorativeDropCap, setDecorativeDropCap] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('noctabooks_reader_drop_cap') === 'true';
    } catch {
      return false;
    }
  });

  // Ambient Sound state
  const [showAmbientMenu, setShowAmbientMenu] = useState(false);
  const [ambientMode, setAmbientMode] = useState<AmbientMode>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.35);

  // Modo Lectura Nocturna (filtro de luz roja con opacidad ajustable)
  const [showNightLightMenu, setShowNightLightMenu] = useState(false);
  const [nightRedLightEnabled, setNightRedLightEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('noctabooks_night_red_light') === 'true';
    } catch {
      return false;
    }
  });
  const [nightRedLightOpacity, setNightRedLightOpacity] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.35;
    try {
      const parsed = Number(localStorage.getItem('noctabooks_night_red_opacity'));
      if (Number.isFinite(parsed) && parsed >= 0.1 && parsed <= 0.8) {
        return parsed;
      }
      return 0.35;
    } catch {
      return 0.35;
    }
  });

  // Audiobook (Noctabooks Plus exclusive) state
  const [showPlusGateModal, setShowPlusGateModal] = useState(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioPaused, setAudioPaused] = useState(false);
  const [audioParagraphIdx, setAudioParagraphIdx] = useState(0);
  const [audioRate, setAudioRate] = useState<0.8 | 0.95 | 1 | 1.25 | 1.5>(0.95);
  const [audioAccent, setAudioAccent] = useState<'es-AR' | 'es-ES' | 'es-MX' | 'es-CO' | 'es-CL' | 'es-US'>('es-AR');
  const [audioGender, setAudioGender] = useState<'femenina' | 'masculina'>('femenina');
  const [sleepTimerOption, setSleepTimerOption] = useState<'off' | '15' | '30' | '45' | 'chapter'>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedDeviceVoiceURI, setSelectedDeviceVoiceURI] = useState<string>('');
  const audioPlayingRef = useRef(false);
  const audioAccentRef = useRef(audioAccent);
  const audioRateRef = useRef(audioRate);
  const audioGenderRef = useRef(audioGender);
  const sleepTimerOptionRef = useRef(sleepTimerOption);
  const availableVoicesRef = useRef(availableVoices);
  const selectedDeviceVoiceURIRef = useRef(selectedDeviceVoiceURI);
  const sentencePauseTimerRef = useRef<number | null>(null);
  const playbackRunIdRef = useRef(0);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const pendingResumeSentenceRef = useRef<{ paraIdx: number; sentenceIdx: number } | null>(null);

  // Selection state for floating highlight/quote bar
  const [selectedQuote, setSelectedQuote] = useState<{
    text: string;
    chapterId: string;
    paragraphIndex: number;
    anchorBottom: number;
    anchorTop: number;
  } | null>(null);
  const selectionBarRef = useRef<HTMLDivElement>(null);
  const [selectionBarHeight, setSelectionBarHeight] = useState(132);

  // Paragraph comments drawer
  const [activeCommentTarget, setActiveCommentTarget] = useState<{
    chapterId: string;
    paragraphIndex: number;
    quoteSnippet?: string;
  } | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [commentModError, setCommentModError] = useState<string | null>(null);
  const [commentIsSpoiler, setCommentIsSpoiler] = useState(false);
  const [generalCommentDrafts, setGeneralCommentDrafts] = useState<Record<string, string>>({});
  const [generalCommentSpoilers, setGeneralCommentSpoilers] = useState<Record<string, boolean>>({});
  const [generalCommentErrors, setGeneralCommentErrors] = useState<Record<string, string | null>>({});
  const lastRecordedViewKeyRef = useRef<string | null>(null);

  // Interactive Visual Quote Card Editor draft & quick quote picker
  const [quoteCardDraft, setQuoteCardDraft] = useState<QuoteCardDraftInput | null>(null);
  const [quickQuoteParaIdx, setQuickQuoteParaIdx] = useState<number>(0);
  const [quickQuoteText, setQuickQuoteText] = useState<string>('');
  const [highlightConfirmToast, setHighlightConfirmToast] = useState<string | null>(null);
  const readingMainRef = useRef<HTMLElement>(null);
  const immersiveScrollRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const enteredNativeFullscreenRef = useRef(false);
  const restoredScrollRef = useRef(false);
  const copyToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const immersiveHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleImmersiveMode = (nextState?: boolean) => {
    const target = typeof nextState === 'boolean' ? nextState : !immersiveMode;
    setImmersiveMode(target);
    if (target) {
      setImmersiveControlsVisible(true);
      setShowSettings(false);
      setShowAmbientMenu(false);
      setShowNightLightMenu(false);
      showHighlightConfirm(
        'Modo Inmersivo activado · Los controles se ocultarán en 3 s (tocá el centro para mostrarlos).',
      );
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement
            .requestFullscreen()
            .then(() => {
              enteredNativeFullscreenRef.current = true;
            })
            .catch(() => {});
        }
      } catch {
        // Fullscreen API optional in embedded frames
      }
    } else {
      setImmersiveControlsVisible(true);
      enteredNativeFullscreenRef.current = false;
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch {
        // Ignore fullscreen exit errors
      }
    }
  };

  const triggerPageTurnEffect = (
    overrideEffect?: PageTurnEffect,
    direction: 'forward' | 'backward' = 'forward',
  ) => {
    const activeEffect = overrideEffect ?? pageTurnEffect;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const current = activeChapterRef.current;

    setTransitionDirection(direction);
    setPageTransitionKey((prev) => prev + 1);

    if (prefersReducedMotion || activeEffect === 'smooth' || !current) {
      setOutgoingPage(null);
      setChapterTransitioning(true);
      window.setTimeout(() => setChapterTransitioning(false), 180);
      return;
    }

    const activePageSnapshot = currentChapterPageRef.current;
    const snapshotParagraphs =
      !marathonMode && activePageSnapshot
        ? activePageSnapshot.items
            .map((it) => stripEditorialMarkupToPlainText(it.text))
            .filter((p) => p && !isDividerParagraph(p))
            .slice(0, 4)
        : current.paragraphs
            .map((p) => stripEditorialMarkupToPlainText(p))
            .filter((p) => p && !isDividerParagraph(p))
            .slice(0, 4);

    setOutgoingPage({
      id: `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      novelTitle: novel.title,
      authorLine: `${novel.authorName}${novel.coAuthorName ? ` & ${novel.coAuthorName}` : ''}`,
      chapterTitle: current.title,
      paragraphs: snapshotParagraphs,
      effect: activeEffect,
      direction,
      paperTheme,
    });
  };

  const scrollReaderToTop = () => {
    if (immersiveScrollRef.current) {
      immersiveScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeChapter = effectiveChapters[chapterIndex] ?? effectiveChapters[0];
  const activeChapterRef = useRef(activeChapter);
  const activeChapterPages = useMemo(
    () => paginateReaderParagraphs(activeChapter?.paragraphs ?? []),
    [activeChapter?.paragraphs],
  );
  const totalChapterPages = Math.max(1, activeChapterPages.length);
  const safeChapterPageIndex = Math.min(chapterPageIndex, totalChapterPages - 1);
  const currentChapterPage = activeChapterPages[safeChapterPageIndex] ?? activeChapterPages[0];
  const currentChapterPageRef = useRef(currentChapterPage);

  useEffect(() => {
    currentChapterPageRef.current = currentChapterPage;
  }, [currentChapterPage]);

  const smoothSwitchPage = (nextPageIdx: number) => {
    const clamped = Math.max(0, Math.min(totalChapterPages - 1, nextPageIdx));
    if (clamped === safeChapterPageIndex) return;
    const direction: 'forward' | 'backward' =
      clamped > safeChapterPageIndex ? 'forward' : 'backward';
    triggerPageTurnEffect(pageTurnEffect, direction);
    setSelectedQuote(null);
    setChapterPageIndex(clamped);
    scrollReaderToTop();
  };

  const smoothSwitchChapter = (nextIdx: number, targetPageIdx = 0) => {
    const clamped = Math.max(0, Math.min(effectiveChapters.length - 1, nextIdx));
    if (clamped === chapterIndex) return;
    const direction: 'forward' | 'backward' = clamped > chapterIndex ? 'forward' : 'backward';
    triggerPageTurnEffect(pageTurnEffect, direction);
    setSelectedQuote(null);
    setChapterIndex(clamped);
    setChapterPageIndex(Math.max(0, targetPageIdx));
    scrollReaderToTop();
  };

  const handleAdvanceReader = () => {
    if (safeChapterPageIndex < totalChapterPages - 1) {
      smoothSwitchPage(safeChapterPageIndex + 1);
    } else if (chapterIndex < effectiveChapters.length - 1) {
      smoothSwitchChapter(chapterIndex + 1, 0);
    }
  };

  const handlePrevReader = () => {
    if (safeChapterPageIndex > 0) {
      smoothSwitchPage(safeChapterPageIndex - 1);
    } else if (chapterIndex > 0) {
      const prevChapter = effectiveChapters[chapterIndex - 1];
      const prevPages = paginateReaderParagraphs(prevChapter?.paragraphs ?? []);
      smoothSwitchChapter(chapterIndex - 1, Math.max(0, prevPages.length - 1));
    }
  };

  const showCopyGuardNotice = (msg: string) => {
    setCopyGuardToast(msg);
    if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current);
    copyToastTimerRef.current = setTimeout(() => setCopyGuardToast(null), 3200);
  };

  useEffect(() => {
    audioAccentRef.current = audioAccent;
  }, [audioAccent]);

  useEffect(() => {
    audioRateRef.current = audioRate;
  }, [audioRate]);

  useEffect(() => {
    audioGenderRef.current = audioGender;
  }, [audioGender]);

  useEffect(() => {
    sleepTimerOptionRef.current = sleepTimerOption;
  }, [sleepTimerOption]);

  useEffect(() => {
    availableVoicesRef.current = availableVoices;
  }, [availableVoices]);

  useEffect(() => {
    selectedDeviceVoiceURIRef.current = selectedDeviceVoiceURI;
  }, [selectedDeviceVoiceURI]);

  useEffect(() => {
    activeChapterRef.current = activeChapter;
  }, [activeChapter]);

  useEffect(() => {
    if (!activeChapter?.id || !onRecordChapterView) return;
    const key = `${novel.id}::${activeChapter.id}`;
    if (lastRecordedViewKeyRef.current === key) return;
    lastRecordedViewKeyRef.current = key;
    onRecordChapterView(novel.id, activeChapter.id);
  }, [novel.id, activeChapter?.id, onRecordChapterView]);

  useEffect(() => {
    try {
      localStorage.setItem('noctabooks_night_red_light', String(nightRedLightEnabled));
    } catch {
      // ignore storage errors
    }
  }, [nightRedLightEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('noctabooks_night_red_opacity', String(nightRedLightOpacity));
    } catch {
      // ignore storage errors
    }
  }, [nightRedLightOpacity]);

  useEffect(() => {
    try {
      localStorage.setItem('noctabooks_page_turn_effect', pageTurnEffect);
    } catch {
      // ignore storage errors
    }
  }, [pageTurnEffect]);

  useEffect(() => {
    try {
      localStorage.setItem('noctabooks_reader_drop_cap', String(decorativeDropCap));
    } catch {
      // ignore storage errors
    }
  }, [decorativeDropCap]);

  const isDividerParagraph = (text: string) => {
    const trimmed = text.trim();
    return (
      trimmed === '***' ||
      trimmed === '---' ||
      trimmed === '* * *' ||
      isManualPageBreakLine(trimmed)
    );
  };

  const dividerSymbol =
    SCENE_DIVIDERS.find((d) => d.id === (activeChapter?.sceneDivider || novel.sceneDivider || 'luna'))
      ?.symbol ?? '☾';

  useEffect(() => {
    if (activeChapter) {
      onChapterProgress(novel.id, activeChapter.number);
    }
  }, [novel.id, activeChapter?.number]);

  // Stop audiobook and reset paragraph cursor / selection when switching chapters
  useEffect(() => {
    playbackRunIdRef.current += 1;
    audioPlayingRef.current = false;
    pendingResumeSentenceRef.current = null;
    if (sentencePauseTimerRef.current !== null) {
      window.clearTimeout(sentencePauseTimerRef.current);
      sentencePauseTimerRef.current = null;
    }
    activeUtteranceRef.current = null;
    setAudioPlaying(false);
    setAudioPaused(false);
    setAudioParagraphIdx(0);
    setSelectedQuote(null);
    setQuickQuoteText('');
    setQuickQuoteParaIdx(0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [chapterIndex, novel.id]);

  // Sincronizar página visible cuando el Audiolibro Plus avanza a un párrafo de otra hoja
  useEffect(() => {
    if (!audioPlaying || marathonMode) return;
    const pageIdx = activeChapterPages.findIndex((pg) =>
      pg.items.some((item) => item.paragraphIndex === audioParagraphIdx),
    );
    if (pageIdx >= 0 && pageIdx !== safeChapterPageIndex) {
      setChapterPageIndex(pageIdx);
    }
  }, [audioParagraphIdx, audioPlaying, marathonMode, activeChapterPages, safeChapterPageIndex]);

  // Ambient sound & timers cleanup on unmount
  useEffect(() => {
    return () => {
      playbackRunIdRef.current += 1;
      if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current);
      if (highlightToastTimerRef.current) clearTimeout(highlightToastTimerRef.current);
      if (immersiveHideTimerRef.current) clearTimeout(immersiveHideTimerRef.current);
      if (sentencePauseTimerRef.current !== null) {
        window.clearTimeout(sentencePauseTimerRef.current);
        sentencePauseTimerRef.current = null;
      }
      activeUtteranceRef.current = null;
      ambientAudio.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch {
        // ignore fullscreen cleanup errors
      }
    };
  }, []);

  // Modo Inmersivo: ocultar barra de estado y navegación automáticamente 3 segundos después de empezar a leer
  useEffect(() => {
    if (immersiveHideTimerRef.current) {
      clearTimeout(immersiveHideTimerRef.current);
      immersiveHideTimerRef.current = null;
    }
    if (!immersiveMode || !immersiveControlsVisible) return;
    if (
      showSettings ||
      showAmbientMenu ||
      showNightLightMenu ||
      showNotebook ||
      activeCommentTarget ||
      quoteCardDraft ||
      showPlusGateModal
    ) {
      return;
    }

    immersiveHideTimerRef.current = setTimeout(() => {
      setImmersiveControlsVisible(false);
    }, 3000);

    return () => {
      if (immersiveHideTimerRef.current) {
        clearTimeout(immersiveHideTimerRef.current);
        immersiveHideTimerRef.current = null;
      }
    };
  }, [
    immersiveMode,
    immersiveControlsVisible,
    showSettings,
    showAmbientMenu,
    showNightLightMenu,
    showNotebook,
    activeCommentTarget,
    quoteCardDraft,
    showPlusGateModal,
  ]);

  // Ctrl/Cmd+A protection + Escape/smooth advance + fullscreenchange sync
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        if (isInput) return;
        e.preventDefault();
        showCopyGuardNotice(
          'Selección total deshabilitada para proteger los derechos de autor. Podés seleccionar frases cortas para subrayar o crear tarjetas de cita.',
        );
        return;
      }
      if (e.key === 'Escape' && immersiveMode) {
        toggleImmersiveMode(false);
      } else if (
        immersiveMode &&
        !isInput &&
        (e.key === ' ' || e.key === 'PageDown') &&
        immersiveScrollRef.current
      ) {
        e.preventDefault();
        const el = immersiveScrollRef.current;
        el.scrollBy({ top: Math.round(el.clientHeight * 0.8), behavior: 'smooth' });
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredNativeFullscreenRef.current) {
        enteredNativeFullscreenRef.current = false;
        setImmersiveMode(false);
        setImmersiveControlsVisible(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [immersiveMode]);

  // Load device SpeechSynthesis voices (filtering & prioritizing natural/neural voices)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      const list = synth.getVoices();
      if (list.length > 0) {
        setAvailableVoices(list);
      }
    };
    loadVoices();
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = loadVoices;
    synth.addEventListener('voiceschanged', loadVoices);
    const retryTimer = window.setTimeout(loadVoices, 350);
    return () => {
      window.clearTimeout(retryTimer);
      synth.removeEventListener('voiceschanged', loadVoices);
      if (synth.onvoiceschanged === loadVoices) {
        synth.onvoiceschanged = prevHandler ?? null;
      }
    };
  }, []);

  // Sleep timer countdown for Audiobook
  useEffect(() => {
    if (!audioPlaying || sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      playbackRunIdRef.current += 1;
      audioPlayingRef.current = false;
      pendingResumeSentenceRef.current = null;
      if (sentencePauseTimerRef.current !== null) {
        window.clearTimeout(sentencePauseTimerRef.current);
        sentencePauseTimerRef.current = null;
      }
      activeUtteranceRef.current = null;
      setAudioPlaying(false);
      setAudioPaused(false);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSleepTimerOption('off');
      setSleepRemainingSec(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepRemainingSec((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [audioPlaying, sleepRemainingSec]);

  const NATURAL_VOICE_KEYWORDS = [
    'natural',
    'online',
    'google',
    'microsoft',
    'neural',
    'helena',
    'sabina',
    'dalia',
    'elena',
    'tomas',
    'tomás',
    'alvaro',
    'álvaro',
    'wavenet',
    'premium',
    'enhanced',
    'studio',
  ];

  const ROBOTIC_VOICE_KEYWORDS = [
    'espeak',
    'mbrola',
    'festival',
    'flite',
    'pico',
    'eloquence',
    'compact',
    'speech-dispatcher',
    'robot',
  ];

  const normalizeVoiceLang = (lang: string): string =>
    (lang || '').replace(/_/g, '-').trim().toLowerCase();

  const scoreVoiceQuality = (
    voice: SpeechSynthesisVoice,
    gender: 'femenina' | 'masculina',
  ): number => {
    const nameLower = voice.name.toLowerCase();
    let score = 0;

    for (const kw of NATURAL_VOICE_KEYWORDS) {
      if (nameLower.includes(kw)) {
        score += kw === 'natural' || kw === 'neural' || kw === 'online' ? 35 : 22;
      }
    }

    if (!voice.localService) {
      score += 18;
    }

    for (const bad of ROBOTIC_VOICE_KEYWORDS) {
      if (nameLower.includes(bad)) {
        score -= 120;
      }
    }

    const femaleHints = [
      'female',
      'femenina',
      'helena',
      'sabina',
      'dalia',
      'elena',
      'monica',
      'mónica',
      'paulina',
      'sofia',
      'lucia',
      'lucía',
      'paloma',
      'laura',
      'conchita',
      'camila',
      'salome',
      'salomé',
      'catalina',
      'ximena',
      'paola',
      'andrea',
      'valeria',
    ];
    const maleHints = [
      'male',
      'masculina',
      'tomas',
      'tomás',
      'alvaro',
      'álvaro',
      'jorge',
      'diego',
      'carlos',
      'pablo',
      'raul',
      'raúl',
      'enrique',
      'miguel',
      'alonso',
      'gonzalo',
      'lorenzo',
      'mateo',
    ];

    const hints = gender === 'femenina' ? femaleHints : maleHints;
    const oppositeHints = gender === 'femenina' ? maleHints : femaleHints;

    if (hints.some((h) => nameLower.includes(h))) score += 28;
    if (oppositeHints.some((h) => nameLower.includes(h))) score -= 24;

    return score;
  };

  const getQualityOrderedSpanishVoices = (
    voices: SpeechSynthesisVoice[],
    gender: 'femenina' | 'masculina',
  ): SpeechSynthesisVoice[] => {
    const spanishOnly = voices.filter((v) => normalizeVoiceLang(v.lang).startsWith('es'));
    const nonRobotic = spanishOnly.filter((v) => {
      const n = v.name.toLowerCase();
      return !ROBOTIC_VOICE_KEYWORDS.some((bad) => n.includes(bad));
    });
    const pool = nonRobotic.length > 0 ? nonRobotic : spanishOnly;
    return [...pool].sort(
      (a, b) => scoreVoiceQuality(b, gender) - scoreVoiceQuality(a, gender),
    );
  };

  const resolveRegionalVoice = (
    voices: SpeechSynthesisVoice[],
    accent: string,
    gender: 'femenina' | 'masculina',
    customVoiceURI = '',
  ): {
    voice: SpeechSynthesisVoice | undefined;
    hasExactCountryVoice: boolean;
    availableSpanishVoices: SpeechSynthesisVoice[];
  } => {
    const orderedSpanish = getQualityOrderedSpanishVoices(voices, gender);
    const targetAccent = normalizeVoiceLang(accent);

    const countryKeywordsMap: Record<string, string[]> = {
      'es-ar': ['argentin', 'elena', 'tomas', 'tomás'],
      'es-es': ['spain', 'españa', 'castellano', 'helena', 'alvaro', 'álvaro'],
      'es-mx': ['mexic', 'méxic', 'sabina', 'dalia'],
      'es-co': ['colombi', 'salome', 'salomé', 'gonzalo'],
      'es-cl': ['chil', 'catalina', 'lorenzo'],
      'es-us': ['united states', 'estados unidos', 'us'],
    };
    const countryHints = countryKeywordsMap[targetAccent] ?? [];

    const exactCountryPool = orderedSpanish.filter((v) => {
      const vl = normalizeVoiceLang(v.lang);
      const vn = v.name.toLowerCase();
      return (
        vl === targetAccent ||
        vl.startsWith(`${targetAccent}-`) ||
        (vl.startsWith('es') && countryHints.some((kw) => vn.includes(kw)))
      );
    });

    const hasExactCountryVoice = exactCountryPool.length > 0;

    if (customVoiceURI) {
      const manual = voices.find((v) => v.voiceURI === customVoiceURI);
      if (manual) {
        return {
          voice: manual,
          hasExactCountryVoice,
          availableSpanishVoices: orderedSpanish,
        };
      }
    }

    const bestVoice = hasExactCountryVoice ? exactCountryPool[0] : orderedSpanish[0];
    return {
      voice: bestVoice,
      hasExactCountryVoice,
      availableSpanishVoices: orderedSpanish,
    };
  };

  const splitParagraphIntoSentences = (paragraph: string): string[] => {
    const cleaned = stripEditorialMarkupToPlainText(paragraph)
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return [];

    const rawChunks = cleaned.match(/[^.!?…]+(?:[.!?…]+["»”')]*|$)/g) ?? [cleaned];
    const merged: string[] = [];
    const abbrevEnding = /\b(?:Sr|Sra|Srta|Dr|Dra|Prof|Cap|Art|Ud|Uds|etc|ej|vs)\.\s*$/i;

    for (const chunk of rawChunks) {
      const piece = chunk.trim();
      if (!piece) continue;
      if (merged.length > 0) {
        const prev = merged[merged.length - 1];
        const hasLetters = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9]/.test(piece);
        if (!hasLetters || abbrevEnding.test(prev) || prev.length <= 2) {
          merged[merged.length - 1] = `${prev} ${piece}`.trim();
          continue;
        }
      }
      merged.push(piece);
    }

    return merged;
  };

  const getHumanPauseMs = (sentence: string, isEndOfParagraph: boolean): number => {
    if (isEndOfParagraph) return 580;
    const trimmed = sentence.trim();
    if (/[!?…]["»”')]*$/.test(trimmed)) return 460;
    return 380;
  };

  const speakSentenceAt = (
    paraIdx: number,
    sentences: string[],
    sentenceIdx: number,
    runId: number,
    overrides?: {
      accent?: typeof audioAccent;
      rate?: typeof audioRate;
      gender?: typeof audioGender;
      customVoiceURI?: string;
    },
  ) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!audioPlayingRef.current || playbackRunIdRef.current !== runId) return;

    if (sentenceIdx >= sentences.length) {
      speakParagraphAt(paraIdx + 1, overrides);
      return;
    }

    const accent = overrides?.accent ?? audioAccentRef.current;
    const rate = overrides?.rate ?? audioRateRef.current;
    const gender = overrides?.gender ?? audioGenderRef.current;
    const customVoiceURI =
      overrides?.customVoiceURI !== undefined
        ? overrides.customVoiceURI
        : selectedDeviceVoiceURIRef.current;

    const text = sentences[sentenceIdx];
    const utterance = new SpeechSynthesisUtterance(text);
    const { voice } = resolveRegionalVoice(
      availableVoicesRef.current,
      accent,
      gender,
      customVoiceURI,
    );

    if (voice) {
      utterance.voice = voice;
    }
    utterance.lang = customVoiceURI && voice?.lang ? voice.lang : accent;
    utterance.rate = rate;
    utterance.pitch = 0.98;

    activeUtteranceRef.current = utterance;

    utterance.onend = () => {
      if (!audioPlayingRef.current || playbackRunIdRef.current !== runId) return;
      const isLastInPara = sentenceIdx >= sentences.length - 1;
      const pauseMs = getHumanPauseMs(text, isLastInPara);

      if (sentencePauseTimerRef.current !== null) {
        window.clearTimeout(sentencePauseTimerRef.current);
      }

      if (isLastInPara) {
        pendingResumeSentenceRef.current = { paraIdx: paraIdx + 1, sentenceIdx: 0 };
        sentencePauseTimerRef.current = window.setTimeout(() => {
          sentencePauseTimerRef.current = null;
          pendingResumeSentenceRef.current = null;
          if (!audioPlayingRef.current || playbackRunIdRef.current !== runId) return;
          speakParagraphAt(paraIdx + 1, overrides);
        }, pauseMs);
      } else {
        pendingResumeSentenceRef.current = { paraIdx, sentenceIdx: sentenceIdx + 1 };
        sentencePauseTimerRef.current = window.setTimeout(() => {
          sentencePauseTimerRef.current = null;
          pendingResumeSentenceRef.current = null;
          if (!audioPlayingRef.current || playbackRunIdRef.current !== runId) return;
          speakSentenceAt(paraIdx, sentences, sentenceIdx + 1, runId, overrides);
        }, pauseMs);
      }
    };

    utterance.onerror = (ev) => {
      if (playbackRunIdRef.current !== runId) return;
      if (ev.error === 'interrupted' || ev.error === 'canceled') return;
      audioPlayingRef.current = false;
      pendingResumeSentenceRef.current = null;
      setAudioPlaying(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const speakParagraphAt = (
    idx: number,
    overrides?: {
      accent?: typeof audioAccent;
      rate?: typeof audioRate;
      gender?: typeof audioGender;
      customVoiceURI?: string;
    },
  ) => {
    const currentChapter = activeChapterRef.current;
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !currentChapter) return;
    const paras = currentChapter.paragraphs;
    let cursor = idx;
    while (
      cursor < paras.length &&
      (isDividerParagraph(paras[cursor]) || splitParagraphIntoSentences(paras[cursor]).length === 0)
    ) {
      cursor += 1;
    }

    if (sentencePauseTimerRef.current !== null) {
      window.clearTimeout(sentencePauseTimerRef.current);
      sentencePauseTimerRef.current = null;
    }
    pendingResumeSentenceRef.current = null;

    if (cursor >= paras.length) {
      playbackRunIdRef.current += 1;
      audioPlayingRef.current = false;
      activeUtteranceRef.current = null;
      setAudioPlaying(false);
      setAudioPaused(false);
      setAudioParagraphIdx(0);
      if (sleepTimerOptionRef.current === 'chapter') {
        setSleepTimerOption('off');
      }
      return;
    }

    const sentences = splitParagraphIntoSentences(paras[cursor]);
    playbackRunIdRef.current += 1;
    const runId = playbackRunIdRef.current;

    window.speechSynthesis.cancel();
    setAudioParagraphIdx(cursor);
    audioPlayingRef.current = true;
    setAudioPlaying(true);
    setAudioPaused(false);

    speakSentenceAt(cursor, sentences, 0, runId, overrides);
  };

  const handleToggleAudiobookPlay = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (audioPlaying && !audioPaused) {
      if (sentencePauseTimerRef.current !== null) {
        window.clearTimeout(sentencePauseTimerRef.current);
        sentencePauseTimerRef.current = null;
      }
      window.speechSynthesis.pause();
      setAudioPaused(true);
    } else if (audioPlaying && audioPaused) {
      setAudioPaused(false);
      if (pendingResumeSentenceRef.current) {
        const pending = pendingResumeSentenceRef.current;
        pendingResumeSentenceRef.current = null;
        const currentChapter = activeChapterRef.current;
        const sentences = currentChapter
          ? splitParagraphIntoSentences(currentChapter.paragraphs[pending.paraIdx] || '')
          : [];
        if (sentences.length > 0 && pending.sentenceIdx < sentences.length) {
          speakSentenceAt(pending.paraIdx, sentences, pending.sentenceIdx, playbackRunIdRef.current);
        } else {
          speakParagraphAt(pending.paraIdx);
        }
      } else {
        window.speechSynthesis.resume();
      }
    } else {
      speakParagraphAt(audioParagraphIdx);
    }
  };

  const handleStopAudiobook = () => {
    playbackRunIdRef.current += 1;
    audioPlayingRef.current = false;
    pendingResumeSentenceRef.current = null;
    if (sentencePauseTimerRef.current !== null) {
      window.clearTimeout(sentencePauseTimerRef.current);
      sentencePauseTimerRef.current = null;
    }
    activeUtteranceRef.current = null;
    setAudioPlaying(false);
    setAudioPaused(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleSelectAmbient = (mode: AmbientMode) => {
    setAmbientMode(mode);
    if (mode === 'off') {
      ambientAudio.stop();
    } else {
      ambientAudio.start(mode, ambientVolume);
    }
  };

  // Nocturnal reading timer: counts ONLY when an active chapter is open AND the tab/screen is visible
  const lastRecordedMinuteRef = useRef(0);
  const [isReaderTabVisible, setIsReaderTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  );

  useEffect(() => {
    const syncVisibility = () => {
      setIsReaderTabVisible(document.visibilityState === 'visible');
    };
    const handlePageHide = () => {
      setIsReaderTabVisible(false);
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', syncVisibility);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', syncVisibility);
    };
  }, []);

  const hasOpenChapter = Boolean(activeChapter && activeChapter.id);

  useEffect(() => {
    if (!hasOpenChapter || !isReaderTabVisible) {
      return;
    }
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        setIsReaderTabVisible(false);
        return;
      }
      setSessionSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [hasOpenChapter, isReaderTabVisible]);

  useEffect(() => {
    if (!hasOpenChapter || !isReaderTabVisible) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    const completedMinutes = Math.floor(sessionSeconds / 60);
    if (completedMinutes > lastRecordedMinuteRef.current) {
      lastRecordedMinuteRef.current = completedMinutes;
      const hour = new Date().getHours();
      const isNightOrMidnight = hour >= 22 || hour < 6;
      onRecordReadingMinutes(1, isNightOrMidnight);
    }
  }, [sessionSeconds, hasOpenChapter, isReaderTabVisible, onRecordReadingMinutes]);

  // Restore exact scroll / paragraph position when opening or reloading a novel
  useEffect(() => {
    if (restoredScrollRef.current) return;
    const scrollStorageKey = `noctabooks_reader_scroll_v1_${novel.id}`;
    interface SavedReaderScroll {
      chapterIndex?: number;
      chapterPageIndex?: number;
      chapterId?: string;
      paragraphIndex?: number;
      scrollY?: number;
    }
    let localSaved: SavedReaderScroll | null = null;
    try {
      const raw = window.localStorage.getItem(scrollStorageKey);
      if (raw) {
        localSaved = JSON.parse(raw) as SavedReaderScroll;
      }
    } catch {
      localSaved = null;
    }

    const candidate =
      localSaved && localSaved.chapterIndex === chapterIndex
        ? localSaved
        : savedBookmark &&
            savedBookmark.novelId === novel.id &&
            savedBookmark.chapterIndex === chapterIndex
          ? savedBookmark
          : null;

    if (!candidate) return;
    restoredScrollRef.current = true;

    let targetPage = 0;
    if (typeof candidate.paragraphIndex === 'number') {
      const matchedPage = activeChapterPages.findIndex((pg) =>
        pg.items.some((it) => it.paragraphIndex === candidate.paragraphIndex),
      );
      if (matchedPage >= 0) {
        targetPage = matchedPage;
      } else if ('chapterPageIndex' in candidate && typeof candidate.chapterPageIndex === 'number') {
        targetPage = candidate.chapterPageIndex;
      }
    } else if ('chapterPageIndex' in candidate && typeof candidate.chapterPageIndex === 'number') {
      targetPage = candidate.chapterPageIndex;
    }
    if (targetPage > 0 && targetPage !== chapterPageIndex) {
      setChapterPageIndex(Math.min(targetPage, Math.max(0, activeChapterPages.length - 1)));
    }

    const timer = window.setTimeout(() => {
      const targetScrollY = typeof candidate.scrollY === 'number' ? candidate.scrollY : 0;
      if (targetScrollY > 0) {
        if (immersiveMode && immersiveScrollRef.current) {
          immersiveScrollRef.current.scrollTo({ top: targetScrollY, behavior: 'auto' });
        } else {
          window.scrollTo({ top: targetScrollY, behavior: 'auto' });
        }
      } else if (
        typeof candidate.paragraphIndex === 'number' &&
        candidate.chapterId
      ) {
        const targetEl = document.querySelector(
          `[data-chapter-id="${candidate.chapterId}"][data-paragraph-index="${candidate.paragraphIndex}"]`,
        );
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'auto', block: 'center' });
        }
      }
      const paraNum =
        typeof candidate.paragraphIndex === 'number' ? candidate.paragraphIndex + 1 : 1;
      setBookmarkToast(`Retomando donde dejaste · Párrafo ${paraNum}`);
      window.setTimeout(() => setBookmarkToast(null), 3200);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [novel.id, chapterIndex, savedBookmark, immersiveMode, activeChapterPages]);

  // Automatic exact line/paragraph & scroll-position bookmarking on scroll & close/reload
  useEffect(() => {
    let throttleTimer: ReturnType<typeof setTimeout> | null = null;
    const scrollStorageKey = `noctabooks_reader_scroll_v1_${novel.id}`;

    const captureBookmark = () => {
      const currentScrollY =
        immersiveMode && immersiveScrollRef.current
          ? immersiveScrollRef.current.scrollTop
          : window.scrollY;
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-paragraph-index]'));
      if (nodes.length === 0) return;

      let chosen = nodes[0];
      for (const node of nodes) {
        const rect = node.getBoundingClientRect();
        if (rect.bottom > 85) {
          chosen = node;
          break;
        }
      }

      const pIdx = Number(chosen.getAttribute('data-paragraph-index') ?? '0');
      const cId = chosen.getAttribute('data-chapter-id') ?? activeChapter?.id ?? '';
      const foundIdx = effectiveChapters.findIndex((c) => c.id === cId);
      const resolvedChapterIndex = foundIdx >= 0 ? foundIdx : chapterIndex;
      const excerptText = chosen.querySelector('p')?.textContent?.trim().slice(0, 72) ?? '';

      try {
        window.localStorage.setItem(
          scrollStorageKey,
          JSON.stringify({
            novelId: novel.id,
            chapterIndex: resolvedChapterIndex,
            chapterPageIndex: safeChapterPageIndex,
            chapterId: cId,
            paragraphIndex: pIdx,
            scrollY: Math.max(0, Math.round(currentScrollY)),
            updatedAtMs: Date.now(),
          }),
        );
      } catch {
        // ignore storage quota errors
      }

      onSaveBookmark({
        novelId: novel.id,
        chapterIndex: resolvedChapterIndex,
        chapterId: cId,
        paragraphIndex: pIdx,
        scrollY: currentScrollY,
        excerpt: excerptText,
        updatedAt: new Date().toISOString(),
      });
    };

    const onScroll = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        captureBookmark();
      }, 180);
    };

    const onVisibilityOrUnload = () => {
      captureBookmark();
    };

    const scrollContainer = immersiveScrollRef.current;
    window.addEventListener('scroll', onScroll, { passive: true });
    scrollContainer?.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityOrUnload);
    window.addEventListener('pagehide', onVisibilityOrUnload);
    window.addEventListener('beforeunload', onVisibilityOrUnload);

    return () => {
      if (throttleTimer) clearTimeout(throttleTimer);
      captureBookmark();
      window.removeEventListener('scroll', onScroll);
      scrollContainer?.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityOrUnload);
      window.removeEventListener('pagehide', onVisibilityOrUnload);
      window.removeEventListener('beforeunload', onVisibilityOrUnload);
    };
  }, [novel.id, effectiveChapters, chapterIndex, safeChapterPageIndex, activeChapter?.id, onSaveBookmark, immersiveMode]);

  const showHighlightConfirm = (msg: string) => {
    setHighlightConfirmToast(msg);
    if (highlightToastTimerRef.current) clearTimeout(highlightToastTimerRef.current);
    highlightToastTimerRef.current = setTimeout(() => setHighlightConfirmToast(null), 2600);
  };

  const getVisibleParagraphTarget = (): {
    chapterId: string;
    paragraphIndex: number;
    text: string;
  } => {
    const fallbackChapter = activeChapter;
    const fallbackIdx = fallbackChapter
      ? Math.max(
          0,
          fallbackChapter.paragraphs.findIndex((p) => !isDividerParagraph(p)),
        )
      : 0;
    const fallbackText = stripEditorialMarkupToPlainText(
      fallbackChapter?.paragraphs[fallbackIdx] ?? '',
    );

    const container = readingMainRef.current;
    if (!container) {
      return {
        chapterId: fallbackChapter?.id ?? '',
        paragraphIndex: Math.max(0, fallbackIdx),
        text: fallbackText,
      };
    }

    const nodes = Array.from(
      container.querySelectorAll<HTMLElement>('[data-paragraph-index]'),
    );
    let chosen: HTMLElement | null = null;
    for (const node of nodes) {
      const idx = Number(node.getAttribute('data-paragraph-index') ?? '0');
      const cId = node.getAttribute('data-chapter-id') ?? fallbackChapter?.id ?? '';
      const ch = effectiveChapters.find((c) => c.id === cId) ?? fallbackChapter;
      const paraRaw = ch?.paragraphs[idx] ?? '';
      if (!paraRaw || isDividerParagraph(paraRaw)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.bottom > 110) {
        chosen = node;
        break;
      }
    }

    if (!chosen) {
      return {
        chapterId: fallbackChapter?.id ?? '',
        paragraphIndex: Math.max(0, fallbackIdx),
        text: fallbackText,
      };
    }

    const pIdx = Number(chosen.getAttribute('data-paragraph-index') ?? '0');
    const cId = chosen.getAttribute('data-chapter-id') ?? fallbackChapter?.id ?? '';
    const ch = effectiveChapters.find((c) => c.id === cId) ?? fallbackChapter;
    const chosenPlain = stripEditorialMarkupToPlainText(ch?.paragraphs[pIdx] ?? '');
    return {
      chapterId: cId,
      paragraphIndex: pIdx,
      text: chosenPlain || fallbackText,
    };
  };

  const openHighlightAndQuotePanel = () => {
    if (selectedQuote) {
      setQuickQuoteParaIdx(selectedQuote.paragraphIndex);
      setQuickQuoteText(selectedQuote.text);
    } else {
      const visible = getVisibleParagraphTarget();
      setQuickQuoteParaIdx(visible.paragraphIndex);
      const firstSentence =
        visible.text.length > 220
          ? `${visible.text.slice(0, 210).trim()}`
          : visible.text;
      setQuickQuoteText(firstSentence);
    }
    setCommandsTab('herramientas');
    setShowSettings(true);
    setShowAmbientMenu(false);
    setShowNightLightMenu(false);
  };

  const handleTextSelection = (enforceMaxGuard = true) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;

    const container = readingMainRef.current;
    const anchorNode = sel.anchorNode;
    const focusNode = sel.focusNode;
    if (
      container &&
      anchorNode &&
      !container.contains(anchorNode) &&
      (!focusNode || !container.contains(focusNode))
    ) {
      return;
    }

    const activeEl = document.activeElement as HTMLElement | null;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')
    ) {
      return;
    }

    const text = extractStructuredSelectionText(sel);
    if (text.length < 1) return;
    if (text.length > 750) {
      if (enforceMaxGuard) {
        sel.removeAllRanges();
        setSelectedQuote(null);
        showCopyGuardNotice(
          'Para proteger los derechos de autor contra copia masiva, seleccioná una frase, diálogo o párrafo (máx. 750 caracteres) para subrayar o crear tarjeta.',
        );
      }
      return;
    }

    const anchorEl = anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement;
    const focusEl = focusNode instanceof Element ? focusNode : focusNode?.parentElement;
    const paraEl =
      anchorEl?.closest('[data-paragraph-index]') ??
      focusEl?.closest('[data-paragraph-index]');
    const pIdx = Number(paraEl?.getAttribute('data-paragraph-index') ?? '0');
    const cId = paraEl?.getAttribute('data-chapter-id') ?? activeChapter?.id ?? '';

    let anchorBottom = window.innerHeight * 0.45;
    let anchorTop = anchorBottom - 24;
    if (sel.rangeCount > 0) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0 || rect.bottom > 0)) {
        anchorBottom = rect.bottom;
        anchorTop = rect.top;
      } else {
        const paraRect = paraEl?.getBoundingClientRect();
        if (paraRect && paraRect.bottom > 0) {
          anchorBottom = paraRect.bottom;
          anchorTop = paraRect.top;
        }
      }
    }

    setSelectedQuote({
      text,
      chapterId: cId,
      paragraphIndex: pIdx,
      anchorBottom,
      anchorTop,
    });
  };

  useEffect(() => {
    if (!selectedQuote) return;
    const measure = () => {
      const h = selectionBarRef.current?.offsetHeight;
      if (h && h > 0) {
        setSelectionBarHeight(h);
      }
    };
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [selectedQuote]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onSelectionChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) return;
        handleTextSelection(false);
      }, 120);
    };
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [activeChapter?.id]);

  const handleReaderCopy = (e: React.ClipboardEvent<HTMLElement>) => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')
    ) {
      return;
    }
    const sel = window.getSelection();
    const selText = extractStructuredSelectionText(sel ?? null);
    if (!selText) return;
    e.preventDefault();
    if (selText.length > 240) {
      showCopyGuardNotice(
        'Copia masiva deshabilitada para proteger la obra. Solo se permiten citas breves (hasta 240 caracteres) con el nombre del autor o autora.',
      );
      return;
    }
    const authorCredit = `${novel.authorName}${novel.coAuthorName ? ` & ${novel.coAuthorName}` : ''}`;
    e.clipboardData.setData(
      'text/plain',
      `“${selText}”\n— ${novel.title}, ${authorCredit} (Noctabooks)`,
    );
    showCopyGuardNotice('Cita breve copiada con atribución oficial de autoría.');
  };

  const applyHighlightColor = (color: HighlightColor) => {
    if (!selectedQuote) return;
    const swatch = HIGHLIGHT_SWATCHES.find((s) => s.color === color);
    onAddHighlight({
      id: `hl_${Date.now()}`,
      novelId: novel.id,
      chapterId: selectedQuote.chapterId,
      paragraphIndex: selectedQuote.paragraphIndex,
      text: selectedQuote.text,
      color,
      createdAt: new Date().toISOString(),
    });
    window.getSelection()?.removeAllRanges();
    setSelectedQuote(null);
    showHighlightConfirm(`Frase subrayada en ${swatch?.label ?? 'color'}.`);
  };

  const handleApplyQuickHighlight = (color: HighlightColor) => {
    if (!activeChapter) return;
    const cleanText = quickQuoteText.trim();
    if (!cleanText) return;
    const swatch = HIGHLIGHT_SWATCHES.find((s) => s.color === color);
    onAddHighlight({
      id: `hl_${Date.now()}`,
      novelId: novel.id,
      chapterId: activeChapter.id,
      paragraphIndex: quickQuoteParaIdx,
      text: cleanText.slice(0, 750),
      color,
      createdAt: new Date().toISOString(),
    });
    showHighlightConfirm(`Subrayado guardado en ${swatch?.label ?? 'color'}.`);
  };

  const handleOpenCommentFromQuote = () => {
    if (!selectedQuote) return;
    setActiveCommentTarget({
      chapterId: selectedQuote.chapterId,
      paragraphIndex: selectedQuote.paragraphIndex,
      quoteSnippet: selectedQuote.text,
    });
    window.getSelection()?.removeAllRanges();
    setSelectedQuote(null);
  };

  const openQuoteCardWithText = (text: string, targetChapterId?: string) => {
    const clean = text.trim();
    if (!clean) return;
    const targetChapter =
      effectiveChapters.find((c) => c.id === targetChapterId) ?? activeChapter;
    const authorCredit = `${novel.authorName}${novel.coAuthorName ? ` & ${novel.coAuthorName}` : ''}`;
    setQuoteCardDraft({
      novelId: novel.id,
      chapterId: targetChapter?.id,
      quoteText: clean,
      novelTitle: novel.title,
      chapterTitle: targetChapter?.title ?? 'Capítulo',
      authorName: authorCredit,
    });
  };

  const handleOpenQuoteCardEditor = () => {
    if (!selectedQuote) return;
    openQuoteCardWithText(selectedQuote.text, selectedQuote.chapterId);
    window.getSelection()?.removeAllRanges();
    setSelectedQuote(null);
  };

  const renderGlossaryTokens = (plainText: string, keyPrefix: string): React.ReactNode => {
    const terms = novel.glossary ?? [];
    if (terms.length === 0) return plainText;

    const sortedTerms = [...terms].sort((a, b) => b.term.length - a.term.length);
    const escapeReg = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(${sortedTerms.map((t) => escapeReg(t.term)).join('|')})`, 'gi');
    const segments = plainText.split(pattern);

    return segments.map((seg, idx) => {
      const matchedTerm = sortedTerms.find((t) => t.term.toLowerCase() === seg.toLowerCase());
      if (!matchedTerm) return <React.Fragment key={`${keyPrefix}_tx_${idx}`}>{seg}</React.Fragment>;
      return (
        <button
          key={`${keyPrefix}_gl_${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveGlossaryEntry(matchedTerm);
          }}
          className="inline underline decoration-dotted decoration-[#D4AF37] underline-offset-4 font-medium hover:text-[#D4AF37] transition-colors cursor-pointer"
          title={`Ver definición de «${matchedTerm.term}»`}
        >
          {seg}
        </button>
      );
    });
  };

  const renderTextLeafWithHighlights = (
    chapter: Chapter,
    text: string,
    pIdx: number,
    keyPrefix: string,
  ): React.ReactNode => {
    const matching = highlights.filter(
      (h) => h.novelId === novel.id && h.chapterId === chapter.id && h.paragraphIndex === pIdx,
    );
    if (matching.length === 0) return renderGlossaryTokens(text, keyPrefix);

    let parts: Array<{ content: string; color?: HighlightColor }> = [{ content: text }];
    for (const hl of matching) {
      const nextParts: Array<{ content: string; color?: HighlightColor }> = [];
      for (const part of parts) {
        if (part.color) {
          nextParts.push(part);
          continue;
        }
        const idx = part.content.indexOf(hl.text);
        if (idx === -1) {
          nextParts.push(part);
        } else {
          if (idx > 0) nextParts.push({ content: part.content.slice(0, idx) });
          nextParts.push({ content: hl.text, color: hl.color });
          if (idx + hl.text.length < part.content.length) {
            nextParts.push({ content: part.content.slice(idx + hl.text.length) });
          }
        }
      }
      parts = nextParts;
    }

    return parts.map((p, i) => {
      if (!p.color) {
        return (
          <React.Fragment key={`${keyPrefix}_t_${i}`}>
            {renderGlossaryTokens(p.content, `${keyPrefix}_s_${i}`)}
          </React.Fragment>
        );
      }
      const swatch = HIGHLIGHT_SWATCHES.find((s) => s.color === p.color);
      return (
        <mark
          key={`${keyPrefix}_hl_${i}`}
          onClick={(e) => {
            e.stopPropagation();
            const markRect = e.currentTarget.getBoundingClientRect();
            setSelectedQuote({
              text: p.content,
              chapterId: chapter.id,
              paragraphIndex: pIdx,
              anchorBottom: markRect.bottom,
              anchorTop: markRect.top,
            });
          }}
          className={`${swatch?.bg ?? 'bg-[#D4AF37]/30'} text-inherit rounded px-0.5 cursor-pointer hover:ring-1 hover:ring-[#D4AF37]`}
          title="Tocá para cambiar color o compartir en tarjeta de cita"
        >
          {p.content}
        </mark>
      );
    });
  };

  const renderInlineHtmlWithHighlights = (
    chapter: Chapter,
    innerHtml: string,
    pIdx: number,
  ): React.ReactNode => {
    if (!innerHtml) return null;
    if (typeof document === 'undefined' || !innerHtml.includes('<')) {
      return renderTextLeafWithHighlights(chapter, innerHtml, pIdx, `p_${pIdx}`);
    }

    const tpl = document.createElement('template');
    tpl.innerHTML = innerHtml;

    const renderDomNode = (node: Node, nodeKey: string): React.ReactNode => {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = node.textContent ?? '';
        if (!txt) return null;
        return renderTextLeafWithHighlights(chapter, txt, pIdx, nodeKey);
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return null;

      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (tag === 'BR') return <br key={nodeKey} />;

      const children = Array.from(el.childNodes).map((child, idx) =>
        renderDomNode(child, `${nodeKey}_${idx}`),
      );

      if (tag === 'STRONG' || tag === 'B') return <strong key={nodeKey}>{children}</strong>;
      if (tag === 'EM' || tag === 'I') return <em key={nodeKey}>{children}</em>;
      if (tag === 'U') return <u key={nodeKey}>{children}</u>;
      if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') {
        return <s key={nodeKey}>{children}</s>;
      }
      if (tag === 'MARK') {
        const hl = el.getAttribute('data-nb-hl') || 'dorado';
        return (
          <mark key={nodeKey} data-nb-hl={hl}>
            {children}
          </mark>
        );
      }
      if (tag === 'SPAN') {
        const color = el.style?.color;
        return (
          <span key={nodeKey} style={color ? { color } : undefined}>
            {children}
          </span>
        );
      }
      return <React.Fragment key={nodeKey}>{children}</React.Fragment>;
    };

    return Array.from(tpl.content.childNodes).map((child, idx) =>
      renderDomNode(child, `p_${pIdx}_n_${idx}`),
    );
  };

  const themeClass =
    paperTheme === 'parchment'
      ? 'paper-texture-parchment'
      : paperTheme === 'ivory'
        ? 'paper-texture-ivory'
        : paperTheme === 'burgundy'
          ? 'paper-texture-burgundy'
          : 'paper-texture-dark';

  const isLightPaper = paperTheme === 'parchment' || paperTheme === 'ivory';
  const fontClass =
    fontChoice === 'cormorant'
      ? 'font-display'
      : fontChoice === 'sans'
        ? 'font-sans'
        : 'font-editorial';

  const chaptersToRender = marathonMode ? effectiveChapters : activeChapter ? [activeChapter] : [];

  const commentChapter = activeCommentTarget
    ? effectiveChapters.find((c) => c.id === activeCommentTarget.chapterId)
    : null;
  const allParagraphComments =
    commentChapter && activeCommentTarget
      ? commentChapter.comments.filter((c) => c.paragraphIndex === activeCommentTarget.paragraphIndex)
      : [];
  const hiddenSpoilerCommentsCount = allParagraphComments.filter((c) => c.isSpoilerOrReread).length;
  const paragraphComments = noSpoilersMode
    ? allParagraphComments.filter((c) => !c.isSpoilerOrReread)
    : allParagraphComments;

  return (
    <div
      ref={immersiveScrollRef}
      onClick={(e) => {
        if (!immersiveMode) return;
        const target = e.target as HTMLElement | null;
        if (
          target?.closest(
            'header, [data-immersive-controls], [role="dialog"], button, a, input, textarea, select, mark',
          )
        ) {
          return;
        }
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        const inHorizontalCenter = e.clientX >= vw * 0.12 && e.clientX <= vw * 0.88;
        const inVerticalCenter = e.clientY >= vh * 0.16 && e.clientY <= vh * 0.84;
        if (inHorizontalCenter && inVerticalCenter) {
          setImmersiveControlsVisible((prev) => !prev);
        }
      }}
      className={`${
        immersiveMode
          ? 'fixed inset-0 z-[70] overflow-y-auto scroll-smooth overscroll-y-contain pb-20'
          : 'min-h-screen overscroll-y-contain pb-24 relative'
      } ${themeClass} transition-colors duration-300`}
    >
      {/* Capa CSS de Filtro de Luz Roja (Modo Lectura Nocturna) */}
      {nightRedLightEnabled && (
        <div
          aria-hidden="true"
          data-testid="night-red-light-overlay"
          className="fixed inset-0 z-[90] pointer-events-none bg-[#DC1414] mix-blend-multiply transition-opacity duration-200"
          style={{ opacity: nightRedLightOpacity }}
        />
      )}

      {/* Sticky Clean Reader Header & Status Bar (se oculta tras 3s en Modo Inmersivo y vuelve al tocar el centro) */}
      <header
        aria-hidden={immersiveMode && !immersiveControlsVisible}
        className={`${
          immersiveMode
            ? `fixed top-0 left-0 right-0 z-[78] transition-all duration-300 ${
                immersiveControlsVisible
                  ? 'translate-y-0 opacity-100'
                  : '-translate-y-full opacity-0 pointer-events-none'
              }`
            : 'sticky top-0 z-40'
        } border-b border-[#3B161E] bg-[#0B090A]/95 backdrop-blur-md text-[#F5EFE6]`}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-2 pb-2.5 space-y-2">
          {/* Fila superior: Volver + Título de la novela y capítulo */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={onBack}
                className="p-2 rounded-lg text-[#C9BFAF] hover:text-[#D4AF37] min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                aria-label="Volver"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <p className="font-display text-lg sm:text-xl font-semibold truncate text-[#F5EFE6]">
                    {novel.title}
                  </p>
                  {novel.isPublicDomain && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF37] shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Dominio Público</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#C9BFAF] truncate flex items-center gap-1.5">
                  <span className="truncate">
                    {marathonMode
                      ? 'Modo Maratón'
                      : totalChapterPages > 1
                        ? `${activeChapter?.title} · Pág. ${safeChapterPageIndex + 1}/${totalChapterPages}`
                        : activeChapter?.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#D4AF37] font-mono-tabular shrink-0">
                    <Moon className="w-3 h-3" />
                    {String(Math.floor(sessionSeconds / 60)).padStart(2, '0')}:
                    {String(sessionSeconds % 60).padStart(2, '0')}
                  </span>
                </p>
              </div>
            </div>

            {/* Indicadores discretos solo si están activos */}
            <div className="hidden sm:flex items-center gap-2 shrink-0 text-[11px] text-[#D4AF37]">
              {audioPlaying && (
                <span className="inline-flex items-center gap-1">
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Audiolibro</span>
                </span>
              )}
              {ambientMode !== 'off' && (
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span className="capitalize">{ambientMode}</span>
                </span>
              )}
              {nightRedLightEnabled && (
                <span className="inline-flex items-center gap-1 text-red-300">
                  <Moon className="w-3.5 h-3.5" />
                  <span>Luz roja</span>
                </span>
              )}
            </div>
          </div>

          {/* Botones debajo del título del capítulo para desplegar barra de comandos, subrayar o crear tarjeta de cita */}
          <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowSettings((prev) => !prev);
                  setShowAmbientMenu(false);
                  setShowNightLightMenu(false);
                }}
                aria-expanded={showSettings}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                  showSettings
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                    : 'border-[#3B161E] bg-[#140F11] text-[#D4AF37] hover:border-[#D4AF37]/60'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Ajustes / Comandos</span>
                {showSettings ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (showSettings && commandsTab === 'herramientas') {
                    setShowSettings(false);
                  } else {
                    openHighlightAndQuotePanel();
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                  showSettings && commandsTab === 'herramientas'
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                    : 'border-[#D4AF37]/45 bg-[#140F11] text-[#F5EFE6] hover:border-[#D4AF37]'
                }`}
                title="Subrayar en 5 colores o crear tarjeta de cita para WhatsApp e Historias"
              >
                <Highlighter className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Subrayar / Cita</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {isOfflineDownloaded && (
                <span className="text-[11px] text-emerald-300 inline-flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  <span className="hidden xs:inline">Offline</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => toggleImmersiveMode(!immersiveMode)}
                aria-pressed={immersiveMode}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap ${
                  immersiveMode
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                    : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37]'
                }`}
                title={
                  immersiveMode
                    ? 'Salir de Modo Inmersivo (Esc)'
                    : 'Activar Modo Inmersivo (oculta barra y controles en 3s)'
                }
              >
                {immersiveMode ? (
                  <Minimize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                )}
                <span>{immersiveMode ? 'Salir Inmersivo' : 'Modo Inmersivo'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Panel Desplegable Unificado de Ajustes y Comandos del Lector */}
        {showSettings && (
          <div className="border-t border-[#3B161E] bg-[#140F11] px-3 sm:px-6 py-4 max-h-[72vh] overflow-y-auto">
            <div className="max-w-4xl mx-auto space-y-4 text-xs">
              {/* Pestañas internas del panel de comandos */}
              <div className="flex items-center justify-between gap-2 flex-wrap border-b border-[#251116] pb-3">
                <div className="inline-flex items-center rounded-xl border border-[#3B161E] bg-[#0B090A] p-1 overflow-x-auto max-w-full">
                  {[
                    { id: 'texto', label: 'Texto y Hoja' },
                    { id: 'audio', label: 'Audio y Noche' },
                    { id: 'herramientas', label: 'Citas y Herramientas' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCommandsTab(tab.id as 'texto' | 'audio' | 'herramientas')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap min-h-[36px] ${
                        commandsTab === tab.id
                          ? 'bg-[#5C1624] text-[#D4AF37] font-semibold'
                          : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] text-[#C9BFAF] hover:text-[#F5EFE6]"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Ocultar</span>
                </button>
              </div>

              {/* TAB 1: Texto, Hoja y Efecto de Página */}
              {commandsTab === 'texto' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <p className="text-[#C9BFAF] mb-2">Tipografía</p>
                      <div className="flex gap-1.5">
                        {[
                          { id: 'lora', label: 'Lora' },
                          { id: 'cormorant', label: 'Editorial' },
                          { id: 'sans', label: 'Moderna' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFontChoice(f.id as FontChoice)}
                            className={`flex-1 rounded-lg py-2 border min-h-[38px] ${
                              fontChoice === f.id
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[#C9BFAF] mb-2 font-mono-tabular">Tamaño ({fontSize}px)</p>
                      <input
                        type="range"
                        min="15"
                        max="23"
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        className="w-full accent-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <p className="text-[#C9BFAF] mb-2 font-mono-tabular">Interlineado ({lineHeight})</p>
                      <input
                        type="range"
                        min="1.5"
                        max="2.2"
                        step="0.05"
                        value={lineHeight}
                        onChange={(e) => setLineHeight(Number(e.target.value))}
                        className="w-full accent-[#D4AF37]"
                      />
                    </div>

                    <div>
                      <p className="text-[#C9BFAF] mb-2">Textura y color de hoja</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { id: 'dark', label: 'Negro', color: '#0B090A' },
                          { id: 'burgundy', label: 'Vino', color: '#290D14' },
                          { id: 'parchment', label: 'Hoja', color: '#F4ECD8' },
                          { id: 'ivory', label: 'Marfil', color: '#FAF6EE' },
                        ].map((bg) => (
                          <button
                            key={bg.id}
                            type="button"
                            onClick={() => setPaperTheme(bg.id as PaperTheme)}
                            className={`rounded-lg py-2 text-[11px] font-medium border min-h-[38px] ${
                              paperTheme === bg.id ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]' : 'border-[#3B161E]'
                            }`}
                            style={{
                              backgroundColor: bg.color,
                              color: bg.id === 'parchment' || bg.id === 'ivory' ? '#231B16' : '#F5EFE6',
                            }}
                          >
                            {bg.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Interruptor discreto: Letra capital decorativa (desactivada por defecto) */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2A1318] bg-[#0B090A] px-3.5 py-2.5">
                    <span className="text-xs text-[#E3D8CA]">
                      Letra capital decorativa (primera letra grande)
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={decorativeDropCap}
                      aria-label="Letra capital decorativa (primera letra grande)"
                      onClick={() => setDecorativeDropCap((prev) => !prev)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        decorativeDropCap ? 'bg-[#D4AF37]' : 'bg-[#2B141A] border border-[#3B161E]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          decorativeDropCap
                            ? 'translate-x-4.5 bg-[#0B090A]'
                            : 'translate-x-1 bg-[#9C8D80]'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Selector: Efecto al pasar de página / capítulo */}
                  <div className="pt-3 border-t border-[#2A1318] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[#D4AF37] font-semibold">
                          Efecto al pasar de página / capítulo
                        </p>
                        <p className="text-[11px] text-[#9C8D80]">
                          {
                            PAGE_TURN_EFFECT_OPTIONS.find((opt) => opt.id === pageTurnEffect)
                              ?.description
                          }
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSettings(false);
                          triggerPageTurnEffect(pageTurnEffect, 'forward');
                        }}
                        className="min-h-[36px] rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-1.5 text-[11px] font-semibold text-[#D4AF37] hover:bg-[#701B2D] whitespace-nowrap"
                      >
                        Probar efecto
                      </button>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Efecto al pasar de página / capítulo"
                      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2"
                    >
                      {PAGE_TURN_EFFECT_OPTIONS.map((opt) => {
                        const selected = pageTurnEffect === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              setPageTurnEffect(opt.id);
                              triggerPageTurnEffect(opt.id, 'forward');
                            }}
                            className={`min-h-[40px] rounded-xl px-3 py-2 text-left border transition-colors flex items-center justify-between gap-2 ${
                              selected
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                            }`}
                          >
                            <span className="text-[11px] font-medium leading-tight">
                              {opt.label}
                            </span>
                            {selected && <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tonalidad y accesibilidad visual de toda la aplicación */}
                  {onChangeAppTheme && (
                    <div className="pt-3 border-t border-[#2A1318]">
                      <ThemeAccessibilitySelector
                        value={appTheme}
                        onChange={(nextTheme) => {
                          onChangeAppTheme(nextTheme);
                          const matched = APP_THEME_OPTIONS.find((opt) => opt.id === nextTheme);
                          if (matched) {
                            setPaperTheme(matched.suggestedReaderPaper);
                          }
                        }}
                        variant="compact"
                        title="Tonalidad visual de toda la app (Accesibilidad)"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Audiolibro, Sonidos Ambiente y Luz Roja Nocturna */}
              {commandsTab === 'audio' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Audiolibro */}
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[#D4AF37] font-semibold">
                        <Headphones className="w-4 h-4" />
                        <span>Audiolibro Noctabooks Plus</span>
                      </div>
                      <p className="text-[11px] text-[#A89A8E] leading-relaxed">
                        Escuchá el capítulo en voz alta con selector de acento, velocidad y temporizador de apagado.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPlusUser) {
                          setShowPlusGateModal(true);
                        } else {
                          setShowAudioPlayer((prev) => !prev);
                          setShowSettings(false);
                        }
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-3.5 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
                    >
                      <Headphones className="w-4 h-4" />
                      <span>
                        {showAudioPlayer && isPlusUser
                          ? 'Ocultar reproductor'
                          : 'Escuchar Audiolibro 🎧'}
                      </span>
                    </button>
                  </div>

                  {/* Sonidos Ambiente */}
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[#D4AF37] font-semibold">
                        {ambientMode !== 'off' ? (
                          <Volume2 className="w-4 h-4" />
                        ) : (
                          <VolumeX className="w-4 h-4" />
                        )}
                        <span>Sonidos Ambiente</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#C9BFAF]">
                        {Math.round(ambientVolume * 100)}%
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'lluvia', label: 'Lluvia' },
                        { id: 'chimenea', label: 'Chimenea' },
                        { id: 'biblioteca', label: 'Biblioteca' },
                        { id: 'piano', label: 'Piano' },
                        { id: 'off', label: 'Apagar' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectAmbient(opt.id as AmbientMode)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium border text-left flex items-center justify-between min-h-[34px] ${
                            ambientMode === opt.id
                              ? 'bg-[#5C1624] text-[#D4AF37] border-[#D4AF37]/60'
                              : 'bg-[#140F11] text-[#E3D8CA] border-[#251116] hover:border-[#D4AF37]/40'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {ambientMode === opt.id && <Check className="w-3 h-3" />}
                        </button>
                      ))}
                    </div>

                    <input
                      type="range"
                      min="0.05"
                      max="0.85"
                      step="0.05"
                      value={ambientVolume}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setAmbientVolume(val);
                        ambientAudio.setVolume(val);
                      }}
                      aria-label="Volumen de sonido ambiente"
                      className="w-full accent-[#D4AF37]"
                    />
                  </div>

                  {/* Modo Lectura Nocturna (Luz Roja) */}
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[#D4AF37] font-semibold">
                        <Moon className={`w-4 h-4 ${nightRedLightEnabled ? 'text-red-300' : 'text-[#D4AF37]'}`} />
                        <span>Luz Roja Nocturna</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setNightRedLightEnabled((prev) => !prev)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                          nightRedLightEnabled
                            ? 'border-red-400/60 bg-[#5C1624] text-red-200'
                            : 'border-[#3B161E] bg-[#140F11] text-[#9C8D80]'
                        }`}
                      >
                        {nightRedLightEnabled ? 'Activo' : 'Apagado'}
                      </button>
                    </div>

                    <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                      <span>Intensidad</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        {Math.round(nightRedLightOpacity * 100)}%
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0.10"
                      max="0.80"
                      step="0.05"
                      value={nightRedLightOpacity}
                      onChange={(e) => {
                        setNightRedLightOpacity(Number(e.target.value));
                        if (!nightRedLightEnabled) setNightRedLightEnabled(true);
                      }}
                      aria-label="Intensidad de luz roja nocturna"
                      className="w-full accent-[#D4AF37]"
                    />

                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: 'Suave', value: 0.2 },
                        { label: 'Medio', value: 0.4 },
                        { label: 'Intenso', value: 0.65 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setNightRedLightOpacity(preset.value);
                            setNightRedLightEnabled(true);
                          }}
                          className={`rounded-lg py-1.5 text-[11px] border transition-colors ${
                            nightRedLightEnabled && Math.abs(nightRedLightOpacity - preset.value) < 0.03
                              ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37] font-semibold'
                              : 'border-[#251116] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Subrayado / Citas y Herramientas del Lector */}
              {commandsTab === 'herramientas' && (
                <div className="space-y-4">
                  {/* Botones de herramientas de lectura */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotebook(true);
                        setShowSettings(false);
                      }}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors min-h-[42px] ${
                        privateNote.trim().length > 0
                          ? 'border-[#D4AF37]/70 bg-[#5C1624] text-[#D4AF37]'
                          : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]'
                      }`}
                    >
                      <NotebookPen className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      <span>Libreta privada</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNoSpoilersMode((prev) => !prev)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors min-h-[42px] ${
                        noSpoilersMode
                          ? 'border-[#D4AF37]/70 bg-[#5C1624] text-[#D4AF37]'
                          : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]'
                      }`}
                    >
                      {noSpoilersMode ? (
                        <EyeOff className="w-4 h-4 shrink-0" />
                      ) : (
                        <Eye className="w-4 h-4 shrink-0" />
                      )}
                      <span>{noSpoilersMode ? 'Sin spoilers' : 'Ver spoilers'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMarathonMode(!marathonMode)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors min-h-[42px] ${
                        marathonMode
                          ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                          : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]'
                      }`}
                    >
                      <BookOpenText className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      <span>{marathonMode ? 'Maratón activo' : 'Modo Maratón'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleImmersiveMode(true)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border border-[#3B161E] bg-[#0B090A] text-[#D4AF37] hover:border-[#D4AF37] transition-colors min-h-[42px]"
                    >
                      <Maximize2 className="w-4 h-4 shrink-0" />
                      <span>Modo Inmersivo</span>
                    </button>

                    {novel.characters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenCharacterStudio(novel.id);
                          setShowSettings(false);
                        }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37] transition-colors min-h-[42px]"
                      >
                        <GitFork className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        <span>Personajes y Árbol</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDownloadOffline(novel)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border transition-colors min-h-[42px] ${
                        isOfflineDownloaded
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                          : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]'
                      }`}
                    >
                      {isOfflineDownloaded ? (
                        <Check className="w-4 h-4 shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      )}
                      <span>{isOfflineDownloaded ? 'Offline listo' : 'Guardar offline'}</span>
                    </button>

                    {activeChapter && (
                      <button
                        type="button"
                        onClick={() => {
                          onReportChapter(activeChapter.id, `${novel.title} · ${activeChapter.title}`);
                          setShowSettings(false);
                        }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-red-400 hover:border-red-500/40 transition-colors min-h-[42px]"
                      >
                        <Flag className="w-4 h-4 shrink-0" />
                        <span>Denunciar capítulo</span>
                      </button>
                    )}
                  </div>

                  {/* Subrayado en 5 colores y Citas del capítulo */}
                  {(() => {
                    const chapterHighlights = highlights.filter(
                      (h) => h.novelId === novel.id && (!activeChapter || h.chapterId === activeChapter.id),
                    );
                    const selectableParas = (activeChapter?.paragraphs ?? [])
                      .map((text, idx) => ({
                        text: stripEditorialMarkupToPlainText(text),
                        idx,
                      }))
                      .filter((item) => item.text && !isDividerParagraph(item.text));
                    const activeQuickValue =
                      quickQuoteText ||
                      selectedQuote?.text ||
                      selectableParas.find((p) => p.idx === quickQuoteParaIdx)?.text ||
                      selectableParas[0]?.text ||
                      '';

                    return (
                      <div className="rounded-xl border border-[#D4AF37]/35 bg-[#0B090A] p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                            <Quote className="w-3.5 h-3.5" />
                            <span>Subrayado en 5 colores y Tarjetas de Citas ({chapterHighlights.length})</span>
                          </span>
                          <span className="text-[11px] text-[#9C8D80]">
                            Seleccioná palabras en el texto o elegí un fragmento abajo
                          </span>
                        </div>

                        {/* Estudio rápido desde la barra superior para subrayar o crear tarjeta para Historias y WhatsApp */}
                        {selectableParas.length > 0 && (
                          <div className="rounded-xl border border-[#2B141A] bg-[#140F11] p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="flex items-center gap-2 text-[11px] text-[#C9BFAF]">
                                <span>Párrafo:</span>
                                <select
                                  value={quickQuoteParaIdx}
                                  onChange={(e) => {
                                    const nextIdx = Number(e.target.value);
                                    setQuickQuoteParaIdx(nextIdx);
                                    const nextPara = stripEditorialMarkupToPlainText(
                                      activeChapter?.paragraphs[nextIdx] ?? '',
                                    );
                                    setQuickQuoteText(
                                      nextPara.length > 220 ? nextPara.slice(0, 210).trim() : nextPara,
                                    );
                                  }}
                                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2 py-1 text-[11px] text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                                >
                                  {selectableParas.map((p, order) => (
                                    <option key={p.idx} value={p.idx}>
                                      Párrafo {order + 1}: {p.text.slice(0, 42)}…
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <button
                                type="button"
                                onClick={() => {
                                  const full = stripEditorialMarkupToPlainText(
                                    activeChapter?.paragraphs[quickQuoteParaIdx] ?? '',
                                  );
                                  setQuickQuoteText(full.slice(0, 750));
                                }}
                                className="text-[11px] text-[#D4AF37] hover:underline"
                              >
                                Usar párrafo completo
                              </button>
                            </div>

                            <textarea
                              rows={2}
                              value={activeQuickValue}
                              onChange={(e) => setQuickQuoteText(e.target.value)}
                              placeholder="Escribí o ajustá aquí la palabra o frase que querés subrayar o compartir..."
                              className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#6E625B] focus:border-[#D4AF37] focus:outline-none resize-none"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-medium text-[#E3D8CA]">Subrayar:</span>
                                {HIGHLIGHT_SWATCHES.map((sw) => (
                                  <button
                                    key={sw.color}
                                    type="button"
                                    onClick={() => handleApplyQuickHighlight(sw.color)}
                                    className="w-7 h-7 rounded-full border-2 border-[#F5EFE6]/85 hover:scale-110 transition-transform"
                                    style={{ backgroundColor: sw.hex }}
                                    title={`Subrayar en ${sw.label}`}
                                    aria-label={`Subrayar frase en ${sw.label}`}
                                  />
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  const textToUse = activeQuickValue.trim();
                                  if (!textToUse) return;
                                  openQuoteCardWithText(textToUse, activeChapter?.id);
                                  setShowSettings(false);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[38px]"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Crear Tarjeta / Compartir (Historias y WhatsApp)</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {chapterHighlights.length > 0 && (
                          <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                            {chapterHighlights.map((hl) => {
                              const swatch = HIGHLIGHT_SWATCHES.find((s) => s.color === hl.color);
                              return (
                                <div
                                  key={hl.id}
                                  className="rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 flex items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: swatch?.hex ?? '#D4AF37' }}
                                    />
                                    <p className="text-[11px] italic text-[#E3D8CA] truncate">
                                      «{hl.text}»
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      openQuoteCardWithText(hl.text, hl.chapterId);
                                      setShowSettings(false);
                                    }}
                                    className="rounded-md bg-[#D4AF37] px-2.5 py-1 text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] whitespace-nowrap shrink-0"
                                  >
                                    Crear tarjeta
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Auto-bookmark restored notification */}
      {bookmarkToast && (
        <div className="max-w-2xl mx-auto px-5 sm:px-8 pt-5">
          <div className="rounded-xl border border-[#D4AF37]/50 bg-[#140F11] px-4 py-2.5 text-xs text-[#D4AF37] flex items-center gap-2">
            <BookmarkCheck className="w-4 h-4 shrink-0" />
            <span>{bookmarkToast}</span>
          </div>
        </div>
      )}

      {/* Copy / Right-click copyright protection toast */}
      {copyGuardToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[88] w-[92vw] max-w-md rounded-xl border border-[#D4AF37]/60 bg-[#140F11]/95 px-4 py-3 text-xs text-[#F5EFE6] shadow-2xl flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>{copyGuardToast}</span>
        </div>
      )}

      {/* Highlight saved toast */}
      {highlightConfirmToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[88] w-[90vw] max-w-sm rounded-xl border border-[#D4AF37]/70 bg-[#140F11]/95 px-4 py-2.5 text-xs text-[#D4AF37] shadow-2xl flex items-center justify-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{highlightConfirmToast}</span>
        </div>
      )}

      {/* Main Reading Canvas (protected against right-click & bulk copying) */}
      <main
        ref={readingMainRef}
        className={`relative max-w-2xl mx-auto px-5 sm:px-8 ${
          isLightPaper ? 'reader-prose-light nb-paper-light' : 'reader-prose-dark nb-paper-dark'
        } ${
          immersiveMode ? 'pt-20 sm:pt-24 pb-24' : 'pt-10'
        } space-y-14 transition-opacity duration-200 ${
          chapterTransitioning ? 'opacity-50' : 'opacity-100'
        }`}
        style={{ color: isLightPaper ? '#231B16' : '#F5EFE6' }}
        onMouseUp={() => handleTextSelection(true)}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) {
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }
        }}
        onTouchEnd={(e) => {
          if (
            immersiveMode &&
            touchStartRef.current &&
            !marathonMode &&
            (totalChapterPages > 1 || novel.chapters.length > 1)
          ) {
            const t = e.changedTouches[0];
            if (t) {
              const dx = t.clientX - touchStartRef.current.x;
              const dy = t.clientY - touchStartRef.current.y;
              if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.35) {
                if (dx < 0) {
                  handleAdvanceReader();
                } else if (dx > 0) {
                  handlePrevReader();
                }
              }
            }
          }
          touchStartRef.current = null;
          setTimeout(() => handleTextSelection(true), 90);
        }}
        onCopy={handleReaderCopy}
        onContextMenu={(e) => {
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed && sel.toString().trim().length >= 1) {
            // Preserve active selection so user can tap the highlight / quote bar without disruption
            handleTextSelection(true);
            return;
          }
          e.preventDefault();
          showCopyGuardNotice(
            'Clic derecho deshabilitado para proteger los derechos de autor. Seleccioná frases cortas para subrayar o compartir cita.',
          );
        }}
      >
        <PageTurnTransitionStage
          outgoing={outgoingPage}
          isLightPaper={isLightPaper}
          fontClass={fontClass}
          fontSize={fontSize}
          lineHeight={lineHeight}
          onAnimationComplete={() => setOutgoingPage(null)}
        />

        <motion.div
          key={`stage_${pageTransitionKey}_${activeChapter?.id || 'empty'}`}
          initial={
            pageTransitionKey === 0
              ? false
              : pageTurnEffect === 'smooth'
                ? { opacity: 0, x: transitionDirection === 'forward' ? 24 : -24 }
                : pageTurnEffect === 'fire'
                  ? { opacity: 0.25, scale: 0.99 }
                  : pageTurnEffect === 'crumple'
                    ? { opacity: 0.2, scale: 0.95 }
                    : { opacity: 0.35 }
          }
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{
            duration: pageTurnEffect === 'smooth' ? 0.22 : 0.48,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="space-y-14"
        >
        {chaptersToRender.map((chapter) => {
          const isCurrentChapter = activeChapter?.id === chapter.id;
          const isFirstPageOfChapter = marathonMode || !isCurrentChapter || safeChapterPageIndex === 0;
          const isLastPageOfChapter =
            marathonMode || !isCurrentChapter || safeChapterPageIndex >= totalChapterPages - 1;
          const itemsToRender =
            !marathonMode && isCurrentChapter
              ? currentChapterPage?.items ?? []
              : chapter.paragraphs.map((text, paragraphIndex) => ({ paragraphIndex, text }));

          return (
          <article key={chapter.id} className="space-y-6">
            {isFirstPageOfChapter ? (
            <div className="border-b pb-5" style={{ borderColor: isLightPaper ? '#D6CEBE' : '#2E161C' }}>
              <p className="text-xs tracking-widest uppercase text-[#D4AF37] mb-2">
                {novel.title} · {novel.authorName}
                {novel.coAuthorName ? ` & ${novel.coAuthorName}` : ''}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold">
                {chapter.title}
              </h1>

              {(novel.tropes?.length || novel.triggerWarnings?.length) ? (
                <div className="mt-2.5 space-y-1 text-[11px]">
                  {novel.tropes && novel.tropes.length > 0 && (
                    <p className="text-[#D4AF37] font-medium">
                      Tropes: {novel.tropes.join(' · ')}
                    </p>
                  )}
                  {novel.triggerWarnings && novel.triggerWarnings.length > 0 && (
                    <p className={isLightPaper ? 'text-amber-800' : 'text-amber-300/90'}>
                      <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />
                      Advertencias de contenido: {novel.triggerWarnings.join(' · ')}
                    </p>
                  )}
                </div>
              ) : null}

              {chapter.soundtrack && (
                <div
                  className={`mt-3 flex items-center gap-2 text-xs ${
                    isLightPaper ? 'text-stone-700' : 'text-[#E3D8CA]'
                  }`}
                >
                  <Music2 className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>
                    Banda sonora sugerida: <em className="text-[#D4AF37]">{chapter.soundtrack}</em>
                  </span>
                </div>
              )}

              {chapter.id.startsWith('synopsis_intro_') && totalChapterPages > 1 && (
                <div className="mt-3.5 flex items-center justify-between rounded-xl border border-[#D4AF37]/45 bg-[#5C1624]/20 px-3.5 py-2">
                  <span className="text-xs text-[#D4AF37] font-semibold">
                    Sinopsis de la obra · Página {safeChapterPageIndex + 1} de {totalChapterPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeChapterPageIndex === 0}
                      onClick={handlePrevReader}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-xs text-[#F5EFE6] hover:border-[#D4AF37] disabled:opacity-30"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Anterior</span>
                    </button>
                    <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
                      {safeChapterPageIndex + 1} / {totalChapterPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeChapterPageIndex >= totalChapterPages - 1}
                      onClick={handleAdvanceReader}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-xs text-[#F5EFE6] hover:border-[#D4AF37] disabled:opacity-30"
                    >
                      <span>Siguiente</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                    </button>
                  </div>
                </div>
              )}

              {!immersiveMode && (
                <p className={`text-xs mt-2 ${isLightPaper ? 'text-stone-600' : 'text-[#A89A8E]'}`}>
                  Tocá cualquier párrafo para abrir comentarios{novel.glossary && novel.glossary.length > 0 ? ', o tocá las palabras subrayadas para abrir el glosario flotante' : ''}.
                </p>
              )}
            </div>
            ) : (
            <div
              className="border-b pb-3 flex items-center justify-between gap-3 text-xs"
              style={{ borderColor: isLightPaper ? '#D6CEBE' : '#2E161C' }}
            >
              <span className="truncate text-[#D4AF37] uppercase tracking-wider font-medium">
                {chapter.title}
              </span>
              <div className="flex items-center gap-2">
                {totalChapterPages > 1 && (
                  <button
                    type="button"
                    disabled={safeChapterPageIndex === 0}
                    onClick={handlePrevReader}
                    className="p-1 rounded border border-[#3B161E] bg-[#0B090A] text-[#F5EFE6] hover:border-[#D4AF37] disabled:opacity-30"
                    title="Página anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#D4AF37]" />
                  </button>
                )}
                <span
                  className={`font-mono-tabular shrink-0 ${
                    isLightPaper ? 'text-stone-600' : 'text-[#A89A8E]'
                  }`}
                >
                  Página {safeChapterPageIndex + 1} de {totalChapterPages}
                </span>
                {totalChapterPages > 1 && (
                  <button
                    type="button"
                    disabled={safeChapterPageIndex >= totalChapterPages - 1}
                    onClick={handleAdvanceReader}
                    className="p-1 rounded border border-[#3B161E] bg-[#0B090A] text-[#F5EFE6] hover:border-[#D4AF37] disabled:opacity-30"
                    title="Siguiente página"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                  </button>
                )}
              </div>
            </div>
            )}

            <div className={`space-y-6 ${fontClass}`} style={{ fontSize: `${fontSize}px`, lineHeight }}>
              {itemsToRender.map(({ paragraphIndex: pIdx, text: para }) => {
                if (isManualPageBreakLine(para)) {
                  return (
                    <div
                      key={pIdx}
                      data-paragraph-index={pIdx}
                      data-chapter-id={chapter.id}
                      className="py-4 flex items-center justify-center gap-4 select-none"
                      aria-label="Salto de página"
                    >
                      <span className="h-px w-16 bg-[#D4AF37]/40" />
                      <span className="text-[11px] uppercase tracking-widest text-[#D4AF37]/80">
                        {dividerSymbol}
                      </span>
                      <span className="h-px w-16 bg-[#D4AF37]/40" />
                    </div>
                  );
                }

                if (isDividerParagraph(para)) {
                  const sym =
                    SCENE_DIVIDERS.find((d) => d.id === (chapter.sceneDivider || novel.sceneDivider || 'luna'))
                      ?.symbol ?? '☾';
                  return (
                    <div
                      key={pIdx}
                      data-paragraph-index={pIdx}
                      data-chapter-id={chapter.id}
                      className="py-3 flex items-center justify-center gap-4 select-none"
                      aria-label="Separador de escena"
                    >
                      <span className="h-px w-16 bg-[#D4AF37]/40" />
                      <span className="text-lg text-[#D4AF37]">{sym}</span>
                      <span className="h-px w-16 bg-[#D4AF37]/40" />
                    </div>
                  );
                }

                const parsedBlock = parseStoredParagraphBlock(para);

                if (parsedBlock.kind === 'divider') {
                  return (
                    <div
                      key={pIdx}
                      data-paragraph-index={pIdx}
                      data-chapter-id={chapter.id}
                      className="nb-ornamental-divider-gold py-3 text-center select-none font-display font-semibold tracking-[0.14em] text-[#D4AF37]"
                      aria-label="Separador ornamental"
                    >
                      {parsedBlock.dividerText || '─── ✦ ───'}
                    </div>
                  );
                }

                const visibleComments = noSpoilersMode
                  ? chapter.comments.filter((c) => c.paragraphIndex === pIdx && !c.isSpoilerOrReread)
                  : chapter.comments.filter((c) => c.paragraphIndex === pIdx);
                const paraCommentCount = visibleComments.length;
                const isBeingReadAloud =
                  audioPlaying && activeChapter?.id === chapter.id && audioParagraphIdx === pIdx;

                const alignClass =
                  parsedBlock.align === 'center'
                    ? 'text-center'
                    : parsedBlock.align === 'justify'
                      ? 'text-justify'
                      : '';
                const useDropCap =
                  decorativeDropCap &&
                  pIdx === 0 &&
                  parsedBlock.kind === 'paragraph' &&
                  parsedBlock.align === 'left';

                return (
                  <div
                    key={pIdx}
                    data-paragraph-index={pIdx}
                    data-chapter-id={chapter.id}
                    className={`group relative pr-9 transition-colors rounded-lg ${
                      isBeingReadAloud ? 'bg-[#D4AF37]/10 px-3 py-1.5 -mx-3 border-l-2 border-[#D4AF37]' : ''
                    }`}
                  >
                    {parsedBlock.kind === 'box' ? (
                      <blockquote data-nb-box={parsedBlock.boxType}>
                        {renderInlineHtmlWithHighlights(chapter, parsedBlock.innerHtml, pIdx)}
                      </blockquote>
                    ) : parsedBlock.kind === 'checklist' ? (
                      <div
                        data-nb-check={parsedBlock.checked ? '1' : '0'}
                        className="flex items-start gap-2.5"
                      >
                        <span
                          data-nb-check-toggle="1"
                          aria-hidden="true"
                          className="pointer-events-none"
                        >
                          {parsedBlock.checked ? '✓' : ''}
                        </span>
                        <span data-nb-check-text="1">
                          {renderInlineHtmlWithHighlights(chapter, parsedBlock.innerHtml, pIdx)}
                        </span>
                      </div>
                    ) : (
                      <p
                        className={`${alignClass} ${
                          useDropCap
                            ? 'first-letter:text-5xl first-letter:font-display first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#D4AF37]'
                            : ''
                        }`.trim()}
                      >
                        {renderInlineHtmlWithHighlights(chapter, parsedBlock.innerHtml, pIdx)}
                      </p>
                    )}
                    <button
                      onClick={() =>
                        setActiveCommentTarget({
                          chapterId: chapter.id,
                          paragraphIndex: pIdx,
                        })
                      }
                      className={`select-none absolute right-0 top-1 flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] transition-opacity ${
                        paraCommentCount > 0
                          ? 'opacity-100 text-[#D4AF37] bg-[#5C1624]/40'
                          : 'opacity-40 group-hover:opacity-100 text-[#9C8D80] hover:text-[#D4AF37]'
                      }`}
                      title="Comentarios en este párrafo"
                      aria-label={`Comentarios del párrafo ${pIdx + 1}`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      {paraCommentCount > 0 && (
                        <span className="font-mono-tabular">{paraCommentCount}</span>
                      )}
                    </button>
                  </div>
                );
              })}

              {isLastPageOfChapter ? (
                <div className="pt-2 flex items-center justify-center gap-4 select-none opacity-80">
                  <span className="h-px w-12 bg-[#D4AF37]/30" />
                  <span className="text-sm text-[#D4AF37]">{dividerSymbol}</span>
                  <span className="h-px w-12 bg-[#D4AF37]/30" />
                </div>
              ) : (
                <div className="pt-2 flex items-center justify-center gap-3 select-none opacity-75 text-[11px]">
                  <span className="h-px w-10 bg-[#D4AF37]/30" />
                  <span className="font-mono-tabular text-[#D4AF37]">
                    Página {safeChapterPageIndex + 1} / {totalChapterPages}
                  </span>
                  <span className="h-px w-10 bg-[#D4AF37]/30" />
                </div>
              )}
            </div>

            {/* Encuesta dentro del capítulo */}
            {isLastPageOfChapter && chapter.poll && (
              <div
                className={`mt-10 rounded-2xl border p-6 ${
                  isLightPaper
                    ? 'border-[#C9BCAA] bg-[#EBE1CC]'
                    : 'border-[#5C1624] bg-[#140F11]'
                }`}
              >
                <p className="text-xs tracking-widest uppercase text-[#D4AF37] mb-1">
                  Encuesta del capítulo
                </p>
                <h3 className="font-display text-2xl font-semibold mb-4">
                  {chapter.poll.question}
                </h3>
                <div className="space-y-2.5">
                  {chapter.poll.options.slice(0, 4).map((opt) => {
                    const total = chapter.poll!.options.reduce((s, o) => s + o.votes, 0);
                    const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
                    const voted = chapter.poll!.userVotedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => onVotePoll(novel.id, chapter.id, opt.id)}
                        className={`w-full text-left rounded-xl border p-3.5 relative overflow-hidden transition-colors ${
                          voted
                            ? 'border-[#D4AF37]'
                            : isLightPaper
                              ? 'border-[#C9BCAA]'
                              : 'border-[#3B161E]'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-[#D4AF37]/20 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 text-sm">
                          <span className="font-medium">{opt.label}</span>
                          <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
                            {pct}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Me gusta + 5 Reacciones rápidas al final del capítulo */}
            {isLastPageOfChapter && (
            <div
              className={`mt-8 rounded-2xl border p-5 space-y-4 ${
                isLightPaper
                  ? 'border-[#C9BCAA] bg-[#EBE1CC]'
                  : 'border-[#3B161E] bg-[#140F11]'
              }`}
            >
              {(() => {
                const directLikes = Array.isArray(chapter.likedByUserIds)
                  ? chapter.likedByUserIds.length
                  : Math.max(0, Number(chapter.likesCount) || 0);
                const userLiked = Boolean(
                  currentUserId && chapter.likedByUserIds?.includes(currentUserId),
                );
                const reactionsTotal = Object.values(
                  chapterReactions[chapter.id]?.counts ?? {
                    destroyed: 0,
                    fire: 0,
                    shocked: 0,
                    next_now: 0,
                    love_hate: 0,
                  },
                ).reduce((acc, n) => acc + n, 0);
                const totalLikesAndReactions = directLikes + reactionsTotal;

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {onToggleChapterLike && (
                          <button
                            type="button"
                            onClick={() => onToggleChapterLike(novel.id, chapter.id)}
                            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors min-h-[40px] ${
                              userLiked
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0] shadow-sm'
                                : isLightPaper
                                  ? 'border-[#C9BCAA] bg-[#FAF6EE] text-[#231B16] hover:border-[#5C1624]'
                                  : 'border-[#5C1624] bg-[#0B090A] text-[#FAF3E0] hover:border-[#D4AF37]'
                            }`}
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                userLiked ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#D4AF37]'
                              }`}
                            />
                            <span>{userLiked ? 'Te gustó' : 'Me gusta'}</span>
                            <span className="font-mono-tabular text-[#D4AF37]">
                              {directLikes}
                            </span>
                          </button>
                        )}
                        <p className="text-xs uppercase tracking-wider text-[#D4AF37] font-semibold">
                          Reacciones rápidas al terminar
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-mono-tabular ${
                          isLightPaper ? 'text-stone-600' : 'text-[#9C8D80]'
                        }`}
                      >
                        {totalLikesAndReactions} likes y reacciones en este capítulo
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {CHAPTER_REACTION_META.map((meta) => {
                        const state = chapterReactions[chapter.id];
                        const count = state?.counts[meta.key] ?? 0;
                        const active = state?.userReaction === meta.key;
                        return (
                          <button
                            key={meta.key}
                            type="button"
                            onClick={() => onToggleChapterReaction(chapter.id, meta.key)}
                            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors min-h-[40px] ${
                              active
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                                : isLightPaper
                                  ? 'border-[#C9BCAA] bg-[#FAF6EE] text-[#231B16] hover:border-[#5C1624]'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]/60'
                            }`}
                          >
                            <span>{meta.emoji}</span>
                            <span>{meta.label}</span>
                            <span className="font-mono-tabular font-semibold text-[#D4AF37]">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
            )}

            {/* Comentarios generales del capítulo */}
            {isLastPageOfChapter && !immersiveMode && (() => {
              const allGeneral = chapter.comments.filter((c) => c.paragraphIndex < 0);
              const visibleGeneral = noSpoilersMode
                ? allGeneral.filter((c) => !c.isSpoilerOrReread)
                : allGeneral;
              const paragraphCommentsTotal = chapter.comments.length - allGeneral.length;
              const draftText = generalCommentDrafts[chapter.id] ?? '';
              const isSpoiler = Boolean(generalCommentSpoilers[chapter.id]);
              const modError = generalCommentErrors[chapter.id] ?? null;

              return (
                <section
                  className={`mt-5 rounded-2xl border p-5 space-y-4 ${
                    isLightPaper
                      ? 'border-[#C9BCAA] bg-[#EBE1CC]'
                      : 'border-[#3B161E] bg-[#140F11]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                      <h3 className="font-display text-xl font-semibold">
                        Comentarios del capítulo ({chapter.comments.length})
                      </h3>
                    </div>
                    <span
                      className={`text-[11px] font-mono-tabular ${
                        isLightPaper ? 'text-stone-600' : 'text-[#9C8D80]'
                      }`}
                    >
                      {allGeneral.length} generales · {paragraphCommentsTotal} por párrafo
                    </span>
                  </div>

                  {visibleGeneral.length === 0 ? (
                    <p
                      className={`text-xs ${
                        isLightPaper ? 'text-stone-700' : 'text-[#9C8D80]'
                      }`}
                    >
                      {allGeneral.length > 0 && noSpoilersMode
                        ? 'Los comentarios generales de este capítulo están ocultos por el Modo Sin Spoilers.'
                        : 'Dejá tu opinión general sobre este capítulo para el autor o autora.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {visibleGeneral.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-xl border p-3.5 ${
                            isLightPaper
                              ? 'border-[#C9BCAA] bg-[#FAF6EE] text-[#231B16]'
                              : 'border-[#2B141A] bg-[#0B090A] text-[#F5EFE6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1">
                            <span className="font-semibold text-[#D4AF37]">
                              {c.authorName}
                              {c.isSpoilerOrReread && (
                                <span className="ml-2 text-[10px] font-normal text-amber-300">
                                  · Spoilers
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  isLightPaper ? 'text-stone-500' : 'text-[#8D7D72]'
                                }
                              >
                                {c.createdAt}
                              </span>
                              {onReportComment && (
                                <button
                                  type="button"
                                  onClick={() => onReportComment(c.id, c.authorName, c.text)}
                                  className="inline-flex items-center gap-1 rounded border border-[#3B161E] px-2 py-0.5 text-[10px] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                                >
                                  <Flag className="w-2.5 h-2.5" />
                                  <span>Denunciar</span>
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed">{c.text}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setGeneralCommentErrors((prev) => ({ ...prev, [chapter.id]: null }));
                      if (!draftText.trim()) return;
                      const check = moderateCommentText(draftText, {
                        isMarkedSpoiler: isSpoiler,
                      });
                      if (!check.allowed) {
                        setGeneralCommentErrors((prev) => ({
                          ...prev,
                          [chapter.id]: check.reason,
                        }));
                        if (check.severity === 'zero_tolerance' && onAccountSuspended) {
                          onAccountSuspended(check.violatedLaw, check.reason);
                        }
                        return;
                      }
                      onAddComment(
                        novel.id,
                        chapter.id,
                        -1,
                        draftText.trim(),
                        undefined,
                        isSpoiler,
                      );
                      setGeneralCommentDrafts((prev) => ({ ...prev, [chapter.id]: '' }));
                      setGeneralCommentSpoilers((prev) => ({ ...prev, [chapter.id]: false }));
                    }}
                    className="space-y-2.5 pt-1"
                  >
                    <label
                      className={`flex items-center gap-2 text-[11px] cursor-pointer select-none ${
                        isLightPaper ? 'text-stone-700' : 'text-[#C9BFAF]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSpoiler}
                        onChange={(e) =>
                          setGeneralCommentSpoilers((prev) => ({
                            ...prev,
                            [chapter.id]: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 rounded accent-[#D4AF37]"
                      />
                      <span>Contiene spoilers o pistas de relectura</span>
                    </label>

                    {modError && (
                      <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-[11px] text-red-200">
                        {modError}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draftText}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGeneralCommentDrafts((prev) => ({ ...prev, [chapter.id]: val }));
                          if (modError) {
                            setGeneralCommentErrors((prev) => ({ ...prev, [chapter.id]: null }));
                          }
                        }}
                        placeholder={`Escribí un comentario sobre este capítulo como ${readerName}...`}
                        className={`flex-1 rounded-lg border px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none ${
                          isLightPaper
                            ? 'border-[#C9BCAA] bg-[#FAF6EE] text-[#231B16]'
                            : 'border-[#3B161E] bg-[#0B090A] text-[#F5EFE6]'
                        }`}
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] whitespace-nowrap"
                      >
                        Comentar
                      </button>
                    </div>
                  </form>
                </section>
              );
            })()}
          </article>
          );
        })}

        </motion.div>

        {/* Navegación de páginas y capítulos (en Modo Inmersivo se oculta tras 3s y reaparece al tocar el centro) */}
        {(immersiveMode || (!marathonMode && (totalChapterPages > 1 || effectiveChapters.length > 1))) && (
          <div
            data-immersive-controls="bottom-nav"
            aria-hidden={immersiveMode && !immersiveControlsVisible}
            className={
              immersiveMode
                ? `fixed bottom-0 left-0 right-0 z-[78] border-t border-[#3B161E] bg-[#0B090A]/95 backdrop-blur-md px-4 py-3 transition-all duration-300 ${
                    immersiveControlsVisible
                      ? 'translate-y-0 opacity-100'
                      : 'translate-y-full opacity-0 pointer-events-none'
                  }`
                : 'pt-6 border-t border-[#3B161E]'
            }
          >
            {!marathonMode && (totalChapterPages > 1 || effectiveChapters.length > 1) ? (
              <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={chapterIndex === 0 && safeChapterPageIndex === 0}
                  onClick={handlePrevReader}
                  className="flex items-center gap-2 rounded-xl border border-[#3B161E] bg-[#140F11] px-3.5 sm:px-4 py-2.5 text-xs font-medium text-[#F5EFE6] disabled:opacity-35 min-h-[44px]"
                >
                  <ChevronLeft className="w-4 h-4 text-[#D4AF37]" />
                  <span>{safeChapterPageIndex > 0 ? 'Página anterior' : 'Anterior'}</span>
                </button>

                <span className="font-mono-tabular text-xs text-[#C9BFAF] text-center">
                  {totalChapterPages > 1 && effectiveChapters.length > 1
                    ? `Cap. ${chapterIndex + 1}/${effectiveChapters.length} · Pág. ${safeChapterPageIndex + 1}/${totalChapterPages}`
                    : totalChapterPages > 1
                      ? `Página ${safeChapterPageIndex + 1} de ${totalChapterPages}`
                      : `Cap. ${chapterIndex + 1} / ${effectiveChapters.length}`}
                </span>

                <button
                  type="button"
                  disabled={
                    chapterIndex >= effectiveChapters.length - 1 &&
                    safeChapterPageIndex >= totalChapterPages - 1
                  }
                  onClick={handleAdvanceReader}
                  className="flex items-center gap-2 rounded-xl bg-[#D4AF37] px-3.5 sm:px-4 py-2.5 text-xs font-semibold text-[#0B090A] disabled:opacity-35 min-h-[44px]"
                >
                  <span>
                    {safeChapterPageIndex < totalChapterPages - 1
                      ? 'Siguiente página'
                      : 'Siguiente capítulo'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto flex items-center justify-between gap-4 text-xs">
                <span className="font-mono-tabular text-[#C9BFAF]">
                  {marathonMode
                    ? `Modo Maratón · ${effectiveChapters.length} capítulos`
                    : `Cap. ${chapterIndex + 1} / ${Math.max(1, effectiveChapters.length)}`}
                </span>
                <button
                  type="button"
                  onClick={() => toggleImmersiveMode(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#140F11] px-3.5 py-2 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37] min-h-[40px]"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Salir Inmersivo</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Deslizamiento suave al final de la página / capítulo en Modo Inmersivo */}
        {immersiveMode &&
          !marathonMode &&
          (safeChapterPageIndex < totalChapterPages - 1 ||
            chapterIndex < effectiveChapters.length - 1) && (
          <div className="pt-4 flex justify-center">
            <button
              type="button"
              onClick={handleAdvanceReader}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-medium transition-opacity opacity-75 hover:opacity-100 ${
                isLightPaper
                  ? 'border-[#C9BCAA] bg-[#EBE1CC]/70 text-[#231B16]'
                  : 'border-[#3B161E] bg-[#140F11]/70 text-[#D4AF37]'
              }`}
            >
              <span>
                {safeChapterPageIndex < totalChapterPages - 1
                  ? 'Deslizar o tocar para pasar a la página siguiente'
                  : 'Deslizar o tocar para avanzar al siguiente capítulo'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Fin de capítulo / obra: Reseña rápida sin spoilers + Vibras (oculta en Modo Inmersivo) */}
        {!immersiveMode && (marathonMode || safeChapterPageIndex >= totalChapterPages - 1) && (
        <section
          className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
            isLightPaper
              ? 'border-[#C9BCAA] bg-[#EBE1CC]'
              : 'border-[#5C1624] bg-[#140F11]'
          }`}
        >
          <div>
            <p className="text-xs uppercase tracking-wider text-[#D4AF37] mb-1">
              Al terminar · Opinión y Tropes
            </p>
            <p className="font-display text-xl font-semibold">
              ¿Qué vibras te dejó esta lectura?
            </p>
            <p className={`text-xs mt-0.5 ${isLightPaper ? 'text-stone-700' : 'text-[#C9BFAF]'}`}>
              Etiquetá tropes como Enemies to Lovers o Slow Burn y dejá tu reseña con aviso opcional de spoilers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenReviews(novel)}
            className="flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Reseñar y etiquetar Vibras ({reviewsCount})</span>
          </button>
        </section>
        )}
      </main>

      {/* Libreta Privada por Novela (Drawer lateral) */}
      {showNotebook && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[82] flex justify-end bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md h-full bg-[#120D0F] border-l border-[#5C1624] flex flex-col text-[#F5EFE6]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3B161E]">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#D4AF37]">
                  Libreta Privada · Solo vos la ves
                </p>
                <h3 className="font-display text-2xl font-semibold truncate max-w-[280px]">
                  {novel.title}
                </h3>
              </div>
              <button
                onClick={() => setShowNotebook(false)}
                className="p-2 text-[#C9BFAF] hover:text-[#F5EFE6]"
                aria-label="Cerrar libreta privada"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex-1 flex flex-col gap-3">
              <p className="text-xs text-[#C9BFAF] leading-relaxed">
                Anotá tus teorías, sospechosos, linajes o frases que quieras recordar mientras leés. Se guarda automáticamente sin conexión.
              </p>
              <textarea
                value={privateNote}
                onChange={(e) => onUpdatePrivateNote(novel.id, e.target.value)}
                placeholder="Escribí aquí tus teorías sobre la trama..."
                className="flex-1 w-full rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 text-sm leading-relaxed text-[#F5EFE6] placeholder-[#6E625B] focus:border-[#D4AF37] focus:outline-none resize-none"
              />
              <div className="flex items-center justify-between text-[11px] text-[#9C8D80]">
                <span>Guardado automático local e offline</span>
                <span className="font-mono-tabular">{privateNote.length} caracteres</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Diccionario / Glosario Flotante sin perder el lugar de lectura */}
      {activeGlossaryEntry && (
        <div role="dialog" className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[82] w-[92vw] max-w-md rounded-2xl border border-[#D4AF37]/60 bg-[#140F11]/98 p-4 shadow-2xl backdrop-blur-md text-[#F5EFE6]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#D4AF37]">
                <BookOpenText className="w-3.5 h-3.5" />
                <span>Glosario de {novel.title} · {activeGlossaryEntry.category}</span>
              </div>
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6] mt-0.5 capitalize">
                {activeGlossaryEntry.term}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setActiveGlossaryEntry(null)}
              className="p-1.5 text-[#C9BFAF] hover:text-[#F5EFE6]"
              aria-label="Cerrar glosario flotante"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#E3D8CA]">
            {activeGlossaryEntry.definition}
          </p>
        </div>
      )}

      {/* Panel lateral de comentarios por párrafo */}
      {activeCommentTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[82] flex justify-end bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md h-full bg-[#120D0F] border-l border-[#3B161E] flex flex-col text-[#F5EFE6]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#3B161E]">
              <div>
                <p className="text-xs text-[#D4AF37]">Párrafo {activeCommentTarget.paragraphIndex + 1}</p>
                <h3 className="font-display text-2xl font-semibold">Comentarios</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNoSpoilersMode((prev) => !prev)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    noSpoilersMode
                      ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                      : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{noSpoilersMode ? 'Sin Spoilers' : 'Todos'}</span>
                </button>
                <button
                  onClick={() => setActiveCommentTarget(null)}
                  className="p-2 text-[#C9BFAF] hover:text-[#F5EFE6]"
                  aria-label="Cerrar panel de comentarios"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {activeCommentTarget.quoteSnippet && (
              <div className="mx-5 mt-4 rounded-xl border border-[#5C1624] bg-[#1A0B0F] p-3 text-xs italic text-[#E3D8CA]">
                «{activeCommentTarget.quoteSnippet}»
              </div>
            )}

            {noSpoilersMode && hiddenSpoilerCommentsCount > 0 && (
              <div className="mx-5 mt-3 rounded-xl border border-[#D4AF37]/30 bg-[#140F11] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-[#C9BFAF]">
                <span>
                  {hiddenSpoilerCommentsCount} comentario(s) de relectura oculto(s) por Modo Sin Spoilers.
                </span>
                <button
                  type="button"
                  onClick={() => setNoSpoilersMode(false)}
                  className="text-[#D4AF37] font-semibold whitespace-nowrap hover:underline"
                >
                  Mostrar igual
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {paragraphComments.length === 0 ? (
                <p className="text-xs text-[#9C8D80]">
                  {hiddenSpoilerCommentsCount > 0 && noSpoilersMode
                    ? 'Todos los comentarios de este párrafo contienen pistas de relectura.'
                    : 'Sé la primera persona en dejar una reacción sobre este fragmento.'}
                </p>
              ) : (
                paragraphComments.map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold text-[#D4AF37]">
                        {c.authorName}
                        {c.isSpoilerOrReread && (
                          <span className="ml-2 text-[10px] font-normal text-amber-300">
                            · Relectura / Spoilers
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#8D7D72]">{c.createdAt}</span>
                        {onReportComment && (
                          <button
                            type="button"
                            onClick={() => onReportComment(c.id, c.authorName, c.text)}
                            className="inline-flex items-center gap-1 rounded border border-[#3B161E] px-2 py-0.5 text-[10px] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                            title="Denunciar comentario"
                          >
                            <Flag className="w-2.5 h-2.5" />
                            <span>Denunciar comentario</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {c.quoteSnippet && (
                      <p className="text-[11px] italic text-[#A89A8E] mb-1.5">
                        «{c.quoteSnippet}»
                      </p>
                    )}
                    <p className="text-xs leading-relaxed text-[#F5EFE6]">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCommentModError(null);
                if (!commentInput.trim()) return;
                const check = moderateCommentText(commentInput, {
                  isMarkedSpoiler: commentIsSpoiler,
                });
                if (!check.allowed) {
                  setCommentModError(check.reason);
                  if (check.severity === 'zero_tolerance' && onAccountSuspended) {
                    onAccountSuspended(check.violatedLaw, check.reason);
                  }
                  return;
                }
                onAddComment(
                  novel.id,
                  activeCommentTarget.chapterId,
                  activeCommentTarget.paragraphIndex,
                  commentInput.trim(),
                  activeCommentTarget.quoteSnippet,
                  commentIsSpoiler,
                );
                setCommentInput('');
                setCommentIsSpoiler(false);
              }}
              className="p-4 border-t border-[#3B161E] bg-[#0B090A] space-y-2.5"
            >
              <p className="rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-[11px] leading-relaxed text-[#C9BFAF]">
                {COMMENT_MODERATION_REMINDER}
              </p>

              <label className="flex items-center gap-2 text-[11px] text-[#C9BFAF] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={commentIsSpoiler}
                  onChange={(e) => setCommentIsSpoiler(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4AF37] bg-[#140F11] accent-[#D4AF37]"
                />
                <span>Marcar como comentario de relectura / contiene pistas del final</span>
              </label>

              {commentModError && (
                <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-[11px] text-red-200">
                  {commentModError}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => {
                    setCommentInput(e.target.value);
                    if (commentModError) setCommentModError(null);
                  }}
                  placeholder={`Comentar como ${readerName}...`}
                  className="flex-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
                >
                  Enviar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reproductor Flotante Minimalista de Audiolibro (Exclusivo Noctabooks Plus) */}
      {isPlusUser && showAudioPlayer && activeChapter && (
        <div data-immersive-controls="audio-player" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[80] w-[94vw] max-w-2xl rounded-2xl border border-[#D4AF37]/60 bg-[#120B0E]/96 backdrop-blur-md p-4 shadow-2xl text-[#F5EFE6] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4AF37]/40 bg-[#5C1624] shrink-0">
                <Headphones className="w-4 h-4 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold">
                  Audiolibro Noctabooks Plus · Párrafo {audioParagraphIdx + 1} / {activeChapter.paragraphs.length}
                </p>
                <p className="text-xs text-[#E3D8CA] truncate">{activeChapter.title}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {sleepRemainingSec !== null && (
                <span className="font-mono-tabular text-[11px] text-[#D4AF37] mr-1">
                  {Math.floor(sleepRemainingSec / 60)}:{String(sleepRemainingSec % 60).padStart(2, '0')}
                </span>
              )}
              <button
                type="button"
                onClick={() => speakParagraphAt(Math.max(0, audioParagraphIdx - 1))}
                className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-[#D4AF37]"
                title="Párrafo anterior"
                aria-label="Párrafo anterior"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleToggleAudiobookPlay}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D4AF37] text-[#0B090A] hover:bg-[#E0BE4C]"
                title={audioPlaying && !audioPaused ? 'Pausar' : 'Reproducir'}
                aria-label={audioPlaying && !audioPaused ? 'Pausar' : 'Reproducir'}
              >
                {audioPlaying && !audioPaused ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => speakParagraphAt(audioParagraphIdx + 1)}
                className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-[#D4AF37]"
                title="Siguiente párrafo"
                aria-label="Siguiente párrafo"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleStopAudiobook}
                className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-red-300"
                title="Detener"
                aria-label="Detener audiolibro"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  handleStopAudiobook();
                  setShowAudioPlayer(false);
                }}
                className="p-1.5 text-[#9C8D80] hover:text-[#F5EFE6]"
                aria-label="Cerrar reproductor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {(() => {
            const voiceResolution = resolveRegionalVoice(
              availableVoices,
              audioAccent,
              audioGender,
              selectedDeviceVoiceURI,
            );
            const isUsingDeviceFallbackNotice =
              availableVoices.length > 0 && !voiceResolution.hasExactCountryVoice;
            const deviceVoiceChoices =
              voiceResolution.availableSpanishVoices.length > 0
                ? voiceResolution.availableSpanishVoices
                : availableVoices;

            return (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#2B141A] text-xs">
                  {/* Acento en español */}
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-[#C9BFAF]">Acento en español</span>
                    <select
                      value={audioAccent}
                      onChange={(e) => {
                        const next = e.target.value as typeof audioAccent;
                        setAudioAccent(next);
                        audioAccentRef.current = next;
                        setSelectedDeviceVoiceURI('');
                        selectedDeviceVoiceURIRef.current = '';
                        if (audioPlaying && !audioPaused) {
                          speakParagraphAt(audioParagraphIdx, {
                            accent: next,
                            customVoiceURI: '',
                          });
                        }
                      }}
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    >
                      {AUDIOBOOK_ACCENTS.map((acc) => (
                        <option key={acc.code} value={acc.code}>
                          {acc.label} ({acc.code})
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Voz + Velocidad */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-[#C9BFAF]">Voz</span>
                      <select
                        value={audioGender}
                        onChange={(e) => {
                          const next = e.target.value as 'femenina' | 'masculina';
                          setAudioGender(next);
                          audioGenderRef.current = next;
                          setSelectedDeviceVoiceURI('');
                          selectedDeviceVoiceURIRef.current = '';
                          if (audioPlaying && !audioPaused) {
                            speakParagraphAt(audioParagraphIdx, {
                              gender: next,
                              customVoiceURI: '',
                            });
                          }
                        }}
                        className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="femenina">Femenina</option>
                        <option value="masculina">Masculina</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider text-[#C9BFAF]">Velocidad</span>
                      <select
                        value={audioRate}
                        onChange={(e) => {
                          const next = Number(e.target.value) as 0.8 | 0.95 | 1 | 1.25 | 1.5;
                          setAudioRate(next);
                          audioRateRef.current = next;
                          if (audioPlaying && !audioPaused) {
                            speakParagraphAt(audioParagraphIdx, { rate: next });
                          }
                        }}
                        className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2 py-1.5 text-xs text-[#F5EFE6] font-mono-tabular focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value={0.8}>0.8x</option>
                        <option value={0.95}>0.95x</option>
                        <option value={1}>1x</option>
                        <option value={1.25}>1.25x</option>
                        <option value={1.5}>1.5x</option>
                      </select>
                    </label>
                  </div>

                  {/* Temporizador de apagado */}
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider text-[#C9BFAF] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#D4AF37]" />
                      Temporizador de apagado
                    </span>
                    <select
                      value={sleepTimerOption}
                      onChange={(e) => {
                        const val = e.target.value as typeof sleepTimerOption;
                        setSleepTimerOption(val);
                        if (val === '15') setSleepRemainingSec(15 * 60);
                        else if (val === '30') setSleepRemainingSec(30 * 60);
                        else if (val === '45') setSleepRemainingSec(45 * 60);
                        else setSleepRemainingSec(null);
                      }}
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="off">Sin temporizador</option>
                      <option value="15">Apagar en 15 min</option>
                      <option value="30">Apagar en 30 min</option>
                      <option value="45">Apagar en 45 min</option>
                      <option value="chapter">Al finalizar el capítulo</option>
                    </select>
                  </label>
                </div>

                {/* Selector de voces reales del dispositivo + aviso discreto si falta el acento regional exacto */}
                {deviceVoiceChoices.length > 0 && (
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A]/90 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#C9BFAF]">
                      {isUsingDeviceFallbackNotice
                        ? 'Usando voz en español disponible en este dispositivo'
                        : 'Voz real del dispositivo'}
                    </span>
                    <select
                      aria-label="Voces disponibles en este dispositivo"
                      value={selectedDeviceVoiceURI}
                      onChange={(e) => {
                        const nextUri = e.target.value;
                        setSelectedDeviceVoiceURI(nextUri);
                        selectedDeviceVoiceURIRef.current = nextUri;
                        if (audioPlaying && !audioPaused) {
                          speakParagraphAt(audioParagraphIdx, { customVoiceURI: nextUri });
                        }
                      }}
                      className="rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1 text-[11px] text-[#E3D8CA] focus:border-[#D4AF37] focus:outline-none max-w-full sm:max-w-[290px]"
                    >
                      <option value="">
                        {voiceResolution.voice
                          ? `Automática (${voiceResolution.voice.name})`
                          : `Automática (${audioAccent})`}
                      </option>
                      {deviceVoiceChoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Modal Invitación Noctabooks Plus cuando una usuaria gratuita toca Audiolibro */}
      {showPlusGateModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[82] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/50 bg-[#140F11] p-6 sm:p-7 shadow-2xl space-y-5 text-[#F5EFE6]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4AF37]/60 bg-[#5C1624]">
                  <Headphones className="w-5 h-5 text-[#D4AF37]" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                    Exclusivo Noctabooks Plus
                  </p>
                  <h3 className="font-display text-2xl font-semibold">
                    Escuchá tus capítulos en voz alta
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPlusGateModal(false)}
                className="p-1.5 text-[#C9BFAF] hover:text-[#F5EFE6]"
                aria-label="Cerrar aviso Plus"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#E3D8CA]">
              El Modo Audiolibro con selector de acento (Argentina, España, México, Colombia, Chile y EE. UU. Latino) es un beneficio de <strong>Noctabooks Plus</strong>. Podés desbloquearlo <strong>GRATIS</strong> invitando a 3 amigos o amigas con tu código único o anotarte en la lista de espera.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowPlusGateModal(false);
                  onGoToReferrals();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] py-3 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
              >
                <Users className="w-4 h-4" />
                <span>Desbloquear gratis invitando a 3 amigos o amigas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onJoinPlusWaitlist();
                }}
                className={`w-full flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold transition-colors ${
                  plusWaitlistJoined
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                    : 'border-[#D4AF37]/50 bg-[#5C1624] text-[#F5EFE6] hover:bg-[#701B2D]'
                }`}
              >
                {plusWaitlistJoined ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4 text-[#D4AF37]" />}
                <span>
                  {plusWaitlistJoined ? 'Ya estás en la lista de espera' : 'Unirme a la lista de espera'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra flotante posicionada debajo de la selección (o centrada si está muy abajo) manteniendo >= 120px libres al borde inferior */}
      {selectedQuote && (() => {
        const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
        const barH = Math.max(96, selectionBarHeight || 132);
        const minBottomClearance = 120;
        const minTopClearance = 68;
        const maxAllowedTop = Math.max(minTopClearance, vh - minBottomClearance - barH);
        const belowSelectionTop = selectedQuote.anchorBottom + 16;
        const centeredTop = Math.max(
          minTopClearance,
          Math.min(maxAllowedTop, Math.round((vh - barH) / 2)),
        );
        const floatingTop =
          belowSelectionTop >= minTopClearance && belowSelectionTop <= maxAllowedTop
            ? Math.round(belowSelectionTop)
            : centeredTop;

        return (
          <div
            ref={selectionBarRef}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
            className="fixed left-3 right-3 z-[85] mx-auto max-w-2xl rounded-2xl border border-[#D4AF37]/70 bg-[#190A0F]/96 backdrop-blur-md px-3.5 py-3 shadow-2xl text-[#F5EFE6] transition-[top] duration-150 ease-out"
            style={{ top: `${floatingTop}px` }}
          >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="text-[11px] italic text-[#E3D8CA] truncate flex-1">
              «{selectedQuote.text}»
            </p>
            <button
              type="button"
              onClick={() => {
                window.getSelection()?.removeAllRanges();
                setSelectedQuote(null);
              }}
              className="p-1 text-[#C9BFAF] hover:text-white shrink-0"
              aria-label="Cerrar barra de selección"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#D4AF37]">Subrayar:</span>
              {HIGHLIGHT_SWATCHES.map((sw) => (
                <button
                  key={sw.color}
                  type="button"
                  onClick={() => applyHighlightColor(sw.color)}
                  className="w-8 h-8 rounded-full border-2 border-[#F5EFE6]/85 hover:scale-110 transition-transform shadow-sm"
                  style={{ backgroundColor: sw.hex }}
                  title={sw.label}
                  aria-label={`Subrayar en ${sw.label}`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleOpenCommentFromQuote}
                className="flex items-center gap-1.5 rounded-lg bg-[#0B090A] border border-[#D4AF37]/40 px-3 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#D4AF37] min-h-[38px]"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Comentar</span>
              </button>
              <button
                type="button"
                onClick={handleOpenQuoteCardEditor}
                className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[38px]"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Crear Tarjeta / Compartir</span>
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Editor Visual de Citas y Fragmentos */}
      {quoteCardDraft && (
        <QuoteCardEditorModal
          initialDraft={quoteCardDraft}
          onClose={() => setQuoteCardDraft(null)}
          onSaveCard={(card) => {
            onSaveQuoteCard?.(card);
          }}
          onCardSharedOrSaved={() => {
            const targetChapterId = quoteCardDraft.chapterId || activeChapter?.id;
            if (targetChapterId) {
              onRecordQuoteCardShare?.(novel.id, targetChapterId);
            }
          }}
        />
      )}
    </div>
  );
};
