import type { SpellSuggestion } from './spanishSpellcheck';

export type EditorFontStyle = 'serif' | 'sans' | 'typewriter' | 'handwriting';
export type EditorPaperStyle = 'blanca' | 'crema' | 'nocturna';
export type EditorHighlightColorId = 'amarillo' | 'dorado' | 'rosa' | 'celeste' | 'menta';
export type EditorAlign = 'left' | 'center' | 'justify';
export type OrnamentalDividerSymbol =
  | '✦'
  | '🥀'
  | '🌸'
  | '🌙'
  | '🗡️'
  | '👑'
  | '🦋'
  | '🔥'
  | '🖤'
  | '⚜️'
  | '✧ ✦ ✧'
  | '• • •';

export interface EditorAestheticPrefs {
  font: EditorFontStyle;
  fontSize: number;
  paper: EditorPaperStyle;
  ruledLines: boolean;
}

export const DEFAULT_EDITOR_PREFS: EditorAestheticPrefs = {
  font: 'serif',
  fontSize: 17,
  paper: 'blanca',
  ruledLines: false,
};

const EDITOR_PREFS_STORAGE_KEY = 'noctabooks_editor_aesthetic_prefs_v1';

export const EDITOR_FONT_OPTIONS: Array<{
  id: EditorFontStyle;
  label: string;
  shortLabel: string;
  className: string;
}> = [
  { id: 'serif', label: 'Editorial Clásica (Serif)', shortLabel: 'Serif', className: 'font-editorial-serif' },
  { id: 'sans', label: 'Moderna Limpia (Sans)', shortLabel: 'Sans', className: 'font-editorial-sans' },
  { id: 'typewriter', label: 'Máquina de Escribir Vintage', shortLabel: 'Máquina', className: 'font-editorial-typewriter' },
  { id: 'handwriting', label: 'Manuscrita Elegante', shortLabel: 'Manuscrita', className: 'font-editorial-handwriting' },
];

export const EDITOR_PAPER_OPTIONS: Array<{
  id: EditorPaperStyle;
  label: string;
  shortLabel: string;
  previewBg: string;
  previewBorder: string;
  isLight: boolean;
}> = [
  {
    id: 'blanca',
    label: 'Hoja Blanca Pura',
    shortLabel: 'Blanca',
    previewBg: '#FFFFFF',
    previewBorder: '#DFD9CE',
    isLight: true,
  },
  {
    id: 'crema',
    label: 'Papel Crema / Libro Antiguo',
    shortLabel: 'Crema',
    previewBg: '#F8F3E6',
    previewBorder: '#D5C5A3',
    isLight: true,
  },
  {
    id: 'nocturna',
    label: 'Hoja Nocturna Borgoña',
    shortLabel: 'Nocturna',
    previewBg: '#17090D',
    previewBorder: '#5C1624',
    isLight: false,
  },
];

export const EDITOR_HIGHLIGHT_SWATCHES: Array<{
  id: EditorHighlightColorId;
  label: string;
  swatchHex: string;
}> = [
  { id: 'amarillo', label: 'Amarillo pastel', swatchHex: '#FFF1A8' },
  { id: 'dorado', label: 'Dorado suave', swatchHex: '#F4DE92' },
  { id: 'rosa', label: 'Rosa suave', swatchHex: '#FAD2E1' },
  { id: 'celeste', label: 'Celeste', swatchHex: '#CBEAFE' },
  { id: 'menta', label: 'Verde menta', swatchHex: '#C7F5DD' },
];

export const EDITOR_TEXT_COLOR_OPTIONS: Array<{
  id: string;
  label: string;
  hex: string;
}> = [
  { id: 'auto', label: 'Tinta automática', hex: '' },
  { id: 'negro', label: 'Negro carbón', hex: '#1A1A1A' },
  { id: 'marfil', label: 'Marfil cálido', hex: '#F5EFE6' },
  { id: 'borgona', label: 'Borgoña real', hex: '#8E2438' },
  { id: 'dorado', label: 'Dorado antiguo', hex: '#B88B14' },
  { id: 'azul', label: 'Azul medianoche', hex: '#2563EB' },
  { id: 'esmeralda', label: 'Verde bosque', hex: '#15803D' },
  { id: 'gris', label: 'Gris pizarra', hex: '#6B7280' },
];

