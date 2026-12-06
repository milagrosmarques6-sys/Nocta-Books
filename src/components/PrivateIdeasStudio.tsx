import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  BookPlus,
  Check,
  Download,
  FileText,
  History,
  Lightbulb,
  Lock,
  Moon,
  Plus,
  Search,
  Sparkles,
  SpellCheck,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  Novel,
  PrivateIdeaNote,
  PrivateIdeaTag,
  VersionSnapshot,
} from '../types';
import { countProseWords } from '../utils/chapterPagination';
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
  PaginatedChapterEditor,
  type PaginatedChapterEditorHandle,
} from './PaginatedChapterEditor';
import { SpellcheckPanelModal } from './SpellcheckPanelModal';

export const PRIVATE_IDEA_TAGS: PrivateIdeaTag[] = [
  'Idea de historia',
  'Escena suelta',
  'Diálogo',
  'Giro de trama',
  'Personaje',
];

const TAG_STYLE_MAP: Record<PrivateIdeaTag, string> = {
  'Idea de historia': 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E8CF7B]',
  'Escena suelta': 'border-[#8E2438]/70 bg-[#5C1624]/60 text-[#FAF3E0]',
  Diálogo: 'border-sky-500/40 bg-sky-950/35 text-sky-200',
  'Giro de trama': 'border-amber-500/45 bg-amber-950/35 text-amber-200',
  Personaje: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200',
};

function extractDefaultPromoExcerpt(rawRichContent: string): string {
  const plain = stripEditorialMarkupToPlainText(rawRichContent || '')
    .replace(/===\s*PAGINA\s*===/gi, '\n')
    .trim();
  if (!plain) return '';
  const paragraphs = plain
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^───.*───$/.test(p));
  const candidate = paragraphs[0] || plain;
  if (candidate.length <= 240) return candidate;
  const sliced = candidate.slice(0, 240);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 120 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

interface PrivateIdeasStudioProps {
  ideas: PrivateIdeaNote[];
  currentProjectTitle: string;
  authorName: string;
  myPublishedNovels: Novel[];
  paperMode: 'blanca' | 'nocturna';
  editorPrefs?: EditorAestheticPrefs;
  protectedGlossaryTerms?: string[];
  onUpdateEditorPrefs?: (patch: Partial<EditorAestheticPrefs>) => void;
  onChangePaperMode: (mode: 'blanca' | 'nocturna') => void;
  onUpdateIdeas: (nextIdeas: PrivateIdeaNote[]) => void;
  onCreatePromoQuote?: (params: {
    quoteText: string;
    chapterTitle: string;
    chapterId?: string;
  }) => void;
  onConvertToChapter: (params: {
    idea: PrivateIdeaNote;
    targetType: 'current' | 'published_novel' | 'new_story';
    targetNovelId?: string;
    newStoryTitle?: string;
    keepIdeaInNotebook: boolean;
  }) => void;
}

