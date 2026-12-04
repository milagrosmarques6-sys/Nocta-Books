import { stripEditorialMarkupToPlainText } from './richEditorial';

export const MANUAL_PAGE_BREAK_TOKEN = '===PAGINA===';

export interface ManualBreakRange {
  start: number;
  end: number;
}

export interface PageSegment {
  index: number;
  start: number;
  end: number;
  text: string;
  lineCount: number;
  manualBreakBefore?: ManualBreakRange;
}

export interface PaginationConfig {
  charsPerLine: number;
  firstPageMaxLines?: number;
  nextPageMaxLines?: number;
}

export interface ReaderPageItem {
  paragraphIndex: number;
  text: string;
}

export interface ReaderPage {
  pageIndex: number;
  items: ReaderPageItem[];
  isManualCutAfter: boolean;
}

interface VisualLine {
  start: number;
  end: number;
  sepAfter: '' | '\n' | ' ';
}

export const DEFAULT_FIRST_PAGE_MAX_LINES = 16;
export const DEFAULT_NEXT_PAGE_MAX_LINES = 20;

export function isManualPageBreakLine(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.toUpperCase() === MANUAL_PAGE_BREAK_TOKEN ||
    /^---[ \t]*p[aá]gina[ \t]*---$/i.test(trimmed) ||
    /^===[ \t]*p[aá]gina[ \t]*===$/i.test(trimmed)
  );
}