export const ORNAMENTAL_DIVIDERS: Array<{
  symbol: OrnamentalDividerSymbol;
  text: string;
  label: string;
  hint?: string;
}> = [
  { symbol: '✦', text: '─── ✦ ───', label: 'Estrella clásica' },
  { symbol: '🥀', text: '─── 🥀 ───', label: 'Rosa marchita', hint: 'Dark Romance' },
  { symbol: '🌸', text: '─── 🌸 ───', label: 'Flor delicada' },
  { symbol: '🌙', text: '─── 🌙 ───', label: 'Luna creciente' },
  { symbol: '🗡️', text: '─── 🗡️ ───', label: 'Daga', hint: 'Fantasía / Suspenso' },
  { symbol: '👑', text: '─── 👑 ───', label: 'Corona' },
  { symbol: '🦋', text: '─── 🦋 ───', label: 'Mariposa' },
  { symbol: '🔥', text: '─── 🔥 ───', label: 'Llama / Fuego' },
  { symbol: '🖤', text: '─── 🖤 ───', label: 'Corazón oscuro' },
  { symbol: '⚜️', text: '─── ⚜️ ───', label: 'Flor de lis' },
  { symbol: '✧ ✦ ✧', text: '─── ✧ ✦ ✧ ───', label: 'Trío de destellos' },
  { symbol: '• • •', text: '─── • • • ───', label: 'Tres puntos minimalistas' },
];

function stripVariationSelectors(str: string): string {
  return str.replace(/\uFE0F/g, '').trim();
}

export function findOrnamentalDivider(symbolOrText: string) {
  const clean = stripVariationSelectors(symbolOrText);
  return (
    ORNAMENTAL_DIVIDERS.find(
      (d) =>
        d.symbol === symbolOrText ||
        d.text === symbolOrText ||
        stripVariationSelectors(d.symbol) === clean ||
        stripVariationSelectors(d.text) === clean,
    ) ?? ORNAMENTAL_DIVIDERS[0]
  );
}

export function buildOrnamentalDividerBlockHtml(
  symbol: OrnamentalDividerSymbol | string,
  customText?: string,
): string {
  const info = findOrnamentalDivider(symbol);
  const displayText = customText || info.text;
  return `<div data-nb-divider="${escapeHtmlText(info.symbol)}" contenteditable="false"><span data-nb-divider-text="1">${escapeHtmlText(displayText)}</span><button type="button" data-nb-divider-remove="1" contenteditable="false" title="Eliminar separador" aria-label="Eliminar separador"><span aria-hidden="true">×</span><span class="nb-divider-remove-label">Eliminar</span></button></div>`;
}

export function loadEditorAestheticPrefs(fallbackPaper?: 'blanca' | 'nocturna'): EditorAestheticPrefs {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_EDITOR_PREFS,
      paper: fallbackPaper ?? DEFAULT_EDITOR_PREFS.paper,
    };
  }
  try {
    const raw = window.localStorage.getItem(EDITOR_PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_EDITOR_PREFS,
        paper: fallbackPaper ?? DEFAULT_EDITOR_PREFS.paper,
      };
    }
    const parsed = JSON.parse(raw) as Partial<EditorAestheticPrefs>;
    const validFont: EditorFontStyle =
      parsed.font === 'serif' ||
      parsed.font === 'sans' ||
      parsed.font === 'typewriter' ||
      parsed.font === 'handwriting'
        ? parsed.font
        : DEFAULT_EDITOR_PREFS.font;
    const validPaper: EditorPaperStyle =
      parsed.paper === 'blanca' || parsed.paper === 'crema' || parsed.paper === 'nocturna'
        ? parsed.paper
        : (fallbackPaper ?? DEFAULT_EDITOR_PREFS.paper);
    const validSize =
      typeof parsed.fontSize === 'number' && parsed.fontSize >= 14 && parsed.fontSize <= 26
        ? parsed.fontSize
        : DEFAULT_EDITOR_PREFS.fontSize;
    return {
      font: validFont,
      fontSize: validSize,
      paper: validPaper,
      ruledLines: Boolean(parsed.ruledLines),
    };
  } catch {
    return {
      ...DEFAULT_EDITOR_PREFS,
      paper: fallbackPaper ?? DEFAULT_EDITOR_PREFS.paper,
    };
  }
}

