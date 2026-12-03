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
  return line.trim().toUpperCase() === MANUAL_PAGE_BREAK_TOKEN;
}

export function countProseWords(text: string): number {
  if (!text) return 0;
  return text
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
    // Retroceder sobre saltos de línea extra justo antes del marcador para que no queden líneas fantasma al final de la página anterior
    while (breakStart > cursor && (text[breakStart - 1] === '\n' || text[breakStart - 1] === '\r')) {
      breakStart -= 1;
    }
    let breakEnd = m.index + m[0].length;
    while (breakEnd < text.length && (text[breakEnd] === '\n' || text[breakEnd] === '\r')) {
      breakEnd += 1;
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
 * Pagina el contenido completo de un capítulo respetando tanto saltos manuales (`===PAGINA===`)
 * como desbordes automáticos al llenar una hoja.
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

  const firstMax = Math.max(4, config.firstPageMaxLines ?? DEFAULT_FIRST_PAGE_MAX_LINES);
  const nextMax = Math.max(4, config.nextPageMaxLines ?? DEFAULT_NEXT_PAGE_MAX_LINES);
  const sections = splitByManualBreaks(text);

  const pages: PageSegment[] = [];

  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    const sec = sections[sIdx];
    const secText = text.slice(sec.start, sec.end);

    if (!secText) {
      pages.push({
        index: pages.length,
        start: sec.start,
        end: sec.end,
        text: '',
        lineCount: 1,
        manualBreakBefore: sec.manualBreakBefore,
      });
      continue;
    }

    const visualLines = buildVisualLinesForSlice(secText, sec.start, config.charsPerLine);
    let currStart = sec.start;
    let currLineCount = 0;
    let currLimit = pages.length === 0 ? firstMax : nextMax;
    let manualBreakForNextChunk = sec.manualBreakBefore;

    for (let i = 0; i < visualLines.length; i += 1) {
      const line = visualLines[i];
      if (currLineCount >= currLimit && i > 0) {
        const prevLine = visualLines[i - 1];
        pages.push({
          index: pages.length,
          start: currStart,
          end: prevLine.end,
          text: text.slice(currStart, prevLine.end),
          lineCount: currLineCount,
          manualBreakBefore: manualBreakForNextChunk,
        });
        manualBreakForNextChunk = undefined;
        currStart = line.start;
        currLineCount = 0;
        currLimit = nextMax;
      }
      currLineCount += 1;
    }

    const lastLine = visualLines[visualLines.length - 1];
    pages.push({
      index: pages.length,
      start: currStart,
      end: lastLine.end,
      text: text.slice(currStart, lastLine.end),
      lineCount: currLineCount,
      manualBreakBefore: manualBreakForNextChunk,
    });
  }

  return pages;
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
      const words = item.text.trim().split(/\s+/).filter(Boolean).length;
      const lineUnits = Math.max(1, Math.ceil(item.text.length / 60)) + 1;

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
