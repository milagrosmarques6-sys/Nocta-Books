import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FilePlus2, Scissors, Trash2, X } from 'lucide-react';
import {
  deleteChapterPage,
  insertManualPageBreak,
  locateCursorInPages,
  paginateChapterText,
  removeManualPageBreak,
  type PageSegment,
} from '../utils/chapterPagination';
import { applyLiveAutoPunctAndAccents } from '../utils/spanishSpellcheck';
import {
  EDITOR_FONT_OPTIONS,
  containsEditorialMarkup,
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

export interface PaginatedChapterEditorHandle {
  getSelectedText: () => string;
  focusTitle: (selectAll?: boolean) => void;
}

interface PaginatedChapterEditorProps {
  chapterId: string;
  chapterTitle: string;
  content: string;
  paperMode: 'blanca' | 'nocturna';
  editorPrefs?: EditorAestheticPrefs;
  onUpdateEditorPrefs?: (patch: Partial<EditorAestheticPrefs>) => void;
  distractionFree: boolean;
  autoCorrectTyping: boolean;
  protectedGlossaryTerms: string[];
  showChecklistButton?: boolean;
  titlePlaceholder?: string;
  untitledLabel?: string;
  firstPagePlaceholder?: string;
  maxWidthClass?: string;
  onTitleChange: (nextTitle: string) => void;
  onContentChange: (nextContent: string, didAutoCorrect: boolean) => void;
  onCreatePromoQuote?: (selectedText: string) => void;
}

interface PendingSelection {
  chapterId: string;
  pageIndex: number;
  localPlainOffset: number;
  scrollIntoView: boolean;
}

const FONT_SAMPLE =
  'En un lugar de la noche oscura, las palabras fluyen con suavidad y ritmo editorial.';

function splicePageEdit(
  fullContent: string,
  page: PageSegment,
  localValue: string,
  isLastPage: boolean,
): { rawGlobalText: string; rawGlobalCursor: number } {
  const left = fullContent.slice(0, page.start);
  const right = fullContent.slice(page.end);

  let prefixPad = '';
  if (
    page.manualBreakBefore &&
    left.length > 0 &&
    !left.endsWith('\n') &&
    localValue.length > 0
  ) {
    prefixPad = '\n\n';
  }

  let suffixPad = '';
  if (
    !isLastPage &&
    right.length > 0 &&
    /^[ \t]*===\s*PAGINA\s*===/i.test(right) &&
    localValue.length > 0
  ) {
    suffixPad = '\n\n';
  }

  const rawGlobalText = `${left}${prefixPad}${localValue}${suffixPad}${right}`;
  const rawGlobalCursor = left.length + prefixPad.length + localValue.length;
  return { rawGlobalText, rawGlobalCursor };
}

export const PaginatedChapterEditor = forwardRef<
  PaginatedChapterEditorHandle,
  PaginatedChapterEditorProps
>(
  (
    {
      chapterId,
      chapterTitle,
      content,
      paperMode,
      editorPrefs: controlledPrefs,
      onUpdateEditorPrefs,
      distractionFree,
      autoCorrectTyping,
      protectedGlossaryTerms,
      showChecklistButton = false,
      titlePlaceholder = 'Título del capítulo...',
      untitledLabel = 'Capítulo sin título',
      firstPagePlaceholder = 'Comenzá a escribir aquí... Seleccioná cualquier frase para darle formato, resaltarla con colores suaves o insertar cartas y separadores.',
      maxWidthClass = 'max-w-3xl',
      onTitleChange,
      onContentChange,
      onCreatePromoQuote,
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const titleInputRef = useRef<HTMLInputElement | null>(null);
    const surfaceRefs = useRef<Array<RichEditableSurfaceHandle | null>>([]);
    const pendingSelectionRef = useRef<PendingSelection | null>(null);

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
      }
    },
    [onUpdateEditorPrefs],
  );

  const [charsPerLine, setCharsPerLine] = useState<number>(68);
  const [focusedPageIndex, setFocusedPageIndex] = useState<number>(0);
  const [activeFormat, setActiveFormat] = useState<ActiveFormattingState>(DEFAULT_ACTIVE_FORMAT);
  const [pagePendingDelete, setPagePendingDelete] = useState<{
    pageIndex: number;
    preview: string;
  } | null>(null);

  const measureCharsPerLine = useCallback(() => {
    const sampleEl = surfaceRefs.current[0]?.getElement() || containerRef.current;
    if (!sampleEl || typeof window === 'undefined') return;

    const width = sampleEl.clientWidth;
    if (!width || width < 120) return;

    try {
      const style = window.getComputedStyle(sampleEl);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `${style.fontWeight || '400'} ${style.fontSize || `${prefs.fontSize}px`} ${style.fontFamily || 'Georgia, serif'}`;
        const avgWidth = ctx.measureText(FONT_SAMPLE).width / FONT_SAMPLE.length;
        if (avgWidth > 0) {
          const padLeft = parseFloat(style.paddingLeft || '0') || 0;
          const padRight = parseFloat(style.paddingRight || '0') || 0;
          const innerWidth = Math.max(120, width - padLeft - padRight);
          const estimated = Math.max(24, Math.floor((innerWidth * 0.95) / avgWidth));
          setCharsPerLine((prev) => (Math.abs(prev - estimated) >= 2 ? estimated : prev));
          return;
        }
      }
    } catch {
      // fallback below
    }

    const fallback = Math.max(24, Math.floor(width / 9.2));
    setCharsPerLine((prev) => (Math.abs(prev - fallback) >= 2 ? fallback : prev));
  }, [prefs.fontSize]);

  useEffect(() => {
    measureCharsPerLine();
    if (typeof window === 'undefined') return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        measureCharsPerLine();
      });
      observer.observe(containerRef.current);
    }

    window.addEventListener('resize', measureCharsPerLine);
    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready
        .then(() => {
          if (!cancelled) measureCharsPerLine();
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener('resize', measureCharsPerLine);
    };
  }, [distractionFree, measureCharsPerLine, prefs.font, prefs.fontSize]);

  const pages = useMemo(
    () =>
      paginateChapterText(content, {
        charsPerLine,
      }),
    [charsPerLine, content],
  );

  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    if (pending && pending.chapterId === chapterId) {
      const targetHandle = surfaceRefs.current[pending.pageIndex];
      if (targetHandle) {
        pendingSelectionRef.current = null;
        targetHandle.focusAtPlainOffset(pending.localPlainOffset, pending.scrollIntoView);
        setFocusedPageIndex(pending.pageIndex);
      }
    }
  }, [chapterId, pages]);

  // Reiniciar estado de página enfocada al cambiar de capítulo
  useEffect(() => {
    setFocusedPageIndex(0);
    pendingSelectionRef.current = null;
    setPagePendingDelete(null);
  }, [chapterId]);

  const handleSurfaceChange = (pageIdx: number, nextLocalStored: string) => {
    const page = pages[pageIdx];
    if (!page) return;

    const { rawGlobalText } = splicePageEdit(
      content,
      page,
      nextLocalStored,
      pageIdx === pages.length - 1,
    );

    let finalText = rawGlobalText;
    let didAutoCorrect = false;

    if (
      autoCorrectTyping &&
      !containsEditorialMarkup(rawGlobalText) &&
      !containsEditorialMarkup(content)
    ) {
      const surface = surfaceRefs.current[pageIdx];
      const offsets = surface?.getPlainCursorOffsets();
      const approxGlobalCursor =
        page.start + (offsets ? offsets.end : nextLocalStored.length);
      const autoRes = applyLiveAutoPunctAndAccents({
        prevText: content,
        nextText: rawGlobalText,
        cursorPos: approxGlobalCursor,
        protectedTerms: protectedGlossaryTerms,
      });
      if (autoRes.changed) {
        finalText = autoRes.text;
        didAutoCorrect = true;
        const nextPages = paginateChapterText(finalText, { charsPerLine });
        const targetLoc = locateCursorInPages(nextPages, autoRes.cursorPos);
        pendingSelectionRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localPlainOffset: targetLoc.localCursor,
          scrollIntoView: false,
        };
      }
    }

    onContentChange(finalText, didAutoCorrect);
  };

  const focusPageAt = (targetPageIdx: number, edge: 'start' | 'end', scroll = false) => {
    const targetHandle = surfaceRefs.current[targetPageIdx];
    const targetPage = pages[targetPageIdx];
    if (!targetHandle || !targetPage) return;
    const plainLen = stripEditorialMarkupToPlainText(targetPage.text).length;
    targetHandle.focusAtPlainOffset(edge === 'start' ? 0 : plainLen, scroll);
    setFocusedPageIndex(targetPageIdx);
  };

  const handleInsertPageAfterDivision = (prevPageIdx: number) => {
    const prevPage = pages[prevPageIdx];
    if (!prevPage) return;
    const inserted = insertManualPageBreak(content, prevPage.end, {
      ensureBlankPage: true,
    });
    const nextPages = paginateChapterText(inserted.text, { charsPerLine });
    const targetLoc = locateCursorInPages(nextPages, inserted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localPlainOffset: 0,
      scrollIntoView: true,
    };
    onContentChange(inserted.text, false);
  };

  const handleInsertPageAtEnd = () => {
    const lastPage = pages[pages.length - 1];
    const splitOffset = lastPage ? lastPage.end : content.length;
    const inserted = insertManualPageBreak(content, splitOffset);
    const nextPages = paginateChapterText(inserted.text, { charsPerLine });
    const targetLoc = locateCursorInPages(nextPages, inserted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localPlainOffset: 0,
      scrollIntoView: true,
    };
    onContentChange(inserted.text, false);
  };

  const handleRemoveManualBreakAtPage = (pageIdx: number) => {
    const page = pages[pageIdx];
    if (!page?.manualBreakBefore) return;
    const removed = removeManualPageBreak(content, page.manualBreakBefore);
    const nextPages = paginateChapterText(removed.text, { charsPerLine });
    const targetLoc = locateCursorInPages(nextPages, removed.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localPlainOffset: Math.max(0, targetLoc.localCursor),
      scrollIntoView: false,
    };
    setPagePendingDelete(null);
    onContentChange(removed.text, false);
  };

  const executeDeletePage = (pageIdx: number) => {
    if (pages.length <= 1) return;
    const deleted = deleteChapterPage(content, pages, pageIdx);
    const nextPages = paginateChapterText(deleted.text, { charsPerLine });
    const targetLoc = locateCursorInPages(nextPages, deleted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localPlainOffset: 0,
      scrollIntoView: false,
    };
    setPagePendingDelete(null);
    onContentChange(deleted.text, false);
  };

  const handleRequestDeletePage = (pageIdx: number) => {
    if (pages.length <= 1) return;
    const targetPage = pages[pageIdx];
    if (!targetPage) return;
    const plain = stripEditorialMarkupToPlainText(targetPage.text).trim();
    if (!plain) {
      executeDeletePage(pageIdx);
      return;
    }
    setPagePendingDelete({
      pageIndex: pageIdx,
      preview: plain.slice(0, 140) + (plain.length > 140 ? '…' : ''),
    });
  };

  const handlePageKeyDown = (pageIdx: number, e: React.KeyboardEvent<HTMLDivElement>) => {
    const page = pages[pageIdx];
    const handle = surfaceRefs.current[pageIdx];
    if (!page || !handle) return;

    // Enter nunca cambia ni salta de página
    if (e.key === 'Enter') return;

    const offsets = handle.getPlainCursorOffsets();
    if (!offsets) return;
    const plainText = stripEditorialMarkupToPlainText(page.text);
    const { start: selStart, end: selEnd } = offsets;

    if (e.key === 'Backspace' && selStart === 0 && selEnd === 0 && pageIdx > 0) {
      e.preventDefault();
      if (page.manualBreakBefore) {
        handleRemoveManualBreakAtPage(pageIdx);
        return;
      }
      const delStart = Math.max(0, page.start - 1);
      const nextText = content.slice(0, delStart) + content.slice(page.start);
      const nextPages = paginateChapterText(nextText, { charsPerLine });
      const targetLoc = locateCursorInPages(nextPages, delStart);
      pendingSelectionRef.current = {
        chapterId,
        pageIndex: targetLoc.pageIndex,
        localPlainOffset: 0,
        scrollIntoView: false,
      };
      onContentChange(nextText, false);
      return;
    }

    if (
      e.key === 'Delete' &&
      selStart >= plainText.length &&
      selEnd >= plainText.length &&
      pageIdx < pages.length - 1
    ) {
      e.preventDefault();
      const nextPage = pages[pageIdx + 1];
      if (nextPage?.manualBreakBefore) {
        const removed = removeManualPageBreak(content, nextPage.manualBreakBefore);
        const nextPages = paginateChapterText(removed.text, { charsPerLine });
        const targetLoc = locateCursorInPages(nextPages, removed.cursorOffset);
        pendingSelectionRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localPlainOffset: 0,
          scrollIntoView: false,
        };
        onContentChange(removed.text, false);
        return;
      }
      return;
    }

    if (e.key === 'ArrowLeft' && selStart === 0 && selEnd === 0 && pageIdx > 0) {
      e.preventDefault();
      focusPageAt(pageIdx - 1, 'end', true);
      return;
    }

    if (
      e.key === 'ArrowRight' &&
      selStart >= plainText.length &&
      selEnd >= plainText.length &&
      pageIdx < pages.length - 1
    ) {
      e.preventDefault();
      focusPageAt(pageIdx + 1, 'start', true);
    }
  };

  const activeSurface =
    surfaceRefs.current[focusedPageIndex] ?? surfaceRefs.current[0] ?? null;

  useImperativeHandle(
    ref,
    () => ({
      getSelectedText: () => {
        for (const handle of surfaceRefs.current) {
          const text = handle?.getSelectedPlainText().trim();
          if (text) return text;
        }
        return '';
      },
      focusTitle: (selectAll = false) => {
        titleInputRef.current?.focus();
        if (selectAll) {
          titleInputRef.current?.select();
        }
      },
    }),
    [],
  );

  const fontOption =
    EDITOR_FONT_OPTIONS.find((f) => f.id === prefs.font) ?? EDITOR_FONT_OPTIONS[0];
  const isLightPaper = prefs.paper === 'blanca' || prefs.paper === 'crema';

  const paperSheetClass = (isActive: boolean) => {
    if (prefs.paper === 'blanca') {
      return `write-paper-sheet-white bg-[#FFFFFF] text-[#1A1A1A] ${
        isActive ? 'border-[#D4AF37]/80' : 'border-[#E5E0D8]'
      } shadow-[0_12px_36px_rgba(0,0,0,0.42)]`;
    }
    if (prefs.paper === 'crema') {
      return `write-paper-sheet-cream bg-[#F8F3E6] text-[#241C16] ${
        isActive ? 'border-[#D4AF37]/80' : 'border-[#DFD2B8]'
      } shadow-[0_12px_36px_rgba(0,0,0,0.38)]`;
    }
    return `write-paper-sheet-burgundy bg-[#17090D] text-[#F5EFE6] ${
      isActive ? 'border-[#D4AF37]/65' : 'border-[#5C1624]'
    } shadow-xl`;
  };

  return (
    <div ref={containerRef} className={`mx-auto ${maxWidthClass} space-y-4`}>
      {/* Barra editorial completa (Negrita, Cursiva, Subrayado, Tachado, 🖍️ Subrayar, Color, Alineación, Tamaño, Tipografías, Papel aesthetic, Separadores y Citas/Cartas) */}
      <div className="sticky top-2 z-30">
        <RichEditorialToolbar
          prefs={prefs}
          activeFormat={activeFormat}
          showChecklistButton={showChecklistButton}
          onUpdatePrefs={updatePrefs}
          onToggleFormat={(cmd) => activeSurface?.toggleFormat(cmd)}
          onApplyHighlight={(colorId) => activeSurface?.applyHighlight(colorId)}
          onRemoveHighlight={() => activeSurface?.removeHighlight()}
          onApplyTextColor={(hex) => activeSurface?.applyTextColor(hex)}
          onSetAlignment={(align) => activeSurface?.setAlignment(align)}
          onInsertDivider={(sym) => activeSurface?.insertOrnamentalDivider(sym)}
          onInsertBox={(box) => activeSurface?.insertBox(box)}
          onInsertChecklist={() => activeSurface?.insertChecklist()}
        />
      </div>

      <div className="space-y-5">
        {pages.map((page, pageIdx) => {
          const isFirst = pageIdx === 0;
          const isLast = pageIdx === pages.length - 1;
          const isActive = focusedPageIndex === pageIdx;
          const nextHasManualBreak = Boolean(!isLast && pages[pageIdx + 1]?.manualBreakBefore);

          return (
            <React.Fragment key={`${chapterId}_page_${pageIdx}`}>
              {pageIdx > 0 && (
                <div className="space-y-2 py-1 select-none">
                  <div className="flex items-center gap-2.5">
                    <div className="h-px flex-1 bg-[#3B161E]" />
                    <div
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-[11px] font-sans shadow-sm ${
                        page.manualBreakBefore
                          ? 'border-[#D4AF37]/60 bg-[#1B1114] text-[#FAF3E0]'
                          : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF]'
                      }`}
                    >
                      <Scissors className="w-3 h-3 text-[#D4AF37] shrink-0" />
                      <span className="font-medium tracking-wide">
                        Fin de Página {pageIdx} — Inicio de Página {pageIdx + 1}
                      </span>
                      {page.manualBreakBefore && (
                        <button
                          type="button"
                          onClick={() => handleRemoveManualBreakAtPage(pageIdx)}
                          className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-md border border-[#5C1624] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#FAF3E0] transition-colors"
                          title="Quitar este salto de página manual"
                          aria-label={`Quitar salto de página entre página ${pageIdx} y ${pageIdx + 1}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="h-px flex-1 bg-[#3B161E]" />
                  </div>

                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => handleInsertPageAfterDivision(pageIdx - 1)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11]/90 px-3 py-1 font-sans text-[11px] font-medium text-[#D4AF37] hover:border-[#D4AF37]/70 hover:bg-[#5C1624]/50 transition-colors"
                      title={`Insertar una nueva página en blanco entre la página ${pageIdx} y la página ${pageIdx + 1}`}
                    >
                      <FilePlus2 className="w-3 h-3" />
                      <span>+ Agregar página nueva</span>
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`rounded-xl border px-5 py-6 sm:px-12 sm:py-10 transition-colors ${paperSheetClass(isActive)}`}
              >
                {isFirst ? (
                  <div
                    className={`pb-4 mb-5 border-b ${
                      isLightPaper ? 'border-[#E6DFD3]' : 'border-[#34141D]'
                    }`}
                  >
                    <input
                      ref={titleInputRef}
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => onTitleChange(e.target.value)}
                      placeholder={titlePlaceholder}
                      className={`w-full font-display text-2xl sm:text-3xl font-semibold bg-transparent focus:outline-none ${
                        isLightPaper
                          ? 'text-[#1F1915] placeholder-[#7A726B]'
                          : 'text-[#F5EFE6] placeholder-[#7D6A6B]'
                      }`}
                    />
                  </div>
                ) : (
                  <div
                    className={`pb-3 mb-5 border-b flex items-center justify-between gap-2 text-[11px] font-sans ${
                      isLightPaper
                        ? 'border-[#E6DFD3] text-[#7A726B]'
                        : 'border-[#34141D] text-[#9C8D80]'
                    }`}
                  >
                    <span className="truncate">{chapterTitle || untitledLabel}</span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-tabular">
                        Página {pageIdx + 1} de {pages.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRequestDeletePage(pageIdx)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isLightPaper
                            ? 'border-[#5C1624]/30 bg-[#FAF6F4] text-[#5C1624] hover:border-[#5C1624] hover:bg-[#5C1624] hover:text-[#FFFFFF]'
                            : 'border-[#5C1624] bg-[#240B12] text-[#F3B6C2] hover:bg-[#5C1624] hover:text-[#FAF3E0]'
                        }`}
                        title={`Borrar Página ${pageIdx + 1}`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Borrar página</span>
                      </button>
                    </div>
                  </div>
                )}

                <RichEditableSurface
                  ref={(handle) => {
                    surfaceRefs.current[pageIdx] = handle;
                  }}
                  docKey={`${chapterId}_p_${pageIdx}`}
                  value={page.text}
                  placeholder={
                    isFirst
                      ? firstPagePlaceholder
                      : 'Continuá escribiendo en esta página...'
                  }
                  isLightPaper={isLightPaper}
                  fontClass={fontOption.className}
                  fontSize={prefs.fontSize}
                  ruledLines={prefs.ruledLines}
                  minHeightPx={
                    isFirst
                      ? distractionFree
                        ? 500
                        : 440
                      : distractionFree
                        ? 620
                        : 560
                  }
                  ariaLabel={`Editor de página ${pageIdx + 1}`}
                  onFocus={() => setFocusedPageIndex(pageIdx)}
                  onActiveFormatChange={setActiveFormat}
                  onChange={(nextLocal) => handleSurfaceChange(pageIdx, nextLocal)}
                  onKeyDown={(e) => handlePageKeyDown(pageIdx, e)}
                  onCreatePromoQuote={onCreatePromoQuote}
                />

                <div
                  className={`pt-4 mt-4 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans select-none ${
                    isLightPaper
                      ? 'border-[#E6DFD3] text-[#8A8179]'
                      : 'border-[#34141D] text-[#8D7D72]'
                  }`}
                >
                  <span>
                    {isLast
                      ? 'Podés escribir libremente en esta hoja o tocar «+ Agregar página nueva» para abrir otra.'
                      : nextHasManualBreak
                        ? 'Corte dramático manual elegido para el lector'
                        : 'Continúa en la página siguiente'}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {pages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRequestDeletePage(pageIdx)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isLightPaper
                            ? 'border-[#5C1624]/30 bg-[#FAF6F4] text-[#5C1624] hover:border-[#5C1624] hover:bg-[#5C1624] hover:text-[#FFFFFF]'
                            : 'border-[#5C1624] bg-[#240B12] text-[#F3B6C2] hover:bg-[#5C1624] hover:text-[#FAF3E0]'
                        }`}
                        title={`Borrar Página ${pageIdx + 1}`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Borrar página</span>
                      </button>
                    )}
                    <span className="font-mono-tabular font-medium">
                      Página {pageIdx + 1} / {pages.length}
                    </span>
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Botón discreto y elegante al final del área de escritura */}
      <div className="pt-1 pb-2 flex justify-center">
        <button
          type="button"
          onClick={handleInsertPageAtEnd}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF37]/55 bg-[#140F11] px-4 py-2 font-sans text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37] hover:bg-[#5C1624] hover:text-[#FAF3E0] transition-colors shadow-sm"
          title="Agregar una nueva hoja en blanco y marcar un corte de página para el Lector"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>+ Agregar página nueva</span>
        </button>
      </div>

      {/* Confirmación elegante antes de borrar una página que contiene texto */}
      {pagePendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-page-modal-title"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#5C1624] bg-[#140F11] p-6 text-[#F5EFE6] shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-2.5 text-red-300 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3
                  id="delete-page-modal-title"
                  className="font-display text-xl font-semibold text-[#F5EFE6]"
                >
                  ¿Querés borrar la Página {pagePendingDelete.pageIndex + 1}?
                </h3>
                <p className="text-xs text-[#C9BFAF] leading-relaxed">
                  Esta página tiene texto escrito. Podés eliminarla por completo o simplemente quitar el salto para unir su contenido con la página anterior.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-xs text-[#C9BFAF] italic">
              “{pagePendingDelete.preview}”
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPagePendingDelete(null)}
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6]"
              >
                Cancelar
              </button>
              {pagePendingDelete.pageIndex > 0 && pages[pagePendingDelete.pageIndex]?.manualBreakBefore && (
                <button
                  type="button"
                  onClick={() => handleRemoveManualBreakAtPage(pagePendingDelete.pageIndex)}
                  className="rounded-lg border border-[#D4AF37]/50 bg-[#1B1114] px-3.5 py-2 text-xs font-medium text-[#D4AF37] hover:bg-[#5C1624] hover:text-[#FAF3E0]"
                >
                  Unir con Página {pagePendingDelete.pageIndex}
                </button>
              )}
              <button
                type="button"
                onClick={() => executeDeletePage(pagePendingDelete.pageIndex)}
                className="rounded-lg bg-[#7A1E2E] border border-red-400/40 px-4 py-2 text-xs font-semibold text-[#FAF3E0] hover:bg-[#932438]"
              >
                Sí, borrar página
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
  },
);

PaginatedChapterEditor.displayName = 'PaginatedChapterEditor';