export function saveEditorAestheticPrefs(prefs: EditorAestheticPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EDITOR_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const VALID_HL_IDS = new Set<string>(['amarillo', 'dorado', 'rosa', 'celeste', 'menta']);

export function containsEditorialMarkup(text: string): boolean {
  if (!text) return false;
  return /<(strong|b|em|i|u|s|del|strike|mark|span|p|div|blockquote|br)\b[^>]*>/i.test(text);
}

function sanitizeSafeColor(rawColor: string | null | undefined): string | null {
  if (!rawColor) return null;
  const trimmed = rawColor.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Sanitiza un fragmento HTML de forma estricta con allowlist de etiquetas y atributos seguros.
 */
export function sanitizeEditorialInlineHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof document === 'undefined') {
    return escapeHtmlText(stripEditorialMarkupToPlainText(rawHtml));
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = rawHtml;

  const cleanNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtmlText(node.textContent ?? '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') return '<br />';

    const childrenHtml = Array.from(el.childNodes).map(cleanNode).join('');

    if (tag === 'STRONG' || tag === 'B') {
      return childrenHtml ? `<strong>${childrenHtml}</strong>` : '';
    }
    if (tag === 'EM' || tag === 'I') {
      return childrenHtml ? `<em>${childrenHtml}</em>` : '';
    }
    if (tag === 'U') {
      return childrenHtml ? `<u>${childrenHtml}</u>` : '';
    }
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') {
      return childrenHtml ? `<s>${childrenHtml}</s>` : '';
    }
    if (tag === 'MARK') {
      const hl = el.getAttribute('data-nb-hl') || '';
      if (VALID_HL_IDS.has(hl)) {
        return childrenHtml ? `<mark data-nb-hl="${hl}">${childrenHtml}</mark>` : '';
      }
      return childrenHtml;
    }
    if (tag === 'SPAN') {
      const safeColor = sanitizeSafeColor(el.style?.color || el.getAttribute('data-nb-color'));
      if (safeColor) {
        return childrenHtml ? `<span style="color:${safeColor}">${childrenHtml}</span>` : '';
      }
      return childrenHtml;
    }
    if (tag === 'FONT') {
      const safeColor = sanitizeSafeColor(el.getAttribute('color'));
      if (safeColor) {
        return childrenHtml ? `<span style="color:${safeColor}">${childrenHtml}</span>` : '';
      }
      return childrenHtml;
    }
    return childrenHtml;
  };

  return Array.from(tpl.content.childNodes).map(cleanNode).join('');
}

/**
 * Convierte el string persistido de un capítulo o nota (párrafos separados por \n\n)
 * al HTML limpio usado por contentEditable.
 */
