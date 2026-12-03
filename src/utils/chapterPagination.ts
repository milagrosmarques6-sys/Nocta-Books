export interface PageSegment {
  index: number;
  start: number;
  end: number;
  text: string;
  lineCount: number;
}

export interface PaginationConfig {
  charsPerLine: number;
  firstPageMaxLines?: number;
  nextPageMaxLines?: number;
}

interface VisualLine {
  start: number;
  end: number;
  sepAfter: '' | '\n' | ' ';
}

export const DEFAULT_FIRST_PAGE_MAX_LINES = 16;
export const DEFAULT_NEXT_PAGE_MAX_LINES = 20;

/**
 * Divide un capítulo en líneas visuales respetando saltos de párrafo y límites de palabra,
 * preservando exactamente los índices originales en el texto completo.
 */
function buildVisualLines(text: string, charsPerLine: number): VisualLine[] {
  const safeWidth = Math.max(20, Math.floor(charsPerLine));
  const lines: VisualLine[] = [];

  let paraStart = 0;
  while (paraStart <= text.length) {
    const nextNewline = text.indexOf('\n', paraStart);
    const hasNewline = nextNewline !== -1;
    const paraEnd = hasNewline ? nextNewline : text.length;
    const paraLen = paraEnd - paraStart;

    if (paraLen === 0) {
      lines.push({
        start: paraStart,
        end: paraStart,
        sepAfter: hasNewline ? '\n' : '',
      });
    } else {
      let pos = 0;
      while (pos < paraLen) {
        const rem = paraLen - pos;
        if (rem <= safeWidth) {
          lines.push({
            start: paraStart + pos,
            end: paraEnd,
            sepAfter: hasNewline ? '\n' : '',
          });
          pos = paraLen;
        } else {
          const windowEnd = pos + safeWidth;
          const remainingAfterWindow = text.slice(paraStart + windowEnd, paraEnd);
          // En pre-wrap, los espacios finales cuelgan de la línea actual hasta que haya texto después
          if (/^[ \t]+$/.test(remainingAfterWindow)) {
            lines.push({
              start: paraStart + pos,
              end: paraEnd,
              sepAfter: hasNewline ? '\n' : '',
            });
            pos = paraLen;
            continue;
          }

          // Buscar el último espacio dentro del ancho de línea para no cortar palabras
          let breakAt = -1;
          for (let k = windowEnd; k > pos; k -= 1) {
            const ch = text[paraStart + k];
            if ((ch === ' ' || ch === '\t') && /[^\s]/.test(text.slice(paraStart + k + 1, paraEnd))) {
              breakAt = k;
              break;
            }
          }

          if (breakAt > pos) {
            lines.push({
              start: paraStart + pos,
              end: paraStart + breakAt,
              sepAfter: ' ',
            });
            pos = breakAt + 1;
          } else if (remainingAfterWindow.length > 0) {
            // Palabra continua más larga que el ancho de línea
            lines.push({
              start: paraStart + pos,
              end: paraStart + windowEnd,
              sepAfter: '',
            });
            pos = windowEnd;
          } else {
            lines.push({
              start: paraStart + pos,
              end: paraEnd,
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

/**
 * Pagina el contenido completo de un capítulo de forma determinista y sin pérdida de caracteres.
 * Cuando se llena la página actual (al escribir o presionar Enter), pasa automáticamente
 * a una nueva página siguiente lista para continuar.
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
  const visualLines = buildVisualLines(text, config.charsPerLine);

  const pages: PageSegment[] = [];
  let currStart = 0;
  let currLineCount = 0;
  let currLimit = firstMax;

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
      });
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
  });

  return pages;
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
