import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  History,
  ShieldCheck,
  Sparkles,
  SpellCheck,
  Undo2,
  X,
} from 'lucide-react';
import type { SpellSuggestion, SpellSuggestionCategory } from '../utils/spanishSpellcheck';

interface SpellcheckPanelModalProps {
  chapterTitle: string;
  suggestions: SpellSuggestion[];
  protectedTermsCount: number;
  autoCorrectEnabled: boolean;
  canUndoLastCorrection: boolean;
  onToggleAutoCorrect: (next: boolean) => void;
  onApplyOne: (suggestion: SpellSuggestion) => void;
  onIgnoreOne: (suggestion: SpellSuggestion) => void;
  onApplyAll: () => void;
  onApplyAllTildesAndPunct: () => void;
  onApplyAllOrthography: () => void;
  onUndoLastCorrection: () => void;
  onOpenVersionHistory: () => void;
  onClose: () => void;
}

export const SpellcheckPanelModal: React.FC<SpellcheckPanelModalProps> = ({
  chapterTitle,
  suggestions,
  protectedTermsCount,
  autoCorrectEnabled,
  canUndoLastCorrection,
  onToggleAutoCorrect,
  onApplyOne,
  onIgnoreOne,
  onApplyAll,
  onApplyAllTildesAndPunct,
  onApplyAllOrthography,
  onUndoLastCorrection,
  onOpenVersionHistory,
  onClose,
}) => {
  const [filterCat, setFilterCat] = useState<'all' | SpellSuggestionCategory>('all');

  const counts = useMemo(() => {
    let tilde = 0;
    let puntuacion = 0;
    let ortografia = 0;
    for (const s of suggestions) {
      if (s.category === 'tilde') tilde += 1;
      else if (s.category === 'puntuacion') puntuacion += 1;
      else ortografia += 1;
    }
    return { total: suggestions.length, tilde, puntuacion, ortografia };
  }, [suggestions]);

  const tildesAndPunctCount = counts.tilde + counts.puntuacion;

  const visibleSuggestions = useMemo(() => {
    if (filterCat === 'all') return suggestions;
    return suggestions.filter((s) => s.category === filterCat);
  }, [filterCat, suggestions]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Corrector Ortográfico y de Puntuación Inteligente"
      className="fixed inset-0 z-[88] flex justify-end bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl h-full border-l border-[#5C1624] bg-[#0B090A] text-[#F5EFE6] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#3B161E] bg-[#140F11] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
              <SpellCheck className="w-4 h-4" />
              <span>Corrector Inteligente 100 % Interno</span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] truncate">
              {chapterTitle || 'Revisión del capítulo'}
            </h3>
            <p className="text-[11px] text-[#C9BFAF]">
              Respeta nombres propios, modismos y los {protectedTermsCount} términos de tu Glosario/Universo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6] shrink-0"
            aria-label="Cerrar corrector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de acciones masivas e interruptor seguro */}
        <div className="px-5 py-3.5 border-b border-[#251116] bg-[#120C0E] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={counts.total === 0}
                onClick={onApplyAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <CheckCheck className="w-4 h-4" />
                <span>
                  Aplicar todas
                  {counts.total > 0 ? ` (${counts.total})` : ''}
                </span>
              </button>

              {tildesAndPunctCount > 0 && counts.ortografia > 0 && (
                <button
                  type="button"
                  onClick={onApplyAllTildesAndPunct}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#1B1013] px-3 py-2 text-xs font-medium text-[#FAF3E0] hover:border-[#D4AF37] transition-colors"
                >
                  <span>Solo tildes y puntos ({tildesAndPunctCount})</span>
                </button>
              )}

              {counts.ortografia > 0 && (
                <button
                  type="button"
                  onClick={onApplyAllOrthography}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-2 text-xs font-medium text-[#FAF3E0] hover:bg-[#701B2D] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Ortografía evidente ({counts.ortografia})</span>
                </button>
              )}
            </div>

            {canUndoLastCorrection && (
              <button
                type="button"
                onClick={onUndoLastCorrection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] font-medium text-[#D4AF37] hover:border-[#D4AF37]/60"
                title="Restaurar el texto tal como estaba antes de corregir"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Deshacer</span>
              </button>
            )}
          </div>

          {/* Filtros + interruptor en vivo */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Todas (${counts.total})` },
                  { id: 'tilde', label: `Tildes (${counts.tilde})` },
                  { id: 'puntuacion', label: `Puntos y signos (${counts.puntuacion})` },
                  { id: 'ortografia', label: `Ortografía (${counts.ortografia})` },
                ] as const
              ).map((tab) => {
                const active = filterCat === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterCat(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#5C1624] text-[#FAF3E0] border border-[#D4AF37]/60'
                        : 'border border-[#2B141A] bg-[#0B090A] text-[#A89A8E] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-[#2B141A] bg-[#0B090A] px-3 py-2 cursor-pointer">
            <span className="text-[11px] text-[#E3D8CA]">
              Corregir tildes y puntos automáticamente al escribir
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={autoCorrectEnabled}
              onClick={() => onToggleAutoCorrect(!autoCorrectEnabled)}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                autoCorrectEnabled ? 'bg-[#D4AF37]' : 'bg-[#2B141A]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#0B090A] transition-transform ${
                  autoCorrectEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </label>
        </div>

        {/* Lista de sugerencias */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {visibleSuggestions.length === 0 ? (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-7 text-center space-y-2.5">
              <ShieldCheck className="w-8 h-8 text-[#D4AF37] mx-auto" />
              <p className="font-display text-2xl font-semibold text-[#F5EFE6]">
                {counts.total === 0
                  ? '¡Texto impecable!'
                  : 'No hay sugerencias en esta categoría'}
              </p>
              <p className="text-xs text-[#C9BFAF] max-w-sm mx-auto leading-relaxed">
                {counts.total === 0
                  ? 'No se detectaron tildes faltantes, errores de puntuación ni faltas de ortografía evidentes. Tus palabras válidas, modismos y nombres del glosario permanecen intactos.'
                  : 'Seleccioná «Todas» arriba para ver el resto de las correcciones sugeridas.'}
              </p>
            </div>
          ) : (
            visibleSuggestions.map((item) => {
              const displayOriginal =
                item.original === ' ' || /^\s+$/.test(item.original)
                  ? '␣ (espacio extra)'
                  : item.original;
              const displayReplacement =
                item.replacement === ' ' ? '␣ (espacio simple)' : item.replacement;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#3B161E] bg-[#140F11] p-3.5 space-y-2.5 hover:border-[#D4AF37]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                          item.category === 'tilde'
                            ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/40'
                            : item.category === 'puntuacion'
                              ? 'bg-[#5C1624] text-[#FAF3E0] border border-[#D4AF37]/30'
                              : 'bg-amber-950/60 text-amber-200 border border-amber-500/40'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      <span className="text-xs text-[#C9BFAF] truncate">{item.reason}</span>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-[#8C7E73] shrink-0">
                      Párrafo {item.paragraphIndex + 1}
                    </span>
                  </div>

                  {/* Vista previa en contexto */}
                  <div className="rounded-lg border border-[#251116] bg-[#0B090A] px-3 py-2 text-xs font-editorial leading-relaxed text-[#C9BFAF] break-words">
                    <span>{item.contextBefore}</span>
                    <span className="line-through text-red-300/90 bg-red-950/40 px-1 rounded mx-0.5">
                      {displayOriginal}
                    </span>
                    <span className="text-[#9C8D80] mx-1">→</span>
                    <span className="font-semibold text-[#D4AF37] bg-[#5C1624]/60 px-1.5 py-0.5 rounded mx-0.5">
                      {displayReplacement}
                    </span>
                    <span>{item.contextAfter}</span>
                  </div>

                  {/* Acciones individuales */}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onIgnoreOne(item)}
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6] transition-colors"
                    >
                      Ignorar
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyOne(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Aplicar esta</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#3B161E] bg-[#140F11] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9C8D80]">
          <span>Cada corrección respalda tu texto en el Historial de Versiones.</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVersionHistory();
            }}
            className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline font-medium"
          >
            <History className="w-3.5 h-3.5" />
            <span>Ver Historial de Versiones</span>
          </button>
        </div>
      </div>
    </div>
  );
};
