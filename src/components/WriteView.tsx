import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  GitFork,
  GripVertical,
  History,
  ImagePlus,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Music2,
  Plus,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  SpellCheck,
  Tag,
  Trash2,
  Undo2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  BOOK_VIBES_OPTIONS,
  SCENE_DIVIDERS,
  TRIGGER_WARNINGS_OPTIONS,
} from '../data/seedData';
import type {
  BetaInvite,
  ChapterReactionsMap,
  CharacterProfile,
  CharacterRelation,
  GlossaryNote,
  Novel,
  NovelCategory,
  PrivateIdeaNote,
  SavedQuoteCard,
  SceneCard,
  SceneDividerStyle,
  ScheduledRelease,
  VersionSnapshot,
  WritingProject,
} from '../types';
import { parseManuscriptFile } from '../utils/fileParser';
import { moderateManuscriptLocally } from '../utils/publishModeration';
import { resolveSafeCoverUrl } from '../utils/fallbackImages';
import { countProseWords } from '../utils/chapterPagination';
import {
  loadSavedTreeState,
  saveTreeStateToStorage,
} from '../utils/treeStorage';
import {
  computeNovelStatsSummary,
  computeWritingProjectStatsSummary,
} from '../utils/chapterStats';
import {
  analyzeSpanishText,
  applyAllSpellSuggestionsIteratively,
  applySpellSuggestionsBatch,
  type SpellSuggestion,
} from '../utils/spanishSpellcheck';
import {
  applySpellReplacementsPreservingMarkup,
  loadEditorAestheticPrefs,
  saveEditorAestheticPrefs,
  stripEditorialMarkupToPlainText,
  type EditorAestheticPrefs,
} from '../utils/richEditorial';
import {
  formatScheduledDateTimeEs,
  getDefaultScheduleInputValue,
} from '../utils/scheduledPublishing';
import { DEFAULT_QUOTE_CARD_DESIGN } from '../utils/quoteCardPresets';
import { ChapterStatsPanel } from './ChapterStatsPanel';
import { CoverEditorModal } from './CoverEditorModal';
import {
  PaginatedChapterEditor,
  type PaginatedChapterEditorHandle,
} from './PaginatedChapterEditor';
import { PrivateIdeasStudio } from './PrivateIdeasStudio';
import {
  QuoteCardEditorModal,
  type QuoteCardDraftInput,
} from './QuoteCardEditorModal';
import { SpellcheckPanelModal } from './SpellcheckPanelModal';
import { WriterCharacterTreeTab } from './WriterCharacterTreeTab';

interface WriteViewProps {
  project: WritingProject;
  authorId?: string;
  authorName: string;
  authorEmail: string;
  novels?: Novel[];
  chapterReactions?: ChapterReactionsMap;
  canAccessCreatorPanel?: boolean;
  onOpenReader?: (novelId: string, chapterIndex?: number) => void;
  onUpdateProject: (updated: WritingProject) => void;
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
  onPublishChapter: (
    title: string,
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
  ) => void;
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
  onSendIdeaToNovel?: (params: {
    targetNovel: Novel;
    idea: PrivateIdeaNote;
    keepIdeaInNotebook: boolean;
  }) => string;
  onSyncCharactersAndRelations?: (params: {
    novelId?: string;
    novelTitle?: string;
    characters: CharacterProfile[];
    relations: CharacterRelation[];
  }) => void;
  onOpenCharacterStudio?: (novelId: string) => void;
  scheduledReleases?: ScheduledRelease[];
  onScheduleRelease: (release: ScheduledRelease) => void;
  onPublishScheduledNow?: (scheduleId: string) => void;
  onSaveQuoteCard?: (card: SavedQuoteCard) => void;
  onAccountSuspended: (law: string, reason: string) => void;
}

type WriteSubTab =
  | 'editor'
  | 'ideas'
  | 'personajes'
  | 'detalles'
  | 'escaleta'
  | 'universo'
  | 'versiones'
  | 'estadisticas'
  | 'beta'
  | 'estreno';

const VALID_WRITE_SUB_TABS: ReadonlySet<WriteSubTab> = new Set<WriteSubTab>([
  'editor',
  'ideas',
  'personajes',
  'detalles',
  'escaleta',
  'universo',
  'versiones',
  'estadisticas',
  'beta',
  'estreno',
]);

function getWriteUiStorageKey(email?: string): string {
  return `noctabooks_write_ui_v1_${(email || 'guest').trim().toLowerCase()}`;
}

function readSavedWriteUiState(email?: string): {
  subTab?: WriteSubTab;
  activeChapterId?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getWriteUiStorageKey(email));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { subTab?: WriteSubTab; activeChapterId?: string };
    return {
      subTab:
        parsed.subTab && VALID_WRITE_SUB_TABS.has(parsed.subTab) ? parsed.subTab : undefined,
      activeChapterId:
        typeof parsed.activeChapterId === 'string' ? parsed.activeChapterId : undefined,
    };
  } catch {
    return {};
  }
}

const WRITE_PAPER_MODE_KEY = 'noctabooks_write_paper_mode_v1';
const MAX_SYNOPSIS_CHARS = 1500;
const STORY_CATEGORIES: Array<Exclude<NovelCategory, 'Todas'>> = [
  'Romance',
  'Dark Romance',
  'Fantasía',
  'Thriller',
  'Misterio',
  'Paranormal',
  'Terror',
  '+18',
  'Poesía',
];

function renumberChapterTitleOnMove(
  title: string,
  oldNumber: number,
  newNumber: number,
): string {
  if (oldNumber === newNumber) return title;
  const trimmed = title.trim();
  const barePattern = new RegExp(`^cap[ií]tulo\\s+${oldNumber}$`, 'i');
  if (barePattern.test(trimmed)) {
    return `Capítulo ${newNumber}`;
  }
  const prefixedPattern = new RegExp(
    `^cap[ií]tulo\\s+${oldNumber}(\\s*[:\\-·]\\s*)(.+)$`,
    'i',
  );
  const match = trimmed.match(prefixedPattern);
  if (match) {
    return `Capítulo ${newNumber}${match[1]}${match[2]}`;
  }
  return title;
}