export function storedTextToEditorHtml(storedText: string): string {
  if (!storedText || !storedText.trim()) return '';

  const blocks = storedText.split(/\n{2,}/);
  const renderedBlocks = blocks.map((rawBlock) => {
    const trimmed = rawBlock.trim();
    if (!trimmed) return '<p><br /></p>';

    // Check divider block
    const divMatch = trimmed.match(/^<div\b[^>]*data-nb-divider="([^"]*)"[^>]*>[\s\S]*<\/div>$/i);
    if (divMatch) {
      const sym = divMatch[1] || '✦';
      const divInfo = findOrnamentalDivider(sym);
      return buildOrnamentalDividerBlockHtml(divInfo.symbol, divInfo.text);
    }

    // Also accept plain ornamental divider text line
    const plainDiv = ORNAMENTAL_DIVIDERS.find(
      (d) =>
        d.text === trimmed ||
        stripVariationSelectors(d.text) === stripVariationSelectors(trimmed),
    );
    if (plainDiv) {
      return buildOrnamentalDividerBlockHtml(plainDiv.symbol, plainDiv.text);
    }

    // Check checklist block
    const checkMatch = trimmed.match(/^<div\b[^>]*data-nb-check="(0|1)"[^>]*>([\s\S]*)<\/div>$/i);
    if (checkMatch) {
      const checked = checkMatch[1] === '1' ? '1' : '0';
      let innerTextHtml = checkMatch[2];
      // Extract span[data-nb-check-text] if stored with button+span
      if (typeof document !== 'undefined') {
        const tmp = document.createElement('div');
        tmp.innerHTML = innerTextHtml;
        const textSpan = tmp.querySelector('[data-nb-check-text]');
        if (textSpan) {
          innerTextHtml = sanitizeEditorialInlineHtml(textSpan.innerHTML);
        } else {
          tmp.querySelectorAll('[data-nb-check-toggle]').forEach((n) => n.remove());
          innerTextHtml = sanitizeEditorialInlineHtml(tmp.innerHTML);
        }
      }
      return buildChecklistBlockHtml(checked === '1', innerTextHtml);
    }

    // Check quote or letter box
    const boxMatch = trimmed.match(/^<blockquote\b[^>]*data-nb-box="(quote|letter)"[^>]*>([\s\S]*)<\/blockquote>$/i);
    if (boxMatch) {
      const boxType = boxMatch[1] === 'letter' ? 'letter' : 'quote';
      const inner = sanitizeEditorialInlineHtml(boxMatch[2].replace(/\n/g, '<br />'));
      return `<blockquote data-nb-box="${boxType}">${inner || '<br />'}</blockquote>`;
    }

    // Check aligned paragraph
    const pMatch = trimmed.match(/^<p\b([^>]*)>([\s\S]*)<\/p>$/i);
    if (pMatch) {
      const attrs = pMatch[1] || '';
      const alignMatch = attrs.match(/data-align="(left|center|justify)"/i);
      const align = alignMatch ? alignMatch[1].toLowerCase() : '';
      const inner = sanitizeEditorialInlineHtml(pMatch[2].replace(/\n/g, '<br />'));
      if (align && align !== 'left') {
        return `<p data-align="${align}" style="text-align:${align}">${inner || '<br />'}</p>`;
      }
      return `<p>${inner || '<br />'}</p>`;
    }

    // Plain or inline-formatted paragraph
    const withBr = trimmed.replace(/\n/g, '<br />');
    const safeInner = containsEditorialMarkup(withBr)
      ? sanitizeEditorialInlineHtml(withBr)
      : escapeHtmlText(trimmed).replace(/\n/g, '<br />');

    return `<p>${safeInner || '<br />'}</p>`;
  });

  return renderedBlocks.join('');
}

export function buildChecklistBlockHtml(checked: boolean, innerHtml = ''): string {
  const val = checked ? '1' : '0';
  const mark = checked ? '✓' : '';
  return `<div data-nb-check="${val}"><button type="button" data-nb-check-toggle="1" contenteditable="false" aria-label="${checked ? 'Desmarcar escena' : 'Marcar escena completada'}">${mark}</button><span data-nb-check-text="1">${innerHtml || '<br />'}</span></div>`;
}

function serializeInlineDom(container: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeHtmlText((node.textContent ?? '').replace(/\u00A0/g, ' '));
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') return '\n';

    const inner = Array.from(el.childNodes).map(walk).join('');

    if (tag === 'STRONG' || tag === 'B') {
      const boldWeight = el.style?.fontWeight;
      if (boldWeight && boldWeight === 'normal') return inner;
      return inner ? `<strong>${inner}</strong>` : '';
    }
    if (tag === 'EM' || tag === 'I') {
      return inner ? `<em>${inner}</em>` : '';
    }
    if (tag === 'U') {
      return inner ? `<u>${inner}</u>` : '';
    }
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') {
      return inner ? `<s>${inner}</s>` : '';
    }
    if (tag === 'MARK') {
      const hl = el.getAttribute('data-nb-hl') || '';
      if (VALID_HL_IDS.has(hl)) {
        return inner ? `<mark data-nb-hl="${hl}">${inner}</mark>` : '';
      }
      return inner;
    }
    if (tag === 'SPAN') {
      // Handle execCommand styleWithCSS spans if browser produces them
      const color = sanitizeSafeColor(el.style?.color);
      const isBold = el.style?.fontWeight === 'bold' || Number(el.style?.fontWeight) >= 600;
      const isItalic = el.style?.fontStyle === 'italic';
      const deco = el.style?.textDecorationLine || el.style?.textDecoration || '';
      let out = inner;
      if (!out) return '';
      if (color) out = `<span style="color:${color}">${out}</span>`;
      if (deco.includes('line-through')) out = `<s>${out}</s>`;
      if (deco.includes('underline')) out = `<u>${out}</u>`;
      if (isItalic) out = `<em>${out}</em>`;
      if (isBold) out = `<strong>${out}</strong>`;
      return out;
    }
    if (tag === 'FONT') {
      const color = sanitizeSafeColor(el.getAttribute('color'));
      return color && inner ? `<span style="color:${color}">${inner}</span>` : inner;
    }
    if (tag === 'DIV' || tag === 'P') {
      return inner;
    }
    return inner;
  };

  return Array.from(container.childNodes)
    .map(walk)
    .join('')
    .replace(/\n+$/g, '');
}

