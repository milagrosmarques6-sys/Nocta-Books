import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  BookPlus,
  Check,
  FileText,
  Lightbulb,
  Lock,
  Moon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Novel, PrivateIdeaNote, PrivateIdeaTag } from '../types';
import { countProseWords } from '../utils/chapterPagination';
import {
  EDITOR_FONT_OPTIONS,
  loadEditorAestheticPrefs,
  saveEditorAestheticPrefs,
  stripEditorialMarkupToPlainText,
  type EditorAestheticPrefs,
} from '../utils/richEditorial';
import {
  DEFAULT_ACTIVE_FORMAT,
  RichEditableSurface,
  type ActiveFormattingState,
  type RichEditableSurfaceHandle,
} from './RichEditableSurface';
import { RichEditorialToolbar } from './RichEditorialToolbar';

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

interface PrivateIdeasStudioProps {
  ideas: PrivateIdeaNote[];
  currentProjectTitle: string;
  myPublishedNovels: Novel[];
  paperMode: 'blanca' | 'nocturna';
  editorPrefs?: EditorAestheticPrefs;
  onUpdateEditorPrefs?: (patch: Partial<EditorAestheticPrefs>) => void;
  onChangePaperMode: (mode: 'blanca' | 'nocturna') => void;
  onUpdateIdeas: (nextIdeas: PrivateIdeaNote[]) => void;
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
  myPublishedNovels,
  paperMode,
  editorPrefs: controlledPrefs,
  onUpdateEditorPrefs,
  onChangePaperMode,
  onUpdateIdeas,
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
  const [activeFormat, setActiveFormat] = useState<ActiveFormattingState>(DEFAULT_ACTIVE_FORMAT);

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

  const surfaceRef = useRef<RichEditableSurfaceHandle | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (ideas.length > 0 && !ideas.some((item) => item.id === activeIdeaId)) {
      setActiveIdeaId(ideas[0].id);
    } else if (ideas.length === 0 && activeIdeaId) {
      setActiveIdeaId('');
    }
  }, [activeIdeaId, ideas]);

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
    };
    onUpdateIdeas([newIdea, ...ideas]);
    setActiveIdeaId(newIdea.id);
    if (selectedTagFilter !== 'Todas' && selectedTagFilter !== tagToUse) {
      setSelectedTagFilter('Todas');
    }
    window.setTimeout(() => {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }, 30);
  };

  const handleUpdateActiveIdea = (
    ideaId: string,
    patch: Partial<Pick<PrivateIdeaNote, 'title' | 'tag' | 'content'>>,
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

  const handleConfirmDeleteIdea = () => {
    if (!ideaPendingDelete) return;
    const deletedTitle = ideaPendingDelete.title || 'Sin título';
    const nextIdeas = ideas.filter((item) => item.id !== ideaPendingDelete.id);
    onUpdateIdeas(nextIdeas);
    setIdeaPendingDelete(null);
    if (activeIdeaId === ideaPendingDelete.id) {
      setActiveIdeaId(nextIdeas[0]?.id ?? '');
    }
    const msg = `Se eliminó la nota privada «${deletedTitle}».`;
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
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

  const fontOption =
    EDITOR_FONT_OPTIONS.find((f) => f.id === prefs.font) ?? EDITOR_FONT_OPTIONS[0];
  const isLightPaper = prefs.paper === 'blanca' || prefs.paper === 'crema';

  const paperSheetClass =
    prefs.paper === 'blanca'
      ? 'write-paper-sheet-white border-[#E5DED3] bg-[#FFFFFF] text-[#1A1A1A] shadow-[0_14px_40px_rgba(0,0,0,0.45)]'
      : prefs.paper === 'crema'
        ? 'write-paper-sheet-cream border-[#DFD2B8] bg-[#F8F3E6] text-[#241C16] shadow-[0_14px_40px_rgba(0,0,0,0.4)]'
        : 'write-paper-sheet-burgundy border-[#5C1624] bg-[#17090D] text-[#F5EFE6] shadow-xl';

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
              Guardá escenas sueltas, diálogos, checklists de escenas o cartas con resaltado en colores suaves y autoguardado real.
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

      {/* Cuaderno de 2 columnas: Tarjetas a la izquierda + Hoja aesthetic de escritura a la derecha */}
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

        {/* Área de escritura amplia con barra editorial completa + Checklist interactivo */}
        <div className="lg:col-span-8">
          {activeIdea ? (
            <div className="space-y-3">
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
                      onClick={() => openConvertModal(activeIdea)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap"
                    >
                      <BookPlus className="w-3.5 h-3.5" />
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
              </div>

              {/* Barra editorial completa con Checklist para Borradores e Ideas */}
              <div className="sticky top-2 z-30">
                <RichEditorialToolbar
                  prefs={prefs}
                  activeFormat={activeFormat}
                  showChecklistButton={true}
                  onUpdatePrefs={updatePrefs}
                  onToggleFormat={(cmd) => surfaceRef.current?.toggleFormat(cmd)}
                  onApplyHighlight={(colorId) => surfaceRef.current?.applyHighlight(colorId)}
                  onRemoveHighlight={() => surfaceRef.current?.removeHighlight()}
                  onApplyTextColor={(hex) => surfaceRef.current?.applyTextColor(hex)}
                  onSetAlignment={(align) => surfaceRef.current?.setAlignment(align)}
                  onInsertDivider={(sym) => surfaceRef.current?.insertOrnamentalDivider(sym)}
                  onInsertBox={(box) => surfaceRef.current?.insertBox(box)}
                  onInsertChecklist={() => surfaceRef.current?.insertChecklist()}
                />
              </div>

              {/* Hoja limpia tipo documento */}
              <div className={`rounded-2xl border transition-colors ${paperSheetClass}`}>
                <div
                  className={`px-6 sm:px-14 pt-8 pb-4 border-b ${
                    isLightPaper ? 'border-[#E6DFD3]' : 'border-[#34141D]'
                  }`}
                >
                  <input
                    ref={titleInputRef}
                    key={`idea_title_${activeIdea.id}`}
                    type="text"
                    value={activeIdea.title}
                    onChange={(e) =>
                      handleUpdateActiveIdea(activeIdea.id, { title: e.target.value })
                    }
                    placeholder="Título de tu idea, escena o diálogo..."
                    aria-label="Título de la idea o borrador"
                    className={`w-full font-display text-2xl sm:text-3xl font-semibold bg-transparent focus:outline-none ${
                      isLightPaper
                        ? 'text-[#1F1915] placeholder-[#9B9489]'
                        : 'text-[#F5EFE6] placeholder-[#7D6A6B]'
                    }`}
                  />
                </div>

                <div className="px-6 sm:px-14 py-6">
                  <RichEditableSurface
                    ref={surfaceRef}
                    docKey={`idea_${activeIdea.id}`}
                    value={activeIdea.content}
                    placeholder="Escribí libremente tu escena suelta, diálogo, checklist o giro de trama... Seleccioná texto para subrayar con colores suaves o aplicar formato."
                    isLightPaper={isLightPaper}
                    fontClass={fontOption.className}
                    fontSize={prefs.fontSize}
                    ruledLines={prefs.ruledLines}
                    minHeightPx={420}
                    ariaLabel="Contenido de la idea o borrador"
                    onActiveFormatChange={setActiveFormat}
                    onChange={(nextContent) =>
                      handleUpdateActiveIdea(activeIdea.id, { content: nextContent })
                    }
                  />
                </div>
              </div>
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