export const WriteView: React.FC<WriteViewProps> = ({
  project,
  authorId = '',
  authorName,
  authorEmail,
  novels = [],
  chapterReactions = {},
  canAccessCreatorPanel = false,
  onOpenReader,
  onUpdateProject,
  onUpdateNovelCover,
  onUpdateNovelSynopsis,
  onReorderChapters,
  onPublishChapter,
  onUnpublishChapter,
  onDeleteChapter,
  onSendIdeaToNovel,
  onSyncCharactersAndRelations,
  onOpenCharacterStudio,
  scheduledReleases = [],
  onScheduleRelease,
  onPublishScheduledNow,
  onSaveQuoteCard,
  onAccountSuspended,
}) => {
  const [subTab, setSubTab] = useState<WriteSubTab>(
    () => readSavedWriteUiState(authorEmail).subTab ?? 'editor',
  );
  const [paperMode, setPaperMode] = useState<'blanca' | 'nocturna'>(() => {
    if (typeof window === 'undefined') return 'blanca';
    try {
      const saved = window.localStorage.getItem(WRITE_PAPER_MODE_KEY);
      return saved === 'nocturna' ? 'nocturna' : 'blanca';
    } catch {
      return 'blanca';
    }
  });
  const [editorPrefs, setEditorPrefs] = useState<EditorAestheticPrefs>(() =>
    loadEditorAestheticPrefs(paperMode),
  );
  const handleUpdateEditorPrefs = (patch: Partial<EditorAestheticPrefs>) => {
    setEditorPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveEditorAestheticPrefs(next);
      return next;
    });
    if (patch.paper === 'blanca' || patch.paper === 'nocturna') {
      setPaperMode(patch.paper);
    }
  };
  const [showCoverEditor, setShowCoverEditor] = useState(false);
  const [showStudioTools, setShowStudioTools] = useState(false);
  const [showMobileChapters, setShowMobileChapters] = useState(false);
  const [showChapterOptions, setShowChapterOptions] = useState(false);
  const [activeChapterId, setActiveChapterId] = useState(() => {
    const savedId = readSavedWriteUiState(authorEmail).activeChapterId;
    if (savedId && project.chapters.some((c) => c.id === savedId)) {
      return savedId;
    }
    return project.chapters[0]?.id ?? '';
  });
  const [distractionFree, setDistractionFree] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Moderation & Publish state
  const [publishDate, setPublishDate] = useState(() => getDefaultScheduleInputValue(60));
  const [moderating, setModerating] = useState(false);
  const [moderationMessage, setModerationMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [quickPublishFeedback, setQuickPublishFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [chapterPendingDelete, setChapterPendingDelete] = useState<{ id: string; title: string } | null>(null);

  // Scene & Glossary inputs
  const [newSceneTitle, setNewSceneTitle] = useState('');
  const [newSceneSummary, setNewSceneSummary] = useState('');
  const [newGlossaryTerm, setNewGlossaryTerm] = useState('');
  const [newGlossaryDesc, setNewGlossaryDesc] = useState('');
  const [newGlossaryCat, setNewGlossaryCat] = useState<GlossaryNote['category']>('Lugar');
  const [newBetaReader, setNewBetaReader] = useState('');
  const [customTrope, setCustomTrope] = useState('');
  const [customWarning, setCustomWarning] = useState('');
  const [coAuthorFeedback, setCoAuthorFeedback] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCopyrightConfirmed, setImportCopyrightConfirmed] = useState(false);
  const [publishCopyrightConfirmed, setPublishCopyrightConfirmed] = useState(false);
  const [selectedStatsTarget, setSelectedStatsTarget] = useState<string>('current_project');
  const [showSpellcheckPanel, setShowSpellcheckPanel] = useState(false);
  const [autoCorrectTyping, setAutoCorrectTyping] = useState(false);
  const [ignoredSpellKeys, setIgnoredSpellKeys] = useState<Record<string, true>>({});
  const [preCorrectionBackup, setPreCorrectionBackup] = useState<{
    chapterId: string;
    content: string;
  } | null>(null);
  const [promoQuoteDraft, setPromoQuoteDraft] = useState<QuoteCardDraftInput | null>(null);
  const paginatedChapterEditorRef = useRef<PaginatedChapterEditorHandle | null>(null);
  const autoCorrectBackedUpChapterRef = useRef<string | null>(null);
  const [dragChapterIdx, setDragChapterIdx] = useState<number | null>(null);
  const [dragOverChapterIdx, setDragOverChapterIdx] = useState<number | null>(null);
  const [reorderFeedback, setReorderFeedback] = useState<string | null>(null);
  const [synopsisSavedMsg, setSynopsisSavedMsg] = useState<string | null>(null);
  const [showConfirmClearSynopsis, setShowConfirmClearSynopsis] = useState(false);

  useEffect(() => {
    if (project.chapters.length > 0 && !project.chapters.some((c) => c.id === activeChapterId)) {
      setActiveChapterId(project.chapters[0].id);
    }
  }, [activeChapterId, project.chapters]);

  const activeChapter =
    project.chapters.find((c) => c.id === activeChapterId) ?? project.chapters[0];

  const myPublishedNovels = useMemo(() => {
    const cleanName = authorName.trim().toLowerCase();
    const cleanEmail = authorEmail.trim().toLowerCase();
    return novels.filter((n) => {
      if (canAccessCreatorPanel) return true;
      return (
        (Boolean(authorId) && n.authorId === authorId) ||
        (Boolean(cleanName) && n.authorName.trim().toLowerCase() === cleanName) ||
        (Boolean(cleanEmail) &&
          Boolean(n.coAuthorEmail) &&
          n.coAuthorEmail!.trim().toLowerCase() === cleanEmail)
      );
    });
  }, [authorEmail, authorId, authorName, canAccessCreatorPanel, novels]);

  const matchedPublishedNovel = useMemo(() => {
    const cleanTitle = project.title.trim().toLowerCase();
    return myPublishedNovels.find((n) => n.title.trim().toLowerCase() === cleanTitle);
  }, [myPublishedNovels, project.title]);

  const myScheduledReleases = useMemo(() => {
    const cleanProjectTitle = project.title.trim().toLowerCase();
    const cleanEmail = authorEmail.trim().toLowerCase();
    const cleanName = authorName.trim().toLowerCase();
    return scheduledReleases.filter((rel) => {
      if (canAccessCreatorPanel) return true;
      if (rel.authorId && authorId && rel.authorId === authorId) return true;
      if (rel.authorEmail && cleanEmail && rel.authorEmail.trim().toLowerCase() === cleanEmail) {
        return true;
      }
      if (rel.authorName && cleanName && rel.authorName.trim().toLowerCase() === cleanName) {
        return true;
      }
      if (rel.novelTitle.trim().toLowerCase() === cleanProjectTitle) return true;
      return false;
    });
  }, [authorEmail, authorId, authorName, canAccessCreatorPanel, project.title, scheduledReleases]);

  const findPendingScheduleForChapter = (chapter: { id: string; title: string }) =>
    myScheduledReleases.find(
      (rel) =>
        String(rel.status || '').trim().toLowerCase() === 'programado' &&
        ((rel.chapterId && rel.chapterId === chapter.id) ||
          (rel.novelTitle.trim().toLowerCase() === project.title.trim().toLowerCase() &&
            rel.chapterTitle.trim().toLowerCase() === chapter.title.trim().toLowerCase())),
    );

  const activeChapterSchedule = activeChapter
    ? findPendingScheduleForChapter(activeChapter)
    : undefined;

  const treeNovelId = matchedPublishedNovel?.id ?? project.id;

  const [ignoredNames, setIgnoredNames] = useState<string[]>(() => {
    const saved =
      loadSavedTreeState(treeNovelId) ??
      (matchedPublishedNovel ? loadSavedTreeState(project.id) : null);
    return saved?.ignoredNames ?? [];
  });

  useEffect(() => {
    const saved =
      loadSavedTreeState(treeNovelId) ??
      (matchedPublishedNovel ? loadSavedTreeState(project.id) : null);
    setIgnoredNames(saved?.ignoredNames ?? []);
  }, [treeNovelId, project.id, matchedPublishedNovel]);

  const savedTreeForCurrentNovel =
    loadSavedTreeState(treeNovelId) ??
    (matchedPublishedNovel ? loadSavedTreeState(project.id) : null);

  const projectCharacters = savedTreeForCurrentNovel
    ? savedTreeForCurrentNovel.characters
    : Array.isArray(project.characters)
      ? project.characters
      : (matchedPublishedNovel?.characters ?? []);

  const projectRelations = savedTreeForCurrentNovel
    ? savedTreeForCurrentNovel.relations
    : Array.isArray(project.relations)
      ? project.relations
      : (matchedPublishedNovel?.relations ?? []);

  const handleUpdateProjectCharactersAndRelations = (
    nextChars: CharacterProfile[],
    nextRels: CharacterRelation[],
  ) => {
    saveTreeStateToStorage(treeNovelId, {
      characters: nextChars,
      relations: nextRels,
      ignoredNames,
    });
    if (matchedPublishedNovel && project.id !== treeNovelId) {
      saveTreeStateToStorage(project.id, {
        characters: nextChars,
        relations: nextRels,
        ignoredNames,
      });
    }
    onUpdateProject({
      ...project,
      characters: nextChars,
      relations: nextRels,
    });
    if (matchedPublishedNovel) {
      onSyncCharactersAndRelations?.({
        novelId: matchedPublishedNovel.id,
        novelTitle: project.title,
        characters: nextChars,
        relations: nextRels,
      });
    }
  };

  const handleUpdateIgnoredNames = (nextIgnored: string[]) => {
    setIgnoredNames(nextIgnored);
    saveTreeStateToStorage(treeNovelId, {
      characters: projectCharacters,
      relations: projectRelations,
      ignoredNames: nextIgnored,
    });
    if (matchedPublishedNovel && project.id !== treeNovelId) {
      saveTreeStateToStorage(project.id, {
        characters: projectCharacters,
        relations: projectRelations,
        ignoredNames: nextIgnored,
      });
    }
  };

  const currentSynopsis = (project.synopsis ?? matchedPublishedNovel?.synopsis ?? '').slice(
    0,
    8000,
  );

  const synopsisPages = useMemo(() => {
    if (!currentSynopsis || !currentSynopsis.trim()) return [''];
    const parts = currentSynopsis.split(/(?:\r?\n){1,2}(?:---|===)[ \t]*p[aá]gina[ \t]*(?:---|===)(?:\r?\n){1,2}/i);
    return parts.length > 0 ? parts : [''];
  }, [currentSynopsis]);

  const handleUpdateSynopsisPage = (pageIdx: number, newText: string) => {
    const nextPages = [...synopsisPages];
    nextPages[pageIdx] = newText.slice(0, MAX_SYNOPSIS_CHARS);
    const combined = nextPages.join('\n\n---página---\n\n');
    onUpdateProject({
      ...project,
      synopsis: combined,
    });
  };

  const handleAddSynopsisPage = () => {
    const nextPages = [...synopsisPages, ''];
    const combined = nextPages.join('\n\n---página---\n\n');
    onUpdateProject({
      ...project,
      synopsis: combined,
    });
  };

  const handleDeleteSynopsisPage = (pageIdx: number) => {
    if (synopsisPages.length <= 1) {
      onUpdateProject({ ...project, synopsis: '' });
      return;
    }
    const nextPages = synopsisPages.filter((_, idx) => idx !== pageIdx);
    const combined = nextPages.join('\n\n---página---\n\n');
    onUpdateProject({
      ...project,
      synopsis: combined,
    });
  };

  const handleClearEntireSynopsis = () => {
    setShowConfirmClearSynopsis(false);
    onUpdateProject({
      ...project,
      synopsis: '',
    });
    onUpdateNovelSynopsis?.({
      novelId: matchedPublishedNovel?.id,
      novelTitle: project.title,
      synopsis: '',
      category: project.category,
    });
    setSynopsisSavedMsg('Sinopsis vaciada por completo.');
    window.setTimeout(() => {
      setSynopsisSavedMsg(null);
    }, 4500);
  };

  const handleSaveSynopsis = () => {
    const clamped = currentSynopsis.slice(0, 8000);
    onUpdateProject({
      ...project,
      synopsis: clamped,
    });
    onUpdateNovelSynopsis?.({
      novelId: matchedPublishedNovel?.id,
      novelTitle: project.title,
      synopsis: clamped,
      category: project.category,
    });
    const msg = matchedPublishedNovel
      ? 'Sinopsis guardada y actualizada al instante en Inicio, Mi Biblioteca y Perfil ✓'
      : 'Sinopsis guardada en tu proyecto ✓ Se mostrará al publicar la obra.';
    setSynopsisSavedMsg(msg);
    window.setTimeout(() => {
      setSynopsisSavedMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleMoveChapter = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= project.chapters.length ||
      toIdx >= project.chapters.length
    ) {
      return;
    }
    const prevMetaMap = new Map(
      project.chapters.map((c, idx) => [c.id, { oldNum: idx + 1, title: c.title }]),
    );
    const nextList = [...project.chapters];
    const [movedItem] = nextList.splice(fromIdx, 1);
    nextList.splice(toIdx, 0, movedItem);

    const renumbered = nextList.map((ch, idx) => {
      const prevMeta = prevMetaMap.get(ch.id);
      const nextTitle = prevMeta
        ? renumberChapterTitleOnMove(ch.title, prevMeta.oldNum, idx + 1)
        : ch.title;
      return {
        ...ch,
        number: idx + 1,
        title: nextTitle,
      };
    });

    onUpdateProject({
      ...project,
      chapters: renumbered,
    });

    onReorderChapters?.({
      novelId: matchedPublishedNovel?.id,
      novelTitle: project.title,
      orderedChapters: renumbered.map((c) => ({
        id: c.id,
        title: c.title,
        prevTitle: prevMetaMap.get(c.id)?.title,
      })),
    });

    const updatedTitle = renumbered[toIdx]?.title || movedItem.title;
    const msg = `Orden actualizado: "${updatedTitle}" pasó al lugar ${toIdx + 1}.`;
    setReorderFeedback(msg);
    window.setTimeout(() => {
      setReorderFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const protectedGlossaryTerms = useMemo(() => {
    const terms: string[] = [];
    for (const g of project.glossary) {
      if (g.term?.trim()) terms.push(g.term.trim());
    }
    for (const s of project.scenes) {
      if (s.pov?.trim()) terms.push(s.pov.trim());
    }
    if (matchedPublishedNovel?.glossary) {
      for (const g of matchedPublishedNovel.glossary) {
        if (g.term?.trim()) terms.push(g.term.trim());
      }
    }
    if (matchedPublishedNovel?.characters) {
      for (const c of matchedPublishedNovel.characters) {
        if (c.name?.trim()) terms.push(c.name.trim());
      }
    }
    if (authorName?.trim()) terms.push(authorName.trim());
    if (project.coAuthorName?.trim()) terms.push(project.coAuthorName.trim());
    return Array.from(new Set(terms));
  }, [
    authorName,
    matchedPublishedNovel?.characters,
    matchedPublishedNovel?.glossary,
    project.coAuthorName,
    project.glossary,
    project.scenes,
  ]);

  const makeSpellIgnoreKey = (chapterId: string, s: SpellSuggestion): string =>
    `${chapterId}:${s.category}:${s.original.toLowerCase()}@${s.paragraphIndex}`;

  const spellSuggestions = useMemo(() => {
    if (!activeChapter) return [];
    const plainText = stripEditorialMarkupToPlainText(activeChapter.content);
    if (!plainText.trim()) return [];
    const raw = analyzeSpanishText(plainText, {
      protectedTerms: protectedGlossaryTerms,
    });
    return raw.filter((item) => !ignoredSpellKeys[makeSpellIgnoreKey(activeChapter.id, item)]);
  }, [activeChapter, ignoredSpellKeys, protectedGlossaryTerms]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(WRITE_PAPER_MODE_KEY, paperMode);
    } catch {
      // ignore
    }
  }, [paperMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        getWriteUiStorageKey(authorEmail),
        JSON.stringify({
          subTab,
          activeChapterId: activeChapter?.id ?? activeChapterId,
        }),
      );
    } catch {
      // ignore
    }
  }, [authorEmail, subTab, activeChapterId, activeChapter?.id]);

  const currentWordCount = useMemo(() => {
    if (!activeChapter) return 0;
    return countProseWords(activeChapter.content);
  }, [activeChapter?.content]);

  const goalPct = Math.min(100, Math.round((project.todayWordsWritten / Math.max(1, project.dailyWordGoal)) * 100));

  const handleEditorChange = (
    newText: string,
    extraVersionToPrepend?: VersionSnapshot,
  ) => {
    if (!activeChapter) return;
    const prevWords = countProseWords(activeChapter.content);
    const nextWords = countProseWords(newText);
    const delta = Math.max(0, nextWords - prevWords);

    const updatedChapters = project.chapters.map((c) =>
      c.id === activeChapter.id
        ? {
            ...c,
            content: newText,
            updatedAt: new Date().toLocaleString('es-ES'),
          }
        : c,
    );

    onUpdateProject({
      ...project,
      todayWordsWritten: project.todayWordsWritten + delta,
      chapters: updatedChapters,
      versions: extraVersionToPrepend
        ? [extraVersionToPrepend, ...project.versions]
        : project.versions,
    });
  };

  const buildSpellBackupSnapshot = (
    chapter: NonNullable<typeof activeChapter>,
    labelPrefix = 'Respaldo previo a corrección',
  ): VersionSnapshot => {
    const words = countProseWords(chapter.content);
    const plainExcerpt = stripEditorialMarkupToPlainText(chapter.content).trim();
    return {
      id: `ver_spell_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId: chapter.id,
      chapterTitle: `${labelPrefix} · ${chapter.title}`,
      wordCount: words,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      authorshipHash: `AUTO-${Date.now().toString(16).toUpperCase().slice(-8)}`,
      excerpt:
        plainExcerpt.slice(0, 120) +
        (plainExcerpt.length > 120 ? '...' : ''),
      fullContent: chapter.content,
    };
  };

  const handlePaginatedContentChange = (
    nextText: string,
    didAutoCorrect: boolean,
  ) => {
    if (!activeChapter) return;
    if (!didAutoCorrect) {
      handleEditorChange(nextText);
      return;
    }

    let backupSnap: VersionSnapshot | undefined;
    if (autoCorrectBackedUpChapterRef.current !== activeChapter.id) {
      autoCorrectBackedUpChapterRef.current = activeChapter.id;
      backupSnap = buildSpellBackupSnapshot(
        activeChapter,
        'Respaldo previo a autocorrección',
      );
      setPreCorrectionBackup({
        chapterId: activeChapter.id,
        content: activeChapter.content,
      });
    }

    handleEditorChange(nextText, backupSnap);
  };

  const applySpellSuggestionsSafely = (
    itemsToApply: SpellSuggestion[],
    feedbackLabel: string,
  ) => {
    if (!activeChapter || itemsToApply.length === 0) return;
    const itemIdSet = new Set(itemsToApply.map((s) => s.id));
    const { nextRichContent } = applySpellReplacementsPreservingMarkup(
      activeChapter.content,
      (plain) => analyzeSpanishText(plain, { protectedTerms: protectedGlossaryTerms }),
      applySpellSuggestionsBatch,
      (item) =>
        itemIdSet.has(item.id) ||
        itemsToApply.some(
          (t) =>
            t.original === item.original &&
            t.replacement === item.replacement &&
            t.category === item.category,
        ),
    );
    if (nextRichContent === activeChapter.content) return;

    setPreCorrectionBackup({
      chapterId: activeChapter.id,
      content: activeChapter.content,
    });

    const alreadyBackedUpExact = project.versions.some(
      (v) =>
        (v.chapterId === activeChapter.id || v.chapterTitle.endsWith(activeChapter.title)) &&
        v.fullContent === activeChapter.content,
    );
    const snap = alreadyBackedUpExact
      ? undefined
      : buildSpellBackupSnapshot(activeChapter);

    handleEditorChange(nextRichContent, snap);
    setQuickPublishFeedback({ type: 'ok', text: feedbackLabel });
    window.setTimeout(() => {
      setQuickPublishFeedback((prev) => (prev?.text === feedbackLabel ? null : prev));
    }, 4000);
  };

  const applyAllSpellSuggestionsIterativelySafely = (
    predicate: (s: SpellSuggestion) => boolean,
    buildFeedbackLabel: (count: number) => string,
  ) => {
    if (!activeChapter) return;
    const chapterId = activeChapter.id;
    const hasMarkup = activeChapter.content.includes('<');

    let nextText = activeChapter.content;
    let totalApplied = 0;

    if (!hasMarkup) {
      const res = applyAllSpellSuggestionsIteratively(
        activeChapter.content,
        { protectedTerms: protectedGlossaryTerms },
        (item) => !ignoredSpellKeys[makeSpellIgnoreKey(chapterId, item)] && predicate(item),
      );
      nextText = res.text;
      totalApplied = res.totalApplied;
    } else {
      const res = applySpellReplacementsPreservingMarkup(
        activeChapter.content,
        (plain) => analyzeSpanishText(plain, { protectedTerms: protectedGlossaryTerms }),
        applySpellSuggestionsBatch,
        (item) => !ignoredSpellKeys[makeSpellIgnoreKey(chapterId, item)] && predicate(item),
      );
      nextText = res.nextRichContent;
      totalApplied = res.appliedCount;
    }

    if (totalApplied === 0 || nextText === activeChapter.content) return;

    setPreCorrectionBackup({
      chapterId,
      content: activeChapter.content,
    });

    const alreadyBackedUpExact = project.versions.some(
      (v) =>
        (v.chapterId === chapterId || v.chapterTitle.endsWith(activeChapter.title)) &&
        v.fullContent === activeChapter.content,
    );
    const snap = alreadyBackedUpExact
      ? undefined
      : buildSpellBackupSnapshot(activeChapter);

    const feedbackLabel = buildFeedbackLabel(totalApplied);
    handleEditorChange(nextText, snap);
    setQuickPublishFeedback({ type: 'ok', text: feedbackLabel });
    window.setTimeout(() => {
      setQuickPublishFeedback((prev) => (prev?.text === feedbackLabel ? null : prev));
    }, 4000);
  };

  const handleUndoLastSpellCorrection = () => {
    if (!activeChapter || !preCorrectionBackup || preCorrectionBackup.chapterId !== activeChapter.id) {
      return;
    }
    const restored = preCorrectionBackup.content;
    setPreCorrectionBackup(null);
    handleEditorChange(restored);
    const msg = `Se restauró el texto anterior de «${activeChapter.title}».`;
    setQuickPublishFeedback({ type: 'ok', text: msg });
    window.setTimeout(() => {
      setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
    }, 4000);
  };

  const handleDownloadBackupTxt = () => {
    const cleanTitle = (project.title || 'Borrador_Noctabooks').trim();
    const safeFilenameBase = cleanTitle
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Borrador_Noctabooks';
    const dateStamp = new Date().toISOString().slice(0, 10);

    const chaptersBlock =
      project.chapters.length > 0
        ? project.chapters
            .map((ch, idx) => {
              const header = `============================================================\nCAPÍTULO ${ch.number || idx + 1}: ${ch.title}\nEstado: ${ch.isPublished ? 'Publicado' : 'Borrador privado'} · Último guardado: ${ch.updatedAt}\n============================================================`;
              const soundtrackLine = ch.soundtrack?.trim()
                ? `\n[Banda sonora sugerida: ${ch.soundtrack.trim()}]\n`
                : '';
              const plainChapterBody = stripEditorialMarkupToPlainText(ch.content || '');
              const formattedBody = (plainChapterBody || '(Capítulo sin texto)').replace(
                /^[ \t]*===\s*PAGINA\s*===[ \t]*$/gim,
                '--- [Salto de página] ---',
              );
              return `${header}${soundtrackLine}\n\n${formattedBody}`;
            })
            .join('\n\n\n')
        : '(Sin capítulos redactados todavía)';

    const backupContent = [
      `NOCTABOOKS — COPIA DE RESPALDO DE BORRADORES`,
      `Obra: ${cleanTitle}`,
      `Autor/a: ${authorName || 'Autor/a Noctabooks'}`,
      `Categoría: ${project.category}`,
      `Fecha de respaldo: ${new Date().toLocaleString('es-AR')}`,
      `Total de capítulos: ${project.chapters.length}`,
      ``,
      chaptersBlock,
      ``,
    ].join('\n');

    const blob = new Blob([`\uFEFF${backupContent}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeFilenameBase}_respaldo_${dateStamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    const msg = `Copia de respaldo descargada (${project.chapters.length} ${project.chapters.length === 1 ? 'capítulo' : 'capítulos'}) en formato .txt.`;
    setQuickPublishFeedback({ type: 'ok', text: msg });
    window.setTimeout(() => {
      setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
    }, 4500);
  };

  const handleOpenPromoQuoteEditor = (params: {
    quoteText?: string;
    chapterTitle?: string;
    chapterId?: string;
  }) => {
    const cleanExplicit = params.quoteText?.trim() || '';
    const displayPenName = project.coAuthorName?.trim()
      ? `${authorName || 'Autor/a Noctabooks'} & ${project.coAuthorName.trim()}`
      : authorName || 'Autor/a Noctabooks';
    setPromoQuoteDraft({
      novelId: matchedPublishedNovel?.id ?? project.id,
      chapterId: params.chapterId,
      quoteText: cleanExplicit,
      novelTitle: project.title.trim() || 'Obra sin título',
      chapterTitle: params.chapterTitle?.trim() || 'Adelanto',
      authorName: displayPenName,
      design: {
        ...DEFAULT_QUOTE_CARD_DESIGN,
        showPromoLabel: true,
        promoLabelText: 'ADELANTO DEL CAPÍTULO',
      },
    });
  };

  const handleOpenPromoFromActiveChapter = (explicitSelectedText?: string) => {
    if (!activeChapter) return;
    const selectedFromEditor =
      explicitSelectedText?.trim() ||
      paginatedChapterEditorRef.current?.getSelectedText().trim() ||
      '';
    let fallbackExcerpt = '';
    if (!selectedFromEditor) {
      const plain = stripEditorialMarkupToPlainText(activeChapter.content || '')
        .replace(/===\s*PAGINA\s*===/gi, '\n')
        .trim();
      const firstPara =
        plain
          .split(/\n+/)
          .map((p) => p.trim())
          .find((p) => p && !/^───.*───$/.test(p)) || plain;
      if (firstPara.length <= 240) {
        fallbackExcerpt = firstPara;
      } else {
        const sliced = firstPara.slice(0, 240);
        const lastSpace = sliced.lastIndexOf(' ');
        fallbackExcerpt = `${(lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
      }
    }
    handleOpenPromoQuoteEditor({
      quoteText: selectedFromEditor || fallbackExcerpt,
      chapterTitle: activeChapter.title,
      chapterId: activeChapter.id,
    });
  };

  const handleImportBook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!importCopyrightConfirmed) {
      setImportFeedback(
        'Debés confirmar que el texto es de tu autoría original o autorizado antes de importarlo.',
      );
      return;
    }
    setImporting(true);
    setImportFeedback(null);
    try {
      const parsed = await parseManuscriptFile(file);
      const converted = parsed.chapters.map((ch, i) => ({
        id: `w_imp_${Date.now()}_${i}`,
        number: project.chapters.length + i + 1,
        title: ch.title,
        content: ch.paragraphs.join('\n\n'),
        reads: 0,
        highlightsCount: 0,
        commentsCount: 0,
        updatedAt: new Date().toLocaleString('es-ES'),
      }));
      onUpdateProject({
        ...project,
        title: parsed.title || project.title,
        chapters: [...project.chapters, ...converted],
      });
      setActiveChapterId(converted[0]?.id ?? activeChapterId);
      setImportFeedback(
        `Archivo ${parsed.format} convertido con éxito en ${converted.length} capítulo(s) privados.`,
      );
      setImportCopyrightConfirmed(false);
      setShowImportModal(false);
    } catch (err: unknown) {
      setImportFeedback(err instanceof Error ? err.message : 'Error al convertir el archivo.');
    } finally {
      setImporting(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!activeChapter) return;
    const enc = new TextEncoder().encode(`${activeChapter.title}|${activeChapter.content}|${Date.now()}`);
    let hashHex = `SHA256-${Date.now().toString(16).toUpperCase()}`;
    try {
      const digest = await crypto.subtle.digest('SHA-256', enc);
      hashHex =
        'SHA256-' +
        Array.from(new Uint8Array(digest))
          .slice(0, 6)
          .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
          .join('-');
    } catch {
      // Fallback already set
    }
    const snap: VersionSnapshot = {
      id: `ver_${Date.now()}`,
      chapterId: activeChapter.id,
      chapterTitle: activeChapter.title,
      wordCount: currentWordCount,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      authorshipHash: hashHex,
      excerpt: stripEditorialMarkupToPlainText(activeChapter.content).slice(0, 120) + '...',
      fullContent: activeChapter.content,
    };
    onUpdateProject({
      ...project,
      versions: [snap, ...project.versions],
    });
  };

  const handleModerateAndPublish = (
    mode: 'now' | 'schedule',
    options?: { skipCheckboxCheck?: boolean },
  ) => {
    if (!activeChapter) return;
    if (!options?.skipCheckboxCheck && !publishCopyrightConfirmed) {
      setModerationMessage({
        type: 'error',
        text: 'Debés confirmar la declaración de autoría original y anti-plagio antes de publicar o programar.',
      });
      return;
    }

    setModerating(true);
    setModerationMessage(null);
    setQuickPublishFeedback(null);

    const check = moderateManuscriptLocally({
      title: `${project.title} — ${activeChapter.title}`,
      text: stripEditorialMarkupToPlainText(activeChapter.content),
      declaredOriginality: true,
    });

    if (!check.allowed) {
      const blockedMsg = check.suspended
        ? `Publicación bloqueada: ${check.reason}`
        : check.reason;
      setModerationMessage({ type: 'error', text: blockedMsg });
      setQuickPublishFeedback({ type: 'error', text: blockedMsg });
      if (check.suspended) {
        onAccountSuspended(check.violatedLaw || 'Leyes de Noctabooks', check.reason);
      }
      setModerating(false);
      return;
    }

    if (mode === 'now') {
      const wasAlreadyPublished = Boolean(activeChapter.isPublished);
      onPublishChapter(project.title, activeChapter.title, activeChapter.content, project.category, {
        soundtrack: activeChapter.soundtrack,
        sceneDivider: project.sceneDivider || 'luna',
        tropes: project.tropes ?? [],
        triggerWarnings: project.triggerWarnings ?? [],
        coAuthorName: project.coAuthorName?.trim() || undefined,
        coAuthorEmail: project.coAuthorEmail?.trim() || undefined,
        sourceChapterId: activeChapter.id,
        coverUrl: project.coverUrl,
        synopsis: currentSynopsis,
      });
      onUpdateProject({
        ...project,
        characters: projectCharacters,
        relations: projectRelations,
        chapters: project.chapters.map((c) =>
          c.id === activeChapter.id
            ? {
                ...c,
                isPublished: true,
                updatedAt: new Date().toLocaleString('es-ES'),
              }
            : c,
        ),
      });
      const okMsg = wasAlreadyPublished
        ? `"${activeChapter.title}" actualizado y publicado en el catálogo de Inicio y en tu perfil.`
        : `"${activeChapter.title}" verificado y publicado al instante en el catálogo de Inicio y en tu perfil.`;
      setModerationMessage({ type: 'ok', text: okMsg });
      setQuickPublishFeedback({ type: 'ok', text: okMsg });
      window.setTimeout(() => {
        setQuickPublishFeedback((prev) => (prev?.text === okMsg ? null : prev));
      }, 4500);
    } else {
      const parsedLocalDate = new Date(publishDate);
      if (!Number.isFinite(parsedLocalDate.getTime())) {
        setModerationMessage({
          type: 'error',
          text: 'Elegí una fecha y hora válidas para programar el estreno.',
        });
        setModerating(false);
        return;
      }
      const scheduledAtIso = parsedLocalDate.toISOString();
      const readableSchedule = publishDate.replace('T', ' ');
      const existingPending = findPendingScheduleForChapter(activeChapter);
      onScheduleRelease({
        id: existingPending?.id || `sch_${Date.now()}`,
        novelTitle: project.title.trim() || 'Obra sin título',
        chapterTitle: activeChapter.title.trim() || 'Capítulo',
        scheduledFor: readableSchedule,
        scheduledAtIso,
        status: 'Programado',
        novelId: matchedPublishedNovel?.id,
        chapterId: activeChapter.id,
        chapterContent: activeChapter.content,
        category: project.category,
        authorId: authorId || undefined,
        authorName,
        authorEmail,
        coAuthorName: project.coAuthorName?.trim() || undefined,
        coAuthorEmail: project.coAuthorEmail?.trim() || undefined,
        soundtrack: activeChapter.soundtrack,
        sceneDivider: project.sceneDivider || 'luna',
        tropes: project.tropes ?? [],
        triggerWarnings: project.triggerWarnings ?? [],
        coverUrl: project.coverUrl,
        synopsis: currentSynopsis,
      });
      setModerationMessage({
        type: 'ok',
        text: `Estreno programado para el ${formatScheduledDateTimeEs(readableSchedule, scheduledAtIso)} y sincronizado en tu Cronograma.`,
      });
    }

    setModerating(false);
  };

  const studioTabs: Array<{ id: WriteSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'escaleta', label: 'Escaleta', icon: Layers },
    { id: 'universo', label: 'Universo / Glosario', icon: Eye },
    { id: 'versiones', label: 'Historial de Versiones', icon: History },
    { id: 'beta', label: 'Lectores Beta', icon: Users },
  ];
  const activeStudioTab = studioTabs.find((t) => t.id === subTab);

  return (
    <div className={distractionFree ? 'fixed inset-0 z-50 bg-[#0B090A] p-4 sm:p-8 overflow-y-auto' : 'space-y-5 pb-8'}>
      {/* Header Bar */}
      <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] tracking-widest uppercase text-[#D4AF37] mb-1">
            Sala de Autor/a · Creación 100 % Gratis · Borradores privados por defecto
          </p>
          <input
            type="text"
            value={project.title}
            onChange={(e) => onUpdateProject({ ...project, title: e.target.value })}
            className="w-full font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6] bg-transparent border-b border-transparent focus:border-[#D4AF37] focus:outline-none"
            aria-label="Título de la novela"
          />
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-[#5C1624] bg-[#0B090A] px-2 py-0.5 text-[11px] font-medium text-[#D4AF37]">
              {project.category}
            </span>
            <button
              type="button"
              onClick={() => {
                setSubTab('detalles');
                setShowStudioTools(false);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#3B161E] bg-[#0B090A] px-2.5 py-0.5 text-[11px] font-medium text-[#E3D8CA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
            >
              <FileText className="w-3 h-3 text-[#D4AF37]" />
              <span>
                {currentSynopsis.trim()
                  ? `Editar sinopsis (${currentSynopsis.length}/8.000)`
                  : 'Agregar sinopsis y datos'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Meta diaria */}
          <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] px-3.5 py-2 min-w-[165px] sm:min-w-[190px]">
            <div className="flex items-center justify-between text-[11px] text-[#C9BFAF] mb-1">
              <span>Meta diaria</span>
              <span className="font-mono-tabular text-[#D4AF37]">
                {project.todayWordsWritten} / {project.dailyWordGoal}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#241015] overflow-hidden">
              <div
                className="h-full bg-[#D4AF37] transition-all"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCoverEditor(true)}
            className="flex items-center gap-2 rounded-lg border border-[#D4AF37]/60 bg-[#0B090A] px-3 py-2 text-xs font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:bg-[#1E0F14] min-h-[40px] whitespace-nowrap"
          >
            {project.coverUrl ? (
              <img
                src={resolveSafeCoverUrl(project.coverUrl, project.title, authorName, project.category)}
                alt="Portada"
                className="w-5 h-7 rounded-sm object-cover border border-[#D4AF37]/50 shrink-0"
              />
            ) : (
              <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
            )}
            <span>Editar Portada / Subir Foto</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setImportCopyrightConfirmed(false);
              setShowImportModal(true);
            }}
            className="flex items-center gap-2 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3.5 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px] whitespace-nowrap"
          >
            <FileUp className="w-4 h-4 text-[#D4AF37]" />
            <span className="hidden sm:inline">{importing ? 'Convirtiendo...' : 'Subir PDF/DOCX/TXT'}</span>
            <span className="sm:hidden">{importing ? 'Subiendo...' : 'Importar'}</span>
          </button>

          <button
            onClick={() => setDistractionFree(!distractionFree)}
            className="p-2.5 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#D4AF37] hover:border-[#D4AF37] min-h-[40px] min-w-[40px] flex items-center justify-center"
            title={distractionFree ? 'Salir de modo sin distracciones' : 'Modo sin distracciones'}
            aria-label="Alternar modo sin distracciones"
          >
            {distractionFree ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {importFeedback && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#140F11] px-4 py-2.5 text-xs text-[#D4AF37]">
          {importFeedback}
        </div>
      )}

      {/* Sub-navigation limpia: Flujo principal + menú desplegable de herramientas */}
      {!distractionFree && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'editor' as const, label: 'Editor', icon: Sparkles },
              {
                id: 'personajes' as const,
                label: `🧬 Personajes y Árbol${projectCharacters.length > 0 ? ` (${projectCharacters.length})` : ''}`,
                icon: GitFork,
              },
              {
                id: 'ideas' as const,
                label: `💡 Borradores e Ideas${(project.privateIdeas?.length ?? 0) > 0 ? ` (${project.privateIdeas?.length})` : ''}`,
                icon: Lightbulb,
              },
              { id: 'detalles' as const, label: 'Datos, Sinopsis y Tropes', icon: Tag },
              { id: 'estreno' as const, label: 'Publicar / Estreno', icon: CalendarClock },
              { id: 'estadisticas' as const, label: 'Estadísticas', icon: BarChart3 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setSubTab(tab.id);
                    setShowStudioTools(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                    active
                      ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                      : 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                  }`}
                >
                  {tab.id !== 'ideas' && tab.id !== 'personajes' && <Icon className="w-3.5 h-3.5" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              aria-expanded={showStudioTools}
              onClick={() => setShowStudioTools((prev) => !prev)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                activeStudioTab || showStudioTools
                  ? 'border border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                  : 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/40'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>
                {activeStudioTab ? activeStudioTab.label : 'Herramientas de estudio'}
              </span>
              {showStudioTools ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#D4AF37]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#9C8D80]" />
              )}
            </button>
          </div>

          {showStudioTools && (
            <div className="rounded-xl border border-[#3B161E] bg-[#140F11] p-2.5 flex flex-wrap items-center gap-2">
              {studioTabs.map((tab) => {
                const Icon = tab.icon;
                const active = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSubTab(tab.id);
                      setShowStudioTools(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap min-h-[38px] transition-colors ${
                      active
                        ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                        : 'border border-[#2B141A] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab Content */}
      {subTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {!distractionFree && (
            <aside className="lg:col-span-3 rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 space-y-3 h-fit">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobileChapters((prev) => !prev)}
                  className="lg:pointer-events-none flex items-center gap-2 text-left min-w-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 lg:hidden" />
                  <span className="text-xs uppercase tracking-wider text-[#D4AF37]">
                    Capítulos ({project.chapters.length})
                  </span>
                  <span className="lg:hidden text-[#9C8D80]">
                    {showMobileChapters ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
                <button
                  onClick={() => {
                    const num = project.chapters.length + 1;
                    const newCh = {
                      id: `w_ch_${Date.now()}`,
                      number: num,
                      title: `Capítulo ${num}: Nuevo borrador`,
                      content: '',
                      reads: 0,
                      highlightsCount: 0,
                      commentsCount: 0,
                      updatedAt: new Date().toLocaleString('es-ES'),
                    };
                    onUpdateProject({ ...project, chapters: [...project.chapters, newCh] });
                    setActiveChapterId(newCh.id);
                    setShowMobileChapters(false);
                  }}
                  className="flex items-center gap-1 text-xs text-[#D4AF37] hover:underline whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo</span>
                </button>
              </div>

              {reorderFeedback && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1.5 text-[11px] text-emerald-200">
                  {reorderFeedback}
                </div>
              )}

              <div className={`${showMobileChapters ? 'block' : 'hidden'} lg:block space-y-2`}>
                {project.chapters.map((ch, idx) => {
                  const isActive = Boolean(activeChapter && ch.id === activeChapter.id);
                  const isDragOver = dragOverChapterIdx === idx && dragChapterIdx !== idx;
                  return (
                    <div
                      key={ch.id}
                      draggable={project.chapters.length > 1}
                      onDragStart={() => setDragChapterIdx(idx)}
                      onDragOver={(e) => {
                        if (dragChapterIdx === null) return;
                        e.preventDefault();
                        if (dragOverChapterIdx !== idx) setDragOverChapterIdx(idx);
                      }}
                      onDragLeave={() => {
                        if (dragOverChapterIdx === idx) setDragOverChapterIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragChapterIdx !== null && dragChapterIdx !== idx) {
                          handleMoveChapter(dragChapterIdx, idx);
                        }
                        setDragChapterIdx(null);
                        setDragOverChapterIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragChapterIdx(null);
                        setDragOverChapterIdx(null);
                      }}
                      className={`rounded-xl border transition-colors ${
                        isDragOver
                          ? 'border-[#D4AF37] bg-[#2B1018] ring-1 ring-[#D4AF37]/60'
                          : isActive
                            ? 'bg-[#5C1624] text-[#F5EFE6] border-[#D4AF37]/60'
                            : 'bg-[#0B090A] text-[#C9BFAF] border-[#251116] hover:border-[#3B161E]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveChapterId(ch.id);
                          setShowMobileChapters(false);
                        }}
                        className="w-full text-left px-3 pt-2.5 pb-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                            {project.chapters.length > 1 && (
                              <GripVertical
                                className="w-3 h-3 opacity-60 cursor-grab shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>Capítulo {idx + 1}</span>
                          </span>
                          {ch.isPublished ? (
                            <span className="text-[10px] text-[#D4AF37] font-sans font-semibold">
                              ✓ Publicado
                            </span>
                          ) : findPendingScheduleForChapter(ch) ? (
                            <span className="text-[10px] text-amber-300 font-sans font-semibold inline-flex items-center gap-1">
                              <CalendarClock className="w-3 h-3" />
                              <span>Programado</span>
                            </span>
                          ) : null}
                        </div>
                        <p className="font-medium truncate text-[#F5EFE6]">{ch.title}</p>
                        {(() => {
                          const pendingRel = !ch.isPublished ? findPendingScheduleForChapter(ch) : undefined;
                          if (pendingRel) {
                            return (
                              <p className="text-[10px] text-amber-200/90 mt-0.5 truncate">
                                Estreno: {formatScheduledDateTimeEs(pendingRel.scheduledFor, pendingRel.scheduledAtIso)}
                              </p>
                            );
                          }
                          return (
                            <p className="text-[11px] text-[#9C8D80] font-mono-tabular mt-0.5">
                              {countProseWords(ch.content)} palabras
                            </p>
                          );
                        })()}
                      </button>

                      {project.chapters.length > 1 && (
                        <div
                          className="flex items-center justify-between gap-1.5 px-2.5 pb-2 pt-1 border-t border-white/5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <label className="inline-flex items-center gap-1 text-[10px] text-[#C9BFAF]">
                            <span>Lugar:</span>
                            <select
                              value={idx + 1}
                              onChange={(e) => {
                                const targetPos = Number(e.target.value) - 1;
                                handleMoveChapter(idx, targetPos);
                              }}
                              aria-label={`Elegir posición de ${ch.title}`}
                              className="rounded border border-[#3B161E] bg-[#140F11] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#D4AF37] focus:border-[#D4AF37] focus:outline-none"
                            >
                              {project.chapters.map((_, posIdx) => (
                                <option key={posIdx} value={posIdx + 1}>
                                  {posIdx + 1}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveChapter(idx, idx - 1)}
                              title="Subir orden"
                              aria-label={`Subir orden de ${ch.title}`}
                              className="inline-flex items-center gap-0.5 rounded border border-[#3B161E] bg-[#140F11] px-1.5 py-0.5 text-[10px] font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowUp className="w-3 h-3" />
                              <span>Subir</span>
                            </button>
                            <button
                              type="button"
                              disabled={idx === project.chapters.length - 1}
                              onClick={() => handleMoveChapter(idx, idx + 1)}
                              title="Bajar orden"
                              aria-label={`Bajar orden de ${ch.title}`}
                              className="inline-flex items-center gap-0.5 rounded border border-[#3B161E] bg-[#140F11] px-1.5 py-0.5 text-[10px] font-medium text-[#FAF3E0] hover:border-[#D4AF37] hover:text-[#D4AF37] disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <ArrowDown className="w-3 h-3" />
                              <span>Bajar</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>
          )}

          <div className={distractionFree ? 'max-w-3xl mx-auto w-full space-y-4' : 'lg:col-span-9 space-y-4'}>
            {activeChapter ? (
              <div className="space-y-4">
                {/* Barra superior de acciones del capítulo en borgoña y dorado */}
                <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#D4AF37]">
                      <span>{currentWordCount} palabras</span>
                      <span className="text-[#9C8D80]">· Autoguardado {activeChapter.updatedAt}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Botón discreto para alternar Hoja Blanca / Crema / Hoja Nocturna */}
                      <div
                        role="group"
                        aria-label="Modo de hoja del editor"
                        className="inline-flex items-center rounded-lg border border-[#3B161E] bg-[#0B090A] p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleUpdateEditorPrefs({ paper: 'blanca' })}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                            editorPrefs.paper === 'blanca'
                              ? 'bg-[#FFFFFF] text-[#1A1A1A] font-semibold shadow-sm'
                              : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                          }`}
                          title="Escribir sobre hoja blanca limpia estilo documento"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Blanca</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateEditorPrefs({ paper: 'crema' })}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                            editorPrefs.paper === 'crema'
                              ? 'bg-[#F8F3E6] text-[#241C16] font-semibold shadow-sm'
                              : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                          }`}
                          title="Escribir sobre papel crema estilo libro antiguo"
                        >
                          <span>Crema</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateEditorPrefs({ paper: 'nocturna' })}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                            editorPrefs.paper === 'nocturna'
                              ? 'bg-[#5C1624] text-[#FAF3E0] font-semibold'
                              : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                          }`}
                          title="Escribir en hoja nocturna borgoña"
                        >
                          <Moon className="w-3 h-3 text-[#D4AF37]" />
                          <span>Nocturna</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowSpellcheckPanel(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#5C1624] px-3 py-1.5 font-sans text-xs font-semibold text-[#FAF3E0] hover:bg-[#701B2D] transition-colors whitespace-nowrap shadow-xs"
                        title="Revisar ortografía, tildes y puntuación editorial sin alterar nombres propios ni modismos"
                      >
                        <SpellCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Revisar ortografía y acentos</span>
                        {spellSuggestions.length > 0 && (
                          <span className="ml-0.5 rounded bg-[#D4AF37] px-1.5 py-0.2 text-[10px] font-bold text-[#0B090A]">
                            {spellSuggestions.length}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenPromoFromActiveChapter()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 font-sans text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap shadow-sm"
                        title="Abrir el Editor Visual de Tarjetas para crear adelantos o citas promocionales"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>✨ Crear Cita / Adelanto</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadBackupTxt}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 font-sans text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
                        title="Descargar copia de todos tus borradores en archivo .txt"
                      >
                        <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Descargar copia (.txt / respaldo)</span>
                      </button>
                      <button
                        type="button"
                        aria-expanded={showChapterOptions}
                        onClick={() => setShowChapterOptions((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-sans text-xs font-medium transition-colors whitespace-nowrap ${
                          showChapterOptions
                            ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                            : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Opciones del capítulo</span>
                        {showChapterOptions ? (
                          <ChevronUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-[#9C8D80]" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={moderating}
                        onClick={() => handleModerateAndPublish('now', { skipCheckboxCheck: true })}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-sans text-xs font-semibold transition-colors whitespace-nowrap shadow-sm ${
                          activeChapter.isPublished
                            ? 'border border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] hover:bg-[#D4AF37]/25'
                            : 'bg-[#D4AF37] text-[#0B090A] hover:bg-[#E0BE4C]'
                        } disabled:opacity-50`}
                        title={
                          activeChapter.isPublished
                            ? 'Capítulo publicado en el catálogo · Clic para actualizar cambios'
                            : 'Publicar este capítulo al instante en el catálogo'
                        }
                      >
                        {activeChapter.isPublished ? (
                          <span>✓ Publicado</span>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Publicar capítulo</span>
                          </>
                        )}
                      </button>
                      {activeChapter.isPublished && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onUnpublishChapter) {
                              onUnpublishChapter({
                                novelTitle: project.title,
                                chapterId: activeChapter.id,
                                chapterTitle: activeChapter.title,
                              });
                            } else {
                              onUpdateProject({
                                ...project,
                                chapters: project.chapters.map((c) =>
                                  c.id === activeChapter.id ? { ...c, isPublished: false } : c,
                                ),
                              });
                            }
                            const msg = `"${activeChapter.title}" pasó a borrador privado y se ocultó del catálogo público.`;
                            setQuickPublishFeedback({ type: 'ok', text: msg });
                            window.setTimeout(() => {
                              setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
                            }, 4500);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 font-sans text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
                          title="Ocultar del catálogo público y conservar en borradores"
                        >
                          <EyeOff className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Pasar a borrador / Ocultar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setChapterPendingDelete({
                            id: activeChapter.id,
                            title: activeChapter.title,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#6E1B2B] bg-[#2D0D14] px-2.5 py-1.5 font-sans text-xs font-medium text-red-200 hover:bg-[#5C1624] hover:border-red-400/50 transition-colors whitespace-nowrap"
                        title="Eliminar este capítulo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </div>

                  {activeChapterSchedule && !activeChapter.isPublished && (
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#241016] px-3.5 py-2 text-xs">
                      <div className="flex items-center gap-2 text-[#FAF3E0]">
                        <CalendarClock className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        <span>
                          Programado para el{' '}
                          <strong className="text-[#D4AF37]">
                            {formatScheduledDateTimeEs(
                              activeChapterSchedule.scheduledFor,
                              activeChapterSchedule.scheduledAtIso,
                            )}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (onPublishScheduledNow) {
                            onPublishScheduledNow(activeChapterSchedule.id);
                          } else {
                            handleModerateAndPublish('now', { skipCheckboxCheck: true });
                          }
                        }}
                        title="Publicar ahora mismo"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 font-sans text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publicar ya</span>
                      </button>
                    </div>
                  )}

                  {/* Interruptor opcional de autocorrección segura (desactivado por defecto) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#251116]">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={autoCorrectTyping}
                        onClick={() => setAutoCorrectTyping((prev) => !prev)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          autoCorrectTyping ? 'bg-[#D4AF37]' : 'bg-[#2B141A] border border-[#3B161E]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                            autoCorrectTyping
                              ? 'translate-x-4.5 bg-[#0B090A]'
                              : 'translate-x-1 bg-[#9C8D80]'
                          }`}
                        />
                      </button>
                      <span className="text-[11px] text-[#C9BFAF]">
                        Corregir tildes y puntos automáticamente al escribir
                      </span>
                    </label>

                    <span className="text-[11px] text-[#9C8D80]">
                      No altera nombres propios, modismos ni términos del Glosario ({protectedGlossaryTerms.length})
                    </span>
                  </div>

                  {quickPublishFeedback && (
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        quickPublishFeedback.type === 'ok'
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                          : 'border-red-500/40 bg-red-950/40 text-red-200'
                      }`}
                    >
                      {quickPublishFeedback.text}
                    </div>
                  )}

                  {/* Banda sonora sugerida & Separador dorado de escenas (desplegable) */}
                  {showChapterOptions && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5">
                      <div>
                        <label className="flex items-center gap-1.5 text-[11px] text-[#D4AF37] mb-1.5 font-medium">
                          <Music2 className="w-3.5 h-3.5" />
                          <span>Banda sonora sugerida del capítulo</span>
                        </label>
                        <input
                          type="text"
                          value={activeChapter.soundtrack ?? ''}
                          onChange={(e) =>
                            onUpdateProject({
                              ...project,
                              chapters: project.chapters.map((c) =>
                                c.id === activeChapter.id ? { ...c, soundtrack: e.target.value } : c,
                              ),
                            })
                          }
                          placeholder="Ej. Agnes Obel — Familiar (Piano oscuro)"
                          className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#6E625B] focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] text-[#D4AF37] font-medium">
                            Separador dorado de escenas
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleEditorChange(
                                `${activeChapter.content.trimEnd()}\n\n***\n\n`,
                              )
                            }
                            className="text-[11px] text-[#D4AF37] hover:underline font-medium"
                          >
                            + Insertar corte (***)
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {SCENE_DIVIDERS.map((div) => {
                            const active = (project.sceneDivider || 'luna') === div.id;
                            return (
                              <button
                                key={div.id}
                                type="button"
                                onClick={() => onUpdateProject({ ...project, sceneDivider: div.id })}
                                className={`rounded-lg border py-1.5 px-2 text-xs flex items-center justify-center gap-1 transition-colors ${
                                  active
                                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37] font-semibold'
                                    : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                                }`}
                              >
                                <span>{div.symbol}</span>
                                <span className="hidden sm:inline">{div.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Hojas paginadas estilo documento con barra editorial completa */}
                <PaginatedChapterEditor
                  ref={paginatedChapterEditorRef}
                  chapterId={activeChapter.id}
                  chapterTitle={activeChapter.title}
                  content={activeChapter.content}
                  paperMode={paperMode}
                  editorPrefs={editorPrefs}
                  onUpdateEditorPrefs={handleUpdateEditorPrefs}
                  distractionFree={distractionFree}
                  autoCorrectTyping={autoCorrectTyping}
                  protectedGlossaryTerms={protectedGlossaryTerms}
                  onTitleChange={(nextTitle) => {
                    onUpdateProject({
                      ...project,
                      chapters: project.chapters.map((c) =>
                        c.id === activeChapter.id ? { ...c, title: nextTitle } : c,
                      ),
                    });
                  }}
                  onContentChange={handlePaginatedContentChange}
                  onCreatePromoQuote={(selectedText) =>
                    handleOpenPromoFromActiveChapter(selectedText)
                  }
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-8 text-center space-y-4">
                {quickPublishFeedback && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs text-left ${
                      quickPublishFeedback.type === 'ok'
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                        : 'border-red-500/40 bg-red-950/40 text-red-200'
                    }`}
                  >
                    {quickPublishFeedback.text}
                  </div>
                )}
                <BookOpen className="w-8 h-8 text-[#D4AF37] mx-auto opacity-85" />
                <div className="space-y-1">
                  <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                    No hay capítulos en tu borrador
                  </h3>
                  <p className="text-xs text-[#C9BFAF]">
                    Creá un nuevo capítulo cuando quieras retomar la escritura de esta obra.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const newCh = {
                      id: `w_ch_${Date.now()}`,
                      number: 1,
                      title: 'Capítulo 1: Nuevo borrador',
                      content: '',
                      reads: 0,
                      highlightsCount: 0,
                      commentsCount: 0,
                      updatedAt: new Date().toLocaleString('es-ES'),
                    };
                    onUpdateProject({ ...project, chapters: [newCh] });
                    setActiveChapterId(newCh.id);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear primer capítulo</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'detalles' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Datos generales de la historia y Sinopsis (junto a Título, Portada y Categoría) */}
          <section className="lg:col-span-2 rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <FileText className="w-5 h-5" />
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                    Datos de la Historia y Sinopsis
                  </h3>
                  <p className="text-xs text-[#C9BFAF]">
                    Editá el título, portada, categoría y la sinopsis pública que verán tus lectores en Inicio, Mi Biblioteca y Perfil.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Título, Portada y Categoría */}
              <div className="md:col-span-5 space-y-4">
                <div className="flex items-center gap-3.5 rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5">
                  <img
                    src={resolveSafeCoverUrl(
                      project.coverUrl,
                      project.title,
                      authorName,
                      project.category,
                    )}
                    alt={`Portada de ${project.title}`}
                    className="w-16 h-24 rounded-lg object-cover border border-[#D4AF37]/40 shrink-0 bg-[#1B0D12]"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs font-semibold text-[#F5EFE6] truncate">
                      Portada de la obra
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCoverEditor(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#5C1624] px-3 py-1.5 text-xs font-medium text-[#FAF3E0] hover:bg-[#701B2D]"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Editar Portada / Subir Foto</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="write-details-title"
                    className="block text-xs font-medium text-[#D4AF37] mb-1.5"
                  >
                    Título de la novela
                  </label>
                  <input
                    id="write-details-title"
                    type="text"
                    value={project.title}
                    onChange={(e) => onUpdateProject({ ...project, title: e.target.value })}
                    placeholder="Escribí el título de tu novela"
                    className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="write-details-category"
                    className="block text-xs font-medium text-[#D4AF37] mb-1.5"
                  >
                    Categoría principal
                  </label>
                  <select
                    id="write-details-category"
                    value={project.category}
                    onChange={(e) => {
                      const nextCategory = e.target.value as Exclude<NovelCategory, 'Todas'>;
                      onUpdateProject({ ...project, category: nextCategory });
                      if (matchedPublishedNovel) {
                        onUpdateNovelSynopsis?.({
                          novelId: matchedPublishedNovel.id,
                          novelTitle: project.title,
                          synopsis: currentSynopsis,
                          category: nextCategory,
                        });
                      }
                    }}
                    className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {STORY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cuadro amplio Sinopsis de la historia con soporte para múltiples páginas */}
              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <label className="text-sm font-semibold text-[#D4AF37]">
                      Sinopsis de la historia
                    </label>
                    <span className="block text-[11px] text-[#9C8D80]">
                      {synopsisPages.length} {synopsisPages.length === 1 ? 'página' : 'páginas'} de presentación
                    </span>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-medium ${
                      currentSynopsis.length >= 7000
                        ? 'text-red-400'
                        : currentSynopsis.length >= 5000
                          ? 'text-amber-300'
                          : 'text-[#C9BFAF]'
                    }`}
                  >
                    {currentSynopsis.length.toLocaleString('es-AR')} caracteres en total
                  </span>
                </div>

                {/* Páginas individuales de la sinopsis */}
                <div className="space-y-3">
                  {synopsisPages.map((pageText, pIdx) => (
                    <div
                      key={pIdx}
                      className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 space-y-2 focus-within:border-[#D4AF37]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-1.5">
                        <span className="text-xs font-semibold text-[#D4AF37]">
                          Página {pIdx + 1}{' '}
                          <span className="text-[11px] font-normal text-[#C9BFAF]">
                            {pIdx === 0
                              ? '(Sinopsis principal)'
                              : pIdx === 1
                                ? '(Advertencias / Tropes)'
                                : '(Nota adicional)'}
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-[11px] text-[#9C8D80]">
                            {pageText.length.toLocaleString('es-AR')} / {MAX_SYNOPSIS_CHARS}
                          </span>
                          {synopsisPages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSynopsisPage(pIdx)}
                              className="p-1 rounded text-[#9C8D80] hover:text-red-300 hover:bg-[#3B0C16] transition-colors"
                              title={`Eliminar página ${pIdx + 1}`}
                              aria-label={`Eliminar página ${pIdx + 1}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={5}
                        maxLength={MAX_SYNOPSIS_CHARS}
                        value={pageText}
                        onChange={(e) => handleUpdateSynopsisPage(pIdx, e.target.value)}
                        placeholder={
                          pIdx === 0
                            ? 'Contá de qué trata tu novela, el conflicto central, el tono y qué atrapará a tus lectoras desde la primera página...'
                            : 'Escribí aquí advertencias de contenido (TW), notas para lectoras o presentación adicional...'
                        }
                        className="w-full bg-transparent text-sm leading-relaxed text-[#F5EFE6] placeholder-[#7B6E65] focus:outline-none resize-y min-h-[120px]"
                      />
                    </div>
                  ))}
                </div>

                {/* Botones de acción de la sinopsis */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddSynopsisPage}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#1E0F14] px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:bg-[#2A141C] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Agregar página a la sinopsis</span>
                    </button>

                    {currentSynopsis.trim().length > 0 && !showConfirmClearSynopsis && (
                      <button
                        type="button"
                        onClick={() => setShowConfirmClearSynopsis(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-[#2D0D14] px-2.5 py-1.5 text-xs font-medium text-red-300 hover:bg-[#3D111B] transition-colors"
                        title="Vaciar la sinopsis de esta novela"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Borrar sinopsis</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSynopsis}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar sinopsis</span>
                  </button>
                </div>

                {/* Cartel de confirmación para borrar sinopsis completa */}
                {showConfirmClearSynopsis && (
                  <div className="rounded-xl border border-red-500/50 bg-[#220B10] p-3.5 space-y-2">
                    <p className="text-xs font-semibold text-red-200">
                      ¿Seguro que querés vaciar la sinopsis de esta novela?
                    </p>
                    <p className="text-[11px] text-[#C9BFAF] leading-relaxed">
                      Se borrarán todas las páginas y el texto de la sinopsis para que puedas escribirla desde cero.
                    </p>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowConfirmClearSynopsis(false)}
                        className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1 text-xs text-[#C9BFAF] hover:text-[#F5EFE6]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleClearEntireSynopsis}
                        className="rounded-lg bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800 transition-colors"
                      >
                        Sí, vaciar sinopsis
                      </button>
                    </div>
                  </div>
                )}

                {synopsisSavedMsg && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-200">
                    {synopsisSavedMsg}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Tropes / Vibras */}
          <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <Tag className="w-5 h-5" />
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Tropes de la Novela
              </h3>
            </div>
            <p className="text-xs text-[#C9BFAF]">
              Etiquetá los tropos principales para que los lectores y lectoras descubran tu historia en Inicio.
            </p>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...BOOK_VIBES_OPTIONS, ...(project.tropes ?? [])])).map((trope) => {
                const selected = (project.tropes ?? []).includes(trope);
                return (
                  <button
                    key={trope}
                    type="button"
                    onClick={() => {
                      const current = project.tropes ?? [];
                      const next = selected
                        ? current.filter((t) => t !== trope)
                        : [...current, trope];
                      onUpdateProject({ ...project, tropes: next });
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 ${
                      selected
                        ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                        : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                    <span>{trope}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={customTrope}
                onChange={(e) => setCustomTrope(e.target.value)}
                placeholder="Agregar trope personalizado (ej. Grumpy x Sunshine)"
                className="flex-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customTrope.trim()) return;
                  const current = project.tropes ?? [];
                  if (!current.includes(customTrope.trim())) {
                    onUpdateProject({ ...project, tropes: [...current, customTrope.trim()] });
                  }
                  setCustomTrope('');
                }}
                className="rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A]"
              >
                Agregar
              </button>
            </div>
          </section>

          {/* Advertencias de Contenido (Trigger Warnings) */}
          <section className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Advertencias de Contenido
              </h3>
            </div>
            <p className="text-xs text-[#C9BFAF]">
              Avisá con claridad sobre temas sensibles para cuidar la experiencia de tus lectores y lectoras antes de empezar el capítulo.
            </p>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                new Set([...TRIGGER_WARNINGS_OPTIONS, ...(project.triggerWarnings ?? [])]),
              ).map((warning) => {
                const selected = (project.triggerWarnings ?? []).includes(warning);
                return (
                  <button
                    key={warning}
                    type="button"
                    onClick={() => {
                      const current = project.triggerWarnings ?? [];
                      const next = selected
                        ? current.filter((w) => w !== warning)
                        : [...current, warning];
                      onUpdateProject({ ...project, triggerWarnings: next });
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 ${
                      selected
                        ? 'border-amber-400/70 bg-amber-950/40 text-amber-200'
                        : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                    <span>{warning}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={customWarning}
                onChange={(e) => setCustomWarning(e.target.value)}
                placeholder="Otra advertencia (ej. Mención de abandono)"
                className="flex-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!customWarning.trim()) return;
                  const current = project.triggerWarnings ?? [];
                  if (!current.includes(customWarning.trim())) {
                    onUpdateProject({
                      ...project,
                      triggerWarnings: [...current, customWarning.trim()],
                    });
                  }
                  setCustomWarning('');
                }}
                className="rounded-lg bg-[#5C1624] border border-[#D4AF37]/50 px-3.5 py-2 text-xs font-semibold text-[#F5EFE6]"
              >
                Agregar
              </button>
            </div>
          </section>

          {/* Coautoría */}
          <section className="lg:col-span-2 rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#D4AF37]">
              <UserPlus className="w-5 h-5" />
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Coautoría · Invitar a un/a Segundo/a Escritor/a
              </h3>
            </div>
            <p className="text-xs text-[#C9BFAF]">
              ¿Escribís esta obra a cuatro manos? Sumá el seudónimo y correo de tu coautor o coautora para que ambas firmas aparezcan acreditadas en la portada, fichas y capítulos publicados.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={project.coAuthorName ?? ''}
                onChange={(e) =>
                  onUpdateProject({ ...project, coAuthorName: e.target.value })
                }
                placeholder="Seudónimo del coautor o coautora"
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
              />
              <input
                type="email"
                value={project.coAuthorEmail ?? ''}
                onChange={(e) =>
                  onUpdateProject({ ...project, coAuthorEmail: e.target.value })
                }
                placeholder="Correo en Noctabooks"
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-xs text-[#F5EFE6]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!project.coAuthorName?.trim()) return;
                  onUpdateProject({
                    ...project,
                    coAuthorName: project.coAuthorName.trim(),
                    coAuthorEmail: project.coAuthorEmail?.trim() || undefined,
                  });
                  setCoAuthorFeedback(
                    `Coautoría vinculada con ${project.coAuthorName.trim()}. Aparecerá junto a tu firma al publicar.`,
                  );
                  setTimeout(() => setCoAuthorFeedback(null), 3500);
                }}
                className="rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
              >
                Confirmar coautor/a
              </button>
            </div>
            {project.coAuthorName?.trim() && (
              <div className="rounded-xl border border-[#D4AF37]/35 bg-[#0B090A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#E3D8CA]">
                  Coautor/a vinculado/a:{' '}
                  <strong className="text-[#D4AF37]">{project.coAuthorName}</strong>
                  <span className="text-[#9C8D80]"> · Correo protegido por privacidad</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject({
                      ...project,
                      coAuthorName: undefined,
                      coAuthorEmail: undefined,
                    })
                  }
                  className="text-[11px] text-[#C9BFAF] hover:text-red-300"
                >
                  Quitar coautor/a
                </button>
              </div>
            )}
            {coAuthorFeedback && (
              <p className="text-xs text-emerald-300">{coAuthorFeedback}</p>
            )}
          </section>
        </div>
      )}

      {subTab === 'ideas' && (
        <PrivateIdeasStudio
          ideas={project.privateIdeas ?? []}
          currentProjectTitle={project.title}
          authorName={
            project.coAuthorName?.trim()
              ? `${authorName || 'Autor/a Noctabooks'} & ${project.coAuthorName.trim()}`
              : authorName || 'Autor/a Noctabooks'
          }
          myPublishedNovels={myPublishedNovels}
          paperMode={paperMode}
          editorPrefs={editorPrefs}
          protectedGlossaryTerms={protectedGlossaryTerms}
          onUpdateEditorPrefs={handleUpdateEditorPrefs}
          onChangePaperMode={(mode) => handleUpdateEditorPrefs({ paper: mode })}
          onUpdateIdeas={(nextIdeas) =>
            onUpdateProject({
              ...project,
              privateIdeas: nextIdeas,
            })
          }
          onCreatePromoQuote={(params) => handleOpenPromoQuoteEditor(params)}
          onConvertToChapter={({
            idea,
            targetType,
            targetNovelId,
            newStoryTitle,
            keepIdeaInNotebook,
          }) => {
            const currentIdeas = project.privateIdeas ?? [];
            const nextIdeas = keepIdeaInNotebook
              ? currentIdeas
              : currentIdeas.filter((item) => item.id !== idea.id);
            const rawTitle = idea.title.trim();

            if (targetType === 'published_novel' && targetNovelId && onSendIdeaToNovel) {
              const targetNovel = myPublishedNovels.find((n) => n.id === targetNovelId);
              if (targetNovel) {
                const createdId = onSendIdeaToNovel({
                  targetNovel,
                  idea,
                  keepIdeaInNotebook,
                });
                setActiveChapterId(createdId);
                setSubTab('editor');
                const okMsg = `Idea convertida en capítulo nuevo (borrador privado) dentro de «${targetNovel.title}».`;
                setQuickPublishFeedback({ type: 'ok', text: okMsg });
                window.setTimeout(() => {
                  setQuickPublishFeedback((prev) => (prev?.text === okMsg ? null : prev));
                }, 4500);
                return;
              }
            }

            if (targetType === 'new_story' && newStoryTitle?.trim()) {
              const cleanStoryTitle = newStoryTitle.trim();
              const chTitle = rawTitle
                ? /^cap[ií]tulo\s+\d+/i.test(rawTitle)
                  ? rawTitle
                  : `Capítulo 1: ${rawTitle}`
                : 'Capítulo 1: Nuevo borrador';
              const newChId = `w_ch_${Date.now()}`;
              onUpdateProject({
                ...project,
                id: `proj_${Date.now()}`,
                title: cleanStoryTitle,
                synopsis: '',
                coverUrl: undefined,
                tropes: [],
                triggerWarnings: [],
                coAuthorName: undefined,
                coAuthorEmail: undefined,
                chapters: [
                  {
                    id: newChId,
                    number: 1,
                    title: chTitle,
                    content: idea.content,
                    isPublished: false,
                    reads: 0,
                    highlightsCount: 0,
                    commentsCount: 0,
                    updatedAt: new Date().toLocaleString('es-ES'),
                  },
                ],
                privateIdeas: nextIdeas,
              });
              setActiveChapterId(newChId);
              setSubTab('editor');
              const okMsg = `Nueva historia «${cleanStoryTitle}» iniciada con «${chTitle}».`;
              setQuickPublishFeedback({ type: 'ok', text: okMsg });
              window.setTimeout(() => {
                setQuickPublishFeedback((prev) => (prev?.text === okMsg ? null : prev));
              }, 4500);
              return;
            }

            const num = project.chapters.length + 1;
            const chTitle = rawTitle
              ? /^cap[ií]tulo\s+\d+/i.test(rawTitle)
                ? rawTitle
                : `Capítulo ${num}: ${rawTitle}`
              : `Capítulo ${num}: Borrador desde ideas`;
            const newCh = {
              id: `w_ch_${Date.now()}`,
              number: num,
              title: chTitle,
              content: idea.content,
              isPublished: false,
              reads: 0,
              highlightsCount: 0,
              commentsCount: 0,
              updatedAt: new Date().toLocaleString('es-ES'),
            };
            onUpdateProject({
              ...project,
              chapters: [...project.chapters, newCh],
              privateIdeas: nextIdeas,
            });
            setActiveChapterId(newCh.id);
            setSubTab('editor');
            const okMsg = `«${chTitle}» se sumó como borrador privado a «${project.title}».`;
            setQuickPublishFeedback({ type: 'ok', text: okMsg });
            window.setTimeout(() => {
              setQuickPublishFeedback((prev) => (prev?.text === okMsg ? null : prev));
            }, 4500);
          }}
        />
      )}

      {subTab === 'personajes' && (
        <WriterCharacterTreeTab
          novelId={treeNovelId}
          novelTitle={project.title}
          isPublishedNovel={Boolean(matchedPublishedNovel)}
          chapters={project.chapters}
          glossary={project.glossary}
          characters={projectCharacters}
          relations={projectRelations}
          ignoredNames={ignoredNames}
          onChangeCharactersAndRelations={handleUpdateProjectCharactersAndRelations}
          onUpdateIgnoredNames={handleUpdateIgnoredNames}
          onOpenReaderTreePreview={
            matchedPublishedNovel && onOpenCharacterStudio
              ? () => onOpenCharacterStudio(matchedPublishedNovel.id)
              : undefined
          }
        />
      )}

      {subTab === 'escaleta' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newSceneTitle}
              onChange={(e) => setNewSceneTitle(e.target.value)}
              placeholder="Escena / Capítulo"
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <input
              type="text"
              value={newSceneSummary}
              onChange={(e) => setNewSceneSummary(e.target.value)}
              placeholder="Conflicto y objetivo de la escena"
              className="sm:col-span-2 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              onClick={() => {
                if (!newSceneTitle.trim()) return;
                const sc: SceneCard = {
                  id: `sc_${Date.now()}`,
                  chapterTitle: newSceneTitle.trim(),
                  summary: newSceneSummary.trim() || 'Escena en planificación.',
                  pov: authorName,
                  tension: 'Alta',
                  done: false,
                };
                onUpdateProject({ ...project, scenes: [...project.scenes, sc] });
                setNewSceneTitle('');
                setNewSceneSummary('');
              }}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
            >
              Agregar escena
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {project.scenes.map((sc) => (
              <div
                key={sc.id}
                className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#D4AF37] mb-1">
                    <span>POV: {sc.pov}</span>
                    <span>Tensión {sc.tension}</span>
                  </div>
                  <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                    {sc.chapterTitle}
                  </h4>
                  <p className="text-xs text-[#C9BFAF] mt-2 leading-relaxed">{sc.summary}</p>
                </div>
                <button
                  onClick={() =>
                    onUpdateProject({
                      ...project,
                      scenes: project.scenes.map((s) =>
                        s.id === sc.id ? { ...s, done: !s.done } : s,
                      ),
                    })
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium border ${
                    sc.done
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{sc.done ? 'Escena escrita' : 'Marcar completada'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'universo' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newGlossaryTerm}
              onChange={(e) => setNewGlossaryTerm(e.target.value)}
              placeholder="Nombre o término"
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <select
              value={newGlossaryCat}
              onChange={(e) => setNewGlossaryCat(e.target.value as GlossaryNote['category'])}
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="Lugar">Lugar</option>
              <option value="Linaje">Linaje</option>
              <option value="Magia / Regla">Magia / Regla</option>
              <option value="Objeto">Objeto</option>
            </select>
            <input
              type="text"
              value={newGlossaryDesc}
              onChange={(e) => setNewGlossaryDesc(e.target.value)}
              placeholder="Reglas o historia privada..."
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              onClick={() => {
                if (!newGlossaryTerm.trim()) return;
                onUpdateProject({
                  ...project,
                  glossary: [
                    ...project.glossary,
                    {
                      id: `gl_${Date.now()}`,
                      term: newGlossaryTerm.trim(),
                      category: newGlossaryCat,
                      description: newGlossaryDesc.trim() || 'Nota privada de universo.',
                    },
                  ],
                });
                setNewGlossaryTerm('');
                setNewGlossaryDesc('');
              }}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
            >
              Guardar nota
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {project.glossary.map((item) => (
              <div key={item.id} className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5">
                <p className="text-xs text-[#D4AF37] mb-1">{item.category}</p>
                <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">{item.term}</h4>
                <p className="text-xs text-[#C9BFAF] mt-2 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'versiones' && (
        <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Registro de Autoría e Historial de Versiones
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Cada versión guarda fecha, hora exacta y huella digital criptográfica contra plagios.
              </p>
            </div>
            <button
              onClick={handleCreateSnapshot}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
            >
              Registrar versión actual
            </button>
          </div>

          <div className="space-y-3">
            {project.versions.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5EFE6]">{v.chapterTitle}</p>
                  <p className="text-xs text-[#A89A8E] mt-0.5 italic break-words">«{v.excerpt}»</p>
                </div>
                <div className="flex flex-wrap sm:flex-col items-end gap-2 shrink-0 font-mono-tabular text-xs">
                  <div className="text-right">
                    <p className="text-[#D4AF37]">{v.timestamp}</p>
                    <p className="text-[#9C8D80] mt-0.5">
                      {v.wordCount} pal. · {v.authorshipHash}
                    </p>
                  </div>
                  {typeof v.fullContent === 'string' && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetCh =
                          (v.chapterId && project.chapters.find((c) => c.id === v.chapterId)) ||
                          project.chapters.find((c) => v.chapterTitle.endsWith(c.title)) ||
                          activeChapter;
                        if (!targetCh) return;
                        onUpdateProject({
                          ...project,
                          chapters: project.chapters.map((c) =>
                            c.id === targetCh.id
                              ? {
                                  ...c,
                                  content: v.fullContent!,
                                  updatedAt: new Date().toLocaleString('es-ES'),
                                }
                              : c,
                          ),
                        });
                        setActiveChapterId(targetCh.id);
                        setSubTab('editor');
                        const msg = `Versión restaurada en «${targetCh.title}».`;
                        setQuickPublishFeedback({ type: 'ok', text: msg });
                        window.setTimeout(() => {
                          setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
                        }, 4500);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-1 font-sans text-[11px] font-medium text-[#FAF3E0] hover:bg-[#701B2D]"
                    >
                      <Undo2 className="w-3 h-3 text-[#D4AF37]" />
                      <span>Restaurar versión</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'estadisticas' && (() => {
        const selectedNovel =
          selectedStatsTarget !== 'current_project'
            ? myPublishedNovels.find((n) => n.id === selectedStatsTarget)
            : undefined;
        const statsSummary = selectedNovel
          ? computeNovelStatsSummary(selectedNovel, chapterReactions)
          : computeWritingProjectStatsSummary(project, matchedPublishedNovel, chapterReactions);
        const displayTitle = selectedNovel ? selectedNovel.title : project.title;
        const displayAuthor = selectedNovel ? selectedNovel.authorName : authorName;
        const displayCategory = selectedNovel ? selectedNovel.category : project.category;
        const targetNovelForOpen = selectedNovel ?? matchedPublishedNovel;

        return (
          <div className="space-y-4">
            {myPublishedNovels.length > 0 && (
              <div className="rounded-xl border border-[#3B161E] bg-[#140F11] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#C9BFAF]">
                  Seleccioná la obra que querés analizar en tiempo real:
                </span>
                <select
                  value={selectedNovel ? selectedNovel.id : 'current_project'}
                  onChange={(e) => setSelectedStatsTarget(e.target.value)}
                  className="rounded-lg border border-[#5C1624] bg-[#0B090A] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="current_project">
                    Proyecto actual: {project.title}
                  </option>
                  {myPublishedNovels
                    .filter((n) => n.id !== matchedPublishedNovel?.id)
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title} ({n.chapters.length} cap.)
                      </option>
                    ))}
                </select>
              </div>
            )}

            <ChapterStatsPanel
              novelTitle={displayTitle}
              authorName={displayAuthor}
              category={displayCategory}
              summary={statsSummary}
              isPublishedNovel={Boolean(targetNovelForOpen)}
              onOpenReaderChapter={
                targetNovelForOpen && onOpenReader
                  ? (chIdx) => onOpenReader(targetNovelForOpen.id, chIdx)
                  : undefined
              }
            />
          </div>
        );
      })()}

      {subTab === 'beta' && (
        <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-6 space-y-5">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
              Lectores Beta Privados
            </h3>
            <p className="text-xs text-[#C9BFAF]">
              Generá claves de acceso privado para compartir tu borrador antes del estreno público.
            </p>
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newBetaReader}
              onChange={(e) => setNewBetaReader(e.target.value)}
              placeholder="Nombre de tu lector o lectora beta"
              className="flex-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              onClick={() => {
                if (!newBetaReader.trim()) return;
                const invite: BetaInvite = {
                  id: `beta_${Date.now()}`,
                  readerName: newBetaReader.trim(),
                  accessCode: `BETA-NOCTA-${Math.floor(1000 + Math.random() * 9000)}`,
                  status: 'Activo',
                };
                onUpdateProject({
                  ...project,
                  betaInvites: [invite, ...project.betaInvites],
                });
                setNewBetaReader('');
              }}
              className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
            >
              Generar acceso
            </button>
          </div>

          <div className="space-y-3">
            {project.betaInvites.map((b) => (
              <div key={b.id} className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F5EFE6]">{b.readerName}</span>
                  <span className="font-mono-tabular text-[#D4AF37]">{b.accessCode} · {b.status}</span>
                </div>
                {b.feedback && (
                  <p className="text-xs text-[#C9BFAF] italic">«{b.feedback}»</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'estreno' && activeChapter && (
        <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 space-y-5 max-w-2xl">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Publicación y Verificación Noctabooks
              </h3>
              <p className="text-xs text-[#C9BFAF] mt-1 leading-relaxed">
                Antes de publicar o programar <strong>{activeChapter.title}</strong>, confirmá tu autoría original y el sistema verificará las Leyes de Tolerancia Cero y derechos de autor.
              </p>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#0B090A] p-4 text-xs text-[#E3D8CA] cursor-pointer">
            <input
              type="checkbox"
              checked={publishCopyrightConfirmed}
              onChange={(e) => setPublishCopyrightConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#D4AF37]"
            />
            <span className="leading-relaxed">
              Declaro que este texto es de mi autoría original (o cuento con autorización expresa de coautoría), no infringe derechos de autor de terceros y <strong>no corresponde a libros copiados ni pirateados</strong>.
            </span>
          </label>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-3">
              <p className="text-sm font-semibold text-[#F5EFE6]">Estreno Inmediato</p>
              <p className="text-xs text-[#A89A8E]">
                Se publica al instante en el catálogo de Inicio y notifica a tus seguidores y seguidoras.
              </p>
              <button
                disabled={moderating || !publishCopyrightConfirmed}
                onClick={() => handleModerateAndPublish('now')}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-50"
              >
                {moderating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{moderating ? 'Analizando texto...' : 'Publicar ahora'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-3">
              <p className="text-sm font-semibold text-[#F5EFE6]">Programar Estreno</p>
              <input
                type="datetime-local"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] font-mono-tabular"
              />
              <button
                disabled={moderating || !publishCopyrightConfirmed}
                onClick={() => handleModerateAndPublish('schedule')}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#5C1624] border border-[#D4AF37]/50 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-50"
              >
                {moderating ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4 text-[#D4AF37]" />}
                <span>Programar en Cronograma</span>
              </button>
            </div>
          </div>

          {moderationMessage && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                moderationMessage.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  : 'border-red-500/40 bg-red-950/40 text-red-200'
              }`}
            >
              {moderationMessage.text}
            </div>
          )}

          {/* Lista de capítulos programados y Cronograma dentro de Escribir */}
          <div className="pt-3 border-t border-[#2B141A] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-lg font-semibold text-[#F5EFE6] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#D4AF37]" />
                <span>Capítulos programados ({myScheduledReleases.length})</span>
              </h4>
              <span className="text-[11px] text-[#A89A8E]">
                Se estrenan automáticamente al llegar la hora
              </span>
            </div>

            {myScheduledReleases.length === 0 ? (
              <p className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5 text-xs text-[#A89A8E]">
                Todavía no tenés capítulos programados. Elegí fecha y hora arriba para agendar un estreno automático.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myScheduledReleases.map((rel) => {
                  const isPublishedRel =
                    String(rel.status || '').trim().toLowerCase() === 'publicado';
                  const formattedWhen = formatScheduledDateTimeEs(
                    rel.scheduledFor,
                    rel.scheduledAtIso,
                  );
                  return (
                    <div
                      key={rel.id}
                      className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#D4AF37]">
                            {rel.novelTitle}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              isPublishedRel
                                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                                : 'border-[#D4AF37]/45 bg-[#5C1624]/60 text-[#FAF3E0]'
                            }`}
                          >
                            {isPublishedRel ? '✓ Publicado' : 'Programado'}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#F5EFE6] truncate">
                          {rel.chapterTitle}
                        </p>
                        <p className="text-xs font-mono-tabular text-[#C9BFAF]">
                          {isPublishedRel
                            ? `Estrenado · Programado para el ${formattedWhen}`
                            : `Programado para el ${formattedWhen}`}
                        </p>
                      </div>

                      {!isPublishedRel && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onPublishScheduledNow) {
                              onPublishScheduledNow(rel.id);
                              setModerationMessage({
                                type: 'ok',
                                text: `"${rel.chapterTitle}" se publicó al instante en Inicio y en el Cronograma.`,
                              });
                            }
                          }}
                          title="Publicar ahora mismo"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors shrink-0 whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Publicar ya</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Declaración de Autoría antes de importar PDF/DOCX/TXT */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Importar Manuscrito Privado
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 text-[#C9BFAF] hover:text-[#F5EFE6]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-[#5C1624] bg-[#0B090A] p-3.5 text-xs text-[#E3D8CA] cursor-pointer">
              <input
                type="checkbox"
                checked={importCopyrightConfirmed}
                onChange={(e) => setImportCopyrightConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#D4AF37]"
              />
              <span className="leading-relaxed">
                Declaro que este manuscrito es de mi autoría original y <strong>no infringe derechos de autor ni corresponde a libros pirateados o copiados sin permiso</strong>.
              </span>
            </label>

            <label
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
                importCopyrightConfirmed
                  ? 'border-[#D4AF37]/60 bg-[#0B090A] cursor-pointer hover:bg-[#190D11]'
                  : 'border-[#3B161E] bg-[#0B090A]/50 opacity-55 cursor-not-allowed'
              }`}
            >
              <FileUp className="w-7 h-7 text-[#D4AF37] mb-2" />
              <span className="text-xs font-semibold text-[#F5EFE6]">
                {importing
                  ? 'Convirtiendo capítulos...'
                  : importCopyrightConfirmed
                    ? 'Elegir archivo PDF, DOCX, TXT o MD'
                    : 'Marcá la declaración de autoría arriba para importar'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={handleImportBook}
                className="hidden"
                disabled={importing || !importCopyrightConfirmed}
              />
            </label>
          </div>
        </div>
      )}

      {/* Modal de confirmación de seguridad antes de eliminar capítulo */}
      {chapterPendingDelete && (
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
                  Eliminar capítulo
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] truncate">
                  {chapterPendingDelete.title}
                </h3>
                <p className="text-xs text-[#E3D8CA] leading-relaxed pt-1">
                  ¿Estás segura de que querés eliminar este capítulo? Esta acción no se puede deshacer
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setChapterPendingDelete(null)}
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = chapterPendingDelete;
                  setChapterPendingDelete(null);
                  if (onDeleteChapter) {
                    onDeleteChapter({
                      novelTitle: project.title,
                      chapterId: target.id,
                      chapterTitle: target.title,
                    });
                  } else {
                    const remaining = project.chapters
                      .filter((c) => c.id !== target.id)
                      .map((c, idx) => ({ ...c, number: idx + 1 }));
                    onUpdateProject({ ...project, chapters: remaining });
                  }
                  const msg = `"${target.title}" eliminado de tus borradores y del catálogo.`;
                  setQuickPublishFeedback({ type: 'ok', text: msg });
                  window.setTimeout(() => {
                    setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
                  }, 4500);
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

      {showCoverEditor && (
        <CoverEditorModal
          initialTitle={project.title}
          initialAuthorName={authorName}
          initialCoverUrl={project.coverUrl}
          category={project.category}
          onClose={() => setShowCoverEditor(false)}
          onSaveCover={(coverUrl, meta) => {
            if (onUpdateNovelCover) {
              onUpdateNovelCover({
                novelTitle: project.title,
                coverUrl,
                title: meta.title,
                authorName: meta.authorName,
              });
            } else {
              onUpdateProject({
                ...project,
                coverUrl,
                title: meta.title || project.title,
              });
            }
            const msg = 'Portada guardada y actualizada en tu proyecto, Inicio, Mi Biblioteca y Perfil.';
            setQuickPublishFeedback({ type: 'ok', text: msg });
            window.setTimeout(() => {
              setQuickPublishFeedback((prev) => (prev?.text === msg ? null : prev));
            }, 4500);
          }}
        />
      )}

      {showSpellcheckPanel && activeChapter && (
        <SpellcheckPanelModal
          chapterTitle={activeChapter.title}
          suggestions={spellSuggestions}
          protectedTermsCount={protectedGlossaryTerms.length}
          autoCorrectEnabled={autoCorrectTyping}
          canUndoLastCorrection={Boolean(
            preCorrectionBackup && preCorrectionBackup.chapterId === activeChapter.id,
          )}
          onToggleAutoCorrect={(next) => setAutoCorrectTyping(next)}
          onApplyOne={(item) =>
            applySpellSuggestionsSafely(
              [item],
              `Corrección aplicada: «${item.original}» → «${item.replacement}».`,
            )
          }
          onIgnoreOne={(item) => {
            setIgnoredSpellKeys((prev) => ({
              ...prev,
              [makeSpellIgnoreKey(activeChapter.id, item)]: true,
            }));
          }}
          onApplyAll={() => {
            applyAllSpellSuggestionsIterativelySafely(
              () => true,
              (count) =>
                `Se aplicaron ${count} correcciones de tildes, puntuación y ortografía. Tu borrador previo quedó guardado en Historial de Versiones.`,
            );
          }}
          onApplyAllTildesAndPunct={() => {
            applyAllSpellSuggestionsIterativelySafely(
              (s) => s.category === 'tilde' || s.category === 'puntuacion',
              (count) =>
                `Se aplicaron ${count} correcciones de tildes y puntuación. Tu borrador previo quedó guardado en Historial de Versiones.`,
            );
          }}
          onApplyAllOrthography={() => {
            applyAllSpellSuggestionsIterativelySafely(
              (s) => s.category === 'ortografia',
              (count) =>
                `Se aplicaron ${count} correcciones ortográficas evidentes. Tu borrador previo quedó guardado en Historial de Versiones.`,
            );
          }}
          onUndoLastCorrection={handleUndoLastSpellCorrection}
          onOpenVersionHistory={() => setSubTab('versiones')}
          onClose={() => setShowSpellcheckPanel(false)}
        />
      )}

      {promoQuoteDraft && (
        <QuoteCardEditorModal
          initialDraft={promoQuoteDraft}
          autoSaveToLibraryOnExport={true}
          onClose={() => setPromoQuoteDraft(null)}
          onSaveCard={(card) => {
            onSaveQuoteCard?.(card);
          }}
        />
      )}
    </div>
  );
};
