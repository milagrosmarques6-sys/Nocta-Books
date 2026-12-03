import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_FIRST_PAGE_MAX_LINES,
  DEFAULT_NEXT_PAGE_MAX_LINES,
  locateCursorInPages,
  paginateChapterText,
} from '../utils/chapterPagination';
import { applyLiveAutoPunctAndAccents } from '../utils/spanishSpellcheck';

interface PaginatedChapterEditorProps {
  chapterId: string;
  chapterTitle: string;
  content: string;
  paperMode: 'blanca' | 'nocturna';
  distractionFree: boolean;
  autoCorrectTyping: boolean;
  protectedGlossaryTerms: string[];
  onTitleChange: (nextTitle: string) => void;
  onContentChange: (nextContent: string, didAutoCorrect: boolean) => void;
}

interface PendingSelection {
  chapterId: string;
  pageIndex: number;
  localCursor: number;
  scrollIntoView: boolean;
}

const FONT_SAMPLE =
  'En un lugar de la noche oscura, las palabras fluyen con suavidad y ritmo editorial.';

export const PaginatedChapterEditor: React.FC<PaginatedChapterEditorProps> = ({
  chapterId,
  chapterTitle,
  content,
  paperMode,
  distractionFree,
  autoCorrectTyping,
  protectedGlossaryTerms,
  onTitleChange,
  onContentChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const pendingSelectionRef = useRef<PendingSelection | null>(null);
  const isComposingRef = useRef(false);

  const [charsPerLine, setCharsPerLine] = useState<number>(68);
  const [focusedPageIndex, setFocusedPageIndex] = useState<number>(0);

  const firstPageMaxLines = distractionFree
    ? DEFAULT_FIRST_PAGE_MAX_LINES + 2
    : DEFAULT_FIRST_PAGE_MAX_LINES;
  const nextPageMaxLines = distractionFree
    ? DEFAULT_NEXT_PAGE_MAX_LINES + 2
    : DEFAULT_NEXT_PAGE_MAX_LINES;

  const measureCharsPerLine = useCallback(() => {
    const sampleEl = textareaRefs.current[0] || containerRef.current;
    if (!sampleEl || typeof window === 'undefined') return;

    const width = sampleEl.clientWidth;
    if (!width || width < 120) return;

    try {
      const style = window.getComputedStyle(sampleEl);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `${style.fontWeight || '400'} ${style.fontSize || '17px'} ${style.fontFamily || 'Georgia, serif'}`;
        const avgWidth = ctx.measureText(FONT_SAMPLE).width / FONT_SAMPLE.length;
        if (avgWidth > 0) {
          const padLeft = parseFloat(style.paddingLeft || '0') || 0;
          const padRight = parseFloat(style.paddingRight || '0') || 0;
          const innerWidth = Math.max(120, width - padLeft - padRight);
          // Pequeño margen de seguridad para evitar desbordes por kerning en prosa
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
  }, []);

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
  }, [distractionFree, measureCharsPerLine]);

  const pages = useMemo(
    () =>
      paginateChapterText(content, {
        charsPerLine,
        firstPageMaxLines,
        nextPageMaxLines,
      }),
    [charsPerLine, content, firstPageMaxLines, nextPageMaxLines],
  );

  // Ajustar altura de cada hoja y restaurar foco/cursor al saltar automáticamente de página
  useLayoutEffect(() => {
    for (let i = 0; i < pages.length; i += 1) {
      const el = textareaRefs.current[i];
      if (!el) continue;
      const minH =
        i === 0
          ? distractionFree
            ? 500
            : 440
          : distractionFree
            ? 620
            : 560;
      el.style.height = 'auto';
      el.style.height = `${Math.max(minH, el.scrollHeight)}px`;
    }

    const pending = pendingSelectionRef.current;
    if (pending && pending.chapterId === chapterId) {
      const targetEl = textareaRefs.current[pending.pageIndex];
      if (targetEl) {
        pendingSelectionRef.current = null;
        try {
          if (document.activeElement !== targetEl) {
            targetEl.focus({ preventScroll: true });
          }
          const clamped = Math.max(0, Math.min(targetEl.value.length, pending.localCursor));
          targetEl.setSelectionRange(clamped, clamped);
          setFocusedPageIndex(pending.pageIndex);
          if (pending.scrollIntoView) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } catch {
          // ignore selection errors
        }
      }
    }
  }, [chapterId, distractionFree, pages]);

  // Reiniciar estado de página enfocada al cambiar de capítulo
  useEffect(() => {
    setFocusedPageIndex(0);
    pendingSelectionRef.current = null;
  }, [chapterId]);

  const handlePageChange = (
    pageIdx: number,
    e: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    const page = pages[pageIdx];
    if (!page) return;

    const localValue = e.target.value;
    const localCursor = e.target.selectionStart ?? localValue.length;
    const rawGlobalText = content.slice(0, page.start) + localValue + content.slice(page.end);
    const rawGlobalCursor = page.start + localCursor;

    const nativeEvent = e.nativeEvent as InputEvent | undefined;
    const isComposing = Boolean(nativeEvent?.isComposing) || isComposingRef.current;

    let finalText = rawGlobalText;
    let finalCursor = rawGlobalCursor;
    let didAutoCorrect = false;

    if (autoCorrectTyping && !isComposing) {
      const autoRes = applyLiveAutoPunctAndAccents({
        prevText: content,
        nextText: rawGlobalText,
        cursorPos: rawGlobalCursor,
        protectedTerms: protectedGlossaryTerms,
      });
      if (autoRes.changed) {
        finalText = autoRes.text;
        finalCursor = autoRes.cursorPos;
        didAutoCorrect = true;
      }
    }

    if (!isComposing) {
      const nextPages = paginateChapterText(finalText, {
        charsPerLine,
        firstPageMaxLines,
        nextPageMaxLines,
      });
      const targetLoc = locateCursorInPages(nextPages, finalCursor);
      if (targetLoc.pageIndex !== pageIdx || didAutoCorrect) {
        pendingSelectionRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localCursor: targetLoc.localCursor,
          scrollIntoView: targetLoc.pageIndex !== pageIdx,
        };
      }
    }

    onContentChange(finalText, didAutoCorrect);
  };

  const handleCompositionEnd = (
    pageIdx: number,
    e: React.CompositionEvent<HTMLTextAreaElement>,
  ) => {
    isComposingRef.current = false;
    const page = pages[pageIdx];
    if (!page) return;
    const el = e.currentTarget;
    const globalCursor = page.start + (el.selectionStart ?? el.value.length);
    const targetLoc = locateCursorInPages(pages, globalCursor);
    if (targetLoc.pageIndex !== pageIdx) {
      pendingSelectionRef.current = {
        chapterId,
        pageIndex: targetLoc.pageIndex,
        localCursor: targetLoc.localCursor,
        scrollIntoView: true,
      };
      const targetEl = textareaRefs.current[targetLoc.pageIndex];
      if (targetEl) {
        try {
          targetEl.focus({ preventScroll: true });
          targetEl.setSelectionRange(targetLoc.localCursor, targetLoc.localCursor);
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          pendingSelectionRef.current = null;
        } catch {
          // ignore
        }
      }
    }
  };

  const focusPageAt = (targetPageIdx: number, cursorOffset: number, scroll = true) => {
    const targetEl = textareaRefs.current[targetPageIdx];
    if (!targetEl) return;
    try {
      targetEl.focus({ preventScroll: true });
      const clamped = Math.max(0, Math.min(targetEl.value.length, cursorOffset));
      targetEl.setSelectionRange(clamped, clamped);
      setFocusedPageIndex(targetPageIdx);
      if (scroll) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch {
      // ignore
    }
  };

  const handlePageKeyDown = (
    pageIdx: number,
    e: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    const page = pages[pageIdx];
    if (!page) return;
    const el = e.currentTarget;
    const selStart = el.selectionStart ?? 0;
    const selEnd = el.selectionEnd ?? 0;

    if (e.key === 'Backspace' && selStart === 0 && selEnd === 0 && pageIdx > 0) {
      e.preventDefault();
      const delStart = Math.max(0, page.start - 1);
      const nextText = content.slice(0, delStart) + content.slice(page.start);
      const nextPages = paginateChapterText(nextText, {
        charsPerLine,
        firstPageMaxLines,
        nextPageMaxLines,
      });
      const targetLoc = locateCursorInPages(nextPages, delStart);
      pendingSelectionRef.current = {
        chapterId,
        pageIndex: targetLoc.pageIndex,
        localCursor: targetLoc.localCursor,
        scrollIntoView: targetLoc.pageIndex !== pageIdx,
      };
      onContentChange(nextText, false);
      return;
    }

    if (
      e.key === 'Delete' &&
      selStart === page.text.length &&
      selEnd === page.text.length &&
      pageIdx < pages.length - 1
    ) {
      e.preventDefault();
      const delEnd = Math.min(content.length, page.end + 1);
      const nextText = content.slice(0, page.end) + content.slice(delEnd);
      const nextPages = paginateChapterText(nextText, {
        charsPerLine,
        firstPageMaxLines,
        nextPageMaxLines,
      });
      const targetLoc = locateCursorInPages(nextPages, page.end);
      pendingSelectionRef.current = {
        chapterId,
        pageIndex: targetLoc.pageIndex,
        localCursor: targetLoc.localCursor,
        scrollIntoView: false,
      };
      onContentChange(nextText, false);
      return;
    }

    if (e.key === 'ArrowLeft' && selStart === 0 && selEnd === 0 && pageIdx > 0) {
      e.preventDefault();
      const prevLen = pages[pageIdx - 1]?.text.length ?? 0;
      focusPageAt(pageIdx - 1, prevLen);
      return;
    }

    if (
      e.key === 'ArrowRight' &&
      selStart === page.text.length &&
      selEnd === page.text.length &&
      pageIdx < pages.length - 1
    ) {
      e.preventDefault();
      focusPageAt(pageIdx + 1, 0);
      return;
    }

    if (e.key === 'ArrowUp' && selStart === selEnd && pageIdx > 0) {
      const beforeCursor = page.text.slice(0, selStart);
      if (!beforeCursor.includes('\n') && beforeCursor.length <= charsPerLine) {
        e.preventDefault();
        const prevLen = pages[pageIdx - 1]?.text.length ?? 0;
        focusPageAt(pageIdx - 1, prevLen);
      }
      return;
    }

    if (e.key === 'ArrowDown' && selStart === selEnd && pageIdx < pages.length - 1) {
      const afterCursor = page.text.slice(selStart);
      if (!afterCursor.includes('\n') && afterCursor.length <= charsPerLine) {
        e.preventDefault();
        focusPageAt(pageIdx + 1, 0);
      }
    }
  };

  return (
    <div ref={containerRef} className="mx-auto max-w-3xl space-y-6">
      {pages.map((page, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === pages.length - 1;
        const isActive = focusedPageIndex === pageIdx;

        return (
          <React.Fragment key={`${chapterId}_page_${pageIdx}`}>
            {pageIdx > 0 && (
              <div className="flex items-center gap-3 px-2 py-0.5 select-none">
                <div className="h-px flex-1 bg-[#3B161E]" />
                <span className="font-sans text-[11px] font-medium tracking-wide text-[#D4AF37]/85">
                  Página {pageIdx + 1} de {pages.length}
                </span>
                <div className="h-px flex-1 bg-[#3B161E]" />
              </div>
            )}

            <div
              className={`rounded-xl border px-5 py-6 sm:px-12 sm:py-10 transition-colors ${
                paperMode === 'blanca'
                  ? `write-paper-sheet-white bg-[#FFFFFF] text-[#1A1A1A] ${
                      isActive ? 'border-[#D4AF37]/80' : 'border-[#E5E0D8]'
                    } shadow-[0_12px_36px_rgba(0,0,0,0.42)]`
                  : `${
                      isActive ? 'border-[#D4AF37]/60' : 'border-[#3B161E]'
                    } bg-[#140F11] text-[#F5EFE6] shadow-xl`
              }`}
            >
              {isFirst ? (
                <div
                  className={`pb-4 mb-5 border-b ${
                    paperMode === 'blanca' ? 'border-[#ECE7DF]' : 'border-[#251116]'
                  }`}
                >
                  <input
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Título del capítulo..."
                    className={`w-full font-display text-2xl sm:text-3xl font-semibold bg-transparent focus:outline-none ${
                      paperMode === 'blanca'
                        ? 'text-[#1A1A1A] placeholder-[#7A726B]'
                        : 'text-[#F5EFE6] placeholder-[#6E625B]'
                    }`}
                  />
                </div>
              ) : (
                <div
                  className={`pb-3 mb-5 border-b flex items-center justify-between gap-2 text-[11px] font-sans ${
                    paperMode === 'blanca'
                      ? 'border-[#ECE7DF] text-[#7A726B]'
                      : 'border-[#251116] text-[#8C7E73]'
                  }`}
                >
                  <span className="truncate">{chapterTitle || 'Capítulo sin título'}</span>
                  <span className="font-mono-tabular shrink-0">
                    Página {pageIdx + 1} de {pages.length}
                  </span>
                </div>
              )}

              <textarea
                ref={(el) => {
                  textareaRefs.current[pageIdx] = el;
                }}
                value={page.text}
                onFocus={() => setFocusedPageIndex(pageIdx)}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => handleCompositionEnd(pageIdx, e)}
                onChange={(e) => handlePageChange(pageIdx, e)}
                onKeyDown={(e) => handlePageKeyDown(pageIdx, e)}
                placeholder={
                  isFirst
                    ? 'Comenzá a escribir aquí... Cada palabra se guarda automáticamente en tu dispositivo y al llenar la hoja pasás solo a una nueva página en blanco.'
                    : 'Continuá escribiendo aquí...'
                }
                className={`w-full bg-transparent font-editorial text-base sm:text-[17px] leading-[1.85] focus:outline-none resize-none overflow-hidden ${
                  isFirst
                    ? distractionFree
                      ? 'min-h-[500px]'
                      : 'min-h-[440px]'
                    : distractionFree
                      ? 'min-h-[620px]'
                      : 'min-h-[560px]'
                } ${
                  paperMode === 'blanca'
                    ? 'text-[#1A1A1A] placeholder-[#7A726B]'
                    : 'text-[#F5EFE6] placeholder-[#6E625B]'
                }`}
              />

              <div
                className={`pt-4 mt-4 border-t flex items-center justify-between gap-2 text-[11px] font-sans select-none ${
                  paperMode === 'blanca'
                    ? 'border-[#F0ECE4] text-[#8A8179]'
                    : 'border-[#251116] text-[#7E7065]'
                }`}
              >
                <span>
                  {isLast
                    ? 'Al completar esta hoja se abre automáticamente una página en blanco.'
                    : 'Continúa en la página siguiente'}
                </span>
                <span className="font-mono-tabular font-medium shrink-0">
                  Página {pageIdx + 1} / {pages.length}
                </span>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
