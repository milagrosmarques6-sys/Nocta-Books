import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Bold,
  Highlighter,
  Italic,
  Sparkles,
  Strikethrough,
  Underline,
  X,
} from 'lucide-react';
import {
  EDITOR_HIGHLIGHT_SWATCHES,
  EDITOR_TEXT_COLOR_OPTIONS,
  buildChecklistBlockHtml,
  buildOrnamentalDividerBlockHtml,
  editorDomToStoredText,
  extractStructuredSelectionText,
  findOrnamentalDivider,
  getPlainCursorOffsetsInElement,
  setPlainCursorOffsetsInElement,
  storedTextToEditorHtml,
  type EditorAlign,
  type EditorHighlightColorId,
  type OrnamentalDividerSymbol,
} from '../utils/richEditorial';

export type InlineFormatCommand = 'bold' | 'italic' | 'underline' | 'strikethrough';

export interface ActiveFormattingState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: EditorAlign;
  highlight: EditorHighlightColorId | null;
}

export interface RichEditableSurfaceHandle {
  focus: (opts?: { preventScroll?: boolean }) => void;
  focusAtPlainOffset: (offset: number, scrollIntoView?: boolean) => void;
  getElement: () => HTMLDivElement | null;
  getPlainCursorOffsets: () => { start: number; end: number } | null;
  getSelectedPlainText: () => string;
  toggleFormat: (cmd: InlineFormatCommand) => void;
  applyHighlight: (colorId: EditorHighlightColorId) => void;
  removeHighlight: () => void;
  applyTextColor: (hex: string) => void;
  setAlignment: (align: EditorAlign) => void;
  insertOrnamentalDivider: (symbol: OrnamentalDividerSymbol) => void;
  insertBox: (boxType: 'quote' | 'letter') => void;
  insertChecklist: () => void;
}

interface RichEditableSurfaceProps {
  docKey: string;
  value: string;
  placeholder: string;
  isLightPaper: boolean;
  fontClass: string;
  fontSize: number;
  ruledLines: boolean;
  minHeightPx: number;
  ariaLabel?: string;
  onChange: (nextStoredText: string) => void;
  onFocus?: () => void;
  onActiveFormatChange?: (state: ActiveFormattingState) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onCreatePromoQuote?: (selectedText: string) => void;
}

const DEFAULT_ACTIVE_FORMAT: ActiveFormattingState = {
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  align: 'left',
  highlight: null,
};

function unwrapTagElements(fragmentRoot: HTMLElement | DocumentFragment, selector: string) {
  const matches = Array.from(fragmentRoot.querySelectorAll(selector));
  for (const el of matches) {
    const parent = el.parentNode;
    if (!parent) continue;
    while (el.firstChild) {
      parent.insertBefore(el.firstChild, el);
    }
    parent.removeChild(el);
  }
}

export const RichEditableSurface = forwardRef<
  RichEditableSurfaceHandle,
  RichEditableSurfaceProps
