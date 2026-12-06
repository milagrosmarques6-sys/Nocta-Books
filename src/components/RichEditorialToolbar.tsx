import React, { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Bold,
  CheckSquare,
  ChevronDown,
  Eraser,
  Highlighter,
  Italic,
  Mail,
  Minus,
  Palette,
  Plus,
  Quote,
  Rows3,
  Sparkles,
  Strikethrough,
  Type,
  Underline,
} from 'lucide-react';
import {
  EDITOR_FONT_OPTIONS,
  EDITOR_HIGHLIGHT_SWATCHES,
  EDITOR_PAPER_OPTIONS,
  EDITOR_TEXT_COLOR_OPTIONS,
  ORNAMENTAL_DIVIDERS,
  type EditorAestheticPrefs,
  type EditorAlign,
  type EditorFontStyle,
  type EditorHighlightColorId,
  type EditorPaperStyle,
  type OrnamentalDividerSymbol,
} from '../utils/richEditorial';
import type {
  ActiveFormattingState,
  InlineFormatCommand,
} from './RichEditableSurface';

interface RichEditorialToolbarProps {
  prefs: EditorAestheticPrefs;
  activeFormat: ActiveFormattingState;
  showChecklistButton?: boolean;
  onUpdatePrefs: (patch: Partial<EditorAestheticPrefs>) => void;
  onToggleFormat: (cmd: InlineFormatCommand) => void;
  onApplyHighlight: (colorId: EditorHighlightColorId) => void;
  onRemoveHighlight: () => void;
  onApplyTextColor: (hex: string) => void;
  onSetAlignment: (align: EditorAlign) => void;
  onInsertDivider: (symbol: OrnamentalDividerSymbol) => void;
  onInsertBox: (boxType: 'quote' | 'letter') => void;
  onInsertChecklist?: () => void;
}

