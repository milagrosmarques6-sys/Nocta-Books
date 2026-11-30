import React, { useMemo } from 'react';
import type { CharacterAttributes } from '../types';
import {
  getPhotorealisticBaseUrl,
  resolvePhotorealisticLayers,
} from '../utils/photorealisticPortrait';

interface CharacterCompositePortraitProps {
  attrs: CharacterAttributes;
  view: 'frontal' | 'perfil';
  framing?: 'medio_cuerpo' | 'cuerpo_entero';
  customQuery?: string;
  candidateIndex?: number;
  showVisualPanel?: boolean;
  className?: string;
}

export function buildCompositePortraitDataUrl(
  attrs: CharacterAttributes,
  _view: 'frontal' | 'perfil' = 'frontal',
  _framing: 'medio_cuerpo' | 'cuerpo_entero' = 'medio_cuerpo',
  customQuery = '',
  candidateIndex = 0,
): string {
  return getPhotorealisticBaseUrl(attrs, customQuery, candidateIndex);
}

export const CharacterCompositePortrait: React.FC<CharacterCompositePortraitProps> = ({
  attrs,
  view,
  framing = 'medio_cuerpo',
  customQuery = '',
  candidateIndex = 0,
  showVisualPanel = true,
  className = '',
}) => {
  const spec = useMemo(
    () => resolvePhotorealisticLayers(attrs, view, framing, customQuery, candidateIndex),
    [attrs, view, framing, customQuery, candidateIndex],
  );

  const cal = spec.base.cal;
  const leftEyePct = view === 'perfil' ? 100 - cal.leftEyeX : cal.leftEyeX;
  const rightEyePct = view === 'perfil' ? 100 - cal.rightEyeX : cal.rightEyeX;
  const neckXPct = view === 'perfil' ? 48 : 52;

  return (
    <div className={`w-full h-full flex flex-col justify-between bg-[#0B090A] ${className}`}>
      {/* Marco editorial dorado */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-2 bg-gradient-to-b from-[#170C10] via-[#0B090A] to-[#120A0D]">
        <div className="relative w-full h-full rounded-lg border border-[#D4AF37]/50 overflow-hidden bg-[#0B090A]">
          {/* Capa fotográfica base + capas de postproducción en tiempo real */}
          <div
            className="relative w-full h-full transition-transform duration-300"
            style={{
              transform: spec.viewTransform,
              transformOrigin: 'center 22%',
            }}
          >
            <img
              src={spec.base.url}
              alt={`Retrato editorial (${attrs.gender} · ${spec.buildLabel})`}
              className="w-full h-full object-cover object-top select-none"
              style={{ filter: spec.baseCssFilter }}
            />

            {/* 1. Tono de piel y subtono */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 46% 38% at 50% ${cal.eyeY + 4}%, ${spec.skinWashColor} 0%, transparent 82%)`,
                mixBlendMode: 'soft-light',
                opacity: spec.skinWashOpacity,
              }}
            />

            {/* 2. Cabello: superposición fotorrealista de mechones, volumen y brillo */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  spec.hairStyleKind === 'short'
                    ? `radial-gradient(ellipse 42% 24% at 50% ${cal.crownY + 3}%, ${spec.hairHex} 0%, transparent 78%)`
                    : spec.hairStyleKind === 'updo'
                      ? `radial-gradient(ellipse 48% 28% at 50% ${cal.crownY + 2}%, ${spec.hairHex} 0%, transparent 80%)`
                      : `radial-gradient(ellipse 52% 42% at 50% ${cal.crownY + 11}%, ${spec.hairHex} 0%, ${spec.hairHex}AA 46%, transparent 86%)`,
                mixBlendMode: 'soft-light',
                opacity: spec.hairTintOpacity,
              }}
            />
            {spec.hairStyleKind === 'wavy' || spec.hairStyleKind === 'curls' ? (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 34% ${cal.crownY + 14}%, ${spec.hairHex}66 0%, transparent 28%), radial-gradient(circle at 66% ${cal.crownY + 14}%, ${spec.hairHex}66 0%, transparent 28%)`,
                  mixBlendMode: 'color',
                  opacity: spec.hairTintOpacity * 0.75,
                }}
              />
            ) : null}

            {/* 3. Vestimenta y color exacto con textura satinada / terciopelo */}
            <div
              className="pointer-events-none absolute left-0 right-0 bottom-0"
              style={{
                top: `${cal.torsoTopY}%`,
                background: `radial-gradient(ellipse 68% 92% at 50% 48%, ${spec.garmentHex} 0%, ${spec.garmentHex}E6 58%, transparent 94%)`,
                mixBlendMode: 'color',
                opacity: spec.garmentTintStrength,
              }}
            />
            <div
              className="pointer-events-none absolute left-0 right-0 bottom-0"
              style={{
                top: `${cal.torsoTopY}%`,
                background:
                  spec.garmentTexture === 'velvet'
                    ? `radial-gradient(ellipse 62% 85% at 50% 45%, ${spec.garmentHex}CC 0%, rgba(11,9,10,0.45) 75%, transparent 96%)`
                    : `linear-gradient(135deg, ${spec.garmentHex}99 0%, rgba(255,255,255,0.12) 38%, ${spec.garmentHex}AA 76%, transparent 98%)`,
                mixBlendMode: 'multiply',
                opacity: spec.garmentTexture === 'velvet' ? 0.48 : 0.3,
              }}
            />

            {/* 4. Ojos, iris realista con reflejo y maquillaje oscuro */}
            {[leftEyePct, rightEyePct].map((eyeX, i) => (
              <React.Fragment key={i}>
                <span
                  className="pointer-events-none absolute rounded-full"
                  style={{
                    left: `${eyeX}%`,
                    top: `${cal.eyeY}%`,
                    width: '4.2%',
                    height: '2.8%',
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(circle, ${spec.eyeHex} 28%, transparent 78%)`,
                    mixBlendMode: 'color',
                    opacity: 0.75,
                  }}
                />
                <span
                  className="pointer-events-none absolute rounded-full bg-white"
                  style={{
                    left: `${eyeX - 0.5}%`,
                    top: `${cal.eyeY - 0.4}%`,
                    width: '3px',
                    height: '3px',
                    opacity: 0.65,
                    boxShadow: '0 0 3px rgba(255,255,255,0.8)',
                  }}
                />
              </React.Fragment>
            ))}

            {/* Maquillaje / sombra editorial en ojos u ojeras */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at ${leftEyePct}% ${cal.eyeY + 0.9}%, rgba(18,12,16,0.75) 0%, transparent 5.5%), radial-gradient(circle at ${rightEyePct}% ${cal.eyeY + 0.9}%, rgba(18,12,16,0.75) 0%, transparent 5.5%)`,
                mixBlendMode: 'multiply',
                opacity: spec.traits.darkCircles ? 0.58 : spec.eyeShadowOpacity,
              }}
            />

            {/* 5. Rasgos especiales fotorrealistas */}
            {spec.traits.freckles && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: `${(leftEyePct + rightEyePct) / 2}%`,
                  top: `${cal.eyeY + 4.5}%`,
                  width: '18%',
                  height: '6%',
                  transform: 'translate(-50%, -50%)',
                  backgroundImage:
                    'radial-gradient(circle, rgba(110,60,34,0.45) 1px, transparent 1.4px)',
                  backgroundSize: '6px 5px',
                  mixBlendMode: 'multiply',
                  opacity: 0.65,
                }}
              />
            )}

            {spec.traits.scar && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: `${rightEyePct}%`,
                  top: `${cal.eyeY + 1}%`,
                  width: '2px',
                  height: '9%',
                  transform: 'translate(-50%, -50%) rotate(-18deg)',
                  background:
                    'linear-gradient(180deg, transparent 0%, rgba(135,44,48,0.68) 45%, rgba(255,220,210,0.35) 55%, transparent 100%)',
                  filter: 'blur(0.4px)',
                }}
              />
            )}

            {spec.traits.neckTattoo && (
              <svg
                viewBox="0 0 60 32"
                className="pointer-events-none absolute"
                style={{
                  left: `${neckXPct}%`,
                  top: `${cal.neckY}%`,
                  width: '11%',
                  transform: 'translate(-50%, -50%)',
                  mixBlendMode: 'multiply',
                  opacity: 0.62,
                }}
              >
                <path
                  d="M6 16 Q18 6 30 16 T54 14 M16 24 Q30 16 44 24 M30 5 L30 28"
                  fill="none"
                  stroke="#182026"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {spec.traits.glasses && (
              <svg
                viewBox="0 0 120 40"
                className="pointer-events-none absolute"
                style={{
                  left: `${(leftEyePct + rightEyePct) / 2}%`,
                  top: `${cal.eyeY}%`,
                  width: '28%',
                  transform: 'translate(-50%, -50%)',
                  filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.65))',
                }}
              >
                <ellipse
                  cx="32"
                  cy="20"
                  rx="22"
                  ry="14"
                  fill="rgba(255,255,255,0.06)"
                  stroke="#D4AF37"
                  strokeWidth="1.6"
                />
                <ellipse
                  cx="88"
                  cy="20"
                  rx="22"
                  ry="14"
                  fill="rgba(255,255,255,0.06)"
                  stroke="#D4AF37"
                  strokeWidth="1.6"
                />
                <line x1="54" y1="19" x2="66" y2="19" stroke="#D4AF37" strokeWidth="1.6" />
              </svg>
            )}

            {spec.traits.beautyMark && (
              <span
                className="pointer-events-none absolute rounded-full bg-[#241612]/80"
                style={{
                  left: `${rightEyePct + 1.5}%`,
                  top: `${cal.eyeY + 3.2}%`,
                  width: '2.5px',
                  height: '2.5px',
                }}
              />
            )}

            {spec.traits.beard && !spec.base.beard && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: `${(leftEyePct + rightEyePct) / 2}%`,
                  top: `${cal.eyeY + 12}%`,
                  width: '19%',
                  height: '11%',
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(ellipse at 50% 60%, rgba(20,16,15,0.48) 10%, rgba(20,16,15,0.22) 58%, transparent 88%)',
                  mixBlendMode: 'multiply',
                }}
              />
            )}
          </div>

          {/* 6. Atmósfera e iluminación cinematográfica */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                spec.lightingMode === 'candlelight'
                  ? `radial-gradient(circle at 18% 22%, ${spec.lightingGlowHex}44 0%, transparent 56%), radial-gradient(circle at 50% 50%, transparent 48%, rgba(11,9,10,0.68) 100%)`
                  : spec.lightingMode === 'moonlight'
                    ? `radial-gradient(circle at 82% 18%, ${spec.lightingGlowHex}44 0%, transparent 56%), radial-gradient(circle at 50% 50%, transparent 48%, rgba(8,10,18,0.66) 100%)`
                    : spec.lightingMode === 'gothic'
                      ? 'radial-gradient(circle at 50% 35%, rgba(210,220,235,0.10) 0%, rgba(8,6,8,0.72) 100%)'
                      : spec.lightingMode === 'modern'
                        ? 'radial-gradient(circle at 50% 30%, rgba(255,250,244,0.08) 0%, rgba(11,9,10,0.42) 100%)'
                        : `radial-gradient(circle at 24% 78%, ${spec.lightingGlowHex}55 0%, transparent 60%), radial-gradient(circle at 50% 44%, transparent 45%, rgba(11,9,10,0.65) 100%)`,
              mixBlendMode: 'soft-light',
            }}
          />

          {/* Esquinas doradas editoriales */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l border-[#D4AF37]/80" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t border-r border-[#D4AF37]/80" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b border-l border-[#D4AF37]/80" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r border-[#D4AF37]/80" />
        </div>
      </div>

      {/* Panel visual de vestimenta, complexión y atmósfera en tiempo real */}
      {showVisualPanel && (
        <div className="border-t border-[#3B161E] bg-[#140F11] px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-3 h-3 rounded-sm border border-[#D4AF37]/60 shrink-0"
              style={{ backgroundColor: spec.garmentHex }}
            />
            <span className="text-[#9C8D80] shrink-0">Prenda:</span>
            <span className="text-[#F5EFE6] font-medium truncate">{spec.garmentLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[#9C8D80] shrink-0">Complexión:</span>
            <span className="text-[#D4AF37] font-medium truncate">{spec.buildLabel}</span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
              style={{ backgroundColor: spec.hairHex }}
            />
            <span className="text-[#C9BFAF] truncate">
              {attrs.hairStyle} · {spec.hairLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
              style={{ backgroundColor: spec.skinHex }}
              title="Tono de piel"
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
              style={{ backgroundColor: spec.eyeHex }}
              title="Color de ojos"
            />
            <span className="text-[#C9BFAF] truncate">
              {spec.eyeLabel} · {spec.atmosphereLabel}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
