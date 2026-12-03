import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FilePlus2, Scissors, Trash2, X } from 'lucide-react';
import {
  countVisualLines,
  deleteChapterPage,
  insertManualPageBreak,
  locateCursorInPages,
  paginateChapterText,
  removeManualPageBreak,
  type PageSegment,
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

interface PendingNewlineFollow {
  chapterId: string;
  pageIndex: number;
  localCursor: number;
}

const FONT_SAMPLE =
  'En un lugar de la noche oscura, las palabras fluyen con suavidad y ritmo editorial.';

function findScrollParent(el: HTMLElement | null): HTMLElement | Window {
  if (typeof window === 'undefined' || !el) return window;
  let curr: HTMLElement | null = el.parentElement;
  while (curr && curr !== document.body && curr !== document.documentElement) {
    const style = window.getComputedStyle(curr);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      curr.scrollHeight > curr.clientHeight + 4
    ) {
      return curr;
    }
    curr = curr.parentElement;
  }
  return window;
}

function splicePageEdit(
  fullContent: string,
  page: PageSegment,
  localValue: string,
  localCursor: number,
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
  const rawGlobalCursor = left.length + prefixPad.length + localCursor;
  return { rawGlobalText, rawGlobalCursor };
}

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
  const pendingNewlineFollowRef = useRef<PendingNewlineFollow | null>(null);
  const isComposingRef = useRef(false);

  const [charsPerLine, setCharsPerLine] = useState<number>(68);
  const [focusedPageIndex, setFocusedPageIndex] = useState<number>(0);
  const [pagePendingDelete, setPagePendingDelete] = useState<{
    pageIndex: number;
    preview: string;
  } | null>(null);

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
      }),
    [charsPerLine, content],
  );

  // Ajustar altura de cada hoja sin colapsar a 'auto' y mantener el scroll quieto siguiendo el renglón tras Enter
  useLayoutEffect(() => {
    const savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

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

      const computedLineH =
        typeof window !== 'undefined'
          ? parseFloat(window.getComputedStyle(el).lineHeight || '31') || 31
          : 31;
      const estimatedH = Math.max(minH, Math.ceil(pages[i].lineCount * computedLineH + 24));
      const currentStyleH = parseFloat(el.style.height || '0') || 0;

      if (el.scrollHeight > currentStyleH + 2 || estimatedH > currentStyleH) {
        const nextH = Math.max(minH, estimatedH, el.scrollHeight);
        el.style.height = `${nextH}px`;
      } else if (estimatedH < currentStyleH - computedLineH * 1.2) {
        el.style.height = `${estimatedH}px`;
        if (el.scrollHeight > estimatedH + 2) {
          el.style.height = `${Math.max(minH, el.scrollHeight)}px`;
        }
      }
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
            const rect = targetEl.getBoundingClientRect();
            const outOfView = rect.top < 24 || rect.top > window.innerHeight - 100;
            if (outOfView) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          } else if (typeof window !== 'undefined' && window.scrollY < savedScrollY - 1) {
            window.scrollTo({ top: savedScrollY, behavior: 'auto' });
          }
        } catch {
          // ignore selection errors
        }
      }
    } else if (typeof window !== 'undefined' && window.scrollY < savedScrollY - 1) {
      window.scrollTo({ top: savedScrollY, behavior: 'auto' });
    }

    // Seguimiento suave del renglón actual al presionar Enter (sin saltar a otra sección ni perder foco)
    const pendingNewline = pendingNewlineFollowRef.current;
    if (pendingNewline && pendingNewline.chapterId === chapterId) {
      pendingNewlineFollowRef.current = null;
      const el = textareaRefs.current[pendingNewline.pageIndex];
      const page = pages[pendingNewline.pageIndex];
      if (el && page && typeof window !== 'undefined') {
        const style = window.getComputedStyle(el);
        const lineH = parseFloat(style.lineHeight || '31') || 31;
        const padTop = parseFloat(style.paddingTop || '0') || 0;
        const textUpToCursor = page.text.slice(0, pendingNewline.localCursor);
        const lineIndex = Math.max(0, countVisualLines(textUpToCursor, charsPerLine) - 1);
        const rect = el.getBoundingClientRect();
        const cursorViewportY = rect.top + padTop + lineIndex * lineH;
        const scrollContainer = findScrollParent(el);

        if (scrollContainer === window) {
          const safeBottom = window.innerHeight - 96;
          if (cursorViewportY > safeBottom) {
            window.scrollBy({ top: cursorViewportY - safeBottom + 12, behavior: 'smooth' });
          }
        } else {
          const parentRect = (scrollContainer as HTMLElement).getBoundingClientRect();
          const safeBottom = parentRect.bottom - 96;
          if (cursorViewportY > safeBottom) {
            (scrollContainer as HTMLElement).scrollBy({
              top: cursorViewportY - safeBottom + 12,
              behavior: 'smooth',
            });
          }
        }
      }
    }
  }, [chapterId, charsPerLine, distractionFree, pages]);

  // Reiniciar estado de página enfocada al cambiar de capítulo
  useEffect(() => {
    setFocusedPageIndex(0);
    pendingSelectionRef.current = null;
    pendingNewlineFollowRef.current = null;
    setPagePendingDelete(null);
  }, [chapterId]);

  const handlePageChange = (
    pageIdx: number,
    e: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    const page = pages[pageIdx];
    if (!page) return;

    const localValue = e.target.value;
    const localCursor = e.target.selectionStart ?? localValue.length;
    const insertedNewline =
      localValue.length > page.text.length &&
      localCursor > 0 &&
      localValue[localCursor - 1] === '\n';

    const { rawGlobalText, rawGlobalCursor } = splicePageEdit(
      content,
      page,
      localValue,
      localCursor,
      pageIdx === pages.length - 1,
    );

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
      });
      const targetLoc = locateCursorInPages(nextPages, finalCursor);
      if (didAutoCorrect) {
        pendingSelectionRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localCursor: targetLoc.localCursor,
          scrollIntoView: false,
        };
      }
      if (insertedNewline) {
        pendingNewlineFollowRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localCursor: targetLoc.localCursor,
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
    void e;
  };

  const focusPageAt = (targetPageIdx: number, cursorOffset: number, scroll = false) => {
    const targetEl = textareaRefs.current[targetPageIdx];
    if (!targetEl) return;
    try {
      targetEl.focus({ preventScroll: true });
      const clamped = Math.max(0, Math.min(targetEl.value.length, cursorOffset));
      targetEl.setSelectionRange(clamped, clamped);
      setFocusedPageIndex(targetPageIdx);
      if (scroll) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.top < 24 || rect.top > window.innerHeight - 100) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    } catch {
      // ignore
    }
  };

  const handleInsertPageAfterDivision = (prevPageIdx: number) => {
    const prevPage = pages[prevPageIdx];
    if (!prevPage) return;
    const inserted = insertManualPageBreak(content, prevPage.end, {
      ensureBlankPage: true,
    });
    const nextPages = paginateChapterText(inserted.text, {
      charsPerLine,
    });
    const targetLoc = locateCursorInPages(nextPages, inserted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localCursor: targetLoc.localCursor,
      scrollIntoView: true,
    };
    onContentChange(inserted.text, false);
  };

  const handleInsertPageAtEnd = () => {
    const lastPage = pages[pages.length - 1];
    const splitOffset = lastPage ? lastPage.end : content.length;
    const inserted = insertManualPageBreak(content, splitOffset);
    const nextPages = paginateChapterText(inserted.text, {
      charsPerLine,
    });
    const targetLoc = locateCursorInPages(nextPages, inserted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localCursor: targetLoc.localCursor,
      scrollIntoView: true,
    };
    onContentChange(inserted.text, false);
  };

  const handleRemoveManualBreakAtPage = (pageIdx: number) => {
    const page = pages[pageIdx];
    if (!page?.manualBreakBefore) return;
    const removed = removeManualPageBreak(content, page.manualBreakBefore);
    const nextPages = paginateChapterText(removed.text, {
      charsPerLine,
    });
    const targetLoc = locateCursorInPages(nextPages, removed.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localCursor: targetLoc.localCursor,
      scrollIntoView: false,
    };
    setPagePendingDelete(null);
    onContentChange(removed.text, false);
  };

  const executeDeletePage = (pageIdx: number) => {
    if (pages.length <= 1) return;
    const deleted = deleteChapterPage(content, pages, pageIdx);
    const nextPages = paginateChapterText(deleted.text, {
      charsPerLine,
    });
    const targetLoc = locateCursorInPages(nextPages, deleted.cursorOffset);
    pendingSelectionRef.current = {
      chapterId,
      pageIndex: targetLoc.pageIndex,
      localCursor: targetLoc.localCursor,
      scrollIntoView: false,
    };
    setPagePendingDelete(null);
    onContentChange(deleted.text, false);
  };

  const handleRequestDeletePage = (pageIdx: number) => {
    if (pages.length <= 1) return;
    const targetPage = pages[pageIdx];
    if (!targetPage) return;
    if (!targetPage.text.trim()) {
      executeDeletePage(pageIdx);
      return;
    }
    const cleanPreview = targetPage.text.trim().slice(0, 140);
    setPagePendingDelete({
      pageIndex: pageIdx,
      preview: cleanPreview + (targetPage.text.trim().length > 140 ? '…' : ''),
    });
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

    // Enter / Shift+Enter nunca debe cambiar ni crear páginas: solo baja de renglón dentro de esta hoja.
    if (e.key === 'Enter') {
      return;
    }

    if (e.key === 'Backspace' && selStart === 0 && selEnd === 0 && pageIdx > 0) {
      e.preventDefault();
      if (page.manualBreakBefore) {
        handleRemoveManualBreakAtPage(pageIdx);
        return;
      }
      const delStart = Math.max(0, page.start - 1);
      const nextText = content.slice(0, delStart) + content.slice(page.start);
      const nextPages = paginateChapterText(nextText, {
        charsPerLine,
      });
      const targetLoc = locateCursorInPages(nextPages, delStart);
      pendingSelectionRef.current = {
        chapterId,
        pageIndex: targetLoc.pageIndex,
        localCursor: targetLoc.localCursor,
        scrollIntoView: false,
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
      const nextPage = pages[pageIdx + 1];
      if (nextPage?.manualBreakBefore) {
        const removed = removeManualPageBreak(content, nextPage.manualBreakBefore);
        const nextPages = paginateChapterText(removed.text, {
          charsPerLine,
        });
        const targetLoc = locateCursorInPages(nextPages, removed.cursorOffset);
        pendingSelectionRef.current = {
          chapterId,
          pageIndex: targetLoc.pageIndex,
          localCursor: targetLoc.localCursor,
          scrollIntoView: false,
        };
        onContentChange(removed.text, false);
        return;
      }
      const delEnd = Math.min(content.length, page.end + 1);
      const nextText = content.slice(0, page.end) + content.slice(delEnd);
      const nextPages = paginateChapterText(nextText, {
        charsPerLine,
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
      focusPageAt(pageIdx - 1, prevLen, true);
      return;
    }

    if (
      e.key === 'ArrowRight' &&
      selStart === page.text.length &&
      selEnd === page.text.length &&
      pageIdx < pages.length - 1
    ) {
      e.preventDefault();
      focusPageAt(pageIdx + 1, 0, true);
      return;
    }

    if (e.key === 'ArrowUp' && selStart === selEnd && pageIdx > 0) {
      const beforeCursor = page.text.slice(0, selStart);
      if (!beforeCursor.includes('\n') && beforeCursor.length <= charsPerLine) {
        e.preventDefault();
        const prevLen = pages[pageIdx - 1]?.text.length ?? 0;
        focusPageAt(pageIdx - 1, prevLen, true);
      }
      return;
    }

    if (e.key === 'ArrowDown' && selStart === selEnd && pageIdx < pages.length - 1) {
      const afterCursor = page.text.slice(selStart);
      if (!afterCursor.includes('\n') && afterCursor.length <= charsPerLine) {
        e.preventDefault();
        focusPageAt(pageIdx + 1, 0, true);
      }
    }
  };

  return (
    <div ref={containerRef} className="mx-auto max-w-3xl space-y-5">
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

                {/* Botón discreto debajo de cada marca de fin de página */}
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
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono-tabular">
                      Página {pageIdx + 1} de {pages.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRequestDeletePage(pageIdx)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        paperMode === 'blanca'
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
                    ? 'Comenzá a escribir aquí... Cada palabra se guarda automáticamente en tu dispositivo y podés escribir tantos renglones y párrafos como quieras en esta hoja.'
                    : 'Continuá escribiendo en esta página...'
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
                className={`pt-4 mt-4 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans select-none ${
                  paperMode === 'blanca'
                    ? 'border-[#F0ECE4] text-[#8A8179]'
                    : 'border-[#251116] text-[#7E7065]'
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
                        paperMode === 'blanca'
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
};