>(
  (
    {
      docKey,
      value,
      placeholder,
      isLightPaper,
      fontClass,
      fontSize,
      ruledLines,
      minHeightPx,
      ariaLabel,
      onChange,
      onFocus,
      onActiveFormatChange,
      onKeyDown,
      onCreatePromoQuote,
    },
    ref,
  ) => {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const lastDocKeyRef = useRef<string>('');
    const lastSerializedRef = useRef<string>('');
    const savedRangeRef = useRef<Range | null>(null);
    const isComposingRef = useRef(false);

    const [floatingBar, setFloatingBar] = useState<{
      top: number;
      left: number;
      showHighlightPalette: boolean;
    } | null>(null);

    const emitCurrentContent = useCallback(() => {
      const el = editorRef.current;
      if (!el) return;
      const serialized = editorDomToStoredText(el);
      lastSerializedRef.current = serialized;
      onChange(serialized);
    }, [onChange]);

    // Sync DOM only on docKey switch or external content change (never on user's active typing!)
    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const switchedDoc = lastDocKeyRef.current !== docKey;
      const externalUpdate = value !== lastSerializedRef.current;

      if (switchedDoc || externalUpdate) {
        const isFocused = document.activeElement === el;
        const prevOffsets = !switchedDoc && isFocused ? getPlainCursorOffsetsInElement(el) : null;
        el.innerHTML = storedTextToEditorHtml(value);
        lastDocKeyRef.current = docKey;
        lastSerializedRef.current = value;
        if (prevOffsets) {
          setPlainCursorOffsetsInElement(el, prevOffsets.start, prevOffsets.end);
        }
        if (switchedDoc) {
          savedRangeRef.current = null;
          setFloatingBar(null);
        }
      }
    }, [docKey, value]);

    const findBlockElement = useCallback((node: Node | null): HTMLElement | null => {
      const root = editorRef.current;
      if (!root || !node) return null;
      let curr: Node | null = node;
      while (curr && curr !== root) {
        if (
          curr instanceof HTMLElement &&
          curr.parentElement === root &&
          /^(P|DIV|BLOCKQUOTE)$/i.test(curr.tagName)
        ) {
          return curr;
        }
        curr = curr.parentNode;
      }
      return null;
    }, []);

    const inspectActiveFormat = useCallback(() => {
      const root = editorRef.current;
      if (!root || typeof window === 'undefined') return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return;

      savedRangeRef.current = range.cloneRange();

      let bold = false;
      let italic = false;
      let underline = false;
      let strikethrough = false;
      try {
        bold = document.queryCommandState('bold');
        italic = document.queryCommandState('italic');
        underline = document.queryCommandState('underline');
        strikethrough = document.queryCommandState('strikeThrough');
      } catch {
        // ignore queryCommandState issues in detached states
      }

      const startEl =
        range.startContainer instanceof Element
          ? range.startContainer
          : range.startContainer.parentElement;
      const markEl = startEl?.closest('mark[data-nb-hl]');
      const hlAttr = markEl?.getAttribute('data-nb-hl') as EditorHighlightColorId | null;

      const blockEl = findBlockElement(range.startContainer);
      const rawAlign = (
        blockEl?.getAttribute('data-align') ||
        blockEl?.style?.textAlign ||
        'left'
      ).toLowerCase();
      const align: EditorAlign =
        rawAlign === 'center' || rawAlign === 'justify' ? rawAlign : 'left';

      onActiveFormatChange?.({
        bold,
        italic,
        underline,
        strikethrough,
        align,
        highlight: hlAttr ?? null,
      });

      // Position floating selection bubble when text is actually selected
      if (!sel.isCollapsed && sel.toString().trim().length > 0) {
        const rect = range.getBoundingClientRect();
        if (rect && (rect.width > 0 || rect.height > 0)) {
          const vw = window.innerWidth || 360;
          const centerX = rect.left + rect.width / 2;
          const clampedLeft = Math.max(165, Math.min(vw - 165, centerX));
          const top = rect.top > 130 ? rect.top - 10 : rect.bottom + 54;
          setFloatingBar((prev) => ({
            top,
            left: clampedLeft,
            showHighlightPalette: prev?.showHighlightPalette ?? false,
          }));
        }
      } else {
        setFloatingBar(null);
      }
    }, [findBlockElement, onActiveFormatChange]);

    useEffect(() => {
      const handleSelectionChange = () => {
        const root = editorRef.current;
        if (!root) return;
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) {
          setFloatingBar(null);
          return;
        }
        const range = sel.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) {
          setFloatingBar(null);
          return;
        }
        inspectActiveFormat();
      };

      document.addEventListener('selectionchange', handleSelectionChange);
      return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, [inspectActiveFormat]);

    const restoreSavedSelection = useCallback((): Range | null => {
      const root = editorRef.current;
      if (!root) return null;
      if (document.activeElement !== root) {
        root.focus({ preventScroll: true });
      }
      const sel = window.getSelection();
      if (!sel) return null;

      if (sel.rangeCount > 0) {
        const current = sel.getRangeAt(0);
        if (root.contains(current.commonAncestorContainer)) {
          savedRangeRef.current = current.cloneRange();
          return current;
        }
      }

      if (savedRangeRef.current && root.contains(savedRangeRef.current.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
        return savedRangeRef.current;
      }

      const fallbackRange = document.createRange();
      fallbackRange.selectNodeContents(root);
      fallbackRange.collapse(false);
      sel.removeAllRanges();
      sel.addRange(fallbackRange);
      savedRangeRef.current = fallbackRange.cloneRange();
      return fallbackRange;
    }, []);

    const ensureInitialParagraphIfEmpty = useCallback(() => {
      const root = editorRef.current;
      if (!root) return;
      if (root.childNodes.length === 0) {
        const p = document.createElement('p');
        p.appendChild(document.createElement('br'));
        root.appendChild(p);
      }
    }, []);

    const toggleFormat = useCallback(
      (cmd: InlineFormatCommand) => {
        const range = restoreSavedSelection();
        if (!range) return;
        ensureInitialParagraphIfEmpty();
        const execName = cmd === 'strikethrough' ? 'strikeThrough' : cmd;
        try {
          document.execCommand('styleWithCSS', false, 'false');
        } catch {
          // ignore browsers where styleWithCSS isn't supported
        }
        document.execCommand(execName, false);
        emitCurrentContent();
        inspectActiveFormat();
      },
      [emitCurrentContent, ensureInitialParagraphIfEmpty, inspectActiveFormat, restoreSavedSelection],
    );

    const applyHighlight = useCallback(
      (colorId: EditorHighlightColorId) => {
        const root = editorRef.current;
        const range = restoreSavedSelection();
        if (!root || !range) return;

        if (range.collapsed) {
          // If caret is inside an existing mark, switch its color
          const startEl =
            range.startContainer instanceof Element
              ? range.startContainer
              : range.startContainer.parentElement;
          const existingMark = startEl?.closest('mark[data-nb-hl]');
          if (existingMark && root.contains(existingMark)) {
            existingMark.setAttribute('data-nb-hl', colorId);
            emitCurrentContent();
            inspectActiveFormat();
          }
          return;
        }

        const fragment = range.extractContents();
        unwrapTagElements(fragment, 'mark');
        const mark = document.createElement('mark');
        mark.setAttribute('data-nb-hl', colorId);
        mark.appendChild(fragment);
        range.insertNode(mark);

        const sel = window.getSelection();
        if (sel) {
          const nextRange = document.createRange();
          nextRange.selectNodeContents(mark);
          nextRange.collapse(false);
          sel.removeAllRanges();
          sel.addRange(nextRange);
          savedRangeRef.current = nextRange.cloneRange();
        }

        setFloatingBar(null);
        emitCurrentContent();
        inspectActiveFormat();
      },
      [emitCurrentContent, inspectActiveFormat, restoreSavedSelection],
    );

    const removeHighlight = useCallback(() => {
      const root = editorRef.current;
      const range = restoreSavedSelection();
      if (!root || !range) return;

      if (range.collapsed) {
        const startEl =
          range.startContainer instanceof Element
            ? range.startContainer
            : range.startContainer.parentElement;
        const existingMark = startEl?.closest('mark[data-nb-hl]');
        if (existingMark && root.contains(existingMark) && existingMark.parentNode) {
          const parent = existingMark.parentNode;
          while (existingMark.firstChild) {
            parent.insertBefore(existingMark.firstChild, existingMark);
          }
          parent.removeChild(existingMark);
          emitCurrentContent();
          inspectActiveFormat();
        }
        return;
      }

      // Also unwrap parent mark if selection is strictly inside a single <mark>
      const ancestorEl =
        range.commonAncestorContainer instanceof Element
          ? range.commonAncestorContainer
          : range.commonAncestorContainer.parentElement;
      const enclosingMark = ancestorEl?.closest('mark[data-nb-hl]');
      if (enclosingMark && root.contains(enclosingMark)) {
        const fullText = enclosingMark.textContent ?? '';
        if (fullText === range.toString()) {
          const parent = enclosingMark.parentNode;
          if (parent) {
            while (enclosingMark.firstChild) {
              parent.insertBefore(enclosingMark.firstChild, enclosingMark);
            }
            parent.removeChild(enclosingMark);
            setFloatingBar(null);
            emitCurrentContent();
            inspectActiveFormat();
            return;
          }
        }
      }

      const fragment = range.extractContents();
      unwrapTagElements(fragment, 'mark');
      range.insertNode(fragment);
      setFloatingBar(null);
      emitCurrentContent();
      inspectActiveFormat();
    }, [emitCurrentContent, inspectActiveFormat, restoreSavedSelection]);

    const applyTextColor = useCallback(
      (hex: string) => {
        const root = editorRef.current;
        const range = restoreSavedSelection();
        if (!root || !range) return;

        if (range.collapsed) {
          const startEl =
            range.startContainer instanceof Element
              ? range.startContainer
              : range.startContainer.parentElement;
          const colorSpan = startEl?.closest('span[style*="color"]');
          if (colorSpan && root.contains(colorSpan)) {
            if (!hex) {
              const parent = colorSpan.parentNode;
              if (parent) {
                while (colorSpan.firstChild) {
                  parent.insertBefore(colorSpan.firstChild, colorSpan);
                }
                parent.removeChild(colorSpan);
              }
            } else {
              (colorSpan as HTMLElement).style.color = hex;
            }
            emitCurrentContent();
          }
          return;
        }

        const fragment = range.extractContents();
        unwrapTagElements(fragment, 'span[style*="color"], font');
        if (hex) {
          const span = document.createElement('span');
          span.style.color = hex;
          span.appendChild(fragment);
          range.insertNode(span);
        } else {
          range.insertNode(fragment);
        }

        setFloatingBar(null);
        emitCurrentContent();
        inspectActiveFormat();
      },
      [emitCurrentContent, inspectActiveFormat, restoreSavedSelection],
    );

    const setAlignment = useCallback(
      (align: EditorAlign) => {
        const root = editorRef.current;
        const range = restoreSavedSelection();
        if (!root || !range) return;
        ensureInitialParagraphIfEmpty();

        const blocksToUpdate = new Set<HTMLElement>();
        const startBlock = findBlockElement(range.startContainer);
        const endBlock = findBlockElement(range.endContainer);
        if (startBlock) blocksToUpdate.add(startBlock);
        if (endBlock) blocksToUpdate.add(endBlock);

        if (blocksToUpdate.size === 0) {
          const p = document.createElement('p');
          while (root.firstChild) p.appendChild(root.firstChild);
          if (p.childNodes.length === 0) p.appendChild(document.createElement('br'));
          root.appendChild(p);
          blocksToUpdate.add(p);
        } else {
          for (const child of Array.from(root.children)) {
            if (child instanceof HTMLElement && range.intersectsNode(child)) {
              blocksToUpdate.add(child);
            }
          }
        }

        blocksToUpdate.forEach((blk) => {
          if (blk.hasAttribute('data-nb-divider')) return;
          if (align === 'left') {
            blk.removeAttribute('data-align');
            blk.style.textAlign = '';
          } else {
            blk.setAttribute('data-align', align);
            blk.style.textAlign = align;
          }
        });

        emitCurrentContent();
        inspectActiveFormat();
      },
      [emitCurrentContent, ensureInitialParagraphIfEmpty, findBlockElement, inspectActiveFormat, restoreSavedSelection],
    );

    const insertBlockAfterCursor = useCallback(
      (newEl: HTMLElement, focusInsideTarget?: HTMLElement | null) => {
        const root = editorRef.current;
        const range = restoreSavedSelection();
        if (!root || !range) return;

        const currBlock = findBlockElement(range.startContainer);
        if (currBlock && currBlock.parentNode === root) {
          const isEmptyBlock =
            !currBlock.textContent?.trim() &&
            !currBlock.hasAttribute('data-nb-divider') &&
            !currBlock.hasAttribute('data-nb-box') &&
            !currBlock.hasAttribute('data-nb-check');
          if (isEmptyBlock) {
            root.replaceChild(newEl, currBlock);
          } else {
            currBlock.after(newEl);
          }
        } else {
          root.appendChild(newEl);
        }

        // Ensure editable paragraph right after a divider so author can keep typing without scroll jump
        if (
          newEl.hasAttribute('data-nb-divider') &&
          (!newEl.nextElementSibling ||
            (newEl.nextElementSibling instanceof HTMLElement &&
              newEl.nextElementSibling.hasAttribute('data-nb-divider')))
        ) {
          const trailingP = document.createElement('p');
          trailingP.appendChild(document.createElement('br'));
          newEl.after(trailingP);
          focusInsideTarget = trailingP;
        } else if (newEl.hasAttribute('data-nb-divider') && !focusInsideTarget && newEl.nextElementSibling instanceof HTMLElement) {
          focusInsideTarget = newEl.nextElementSibling;
        }

        const sel = window.getSelection();
        if (sel && focusInsideTarget) {
          const nextRange = document.createRange();
          const targetEl =
            (focusInsideTarget.querySelector('[data-nb-check-text]') as HTMLElement | null) ??
            focusInsideTarget;
          nextRange.selectNodeContents(targetEl);
          nextRange.collapse(newEl.hasAttribute('data-nb-divider'));
          sel.removeAllRanges();
          sel.addRange(nextRange);
          savedRangeRef.current = nextRange.cloneRange();
        }

        emitCurrentContent();
        inspectActiveFormat();
      },
      [emitCurrentContent, findBlockElement, inspectActiveFormat, restoreSavedSelection],
    );

    const insertOrnamentalDivider = useCallback(
      (symbol: OrnamentalDividerSymbol) => {
        const divInfo = findOrnamentalDivider(symbol);
        const tpl = document.createElement('template');
        tpl.innerHTML = buildOrnamentalDividerBlockHtml(divInfo.symbol, divInfo.text);
        const el = tpl.content.firstElementChild as HTMLElement;
        insertBlockAfterCursor(el, null);
      },
      [insertBlockAfterCursor],
    );

    const insertBox = useCallback(
      (boxType: 'quote' | 'letter') => {
        const range = restoreSavedSelection();
        const selectedText = range && !range.collapsed ? range.toString().trim() : '';

        // If cursor is already inside a box of the same type and nothing selected, unwrap to paragraph
        if (range && range.collapsed) {
          const currBlock = findBlockElement(range.startContainer);
          if (currBlock && currBlock.getAttribute('data-nb-box') === boxType) {
            const p = document.createElement('p');
            p.innerHTML = currBlock.innerHTML || '<br />';
            currBlock.replaceWith(p);
            const sel = window.getSelection();
            if (sel) {
              const r = document.createRange();
              r.selectNodeContents(p);
              r.collapse(false);
              sel.removeAllRanges();
              sel.addRange(r);
              savedRangeRef.current = r.cloneRange();
            }
            emitCurrentContent();
            return;
          }
        }

        const bq = document.createElement('blockquote');
        bq.setAttribute('data-nb-box', boxType);
        if (selectedText) {
          const frag = range!.extractContents();
          bq.appendChild(frag);
        } else {
          bq.textContent =
            boxType === 'letter'
              ? 'Querido/a lector/a: escribí aquí tu carta o nota...'
              : 'Escribí aquí tu cita destacada...';
        }
        insertBlockAfterCursor(bq, bq);
      },
      [emitCurrentContent, findBlockElement, insertBlockAfterCursor, restoreSavedSelection],
    );

    const insertChecklist = useCallback(() => {
      const tpl = document.createElement('template');
      tpl.innerHTML = buildChecklistBlockHtml(false, 'Escena o pendiente por escribir...');
      const row = tpl.content.firstElementChild as HTMLElement;
      const textSpan = row.querySelector('[data-nb-check-text]') as HTMLElement | null;
      insertBlockAfterCursor(row, textSpan ?? row);
    }, [insertBlockAfterCursor]);

    useImperativeHandle(
      ref,
      () => ({
        focus: (opts) => editorRef.current?.focus(opts),
        focusAtPlainOffset: (offset, scrollIntoView = false) => {
          const el = editorRef.current;
          if (!el) return;
          el.focus({ preventScroll: true });
          setPlainCursorOffsetsInElement(el, offset, offset);
          if (scrollIntoView) {
            const rect = el.getBoundingClientRect();
            if (rect.top < 24 || rect.top > window.innerHeight - 100) {
              el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }
        },
        getElement: () => editorRef.current,
        getPlainCursorOffsets: () =>
          editorRef.current ? getPlainCursorOffsetsInElement(editorRef.current) : null,
        getSelectedPlainText: () => {
          const root = editorRef.current;
          if (!root || typeof window === 'undefined') return '';
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            if (root.contains(range.commonAncestorContainer)) {
              const liveText = extractStructuredSelectionText(range);
              if (liveText) return liveText;
            }
          }
          if (savedRangeRef.current && root.contains(savedRangeRef.current.commonAncestorContainer)) {
            return extractStructuredSelectionText(savedRangeRef.current);
          }
          return '';
        },
        toggleFormat,
        applyHighlight,
        removeHighlight,
        applyTextColor,
        setAlignment,
        insertOrnamentalDivider,
        insertBox,
        insertChecklist,
      }),
      [
        applyHighlight,
        applyTextColor,
        insertBox,
        insertChecklist,
        insertOrnamentalDivider,
        removeHighlight,
        setAlignment,
        toggleFormat,
      ],
    );

    const removeDividerElementCleanly = useCallback(
      (dividerEl: HTMLElement) => {
        const root = editorRef.current;
        if (!root || !root.contains(dividerEl)) return;

        const winX = window.scrollX;
        const winY = window.scrollY;

        const nextSib = dividerEl.nextElementSibling;
        const prevSib = dividerEl.previousElementSibling;
        dividerEl.remove();

        let caretHost: HTMLElement | null = null;
        let collapseToStart = true;

        if (nextSib instanceof HTMLElement && !nextSib.hasAttribute('data-nb-divider')) {
          caretHost = nextSib;
          collapseToStart = true;
        } else if (prevSib instanceof HTMLElement && !prevSib.hasAttribute('data-nb-divider')) {
          caretHost = prevSib;
          collapseToStart = false;
        } else {
          const fallbackP = document.createElement('p');
          fallbackP.appendChild(document.createElement('br'));
          if (nextSib && root.contains(nextSib)) {
            root.insertBefore(fallbackP, nextSib);
          } else {
            root.appendChild(fallbackP);
          }
          caretHost = fallbackP;
          collapseToStart = true;
        }

        if (root.children.length === 0) {
          const p = document.createElement('p');
          p.appendChild(document.createElement('br'));
          root.appendChild(p);
          caretHost = p;
          collapseToStart = true;
        }

        if (document.activeElement !== root) {
          root.focus({ preventScroll: true });
        }

        const sel = window.getSelection();
        if (sel && caretHost) {
          const editableTarget =
            (caretHost.querySelector('[data-nb-check-text]') as HTMLElement | null) ??
            caretHost;
          const r = document.createRange();
          r.selectNodeContents(editableTarget);
          r.collapse(collapseToStart);
          sel.removeAllRanges();
          sel.addRange(r);
          savedRangeRef.current = r.cloneRange();
        }

        emitCurrentContent();
        inspectActiveFormat();

        if (window.scrollX !== winX || window.scrollY !== winY) {
          window.scrollTo(winX, winY);
        }
        window.requestAnimationFrame(() => {
          if (window.scrollX !== winX || window.scrollY !== winY) {
            window.scrollTo(winX, winY);
          }
        });
      },
      [emitCurrentContent, inspectActiveFormat],
    );

    const handleEditorMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-nb-divider-remove]')) {
        // Prevent focus theft and browser scroll jump when deleting a divider
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const root = editorRef.current;
      const target = e.target as HTMLElement | null;

      const removeDividerBtn = target?.closest('[data-nb-divider-remove]') as HTMLElement | null;
      if (removeDividerBtn) {
        e.preventDefault();
        e.stopPropagation();
        const dividerEl = removeDividerBtn.closest('[data-nb-divider]') as HTMLElement | null;
        if (dividerEl) {
          removeDividerElementCleanly(dividerEl);
        }
        return;
      }

      const clickedDivider = target?.closest('[data-nb-divider]') as HTMLElement | null;
      if (root) {
        root.querySelectorAll('[data-nb-divider].nb-divider-active').forEach((el) => {
          if (el !== clickedDivider) el.classList.remove('nb-divider-active');
        });
      }
      if (clickedDivider) {
        e.preventDefault();
        clickedDivider.classList.toggle('nb-divider-active');
        return;
      }

      const toggleBtn = target?.closest('[data-nb-check-toggle]') as HTMLElement | null;
      if (toggleBtn) {
        e.preventDefault();
        e.stopPropagation();
        const row = toggleBtn.closest('[data-nb-check]') as HTMLElement | null;
        if (row) {
          const nextChecked = row.getAttribute('data-nb-check') !== '1';
          row.setAttribute('data-nb-check', nextChecked ? '1' : '0');
          toggleBtn.textContent = nextChecked ? '✓' : '';
          toggleBtn.setAttribute(
            'aria-label',
            nextChecked ? 'Desmarcar escena' : 'Marcar escena completada',
          );
          emitCurrentContent();
        }
      }
    };

    const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;

      const root = editorRef.current;
      if (!root) return;

      // Keyboard shortcuts Ctrl/Cmd + B / I / U
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'b') {
          e.preventDefault();
          toggleFormat('bold');
          return;
        }
        if (lower === 'i') {
          e.preventDefault();
          toggleFormat('italic');
          return;
        }
        if (lower === 'u') {
          e.preventDefault();
          toggleFormat('underline');
          return;
        }
      }

      // Allow deleting ornamental dividers cleanly by placing cursor below and pressing Backspace
      if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const sel = window.getSelection();
        if (sel && sel.isCollapsed && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          const block = findBlockElement(range.startContainer);
          if (block && block.previousElementSibling instanceof HTMLElement && block.previousElementSibling.hasAttribute('data-nb-divider')) {
            const pre = document.createRange();
            const editableStartRoot =
              (block.querySelector('[data-nb-check-text]') as HTMLElement | null) ?? block;
            if (editableStartRoot.contains(range.startContainer)) {
              pre.selectNodeContents(editableStartRoot);
              pre.setEnd(range.startContainer, range.startOffset);
              if (pre.toString().length === 0) {
                e.preventDefault();
                const winX = window.scrollX;
                const winY = window.scrollY;
                block.previousElementSibling.remove();
                const r = document.createRange();
                r.selectNodeContents(editableStartRoot);
                r.collapse(true);
                sel.removeAllRanges();
                sel.addRange(r);
                savedRangeRef.current = r.cloneRange();
                emitCurrentContent();
                inspectActiveFormat();
                if (window.scrollX !== winX || window.scrollY !== winY) {
                  window.scrollTo(winX, winY);
                }
                return;
              }
            }
          }
        }
      }

      // Predictable Enter handling inside checklist rows & quote/letter boxes
      if (e.key === 'Enter' && !e.shiftKey) {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const block = findBlockElement(range.startContainer);

        if (block && block.hasAttribute('data-nb-check')) {
          e.preventDefault();
          const textSpan = block.querySelector('[data-nb-check-text]') as HTMLElement | null;
          const isEmpty = !textSpan?.textContent?.trim();
          if (isEmpty) {
            // Exit checklist to regular paragraph
            const p = document.createElement('p');
            p.appendChild(document.createElement('br'));
            block.replaceWith(p);
            const r = document.createRange();
            r.selectNodeContents(p);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
          } else {
            const tpl = document.createElement('template');
            tpl.innerHTML = buildChecklistBlockHtml(false, '');
            const nextRow = tpl.content.firstElementChild as HTMLElement;
            block.after(nextRow);
            const nextSpan = nextRow.querySelector('[data-nb-check-text]') as HTMLElement;
            const r = document.createRange();
            r.selectNodeContents(nextSpan);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
          }
          emitCurrentContent();
          return;
        }

        if (block && block.hasAttribute('data-nb-box')) {
          // If cursor is at the end after a blank line, exit the box smoothly
          const text = block.textContent ?? '';
          if (!text.trim()) {
            e.preventDefault();
            const p = document.createElement('p');
            p.appendChild(document.createElement('br'));
            block.replaceWith(p);
            const r = document.createRange();
            r.selectNodeContents(p);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
            emitCurrentContent();
            return;
          }
        }
      }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const text = e.clipboardData.getData('text/plain');
      if (!text) return;
      document.execCommand('insertText', false, text);
      emitCurrentContent();
    };

    return (
      <div className="relative">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          data-placeholder={placeholder}
          onFocus={() => {
            onFocus?.();
            inspectActiveFormat();
          }}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            emitCurrentContent();
          }}
          onInput={() => {
            if (!isComposingRef.current) {
              emitCurrentContent();
            }
            inspectActiveFormat();
          }}
          onMouseUp={() => inspectActiveFormat()}
          onMouseDown={handleEditorMouseDown}
          onKeyUp={() => inspectActiveFormat()}
          onKeyDown={handleEditorKeyDown}
          onClick={handleEditorClick}
          onPaste={handlePaste}
          style={{
            fontSize: `${fontSize}px`,
            lineHeight: 1.85,
            minHeight: `${minHeightPx}px`,
          }}
          className={`nb-rich-editor w-full bg-transparent ${fontClass} ${
            isLightPaper ? 'nb-paper-light text-[#1F1915]' : 'nb-paper-dark text-[#F5EFE6]'
          } ${
            ruledLines ? (isLightPaper ? 'write-ruled-light' : 'write-ruled-dark') : ''
          }`}
        />

        {/* Floating quick formatting & highlight bubble when text is selected */}
        {floatingBar && (
          <div
            role="toolbar"
            aria-label="Formato rápido sobre texto seleccionado"
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: 'fixed',
              top: `${floatingBar.top}px`,
              left: `${floatingBar.left}px`,
              transform: 'translate(-50%, -100%)',
            }}
            className="z-[85] rounded-xl border border-[#D4AF37]/65 bg-[#140F11]/98 px-2.5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.75)] backdrop-blur-md space-y-2 max-w-[92vw]"
          >
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => toggleFormat('bold')}
                title="Negrita (Ctrl+B)"
                className="rounded-lg p-1.5 text-[#F5EFE6] hover:bg-[#5C1624] hover:text-[#D4AF37]"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleFormat('italic')}
                title="Cursiva (Ctrl+I)"
                className="rounded-lg p-1.5 text-[#F5EFE6] hover:bg-[#5C1624] hover:text-[#D4AF37]"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleFormat('underline')}
                title="Subrayado simple (Ctrl+U)"
                className="rounded-lg p-1.5 text-[#F5EFE6] hover:bg-[#5C1624] hover:text-[#D4AF37]"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleFormat('strikethrough')}
                title="Tachado"
                className="rounded-lg p-1.5 text-[#F5EFE6] hover:bg-[#5C1624] hover:text-[#D4AF37]"
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>

              <span className="mx-1 h-4 w-px bg-[#3B161E]" />

              <button
                type="button"
                onClick={() =>
                  setFloatingBar((prev) =>
                    prev
                      ? { ...prev, showHighlightPalette: !prev.showHighlightPalette }
                      : null,
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2 py-1 text-[11px] font-semibold text-[#FAF3E0] hover:bg-[#701B2D]"
              >
                <Highlighter className="w-3 h-3 text-[#D4AF37]" />
                <span>🖍️ Subrayar</span>
              </button>

              {onCreatePromoQuote && (
                <button
                  type="button"
                  onClick={() => {
                    const root = editorRef.current;
                    let text = '';
                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0 && root?.contains(sel.getRangeAt(0).commonAncestorContainer)) {
                      text = extractStructuredSelectionText(sel);
                    }
                    if (!text && savedRangeRef.current) {
                      text = extractStructuredSelectionText(savedRangeRef.current);
                    }
                    setFloatingBar(null);
                    if (text) {
                      onCreatePromoQuote(text);
                    }
                  }}
                  title="Crear tarjeta promocional / adelanto con el fragmento seleccionado"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2 py-1 text-[11px] font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>✨ Crear Cita / Adelanto</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setFloatingBar(null)}
                aria-label="Cerrar menú flotante"
                className="ml-0.5 rounded-lg p-1 text-[#9C8D80] hover:text-[#F5EFE6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#2B141A]">
              {EDITOR_HIGHLIGHT_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => applyHighlight(sw.id)}
                  title={`Resaltar en ${sw.label}`}
                  aria-label={`Resaltar en ${sw.label}`}
                  className="h-5 w-5 rounded-full border border-white/60 hover:scale-110 transition-transform"
                  style={{ backgroundColor: sw.swatchHex }}
                />
              ))}
              <button
                type="button"
                onClick={removeHighlight}
                className="ml-1 rounded-md border border-[#3B161E] bg-[#0B090A] px-2 py-0.5 text-[10px] font-medium text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#FAF3E0]"
              >
                Quitar subrayado
              </button>
              <span className="mx-0.5 h-3.5 w-px bg-[#3B161E]" />
              {EDITOR_TEXT_COLOR_OPTIONS.slice(1, 5).map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => applyTextColor(col.hex)}
                  title={`Color de letra: ${col.label}`}
                  aria-label={`Color de letra ${col.label}`}
                  className="h-4 w-4 rounded-sm border border-white/40 hover:scale-110 transition-transform"
                  style={{ backgroundColor: col.hex }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  },
);

RichEditableSurface.displayName = 'RichEditableSurface';
export { DEFAULT_ACTIVE_FORMAT };