/**
 * Serializa el DOM del contentEditable hacia el formato limpio separado por \n\n
 * que preserva formato enriquecido, alineaciones, cajas, divisores y checklists.
 */
export function editorDomToStoredText(rootEl: HTMLElement): string {
  const blocks: string[] = [];

  const pushSerializedBlock = (blockText: string) => {
    const cleaned = blockText.replace(/^\n+|\n+$/g, '');
    if (cleaned.length > 0) {
      blocks.push(cleaned);
    }
  };

  let inlineAccumulator = '';
  const flushInlineAccumulator = () => {
    const trimmed = inlineAccumulator.replace(/^\n+|\n+$/g, '');
    if (trimmed) blocks.push(trimmed);
    inlineAccumulator = '';
  };

  for (const child of Array.from(rootEl.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      inlineAccumulator += escapeHtmlText((child.textContent ?? '').replace(/\u00A0/g, ' '));
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as HTMLElement;
    const tag = el.tagName.toUpperCase();

    // Standalone inline elements directly at root
    if (
      tag === 'STRONG' ||
      tag === 'B' ||
      tag === 'EM' ||
      tag === 'I' ||
      tag === 'U' ||
      tag === 'S' ||
      tag === 'DEL' ||
      tag === 'MARK' ||
      tag === 'SPAN' ||
      tag === 'FONT' ||
      tag === 'BR'
    ) {
      if (tag === 'BR') {
        inlineAccumulator += '\n';
      } else {
        const tmp = document.createElement('div');
        tmp.appendChild(el.cloneNode(true));
        inlineAccumulator += serializeInlineDom(tmp);
      }
      continue;
    }

    flushInlineAccumulator();

    // Ornamental divider (stores clean editorial HTML without editor-only remove button)
    if (el.hasAttribute('data-nb-divider')) {
      const sym = el.getAttribute('data-nb-divider') || '✦';
      const divInfo = findOrnamentalDivider(sym);
      blocks.push(`<div data-nb-divider="${divInfo.symbol}">${divInfo.text}</div>`);
      continue;
    }

    // Checklist item
    if (el.hasAttribute('data-nb-check')) {
      const checked = el.getAttribute('data-nb-check') === '1' ? '1' : '0';
      const textEl = (el.querySelector('[data-nb-check-text]') as HTMLElement | null) ?? el;
      const cloned = textEl.cloneNode(true) as HTMLElement;
      cloned.querySelectorAll('[data-nb-check-toggle]').forEach((n) => n.remove());
      const inline = serializeInlineDom(cloned).trim();
      blocks.push(`<div data-nb-check="${checked}">${inline}</div>`);
      continue;
    }

    // Quote or letter box
    if (tag === 'BLOCKQUOTE' || el.hasAttribute('data-nb-box')) {
      const boxType = el.getAttribute('data-nb-box') === 'letter' ? 'letter' : 'quote';
      const inline = serializeInlineDom(el).trim();
      if (inline) {
        blocks.push(`<blockquote data-nb-box="${boxType}">${inline}</blockquote>`);
      }
      continue;
    }

    // Paragraph or div block
    const alignAttr =
      (el.getAttribute('data-align') || el.style?.textAlign || '').toLowerCase();
    const validAlign: EditorAlign | '' =
      alignAttr === 'center' || alignAttr === 'justify' ? alignAttr : '';
    const inline = serializeInlineDom(el);

    if (!inline.trim()) {
      // Preserve intentional blank paragraph spacing only between content blocks
      continue;
    }

    if (validAlign) {
      pushSerializedBlock(`<p data-align="${validAlign}">${inline.replace(/\n/g, '<br />')}</p>`);
    } else {
      pushSerializedBlock(inline);
    }
  }

  flushInlineAccumulator();

  return blocks.join('\n\n');
}

/**
 * Extrae texto plano legible eliminando etiquetas editoriales para conteo de palabras,
 * corrector ortográfico, TTS audiolibro, respaldos .txt y vistas previas.
 */
export function stripEditorialMarkupToPlainText(raw: string): string {
  if (!raw) return '';
  if (!containsEditorialMarkup(raw)) {
    return raw;
  }

  let out = raw;
  // Convert block breaks cleanly
  out = out.replace(/<br\s*\/?>/gi, '\n');
  out = out.replace(/<\/(p|div|blockquote)>/gi, '\n\n');
  out = out.replace(/<div\b[^>]*data-nb-check="1"[^>]*>/gi, '[✓] ');
  out = out.replace(/<div\b[^>]*data-nb-check="0"[^>]*>/gi, '[ ] ');
  // Remove toggle button text if accidentally present
  out = out.replace(/<button\b[^>]*data-nb-check-toggle[^>]*>[\s\S]*?<\/button>/gi, '');
  // Strip remaining HTML tags
  out = out.replace(/<[^>]+>/g, '');
  // Decode basic entities
  out = out
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export interface ParsedRichParagraph {
  kind: 'paragraph' | 'divider' | 'box' | 'checklist';
  align: EditorAlign;
  boxType?: 'quote' | 'letter';
  dividerSymbol?: string;
  dividerText?: string;
  checked?: boolean;
  innerHtml: string;
}

export function parseStoredParagraphBlock(rawPara: string): ParsedRichParagraph {
  const trimmed = (rawPara ?? '').trim();

  const divMatch = trimmed.match(/^<div\b[^>]*data-nb-divider="([^"]*)"[^>]*>([\s\S]*)<\/div>$/i);
  if (divMatch) {
    const sym = divMatch[1] || '✦';
    const info = findOrnamentalDivider(sym);
    return {
      kind: 'divider',
      align: 'center',
      dividerSymbol: info.symbol,
      dividerText: info.text || (stripEditorialMarkupToPlainText(divMatch[2]) || `─── ${sym} ───`),
      innerHtml: '',
    };
  }

  const plainDiv = ORNAMENTAL_DIVIDERS.find(
    (d) =>
      d.text === trimmed ||
      stripVariationSelectors(d.text) === stripVariationSelectors(trimmed),
  );
  if (plainDiv) {
    return {
      kind: 'divider',
      align: 'center',
      dividerSymbol: plainDiv.symbol,
      dividerText: plainDiv.text,
      innerHtml: '',
    };
  }

  const checkMatch = trimmed.match(/^<div\b[^>]*data-nb-check="(0|1)"[^>]*>([\s\S]*)<\/div>$/i);
  if (checkMatch) {
    return {
      kind: 'checklist',
      align: 'left',
      checked: checkMatch[1] === '1',
      innerHtml: sanitizeEditorialInlineHtml(checkMatch[2]),
    };
  }

  const boxMatch = trimmed.match(/^<blockquote\b[^>]*data-nb-box="(quote|letter)"[^>]*>([\s\S]*)<\/blockquote>$/i);
  if (boxMatch) {
    return {
      kind: 'box',
      align: 'left',
      boxType: boxMatch[1] === 'letter' ? 'letter' : 'quote',
      innerHtml: sanitizeEditorialInlineHtml(boxMatch[2].replace(/\n/g, '<br />')),
    };
  }

  const pMatch = trimmed.match(/^<p\b([^>]*)>([\s\S]*)<\/p>$/i);
  if (pMatch) {
    const attrs = pMatch[1] || '';
    const alignMatch = attrs.match(/data-align="(left|center|justify)"/i);
    const align = (alignMatch ? alignMatch[1].toLowerCase() : 'left') as EditorAlign;
    return {
      kind: 'paragraph',
      align,
      innerHtml: sanitizeEditorialInlineHtml(pMatch[2].replace(/\n/g, '<br />')),
    };
  }

  return {
    kind: 'paragraph',
    align: 'left',
    innerHtml: containsEditorialMarkup(trimmed)
      ? sanitizeEditorialInlineHtml(trimmed.replace(/\n/g, '<br />'))
      : escapeHtmlText(trimmed).replace(/\n/g, '<br />'),
  };
}

/**
 * Aplica reemplazos ortográficos calculados sobre texto plano directamente sobre contenido HTML,
 * manteniendo intactas todas las etiquetas de formato enriquecido.
 */
export function applySpellReplacementsPreservingMarkup(
  richContent: string,
  analyzeFn: (plain: string) => SpellSuggestion[],
  applyBatchFn: (plain: string, items: SpellSuggestion[]) => string,
  filterFn: (item: SpellSuggestion) => boolean,
): { nextRichContent: string; appliedCount: number } {
  if (!containsEditorialMarkup(richContent)) {
    const suggestions = analyzeFn(richContent).filter(filterFn);
    if (suggestions.length === 0) return { nextRichContent: richContent, appliedCount: 0 };
    const nextText = applyBatchFn(richContent, suggestions);
    return {
      nextRichContent: nextText,
      appliedCount: nextText !== richContent ? suggestions.length : 0,
    };
  }

  // Process paragraph by paragraph so paragraph indices stay 1:1
  const paragraphs = richContent.split(/\n{2,}/);
  let totalApplied = 0;

  const updatedParagraphs = paragraphs.map((para) => {
    const plain = stripEditorialMarkupToPlainText(para);
    const suggestions = analyzeFn(plain).filter(filterFn);
    if (suggestions.length === 0) return para;

    // Map plain-text offsets to raw HTML string indices skipping tags/entities
    let working = para;
    // Sort suggestions descending by start so earlier indices don't shift
    const sorted = [...suggestions].sort((a, b) => b.start - a.start);
    for (const s of sorted) {
      const currentPlain = stripEditorialMarkupToPlainText(working);
      if (currentPlain.slice(s.start, s.end) !== s.original) continue;
      const mapped = mapPlainSpanToRichSpan(working, s.start, s.end);
      if (!mapped) continue;
      // Only safely replace if slice inside working has no internal tags splitting the word
      const rawSlice = working.slice(mapped.start, mapped.end);
      if (!rawSlice.includes('<')) {
        working =
          working.slice(0, mapped.start) +
          escapeHtmlText(s.replacement) +
          working.slice(mapped.end);
        totalApplied += 1;
      }
    }
    return working;
  });

  return {
    nextRichContent: updatedParagraphs.join('\n\n'),
    appliedCount: totalApplied,
  };
}

function mapPlainSpanToRichSpan(
  richPara: string,
  plainStart: number,
  plainEnd: number,
): { start: number; end: number } | null {
  let plainCursor = 0;
  let i = 0;
  let mappedStart = -1;
  let mappedEnd = -1;

  while (i < richPara.length) {
    if (richPara[i] === '<') {
      const closeIdx = richPara.indexOf('>', i);
      if (closeIdx === -1) break;
      const tag = richPara.slice(i, closeIdx + 1);
      if (/^<br\s*\/?>$/i.test(tag)) {
        if (plainCursor === plainStart && mappedStart === -1) mappedStart = i;
        plainCursor += 1;
        if (plainCursor === plainEnd && mappedEnd === -1) mappedEnd = closeIdx + 1;
      }
      i = closeIdx + 1;
      continue;
    }

    if (richPara[i] === '&') {
      const semi = richPara.indexOf(';', i);
      if (semi !== -1 && semi - i <= 8) {
        if (plainCursor === plainStart && mappedStart === -1) mappedStart = i;
        plainCursor += 1;
        if (plainCursor === plainEnd && mappedEnd === -1) mappedEnd = semi + 1;
        i = semi + 1;
        continue;
      }
    }

    if (plainCursor === plainStart && mappedStart === -1) mappedStart = i;
    plainCursor += 1;
    if (plainCursor === plainEnd && mappedEnd === -1) {
      mappedEnd = i + 1;
      break;
    }
    i += 1;
  }

  if (mappedStart !== -1 && mappedEnd !== -1 && mappedEnd >= mappedStart) {
    return { start: mappedStart, end: mappedEnd };
  }
  return null;
}

/**
 * Obtiene y restaura la posición del cursor como offset de texto plano dentro de un contentEditable.
 */
export function getPlainCursorOffsetsInElement(
  root: HTMLElement,
): { start: number; end: number } | null {
  if (typeof window === 'undefined') return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) {
    return null;
  }

  const preStart = document.createRange();
  preStart.selectNodeContents(root);
  preStart.setEnd(range.startContainer, range.startOffset);

  const preEnd = document.createRange();
  preEnd.selectNodeContents(root);
  preEnd.setEnd(range.endContainer, range.endOffset);

  return {
    start: preStart.toString().length,
    end: preEnd.toString().length,
  };
}