export const PrivateIdeasStudio: React.FC<PrivateIdeasStudioProps> = ({
  ideas,
  currentProjectTitle,
  authorName,
  myPublishedNovels,
  paperMode,
  editorPrefs: controlledPrefs,
  protectedGlossaryTerms = [],
  onUpdateEditorPrefs,
  onChangePaperMode,
  onUpdateIdeas,
  onCreatePromoQuote,
  onConvertToChapter,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState<PrivateIdeaTag | 'Todas'>('Todas');
  const [selectedCreateTag, setSelectedCreateTag] = useState<PrivateIdeaTag>('Idea de historia');
  const [activeIdeaId, setActiveIdeaId] = useState<string>(() => ideas[0]?.id ?? '');
  const [ideaPendingDelete, setIdeaPendingDelete] = useState<PrivateIdeaNote | null>(null);
  const [ideaToConvert, setIdeaToConvert] = useState<PrivateIdeaNote | null>(null);
  const [convertTargetChoice, setConvertTargetChoice] = useState<string>('current');
  const [newStoryTitleDraft, setNewStoryTitleDraft] = useState('');
  const [keepIdeaCopy, setKeepIdeaCopy] = useState(true);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Herramientas editoriales compartidas con Escribir (corrector, historial y respaldo)
  const [autoCorrectTyping, setAutoCorrectTyping] = useState(false);
  const [showSpellcheckPanel, setShowSpellcheckPanel] = useState(false);
  const [showVersionHistoryModal, setShowVersionHistoryModal] = useState(false);
  const [ignoredSpellKeys, setIgnoredSpellKeys] = useState<Record<string, boolean>>({});
  const [preCorrectionBackup, setPreCorrectionBackup] = useState<{
    ideaId: string;
    content: string;
  } | null>(null);
  const autoCorrectBackedUpIdeaRef = useRef<string | null>(null);

  const [localPrefs, setLocalPrefs] = useState<EditorAestheticPrefs>(() =>
    loadEditorAestheticPrefs(paperMode),
  );
  const prefs = controlledPrefs ?? localPrefs;

  const updatePrefs = useCallback(
    (patch: Partial<EditorAestheticPrefs>) => {
      if (onUpdateEditorPrefs) {
        onUpdateEditorPrefs(patch);
      } else {
        setLocalPrefs((prev) => {
          const next = { ...prev, ...patch };
          saveEditorAestheticPrefs(next);
          return next;
        });
        if (patch.paper === 'blanca' || patch.paper === 'nocturna') {
          onChangePaperMode(patch.paper);
        }
      }
    },
    [onChangePaperMode, onUpdateEditorPrefs],
  );

  const paginatedEditorRef = useRef<PaginatedChapterEditorHandle | null>(null);

  useEffect(() => {
    if (ideas.length > 0 && !ideas.some((item) => item.id === activeIdeaId)) {
      setActiveIdeaId(ideas[0].id);
    } else if (ideas.length === 0 && activeIdeaId) {
      setActiveIdeaId('');
    }
  }, [activeIdeaId, ideas]);

  const showToast = useCallback((msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 4200);
  }, []);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();

    return ideas.filter((idea) => {
      if (selectedTagFilter !== 'Todas' && idea.tag !== selectedTagFilter) {
        return false;
      }
      if (!q) return true;
      const plainContent = stripEditorialMarkupToPlainText(idea.content);
      const haystack = `${idea.title} ${idea.tag} ${plainContent}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [ideas, searchQuery, selectedTagFilter]);

  const activeIdea = useMemo(() => {
    return (
      ideas.find((item) => item.id === activeIdeaId) ??
      filteredIdeas[0] ??
      ideas[0] ??
      null
    );
  }, [activeIdeaId, filteredIdeas, ideas]);

  const makeSpellIgnoreKey = (ideaId: string, s: SpellSuggestion): string =>
    `${ideaId}:${s.category}:${s.original.toLowerCase()}@${s.paragraphIndex}`;

  const spellSuggestions = useMemo(() => {
    if (!activeIdea) return [];
    const plainText = stripEditorialMarkupToPlainText(activeIdea.content);
    if (!plainText.trim()) return [];
    const raw = analyzeSpanishText(plainText, {
      protectedTerms: protectedGlossaryTerms,
    });
    return raw.filter((item) => !ignoredSpellKeys[makeSpellIgnoreKey(activeIdea.id, item)]);
  }, [activeIdea, ignoredSpellKeys, protectedGlossaryTerms]);

  const buildIdeaBackupSnapshot = (
    idea: PrivateIdeaNote,
    labelPrefix = 'Respaldo previo a corrección',
  ): VersionSnapshot => {
    const words = countProseWords(idea.content);
    const plainExcerpt = stripEditorialMarkupToPlainText(idea.content).trim();
    return {
      id: `ver_idea_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      chapterId: idea.id,
      chapterTitle: `${labelPrefix} · ${idea.title || 'Nota sin título'}`,
      wordCount: words,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      authorshipHash: `IDEA-${Date.now().toString(16).toUpperCase().slice(-8)}`,
      excerpt:
        plainExcerpt.slice(0, 120) + (plainExcerpt.length > 120 ? '...' : ''),
      fullContent: idea.content,
    };
  };

  const handleCreateIdea = (overrideTag?: PrivateIdeaTag) => {
    const tagToUse =
      overrideTag ??
      (selectedTagFilter !== 'Todas' ? selectedTagFilter : selectedCreateTag);
    const nowLabel = new Date().toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const newIdea: PrivateIdeaNote = {
      id: `idea_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${tagToUse} #${ideas.length + 1}`,
      tag: tagToUse,
      content: '',
      createdAt: nowLabel,
      updatedAt: nowLabel,
      versions: [],
    };
    onUpdateIdeas([newIdea, ...ideas]);
    setActiveIdeaId(newIdea.id);
    if (selectedTagFilter !== 'Todas' && selectedTagFilter !== tagToUse) {
      setSelectedTagFilter('Todas');
    }
    window.setTimeout(() => {
      paginatedEditorRef.current?.focusTitle(true);
    }, 30);
  };

  const handleUpdateActiveIdea = (
    ideaId: string,
    patch: Partial<Pick<PrivateIdeaNote, 'title' | 'tag' | 'content' | 'versions'>>,
  ) => {
    const nowLabel = new Date().toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    onUpdateIdeas(
      ideas.map((item) =>
        item.id === ideaId
          ? {
              ...item,
              ...patch,
              updatedAt: nowLabel,
            }
          : item,
      ),
    );
  };

  const handlePaginatedIdeaChange = (nextText: string, didAutoCorrect: boolean) => {
    if (!activeIdea) return;
    if (!didAutoCorrect) {
      handleUpdateActiveIdea(activeIdea.id, { content: nextText });
      return;
    }

    let nextVersions = activeIdea.versions ?? [];
    if (autoCorrectBackedUpIdeaRef.current !== activeIdea.id) {
      autoCorrectBackedUpIdeaRef.current = activeIdea.id;
      const snap = buildIdeaBackupSnapshot(
        activeIdea,
        'Respaldo previo a autocorrección',
      );
      nextVersions = [snap, ...nextVersions];
      setPreCorrectionBackup({
        ideaId: activeIdea.id,
        content: activeIdea.content,
      });
    }

    handleUpdateActiveIdea(activeIdea.id, {
      content: nextText,
      versions: nextVersions,
    });
  };

  const applyIdeaSpellSuggestionsSafely = (
    itemsToApply: SpellSuggestion[],
    feedbackLabel: string,
  ) => {
    if (!activeIdea || itemsToApply.length === 0) return;
    const itemIdSet = new Set(itemsToApply.map((s) => s.id));
    const { nextRichContent } = applySpellReplacementsPreservingMarkup(
      activeIdea.content,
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
    if (nextRichContent === activeIdea.content) return;

    setPreCorrectionBackup({
      ideaId: activeIdea.id,
      content: activeIdea.content,
    });

    const existingVersions = activeIdea.versions ?? [];
    const alreadyBackedUpExact = existingVersions.some(
      (v) => v.fullContent === activeIdea.content,
    );
    const nextVersions = alreadyBackedUpExact
      ? existingVersions
      : [buildIdeaBackupSnapshot(activeIdea), ...existingVersions];

    handleUpdateActiveIdea(activeIdea.id, {
      content: nextRichContent,
      versions: nextVersions,
    });
    showToast(feedbackLabel);
  };

  const applyAllIdeaSpellSuggestionsSafely = (
    predicate: (s: SpellSuggestion) => boolean,
    buildFeedbackLabel: (count: number) => string,
  ) => {
    if (!activeIdea) return;
    const ideaId = activeIdea.id;
    const hasMarkup = activeIdea.content.includes('<');

    let nextText = activeIdea.content;
    let totalApplied = 0;

    if (!hasMarkup) {
      const res = applyAllSpellSuggestionsIteratively(
        activeIdea.content,
        { protectedTerms: protectedGlossaryTerms },
        (item) => !ignoredSpellKeys[makeSpellIgnoreKey(ideaId, item)] && predicate(item),
      );
      nextText = res.text;
      totalApplied = res.totalApplied;
    } else {
      const res = applySpellReplacementsPreservingMarkup(
        activeIdea.content,
        (plain) => analyzeSpanishText(plain, { protectedTerms: protectedGlossaryTerms }),
        applySpellSuggestionsBatch,
        (item) => !ignoredSpellKeys[makeSpellIgnoreKey(ideaId, item)] && predicate(item),
      );
      nextText = res.nextRichContent;
      totalApplied = res.appliedCount;
    }

    if (totalApplied === 0 || nextText === activeIdea.content) return;

    setPreCorrectionBackup({
      ideaId,
      content: activeIdea.content,
    });

    const existingVersions = activeIdea.versions ?? [];
    const alreadyBackedUpExact = existingVersions.some(
      (v) => v.fullContent === activeIdea.content,
    );
    const nextVersions = alreadyBackedUpExact
      ? existingVersions
      : [buildIdeaBackupSnapshot(activeIdea), ...existingVersions];

    handleUpdateActiveIdea(ideaId, {
      content: nextText,
      versions: nextVersions,
    });
    showToast(buildFeedbackLabel(totalApplied));
  };

  const handleUndoLastIdeaCorrection = () => {
    if (!activeIdea || !preCorrectionBackup || preCorrectionBackup.ideaId !== activeIdea.id) {
      return;
    }
    const restored = preCorrectionBackup.content;
    setPreCorrectionBackup(null);
    handleUpdateActiveIdea(activeIdea.id, { content: restored });
    showToast(`Se restauró el texto anterior de «${activeIdea.title}».`);
  };

  const handleSaveManualIdeaSnapshot = () => {
    if (!activeIdea) return;
    const snap = buildIdeaBackupSnapshot(activeIdea, 'Versión guardada');
    handleUpdateActiveIdea(activeIdea.id, {
      versions: [snap, ...(activeIdea.versions ?? [])],
    });
    showToast(`Versión registrada en el historial de «${activeIdea.title}».`);
  };

  const handleDownloadIdeasBackupTxt = () => {
    const cleanTitle = (currentProjectTitle || 'Borradores_Noctabooks').trim();
    const safeFilenameBase =
      cleanTitle
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Borradores_Noctabooks';
    const dateStamp = new Date().toISOString().slice(0, 10);

    const orderedIdeas = activeIdea
      ? [activeIdea, ...ideas.filter((item) => item.id !== activeIdea.id)]
      : ideas;

    const ideasBlock =
      orderedIdeas.length > 0
        ? orderedIdeas
            .map((item, idx) => {
              const header = `============================================================\nNOTA ${idx + 1}: ${item.title || 'Sin título'} [${item.tag}]\nÚltimo guardado: ${item.updatedAt}\n============================================================`;
              const plainBody = stripEditorialMarkupToPlainText(item.content || '');
              const formattedBody = (plainBody || '(Borrador sin texto)').replace(
                /^[ \t]*===\s*PAGINA\s*===[ \t]*$/gim,
                '--- [Salto de página] ---',
              );
              return `${header}\n\n${formattedBody}`;
            })
            .join('\n\n\n')
        : '(Sin borradores e ideas registrados todavía)';

    const backupContent = [
      `NOCTABOOKS — COPIA DE RESPALDO DE BORRADORES E IDEAS`,
      `Obra asociada: ${cleanTitle}`,
      `Autor/a: ${authorName || 'Autor/a Noctabooks'}`,
      `Fecha de respaldo: ${new Date().toLocaleString('es-AR')}`,
      `Total de notas privadas: ${ideas.length}`,
      ``,
      ideasBlock,
      ``,
    ].join('\n');

    const blob = new Blob([`\uFEFF${backupContent}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeFilenameBase}_borradores_ideas_${dateStamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    showToast(
      `Copia de respaldo descargada (${ideas.length} ${ideas.length === 1 ? 'borrador' : 'borradores'}) en formato .txt.`,
    );
  };

  const handleOpenPromoFromActiveIdea = (explicitSelectedText?: string) => {
    if (!activeIdea || !onCreatePromoQuote) return;
    const selectedFromEditor =
      explicitSelectedText?.trim() ||
      paginatedEditorRef.current?.getSelectedText().trim() ||
      '';
    const fallbackExcerpt = extractDefaultPromoExcerpt(activeIdea.content);
    onCreatePromoQuote({
      quoteText: selectedFromEditor || fallbackExcerpt,
      chapterTitle: activeIdea.title || 'Borrador / Adelanto',
      chapterId: activeIdea.id,
    });
  };

  const handleConfirmDeleteIdea = () => {
    if (!ideaPendingDelete) return;
    const deletedTitle = ideaPendingDelete.title || 'Sin título';
    const nextIdeas = ideas.filter((item) => item.id !== ideaPendingDelete.id);
    onUpdateIdeas(nextIdeas);
    setIdeaPendingDelete(null);
    if (activeIdeaId === ideaPendingDelete.id) {
      setActiveIdeaId(nextIdeas[0]?.id ?? '');
    }
    showToast(`Se eliminó la nota privada «${deletedTitle}».`);
  };

  const openConvertModal = (idea: PrivateIdeaNote) => {
    setIdeaToConvert(idea);
    setConvertTargetChoice('current');
    setNewStoryTitleDraft('');
    setKeepIdeaCopy(true);
    setConvertError(null);
  };

  const handleConfirmConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaToConvert) return;
    if (convertTargetChoice === 'new_story' && !newStoryTitleDraft.trim()) {
      setConvertError('Escribí un título para la nueva historia.');
      return;
    }

    const targetType =
      convertTargetChoice === 'current'
        ? 'current'
        : convertTargetChoice === 'new_story'
          ? 'new_story'
          : 'published_novel';

    onConvertToChapter({
      idea: ideaToConvert,
      targetType,
      targetNovelId: targetType === 'published_novel' ? convertTargetChoice : undefined,
      newStoryTitle: targetType === 'new_story' ? newStoryTitleDraft.trim() : undefined,
      keepIdeaInNotebook: keepIdeaCopy,
    });
    setIdeaToConvert(null);
  };

  const otherPublishedNovels = useMemo(() => {
    const cleanCurrent = currentProjectTitle.trim().toLowerCase();
    return myPublishedNovels.filter((n) => n.title.trim().toLowerCase() !== cleanCurrent);
  }, [currentProjectTitle, myPublishedNovels]);

  const activeIdeaVersions = activeIdea?.versions ?? [];

  return (
    <div className="space-y-5">
      {/* Cabecera privada + Buscador rápido + Botón + Nueva idea / borrador */}
      <section className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#D4AF37]/40 bg-[#0B090A] px-2.5 py-1 text-[11px] font-semibold text-[#D4AF37]">
              <Lock className="w-3 h-3" />
              <span>100 % Privado · Solo vos ves este cuaderno · Nunca visible en Inicio</span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6] flex items-center gap-2 pt-1">
              <Lightbulb className="w-6 h-6 text-[#D4AF37] shrink-0" />
              <span>Borradores e Ideas</span>
            </h3>
            <p className="text-xs text-[#C9BFAF]">
              Estudio completo con formato editorial, páginas, separadores dorados, corrector inteligente, historial de versiones, copia .txt y tarjetas promocionales.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={selectedCreateTag}
              onChange={(e) => setSelectedCreateTag(e.target.value as PrivateIdeaTag)}
              aria-label="Etiqueta para nueva idea"
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none min-h-[42px]"
            >
              {PRIVATE_IDEA_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleCreateIdea()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors min-h-[42px] whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>+ Nueva idea / borrador</span>
            </button>
          </div>
        </div>

        {/* Buscador rápido y filtros por etiqueta */}
        <div className="flex flex-col md:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar ideas por palabra clave, título o etiqueta..."
              aria-label="Buscar ideas o borradores"
              className="w-full rounded-xl border border-[#3B161E] bg-[#0B090A] pl-10 pr-9 py-2.5 text-xs text-[#F5EFE6] placeholder-[#8D7D72] focus:border-[#D4AF37] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#9C8D80] hover:text-[#F5EFE6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['Todas', ...PRIVATE_IDEA_TAGS] as const).map((tag) => {
              const active = selectedTagFilter === tag;
              const count =
                tag === 'Todas'
                  ? ideas.length
                  : ideas.filter((item) => item.tag === tag).length;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTagFilter(tag)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37] font-semibold'
                      : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]'
                  }`}
                >
                  {tag} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {feedbackMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-200">
            {feedbackMsg}
          </div>
        )}
      </section>

      {/* Cuaderno de 2 columnas: Tarjetas a la izquierda + Editor paginado completo a la derecha */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Lista de Tarjetas / Notas Privadas */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#D4AF37]">
              Mis Notas ({filteredIdeas.length})
            </span>
            <button
              type="button"
              onClick={() => handleCreateIdea()}
              className="inline-flex items-center gap-1 text-xs text-[#D4AF37] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva</span>
            </button>
          </div>

          {filteredIdeas.length === 0 ? (
            <div className="rounded-xl border border-[#251116] bg-[#0B090A] p-5 text-center space-y-2.5">
              <Lightbulb className="w-6 h-6 text-[#D4AF37] mx-auto opacity-80" />
              <p className="text-xs font-medium text-[#F5EFE6]">
                {ideas.length === 0
                  ? 'Tu cuaderno privado está listo'
                  : 'Ninguna idea coincide con tu filtro'}
              </p>
              <p className="text-[11px] text-[#9C8D80] leading-relaxed">
                {ideas.length === 0
                  ? 'Creá tu primera tarjeta para anotar escenas sueltas, diálogos o giros inesperados.'
                  : 'Probá con otra palabra clave o cambiá de etiqueta.'}
              </p>
              {ideas.length === 0 ? (
                <button
                  type="button"
                  onClick={() => handleCreateIdea()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Nueva idea / borrador</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedTagFilter('Todas');
                  }}
                  className="text-xs text-[#D4AF37] hover:underline"
                >
                  Ver todas las ideas
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-0.5">
              {filteredIdeas.map((idea) => {
                const isSelected = Boolean(activeIdea && activeIdea.id === idea.id);
                const words = countProseWords(idea.content);
                const plainPreview = stripEditorialMarkupToPlainText(idea.content).trim();
                return (
                  <article
                    key={idea.id}
                    onClick={() => setActiveIdeaId(idea.id)}
                    className={`rounded-xl border p-3.5 cursor-pointer transition-colors space-y-2.5 ${
                      isSelected
                        ? 'border-[#D4AF37]/75 bg-[#5C1624]/85 shadow-md'
                        : 'border-[#251116] bg-[#0B090A] hover:border-[#3B161E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          TAG_STYLE_MAP[idea.tag]
                        }`}
                      >
                        {idea.tag}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#9C8D80]">
                        {words} pal.
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-display text-lg font-semibold text-[#F5EFE6] leading-snug truncate">
                        {idea.title || 'Sin título'}
                      </h4>
                      <p className="text-xs text-[#C9BFAF] line-clamp-2 leading-relaxed">
                        {plainPreview || 'Nota vacía — tocá para empezar a escribir...'}
                      </p>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openConvertModal(idea)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors"
                      >
                        <ArrowRightCircle className="w-3.5 h-3.5" />
                        <span>Pasar a Capítulo de novela</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIdeaPendingDelete(idea)}
                        aria-label={`Eliminar idea ${idea.title}`}
                        title="Eliminar nota"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-[#9C8D80] hover:text-red-300 hover:bg-[#2D0D14]/60 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </aside>

        {/* Área de escritura amplia con todas las herramientas de Escribir */}
        <div className="lg:col-span-8">
          {activeIdea ? (
            <div className="space-y-4">
              {/* Barra superior de la nota en borgoña y dorado */}
              <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#D4AF37]">
                    <span>{countProseWords(activeIdea.content)} palabras</span>
                    <span className="text-[#9C8D80]">
                      · Autoguardado {activeIdea.updatedAt}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Modo rápido de hoja"
                      className="inline-flex items-center rounded-lg border border-[#3B161E] bg-[#0B090A] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => updatePrefs({ paper: 'blanca' })}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                          prefs.paper === 'blanca'
                            ? 'bg-[#FFFFFF] text-[#1A1A1A] font-semibold shadow-sm'
                            : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                        }`}
                      >
                        <FileText className="w-3 h-3" />
                        <span>Blanca</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePrefs({ paper: 'crema' })}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                          prefs.paper === 'crema'
                            ? 'bg-[#F8F3E6] text-[#241C16] font-semibold shadow-sm'
                            : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                        }`}
                      >
                        <span>Crema</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePrefs({ paper: 'nocturna' })}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-sans text-[11px] font-medium transition-colors whitespace-nowrap ${
                          prefs.paper === 'nocturna'
                            ? 'bg-[#5C1624] text-[#FAF3E0] font-semibold'
                            : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                        }`}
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
                      onClick={() => setShowVersionHistoryModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 font-sans text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
                      title="Ver y restaurar versiones anteriores de esta idea o borrador"
                    >
                      <History className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Historial de versiones</span>
                      {activeIdeaVersions.length > 0 && (
                        <span className="ml-0.5 rounded bg-[#5C1624] border border-[#D4AF37]/40 px-1.5 py-0.2 text-[10px] font-semibold text-[#D4AF37]">
                          {activeIdeaVersions.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadIdeasBackupTxt}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 font-sans text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
                      title="Descargar copia de respaldo de tus borradores e ideas en archivo .txt"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Descargar copia (.txt / respaldo)</span>
                    </button>

                    {onCreatePromoQuote && (
                      <button
                        type="button"
                        onClick={() => handleOpenPromoFromActiveIdea()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 font-sans text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap shadow-sm"
                        title="Abrir el Editor Visual de Tarjetas para crear adelantos o citas promocionales"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>✨ Crear Cita / Adelanto</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openConvertModal(activeIdea)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#5C1624] px-3.5 py-1.5 text-xs font-semibold text-[#FAF3E0] hover:bg-[#701B2D] transition-colors whitespace-nowrap"
                    >
                      <BookPlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Pasar a Capítulo de novela</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIdeaPendingDelete(activeIdea)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#C9BFAF] hover:border-red-500/50 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>

                {/* Selector rápido de etiqueta */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#251116]">
                  <span className="text-[11px] text-[#C9BFAF] mr-1">Etiqueta:</span>
                  {PRIVATE_IDEA_TAGS.map((tag) => {
                    const selected = activeIdea.tag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleUpdateActiveIdea(activeIdea.id, { tag })}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          selected
                            ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37] font-semibold'
                            : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Interruptor opcional de autocorrección segura (idéntico al de Capítulos) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#251116]">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoCorrectTyping}
                      onClick={() => setAutoCorrectTyping((prev) => !prev)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        autoCorrectTyping
                          ? 'bg-[#D4AF37]'
                          : 'bg-[#2B141A] border border-[#3B161E]'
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
              </div>

              {/* Editor paginado completo idéntico a Escribir (con barra estética, 12 separadores, + Agregar página nueva, Checklist y Cita Promocional flotante) */}
              <PaginatedChapterEditor
                ref={paginatedEditorRef}
                chapterId={`idea_${activeIdea.id}`}
                chapterTitle={activeIdea.title}
                content={activeIdea.content}
                paperMode={paperMode}
                editorPrefs={prefs}
                onUpdateEditorPrefs={updatePrefs}
                distractionFree={false}
                autoCorrectTyping={autoCorrectTyping}
                protectedGlossaryTerms={protectedGlossaryTerms}
                showChecklistButton={true}
                titlePlaceholder="Título de tu idea, escena o diálogo..."
                untitledLabel="Nota sin título"
                firstPagePlaceholder="Escribí libremente tu escena suelta, diálogo, checklist o giro de trama... Seleccioná texto para subrayar, dar formato o crear una Cita / Adelanto."
                maxWidthClass="max-w-none"
                onTitleChange={(nextTitle) =>
                  handleUpdateActiveIdea(activeIdea.id, { title: nextTitle })
                }
                onContentChange={handlePaginatedIdeaChange}
                onCreatePromoQuote={
                  onCreatePromoQuote
                    ? (selectedText) => handleOpenPromoFromActiveIdea(selectedText)
                    : undefined
                }
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-10 text-center space-y-4">
              <Sparkles className="w-8 h-8 text-[#D4AF37] mx-auto" />
              <div className="space-y-1.5 max-w-md mx-auto">
                <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  Tu espacio privado para ideas y escenas sueltas
                </h4>
                <p className="text-xs text-[#C9BFAF] leading-relaxed">
                  Anotá frases que se te ocurren de madrugada, diálogos sueltos, listas de escenas o giros inesperados sin mezclarlos con los capítulos publicados de tus obras.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCreateIdea()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
              >
                <Plus className="w-4 h-4" />
                <span>+ Nueva idea / borrador</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Historial de versiones del borrador / idea */}
      {showVersionHistoryModal && activeIdea && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Historial de versiones del borrador"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-6 shadow-2xl space-y-4 my-auto max-h-[88vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  Historial de Versiones · Borradores e Ideas
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] mt-0.5">
                  {activeIdea.title || 'Nota sin título'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveManualIdeaSnapshot}
                  className="rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  Registrar versión actual
                </button>
                <button
                  type="button"
                  onClick={() => setShowVersionHistoryModal(false)}
                  className="p-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]"
                  aria-label="Cerrar historial"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {activeIdeaVersions.length === 0 ? (
                <div className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-6 text-center space-y-2">
                  <History className="w-7 h-7 text-[#D4AF37] mx-auto opacity-80" />
                  <p className="text-xs font-medium text-[#F5EFE6]">
                    Todavía no guardaste versiones de esta nota
                  </p>
                  <p className="text-[11px] text-[#9C8D80]">
                    Tocá «Registrar versión actual» o usá el corrector ortográfico para respaldar copias automáticamente.
                  </p>
                </div>
              ) : (
                activeIdeaVersions.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F5EFE6]">{v.chapterTitle}</p>
                      <p className="text-xs text-[#A89A8E] mt-0.5 italic break-words">
                        «{v.excerpt}»
                      </p>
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
                            handleUpdateActiveIdea(activeIdea.id, {
                              content: v.fullContent!,
                            });
                            setShowVersionHistoryModal(false);
                            showToast(`Versión restaurada en «${activeIdea.title}».`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-1 font-sans text-[11px] font-medium text-[#FAF3E0] hover:bg-[#701B2D]"
                        >
                          <Undo2 className="w-3 h-3 text-[#D4AF37]" />
                          <span>Restaurar versión</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Corrector Ortográfico y de Puntuación para Borradores e Ideas */}
      {showSpellcheckPanel && activeIdea && (
        <SpellcheckPanelModal
          chapterTitle={activeIdea.title || 'Borrador privado'}
          suggestions={spellSuggestions}
          protectedTermsCount={protectedGlossaryTerms.length}
          autoCorrectEnabled={autoCorrectTyping}
          canUndoLastCorrection={Boolean(
            preCorrectionBackup && preCorrectionBackup.ideaId === activeIdea.id,
          )}
          onToggleAutoCorrect={(next) => setAutoCorrectTyping(next)}
          onApplyOne={(item) =>
            applyIdeaSpellSuggestionsSafely(
              [item],
              `Corrección aplicada: «${item.original}» → «${item.replacement}».`,
            )
          }
          onIgnoreOne={(item) => {
            setIgnoredSpellKeys((prev) => ({
              ...prev,
              [makeSpellIgnoreKey(activeIdea.id, item)]: true,
            }));
          }}
          onApplyAll={() => {
            applyAllIdeaSpellSuggestionsSafely(
              () => true,
              (count) =>
                `Se aplicaron ${count} correcciones de tildes, puntuación y ortografía. Tu borrador previo quedó guardado en Historial de versiones.`,
            );
          }}
          onApplyAllTildesAndPunct={() => {
            applyAllIdeaSpellSuggestionsSafely(
              (s) => s.category === 'tilde' || s.category === 'puntuacion',
              (count) =>
                `Se aplicaron ${count} correcciones de tildes y puntuación. Tu borrador previo quedó guardado en Historial de versiones.`,
            );
          }}
          onApplyAllOrthography={() => {
            applyAllIdeaSpellSuggestionsSafely(
              (s) => s.category === 'ortografia',
              (count) =>
                `Se aplicaron ${count} correcciones ortográficas evidentes. Tu borrador previo quedó guardado en Historial de versiones.`,
            );
          }}
          onUndoLastCorrection={handleUndoLastIdeaCorrection}
          onOpenVersionHistory={() => setShowVersionHistoryModal(true)}
          onClose={() => setShowSpellcheckPanel(false)}
        />
      )}

      {/* Modal: Pasar a Capítulo de novela */}
      {ideaToConvert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pasar idea a capítulo de novela"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleConfirmConvert}
            className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  Conversión directa a borrador de capítulo
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] mt-0.5">
                  Pasar a Capítulo de novela
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIdeaToConvert(null)}
                className="p-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5 space-y-1">
              <span
                className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${
                  TAG_STYLE_MAP[ideaToConvert.tag]
                }`}
              >
                {ideaToConvert.tag}
              </span>
              <p className="text-sm font-semibold text-[#F5EFE6]">
                {ideaToConvert.title || 'Sin título'}
              </p>
              <p className="text-[11px] text-[#9C8D80] font-mono-tabular">
                {countProseWords(ideaToConvert.content)} palabras · Se agregará como borrador privado conservando todo tu formato.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#D4AF37]">
                Elegí en qué historia querés crear el capítulo nuevo:
              </label>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                <label className="flex items-center gap-3 rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 cursor-pointer hover:border-[#D4AF37]/50">
                  <input
                    type="radio"
                    name="targetNovelChoice"
                    value="current"
                    checked={convertTargetChoice === 'current'}
                    onChange={() => {
                      setConvertTargetChoice('current');
                      setConvertError(null);
                    }}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F5EFE6] truncate">
                      Proyecto abierto: {currentProjectTitle}
                    </p>
                    <p className="text-[11px] text-[#9C8D80]">
                      Suma un capítulo nuevo al borrador actual en tu Editor
                    </p>
                  </div>
                </label>

                {otherPublishedNovels.map((novel) => (
                  <label
                    key={novel.id}
                    className="flex items-center gap-3 rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 cursor-pointer hover:border-[#D4AF37]/50"
                  >
                    <input
                      type="radio"
                      name="targetNovelChoice"
                      value={novel.id}
                      checked={convertTargetChoice === novel.id}
                      onChange={() => {
                        setConvertTargetChoice(novel.id);
                        setConvertError(null);
                      }}
                      className="h-4 w-4 accent-[#D4AF37]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5EFE6] truncate">
                        {novel.title}
                      </p>
                      <p className="text-[11px] text-[#9C8D80]">
                        {novel.category} · {novel.chapters.length} capítulo(s) publicado(s)
                      </p>
                    </div>
                  </label>
                ))}

                <label className="flex items-start gap-3 rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 cursor-pointer hover:border-[#D4AF37]/50">
                  <input
                    type="radio"
                    name="targetNovelChoice"
                    value="new_story"
                    checked={convertTargetChoice === 'new_story'}
                    onChange={() => {
                      setConvertTargetChoice('new_story');
                      setConvertError(null);
                    }}
                    className="h-4 w-4 accent-[#D4AF37] mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="text-xs font-semibold text-[#F5EFE6]">
                        Empezar una historia nueva con esta idea
                      </p>
                      <p className="text-[11px] text-[#9C8D80]">
                        Abre un borrador nuevo con este texto como Capítulo 1
                      </p>
                    </div>
                    {convertTargetChoice === 'new_story' && (
                      <input
                        type="text"
                        value={newStoryTitleDraft}
                        onChange={(e) => {
                          setNewStoryTitleDraft(e.target.value);
                          setConvertError(null);
                        }}
                        placeholder="Título de la nueva historia..."
                        className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                      />
                    )}
                  </div>
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#E3D8CA] cursor-pointer">
              <input
                type="checkbox"
                checked={keepIdeaCopy}
                onChange={(e) => setKeepIdeaCopy(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>Conservar también una copia de esta nota en «Borradores e Ideas»</span>
            </label>

            {convertError && <p className="text-xs text-red-400">{convertError}</p>}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#251116]">
              <button
                type="button"
                onClick={() => setIdeaToConvert(null)}
                className="rounded-lg border border-[#3B161E] px-4 py-2 text-xs text-[#C9BFAF]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
              >
                <BookPlus className="w-3.5 h-3.5" />
                <span>Crear capítulo en esta novela</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal discreto de confirmación de eliminación */}
      {ideaPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Eliminar nota privada"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#6E1B2B] bg-[#2D0D14] text-red-200 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                  Cuaderno privado
                </p>
                <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                  ¿Eliminar «{ideaPendingDelete.title || 'Sin título'}»?
                </h4>
                <p className="text-xs text-[#C9BFAF]">
                  Esta nota se borrará de tu cuaderno de Borradores e Ideas.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#251116]">
              <button
                type="button"
                onClick={() => setIdeaPendingDelete(null)}
                className="rounded-lg border border-[#3B161E] px-4 py-2 text-xs text-[#C9BFAF]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteIdea}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-[#701B2D] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#8E2438]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sí, eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