export const RichEditorialToolbar: React.FC<RichEditorialToolbarProps> = ({
  prefs,
  activeFormat,
  showChecklistButton = false,
  onUpdatePrefs,
  onToggleFormat,
  onApplyHighlight,
  onRemoveHighlight,
  onApplyTextColor,
  onSetAlignment,
  onInsertDivider,
  onInsertBox,
  onInsertChecklist,
}) => {
  const [openMenu, setOpenMenu] = useState<'highlight' | 'color' | 'dividers' | null>(null);

  const toggleMenu = (menu: 'highlight' | 'color' | 'dividers') => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  return (
    <div
      role="toolbar"
      aria-label="Barra de herramientas editorial"
      onMouseDown={(e) => {
        // Keep editor text selection intact when pressing toolbar buttons (except <select>)
        const target = e.target as HTMLElement | null;
        if (target?.tagName !== 'SELECT' && target?.tagName !== 'OPTION') {
          e.preventDefault();
        }
      }}
      className="relative rounded-2xl border border-[#5C1624] bg-[#140F11] p-2.5 sm:p-3 space-y-2.5 shadow-md"
    >
      {/* Fila 1: Formato inline + Resaltador + Color de letra + Alineación */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Negrita / Cursiva / Subrayado / Tachado */}
        <div className="inline-flex items-center rounded-lg border border-[#3B161E] bg-[#0B090A] p-0.5">
          <button
            type="button"
            onClick={() => onToggleFormat('bold')}
            aria-pressed={activeFormat.bold}
            title="Negrita (Ctrl+B)"
            className={`rounded-md px-2 py-1.5 text-xs font-bold transition-colors ${
              activeFormat.bold
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#E3D8CA] hover:text-[#D4AF37]'
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFormat('italic')}
            aria-pressed={activeFormat.italic}
            title="Cursiva (pensamientos y flashbacks · Ctrl+I)"
            className={`rounded-md px-2 py-1.5 text-xs transition-colors ${
              activeFormat.italic
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#E3D8CA] hover:text-[#D4AF37]'
            }`}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFormat('underline')}
            aria-pressed={activeFormat.underline}
            title="Subrayado simple (Ctrl+U)"
            className={`rounded-md px-2 py-1.5 text-xs transition-colors ${
              activeFormat.underline
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#E3D8CA] hover:text-[#D4AF37]'
            }`}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFormat('strikethrough')}
            aria-pressed={activeFormat.strikethrough}
            title="Tachado"
            className={`rounded-md px-2 py-1.5 text-xs transition-colors ${
              activeFormat.strikethrough
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#E3D8CA] hover:text-[#D4AF37]'
            }`}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Botón 🖍️ Subrayar / Resaltador con paleta suave + quitar */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('highlight')}
            aria-expanded={openMenu === 'highlight'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              openMenu === 'highlight' || activeFormat.highlight
                ? 'border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0]'
                : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]/60'
            }`}
            title="Subrayar o resaltar texto con colores suaves"
          >
            <Highlighter className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>🖍️ Subrayar</span>
            <ChevronDown className="w-3 h-3 text-[#9C8D80]" />
          </button>

          {openMenu === 'highlight' && (
            <div className="absolute left-0 top-full mt-1.5 z-50 w-64 rounded-xl border border-[#D4AF37]/50 bg-[#140F11] p-3 shadow-2xl space-y-2.5">
              <p className="text-[11px] font-semibold text-[#D4AF37]">
                Paleta de resaltado suave
              </p>
              <div className="grid grid-cols-5 gap-2">
                {EDITOR_HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => {
                      onApplyHighlight(sw.id);
                      setOpenMenu(null);
                    }}
                    title={sw.label}
                    aria-label={`Subrayar en ${sw.label}`}
                    className={`h-8 w-full rounded-lg border transition-transform hover:scale-105 ${
                      activeFormat.highlight === sw.id
                        ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/60'
                        : 'border-white/40'
                    }`}
                    style={{ backgroundColor: sw.swatchHex }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-1 text-[10px] text-[#C9BFAF]">
                <span>Amarillo · Dorado · Rosa · Celeste · Menta</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onRemoveHighlight();
                  setOpenMenu(null);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] font-medium text-[#E3D8CA] hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Quitar subrayado</span>
              </button>
            </div>
          )}
        </div>

        {/* Color de letra */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('color')}
            aria-expanded={openMenu === 'color'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              openMenu === 'color'
                ? 'border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0]'
                : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]/60'
            }`}
            title="Color de letra"
          >
            <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Color</span>
            <ChevronDown className="w-3 h-3 text-[#9C8D80]" />
          </button>

          {openMenu === 'color' && (
            <div className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-[#D4AF37]/50 bg-[#140F11] p-3 shadow-2xl space-y-2">
              <p className="text-[11px] font-semibold text-[#D4AF37]">Color de letra</p>
              <div className="grid grid-cols-2 gap-1.5">
                {EDITOR_TEXT_COLOR_OPTIONS.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      onApplyTextColor(col.hex);
                      setOpenMenu(null);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-[#2B141A] bg-[#0B090A] px-2 py-1.5 text-[11px] text-[#E3D8CA] hover:border-[#D4AF37]"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/40 shrink-0"
                      style={{
                        background: col.hex
                          ? col.hex
                          : 'linear-gradient(135deg, #1A1A1A 50%, #F5EFE6 50%)',
                      }}
                    />
                    <span className="truncate">{col.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Alineación (Izquierda / Centrado / Justificado) */}
        <div
          role="group"
          aria-label="Alineación de párrafo"
          className="inline-flex items-center rounded-lg border border-[#3B161E] bg-[#0B090A] p-0.5"
        >
          <button
            type="button"
            onClick={() => onSetAlignment('left')}
            aria-pressed={activeFormat.align === 'left'}
            title="Alinear a la izquierda"
            className={`rounded-md px-2 py-1.5 transition-colors ${
              activeFormat.align === 'left'
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetAlignment('center')}
            aria-pressed={activeFormat.align === 'center'}
            title="Centrar (ideal para cartas, poemas o epígrafes)"
            className={`rounded-md px-2 py-1.5 transition-colors ${
              activeFormat.align === 'center'
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
            }`}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSetAlignment('justify')}
            aria-pressed={activeFormat.align === 'justify'}
            title="Justificar texto editorial"
            className={`rounded-md px-2 py-1.5 transition-colors ${
              activeFormat.align === 'justify'
                ? 'bg-[#5C1624] text-[#D4AF37]'
                : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
            }`}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tamaño de letra ajustable */}
        <div className="inline-flex items-center rounded-lg border border-[#3B161E] bg-[#0B090A] px-1.5 py-0.5 gap-1">
          <Type className="w-3 h-3 text-[#D4AF37] ml-0.5" />
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ fontSize: Math.max(14, prefs.fontSize - 1) })
            }
            title="Reducir tamaño de letra"
            aria-label="Reducir tamaño de letra"
            className="rounded p-1 text-[#C9BFAF] hover:text-[#D4AF37]"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="font-mono-tabular text-[11px] text-[#FAF3E0] min-w-[2.2rem] text-center">
            {prefs.fontSize}px
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({ fontSize: Math.min(26, prefs.fontSize + 1) })
            }
            title="Aumentar tamaño de letra"
            aria-label="Aumentar tamaño de letra"
            className="rounded p-1 text-[#C9BFAF] hover:text-[#D4AF37]"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* Extras aesthetic: Separadores dorados, Caja Cita, Caja Carta, Checklist */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('dividers')}
            aria-expanded={openMenu === 'dividers'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              openMenu === 'dividers'
                ? 'border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0]'
                : 'border-[#3B161E] bg-[#0B090A] text-[#D4AF37] hover:border-[#D4AF37]/60'
            }`}
            title="Insertar separadores ornamentales dorados"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Separador</span>
            <ChevronDown className="w-3 h-3 text-[#9C8D80]" />
          </button>

          {openMenu === 'dividers' && (
            <div className="absolute left-0 top-full mt-1.5 z-50 w-[min(92vw,440px)] max-h-[65vh] overflow-y-auto rounded-xl border border-[#D4AF37]/55 bg-[#140F11] p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-[11px] font-semibold text-[#D4AF37]">
                  Separadores ornamentales ({ORNAMENTAL_DIVIDERS.length})
                </p>
                <span className="text-[10px] text-[#9C8D80]">Dorado #D4AF37</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {ORNAMENTAL_DIVIDERS.map((div) => (
                  <button
                    key={div.symbol}
                    type="button"
                    onClick={() => {
                      onInsertDivider(div.symbol);
                      setOpenMenu(null);
                    }}
                    className="w-full flex flex-col items-center justify-center gap-0.5 rounded-lg border border-[#2B141A] bg-[#0B090A] px-2.5 py-2 text-center hover:border-[#D4AF37] hover:bg-[#1E0F14] transition-colors"
                  >
                    <span className="font-display text-sm text-[#D4AF37] font-semibold tracking-wider whitespace-nowrap">
                      {div.text}
                    </span>
                    <span className="text-[10px] text-[#C9BFAF] leading-tight">
                      {div.label}
                      {div.hint ? (
                        <span className="text-[#9C8D80]"> · {div.hint}</span>
                      ) : null}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onInsertBox('quote')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37]"
          title="Insertar caja de cita destacada"
        >
          <Quote className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Cita</span>
        </button>

        <button
          type="button"
          onClick={() => onInsertBox('letter')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37]"
          title="Insertar caja de carta o manuscrito"
        >
          <Mail className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Carta</span>
        </button>

        {showChecklistButton && onInsertChecklist && (
          <button
            type="button"
            onClick={onInsertChecklist}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/45 bg-[#5C1624]/60 px-2.5 py-1.5 text-xs font-medium text-[#FAF3E0] hover:bg-[#5C1624] hover:border-[#D4AF37]"
            title="Insertar lista de verificación para ir tachando escenas escritas"
          >
            <CheckSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Checklist</span>
          </button>
        )}
      </div>

      {/* Fila 2: 4 Tipografías literarias + 3 Fondos de hoja aesthetic + Renglones suaves */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#251116]">
        {/* 4 tipografías literarias */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#9C8D80] mr-0.5">Letra:</span>
          {EDITOR_FONT_OPTIONS.map((f) => {
            const active = prefs.font === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onUpdatePrefs({ font: f.id as EditorFontStyle })}
                title={f.label}
                className={`rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${f.className} ${
                  active
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37] font-semibold'
                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6]'
                }`}
              >
                {f.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Selector de fondo aesthetic + renglones suaves */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#9C8D80] mr-0.5">Papel:</span>
          {EDITOR_PAPER_OPTIONS.map((p) => {
            const active = prefs.paper === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onUpdatePrefs({ paper: p.id as EditorPaperStyle })}
                title={p.label}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0] font-semibold'
                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border shrink-0"
                  style={{
                    backgroundColor: p.previewBg,
                    borderColor: p.previewBorder,
                  }}
                />
                <span>{p.shortLabel}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onUpdatePrefs({ ruledLines: !prefs.ruledLines })}
            aria-pressed={prefs.ruledLines}
            title="Activar o desactivar hoja con renglones suaves"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              prefs.ruledLines
                ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] font-semibold'
                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
            }`}
          >
            <Rows3 className="w-3 h-3" />
            <span>Renglones</span>
          </button>
        </div>
      </div>
    </div>
  );
};
