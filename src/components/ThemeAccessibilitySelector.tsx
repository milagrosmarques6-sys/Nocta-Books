import React from 'react';
import { Check, Eye } from 'lucide-react';
import {
  APP_THEME_OPTIONS,
  type AppThemeId,
} from '../utils/appTheme';

interface ThemeAccessibilitySelectorProps {
  value: AppThemeId;
  onChange: (theme: AppThemeId) => void;
  variant?: 'cards' | 'compact';
  title?: string;
  subtitle?: string;
  compactGridClassName?: string;
}

export const ThemeAccessibilitySelector: React.FC<ThemeAccessibilitySelectorProps> = ({
  value,
  onChange,
  variant = 'cards',
  title = 'Tonalidad y accesibilidad visual',
  subtitle = 'Elegí la paleta más cómoda para tu vista. Se guarda automáticamente para toda la plataforma.',
  compactGridClassName = 'grid-cols-2 sm:grid-cols-4',
}) => {
  if (variant === 'compact') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>{title}</span>
          </span>
          <span className="text-[11px] text-[#9C8D80]">Se aplica a toda la app</span>
        </div>
        <div className={`grid ${compactGridClassName} gap-2`}>
          {APP_THEME_OPTIONS.map((opt) => {
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange(opt.id)}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2 text-left transition-colors min-h-[42px] flex items-center gap-2 ${
                  active
                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                    : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]/60'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${opt.previewBg} 55%, ${opt.previewAccent} 55%)`,
                  }}
                />
                <span className="text-[11px] font-medium truncate flex-1">{opt.shortLabel}</span>
                {active && <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5">
            <Eye className="w-4 h-4" />
            <span>{title}</span>
          </p>
          <p className="text-xs text-[#C9BFAF] mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {APP_THEME_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              className={`rounded-xl border p-3 text-left transition-all flex items-start gap-3 min-h-[68px] ${
                active
                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] ring-1 ring-[#D4AF37]/50'
                  : 'border-[#3B161E] bg-[#0B090A] text-[#E3D8CA] hover:border-[#D4AF37]/50'
              }`}
            >
              <div
                className="w-10 h-10 rounded-lg border border-black/20 shrink-0 flex flex-col justify-between p-1.5 shadow-inner"
                style={{ backgroundColor: opt.previewBg }}
              >
                <span
                  className="block h-1.5 w-6 rounded-full"
                  style={{ backgroundColor: opt.previewAccent }}
                />
                <span
                  className="block h-2.5 w-full rounded"
                  style={{ backgroundColor: opt.previewSurface }}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{opt.name}</span>
                  {active && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                </div>
                <p
                  className={`text-[11px] mt-0.5 leading-relaxed ${
                    active ? 'text-[#F5EFE6]/85' : 'text-[#9C8D80]'
                  }`}
                >
                  {opt.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