export function countProseWords(text: string): number {
  if (!text) return 0;
  return stripEditorialMarkupToPlainText(text)
    .replace(/===\s*PAGINA\s*===/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/**
 * Divide un texto en líneas visuales respetando saltos de párrafo y límites de palabra,
 * manteniendo offsets globales exactos con base `baseOffset`.
 */
function buildVisualLinesForSlice(
  slice: string,
  baseOffset: number,
  charsPerLine: number,
): VisualLine[] {
  const safeWidth = Math.max(20, Math.floor(charsPerLine));
  const lines: VisualLine[] = [];

  let paraStart = 0;
  while (paraStart <= slice.length) {
    const nextNewline = slice.indexOf('\n', paraStart);
    const hasNewline = nextNewline !== -1;
    const paraEnd = hasNewline ? nextNewline : slice.length;
    const paraLen = paraEnd - paraStart;

    if (paraLen === 0) {
      lines.push({
        start: baseOffset + paraStart,
        end: baseOffset + paraStart,
        sepAfter: hasNewline ? '\n' : '',
      });
    } else {
      let pos = 0;
      while (pos < paraLen) {
        const rem = paraLen - pos;
        if (rem <= safeWidth) {
          lines.push({
            start: baseOffset + paraStart + pos,
            end: baseOffset + paraEnd,
            sepAfter: hasNewline ? '\n' : '',
          });
          pos = paraLen;
        } else {
          const windowEnd = pos + safeWidth;
          const remainingAfterWindow = slice.slice(paraStart + windowEnd, paraEnd);
          if (/^[ \t]+$/.test(remainingAfterWindow)) {
            lines.push({
              start: baseOffset + paraStart + pos,
              end: baseOffset + paraEnd,
              sepAfter: hasNewline ? '\n' : '',
            });
            pos = paraLen;
            continue;
          }

          let breakAt = -1;
          for (let k = windowEnd; k > pos; k -= 1) {
            const ch = slice[paraStart + k];
            if ((ch === ' ' || ch === '\t') && /[^\s]/.test(slice.slice(paraStart + k + 1, paraEnd))) {
              breakAt = k;
              break;
            }
          }

          if (breakAt > pos) {
            lines.push({
              start: baseOffset + paraStart + pos,
              end: baseOffset + paraStart + breakAt,
              sepAfter: ' ',
            });
            pos = breakAt + 1;
          } else if (remainingAfterWindow.length > 0) {
            lines.push({
              start: baseOffset + paraStart + pos,
              end: baseOffset + paraStart + windowEnd,
              sepAfter: '',
            });
            pos = windowEnd;
          } else {
            lines.push({
              start: baseOffset + paraStart + pos,
              end: baseOffset + paraEnd,
              sepAfter: hasNewline ? '\n' : '',
            });
            pos = paraLen;
          }
        }
      }
    }

    if (!hasNewline) break;
    paraStart = nextNewline + 1;
  }

  return lines;
}

export function countVisualLines(slice: string, charsPerLine: number): number {
  if (!slice) return 1;
  return Math.max(1, buildVisualLinesForSlice(slice, 0, charsPerLine).length);
}

interface RawManualSection {
  start: number;
  end: number;
  manualBreakBefore?: ManualBreakRange;
}

/**
 * Separa el capítulo en secciones delimitadas por saltos de página manuales (`===PAGINA===`),
 * conservando los rangos exactos para editar y quitar saltos sin corromper el texto.
 */
function splitByManualBreaks(text: string): RawManualSection[] {
  const regex = /^[ \t]*===\s*PAGINA\s*===[ \t]*$/gim;
  const sections: RawManualSection[] = [];
  let cursor = 0;
  let pendingBreak: ManualBreakRange | undefined;
  let m: RegExpExecArray | null;

  while ((m = regex.exec(text)) !== null) {
    let breakStart = m.index;
    // Consumir como máximo los 2 saltos de línea estructurales previos al marcador,
    // preservando saltos de línea (Enter) escritos al final de la página anterior.
    let preNewlines = 0;
    while (
      preNewlines < 2 &&
      breakStart > cursor &&
      (text[breakStart - 1] === '\n' || text[breakStart - 1] === '\r')
    ) {
      if (text[breakStart - 1] === '\n' && breakStart - 2 >= cursor && text[breakStart - 2] === '\r') {
        breakStart -= 2;
      } else {
        breakStart -= 1;
      }
      preNewlines += 1;
    }

    let breakEnd = m.index + m[0].length;
    // Consumir como máximo los 2 saltos de línea estructurales posteriores al marcador,
    // preservando saltos de línea (Enter) escritos al inicio de la página siguiente.
    let postNewlines = 0;
    while (
      postNewlines < 2 &&
      breakEnd < text.length &&
      (text[breakEnd] === '\n' || text[breakEnd] === '\r')
    ) {
      if (text[breakEnd] === '\r' && text[breakEnd + 1] === '\n') {
        breakEnd += 2;
      } else {
        breakEnd += 1;
      }
      postNewlines += 1;
    }

    sections.push({
      start: cursor,
      end: breakStart,
      manualBreakBefore: pendingBreak,
    });

    pendingBreak = { start: breakStart, end: breakEnd };
    cursor = breakEnd;
    regex.lastIndex = Math.max(m.index + m[0].length + 1, breakEnd);
  }

  sections.push({
    start: cursor,
    end: text.length,
    manualBreakBefore: pendingBreak,
  });

  return sections;
}

/**
 * Pagina el contenido completo de un capítulo respetando únicamente los saltos de página
 * manuales (`===PAGINA===`), permitiendo escribir infinitos renglones y párrafos en cada hoja
 * sin cambiar de página ni mover el cursor automáticamente por altura o al presionar Enter.
 */
export function paginateChapterText(
  text: string,
  config: PaginationConfig,
): PageSegment[] {
  if (!text) {
    return [
      {
        index: 0,
        start: 0,
        end: 0,
        text: '',
        lineCount: 1,
      },
    ];
  }

  const sections = splitByManualBreaks(text);

  return sections.map((sec, idx) => {
    const secText = text.slice(sec.start, sec.end);
    if (!secText) {
      return {
        index: idx,
        start: sec.start,
        end: sec.end,
        text: '',
        lineCount: 1,
        manualBreakBefore: sec.manualBreakBefore,
      };
    }

    const plainSecText = stripEditorialMarkupToPlainText(secText);
    const visualLines = buildVisualLinesForSlice(plainSecText, sec.start, config.charsPerLine);
    return {
      index: idx,
      start: sec.start,
      end: sec.end,
      text: secText,
      lineCount: Math.max(1, visualLines.length),
      manualBreakBefore: sec.manualBreakBefore,
    };
  });
}

/**
 * Inserta una nueva página en blanco manual en `splitOffset` (por ejemplo al final de una hoja
 * o entre dos páginas) y devuelve el nuevo texto junto a la posición exacta del cursor al inicio
 * de esa nueva página.
 */
export function insertManualPageBreak(
  text: string,
  splitOffset: number,
  options?: { ensureBlankPage?: boolean },
): { text: string; cursorOffset: number } {
  const safeOffset = Math.max(0, Math.min(text.length, splitOffset));
  const rawLeft = text.slice(0, safeOffset).replace(/\n+$/, '');
  const rawRight = text.slice(safeOffset).replace(/^\n+/, '');

  const sepBefore = rawLeft.length > 0 ? '\n\n' : '';
  const sepAfter = '\n\n';
  const prefix = `${rawLeft}${sepBefore}${MANUAL_PAGE_BREAK_TOKEN}${sepAfter}`;

  const leftEndsWithBreak = /(?:^|\n)[ \t]*===\s*PAGINA\s*===[ \t]*$/i.test(rawLeft);
  const rightStartsWithBreak = /^[ \t]*===\s*PAGINA\s*===[ \t]*(?:\n|$)/i.test(rawRight);
  const needsClosingBreak =
    Boolean(options?.ensureBlankPage) &&
    rawRight.length > 0 &&
    !leftEndsWithBreak &&
    !rightStartsWithBreak;

  const fullSuffix = needsClosingBreak
    ? `${MANUAL_PAGE_BREAK_TOKEN}${sepAfter}${rawRight}`
    : rawRight;

  const cursorOffset =
    options?.ensureBlankPage && leftEndsWithBreak
      ? rawLeft.length + sepBefore.length
      : prefix.length;

  return {
    text: `${prefix}${fullSuffix}`,
    cursorOffset,
  };
}

/**
 * Elimina un salto de página manual manteniendo intacto el texto anterior y posterior.
 */
export function removeManualPageBreak(
  text: string,
  breakRange: ManualBreakRange,
): { text: string; cursorOffset: number } {
  const before = text.slice(0, breakRange.start).replace(/\n+$/, '');
  const after = text.slice(breakRange.end).replace(/^\n+/, '');

  if (before.length > 0 && after.length > 0) {
    return {
      text: `${before}\n\n${after}`,
      cursorOffset: before.length + 2,
    };
  }
  if (before.length > 0) {
    return {
      text: before,
      cursorOffset: before.length,
    };
  }
  return {
    text: after,
    cursorOffset: 0,
  };
}

/**
 * Elimina una página completa del capítulo (junto con su separador correspondiente),
 * conservando intactas todas las demás páginas.
 */
export function deleteChapterPage(
  text: string,
  pages: PageSegment[],
  pageIndex: number,
): { text: string; cursorOffset: number } {
  if (pages.length <= 1 || pageIndex < 0 || pageIndex >= pages.length) {
    return { text, cursorOffset: 0 };
  }

  const page = pages[pageIndex];
  const nextPage = pages[pageIndex + 1];

  // Primera página: eliminar hasta el fin del salto que abre la página 2
  if (pageIndex === 0) {
    const keepFrom = nextPage?.manualBreakBefore?.end ?? nextPage?.start ?? page.end;
    return {
      text: text.slice(keepFrom),
      cursorOffset: 0,
    };
  }

  // Última página: eliminar desde el inicio de su salto manual hasta el final
  if (pageIndex === pages.length - 1) {
    const cutAt = page.manualBreakBefore?.start ?? page.start;
    const nextText = text.slice(0, cutAt);
    return {
      text: nextText,
      cursorOffset: nextText.length,
    };
  }

  // Página intermedia: conservar prevPage y nextPage separadas por un único salto manual
  const cutStart = page.manualBreakBefore?.start ?? page.start;
  const cutEnd = nextPage?.manualBreakBefore?.end ?? nextPage?.start ?? page.end;
  const left = text.slice(0, cutStart);
  const right = text.slice(cutEnd);
  const sepBefore = left.length > 0 ? '\n\n' : '';
  const nextText = `${left}${sepBefore}${MANUAL_PAGE_BREAK_TOKEN}\n\n${right}`;
  return {
    text: nextText,
    cursorOffset: left.length,
  };
}

/**
 * Mapea una posición global del cursor dentro del capítulo a su página y posición local.
 */
export function locateCursorInPages(
  pages: PageSegment[],
  globalCursor: number,
): { pageIndex: number; localCursor: number } {
  for (let i = 0; i < pages.length; i += 1) {
    const p = pages[i];
    if (globalCursor >= p.start && globalCursor <= p.end) {
      return { pageIndex: i, localCursor: globalCursor - p.start };
    }
  }
  for (let i = 0; i < pages.length - 1; i += 1) {
    if (globalCursor > pages[i].end && globalCursor < pages[i + 1].start) {
      return { pageIndex: i + 1, localCursor: 0 };
    }
  }
  const last = pages[pages.length - 1];
  return {
    pageIndex: Math.max(0, pages.length - 1),
    localCursor: last ? last.text.length : 0,
  };
}

/**
 * Pagina los párrafos de un capítulo publicado para el Lector, respetando
 * exactamente los saltos de página manuales (`===PAGINA===`) elegidos por el autor/a
 * y subdividiendo automáticamente secciones muy extensas para una lectura cómoda.
 */
export function paginateReaderParagraphs(paragraphs: string[]): ReaderPage[] {
  if (!paragraphs || paragraphs.length === 0) {
    return [{ pageIndex: 0, items: [], isManualCutAfter: false }];
  }

  // Agrupar párrafos en secciones separadas por saltos manuales ===PAGINA===
  const manualSections: ReaderPageItem[][] = [[]];
  for (let i = 0; i < paragraphs.length; i += 1) {
    const raw = paragraphs[i] ?? '';
    if (isManualPageBreakLine(raw)) {
      if (manualSections[manualSections.length - 1].length > 0 || manualSections.length === 1) {
        manualSections.push([]);
      }
      continue;
    }
    manualSections[manualSections.length - 1].push({
      paragraphIndex: i,
      text: raw,
    });
  }

  // Descartar secciones vacías al final (ej. página en blanco sobrante al final del borrador)
  while (manualSections.length > 1 && manualSections[manualSections.length - 1].length === 0) {
    manualSections.pop();
  }

  const MAX_READER_WORDS_PER_PAGE = 360;
  const MAX_READER_LINE_UNITS_PER_PAGE = 30;

  const pages: ReaderPage[] = [];

  for (let secIdx = 0; secIdx < manualSections.length; secIdx += 1) {
    const secItems = manualSections[secIdx];
    if (secItems.length === 0) {
      if (secIdx === 0 && manualSections.length === 1) {
        pages.push({ pageIndex: 0, items: [], isManualCutAfter: false });
      }
      continue;
    }

    let bucket: ReaderPageItem[] = [];
    let wordsInBucket = 0;
    let linesInBucket = 0;

    for (let j = 0; j < secItems.length; j += 1) {
      const item = secItems[j];
      const plainItemText = stripEditorialMarkupToPlainText(item.text);
      const words = plainItemText.trim().split(/\s+/).filter(Boolean).length;
      const lineUnits = Math.max(1, Math.ceil(plainItemText.length / 60)) + 1;

      const wouldOverflow =
        bucket.length > 0 &&
        (wordsInBucket + words > MAX_READER_WORDS_PER_PAGE ||
          linesInBucket + lineUnits > MAX_READER_LINE_UNITS_PER_PAGE);

      if (wouldOverflow) {
        pages.push({
          pageIndex: pages.length,
          items: bucket,
          isManualCutAfter: false,
        });
        bucket = [];
        wordsInBucket = 0;
        linesInBucket = 0;
      }

      bucket.push(item);
      wordsInBucket += words;
      linesInBucket += lineUnits;
    }

    if (bucket.length > 0) {
      const hasNextSection = secIdx < manualSections.length - 1;
      pages.push({
        pageIndex: pages.length,
        items: bucket,
        isManualCutAfter: hasNextSection,
      });
    }
  }

  return pages.length > 0 ? pages : [{ pageIndex: 0, items: [], isManualCutAfter: false }];
}