export function setPlainCursorOffsetsInElement(
  root: HTMLElement,
  startOffset: number,
  endOffset = startOffset,
): void {
  if (typeof window === 'undefined') return;
  const sel = window.getSelection();
  if (!sel) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let currentOffset = 0;
  let startNode: Node | null = null;
  let startNodeOffset = 0;
  let endNode: Node | null = null;
  let endNodeOffset = 0;

  let node: Node | null = walker.nextNode();
  while (node) {
    const len = (node.textContent ?? '').length;
    if (!startNode && currentOffset + len >= startOffset) {
      startNode = node;
      startNodeOffset = Math.max(0, startOffset - currentOffset);
    }
    if (!endNode && currentOffset + len >= endOffset) {
      endNode = node;
      endNodeOffset = Math.max(0, endOffset - currentOffset);
      break;
    }
    currentOffset += len;
    node = walker.nextNode();
  }

  const range = document.createRange();
  if (startNode && endNode) {
    range.setStart(startNode, startNodeOffset);
    range.setEnd(endNode, endNodeOffset);
  } else {
    range.selectNodeContents(root);
    range.collapse(startOffset === 0);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

const SELECTION_BLOCK_TAGS = new Set([
  'P',
  'DIV',
  'BLOCKQUOTE',
  'LI',
  'UL',
  'OL',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
]);

function normalizeSelectionLines(raw: string): string {
  const lines = raw
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}

function hasSelectionBlockElement(node: Element): boolean {
  if (SELECTION_BLOCK_TAGS.has(node.tagName.toUpperCase())) return true;
  for (const child of Array.from(node.children)) {
    if (hasSelectionBlockElement(child)) return true;
  }
  return false;
}

function extractInlineNodeText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00A0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  if (el.tagName.toUpperCase() === 'BR') return '\n';
  return Array.from(el.childNodes).map(extractInlineNodeText).join('');
}

/**
 * Extrae el texto de una selección o rango del DOM recorriendo sus bloques y párrafos,
 * conservando saltos de línea (<br>), párrafos (\n\n), separadores e intervenciones de diálogo (—).
 */
export function extractStructuredSelectionText(source: Selection | Range | null): string {
  if (typeof document === 'undefined' || !source) return '';

  let range: Range | null = null;
  if ('rangeCount' in source) {
    if (source.rangeCount === 0 || source.isCollapsed) return '';
    range = source.getRangeAt(0);
  } else {
    if (source.collapsed) return '';
    range = source;
  }

  const fragment = range.cloneContents();
  const temp = document.createElement('div');
  temp.appendChild(fragment);

  // Strip editor/reader chrome (divider delete buttons, checklist toggles, inline comment buttons)
  temp
    .querySelectorAll(
      'button, [data-nb-divider-remove], [data-nb-check-toggle], [aria-label^="Comentarios"], style, script',
    )
    .forEach((el) => el.remove());

  const blocks: string[] = [];
  let inlineBuffer = '';

  const flushInline = () => {
    const cleaned = normalizeSelectionLines(inlineBuffer);
    if (cleaned) blocks.push(cleaned);
    inlineBuffer = '';
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      inlineBuffer += (node.textContent ?? '').replace(/\u00A0/g, ' ');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') {
      inlineBuffer += '\n';
      return;
    }

    if (SELECTION_BLOCK_TAGS.has(tag)) {
      flushInline();
      const hasChildBlock = Array.from(el.children).some((ch) => hasSelectionBlockElement(ch));
      if (hasChildBlock) {
        for (const child of Array.from(el.childNodes)) {
          walk(child);
        }
        flushInline();
      } else {
        const cleaned = normalizeSelectionLines(extractInlineNodeText(el));
        if (cleaned) blocks.push(cleaned);
      }
      return;
    }

    for (const child of Array.from(el.childNodes)) {
      walk(child);
    }
  };

  for (const child of Array.from(temp.childNodes)) {
    walk(child);
  }
  flushInline();

  if (blocks.length === 0) {
    return normalizeSelectionLines(
      'rangeCount' in source ? source.toString() : source.toString(),
    );
  }

  const isDialogueStart = (value: string): boolean => /^[—–-]/.test(value.trim());

  let result = blocks[0];
  for (let i = 1; i < blocks.length; i++) {
    const prev = blocks[i - 1];
    const curr = blocks[i];
    const separator = isDialogueStart(prev) && isDialogueStart(curr) ? '\n' : '\n\n';
    result += `${separator}${curr}`;
  }

  return result.trim();
}

