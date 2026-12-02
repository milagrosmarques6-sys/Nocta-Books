import React, { useEffect, useState } from 'react';
import { Check, ImagePlus, Loader2, SlidersHorizontal, Type, Upload, X } from 'lucide-react';
import {
  composeBookCoverDataUrl,
  readAndOptimizeImageFile,
} from '../utils/coverComposer';
import {
  getLocalCoverFallback,
  getUnsplashBookCoverUrl,
  resolveSafeCoverUrl,
} from '../utils/fallbackImages';

interface CoverEditorModalProps {
  initialTitle: string;
  initialAuthorName: string;
  initialCoverUrl?: string;
  category?: string;
  onClose: () => void;
  onSaveCover: (
    composedCoverDataUrl: string,
    meta: { title: string; authorName: string },
  ) => void;
}

export const CoverEditorModal: React.FC<CoverEditorModalProps> = ({
  initialTitle,
  initialAuthorName,
  initialCoverUrl,
  category = 'Dark Romance',
  onClose,
  onSaveCover,
}) => {
  const safeInitialBg = resolveSafeCoverUrl(
    initialCoverUrl,
    initialTitle || 'Noctabooks',
    initialAuthorName || 'Autor/a',
    category,
  );

  const [bgImageSrc, setBgImageSrc] = useState<string>(safeInitialBg);
  const [coverTitle, setCoverTitle] = useState<string>(initialTitle);
  const [penName, setPenName] = useState<string>(initialAuthorName);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [darkenOpacity, setDarkenOpacity] = useState<number>(0.42);
  const [showTextOverlay, setShowTextOverlay] = useState<boolean>(true);
  const [textPosition, setTextPosition] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [optimizing, setOptimizing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Elegí un archivo de imagen válido (JPG, PNG o WebP).');
      return;
    }
    setErrorMsg(null);
    setOptimizing(true);
    try {
      const optimized = await readAndOptimizeImageFile(file);
      setBgImageSrc(optimized);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo procesar la foto seleccionada.',
      );
    } finally {
      setOptimizing(false);
    }
  };

  const handleApplyCover = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const finalUrl = await composeBookCoverDataUrl({
        imageSrc: bgImageSrc,
        title: coverTitle.trim() || initialTitle || 'Obra sin título',
        authorName: penName.trim() || initialAuthorName || 'Autor/a Noctabooks',
        category,
        zoom,
        offsetX,
        offsetY,
        darkenOpacity,
        showTextOverlay,
        textPosition,
      });
      onSaveCover(finalUrl, {
        title: coverTitle.trim() || initialTitle,
        authorName: penName.trim() || initialAuthorName,
      });
      onClose();
    } catch {
      setErrorMsg('No se pudo generar la portada. Intentá nuevamente con otra foto.');
    } finally {
      setSaving(false);
    }
  };

  const presetBackgrounds = [
    {
      label: 'Terciopelo',
      url: '/src/assets/images/cover_cenizas_terciopelo_1795758691683.jpg',
    },
    {
      label: 'Obsidiana',
      url: '/src/assets/images/cover_corona_obsidiana_1795758692876.jpg',
    },
    {
      label: 'Catálogo',
      url: getUnsplashBookCoverUrl(coverTitle || 'Noctabooks', category),
    },
  ];

  const objectPositionValue = `${50 - offsetX * 0.65}% ${50 - offsetY * 0.65}%`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editar Portada y Subir Foto"
      className="fixed inset-0 z-[88] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] text-[#F5EFE6] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#3B161E] bg-[#190A0F]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-[#5C1624] shrink-0">
              <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                Estudio Editorial de Portadas
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold truncate">
                Editar Portada / Subir Foto
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de portada"
            className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 max-h-[82vh] overflow-y-auto">
          {/* Left: Live 2:3 Cover Preview */}
          <div className="md:col-span-5 flex flex-col items-center gap-3">
            <div className="w-full max-w-[260px] aspect-[2/3] rounded-xl overflow-hidden relative border border-[#D4AF37]/50 bg-[#0B090A] shadow-2xl select-none">
              <img
                src={bgImageSrc}
                alt="Vista previa de portada"
                crossOrigin={/^https?:\/\//i.test(bgImageSrc) ? 'anonymous' : undefined}
                onError={(e) => {
                  e.currentTarget.src = getLocalCoverFallback(category);
                }}
                className="w-full h-full object-cover transition-transform duration-150"
                style={{
                  transform: `scale(${zoom})`,
                  objectPosition: objectPositionValue,
                }}
              />
              {/* Subtle darkening filter */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ backgroundColor: `rgba(11, 9, 10, ${darkenOpacity})` }}
              />
              {/* Editorial readability gradient */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    textPosition === 'top'
                      ? 'linear-gradient(180deg, rgba(11,9,10,0.72) 0%, rgba(11,9,10,0.16) 45%, rgba(11,9,10,0.55) 100%)'
                      : textPosition === 'center'
                        ? 'linear-gradient(180deg, rgba(11,9,10,0.35) 0%, rgba(11,9,10,0.62) 50%, rgba(11,9,10,0.45) 100%)'
                        : 'linear-gradient(180deg, rgba(11,9,10,0.22) 0%, rgba(11,9,10,0.18) 50%, rgba(11,9,10,0.84) 100%)',
                }}
              />
              {/* Inner gold frame */}
              <div className="absolute inset-2.5 border border-[#D4AF37]/40 pointer-events-none rounded-sm" />

              {showTextOverlay && (
                <div
                  className={`absolute inset-x-4 px-2 text-center pointer-events-none flex flex-col items-center ${
                    textPosition === 'top'
                      ? 'top-6'
                      : textPosition === 'center'
                        ? 'top-1/2 -translate-y-1/2'
                        : 'bottom-6'
                  }`}
                >
                  <p className="font-display text-2xl leading-tight font-semibold text-[#FAF3E0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] line-clamp-4">
                    {coverTitle.trim() || 'Título de tu novela'}
                  </p>
                  <span className="w-12 h-px bg-[#D4AF37]/75 my-2" />
                  <p className="text-[10px] uppercase tracking-[0.18em] font-semibold text-[#E8CF7B] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] truncate max-w-full">
                    {penName.trim() || 'Nombre de pluma'}
                  </p>
                </div>
              )}
            </div>

            <p className="text-[11px] text-[#9C8D80] text-center">
              Vista previa exacta en proporción libro (2:3)
            </p>
          </div>

          {/* Right: Controls */}
          <div className="md:col-span-7 space-y-4">
            {/* Upload from gallery/computer */}
            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Imagen de fondo</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {presetBackgrounds.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setBgImageSrc(preset.url);
                        setZoom(1);
                        setOffsetX(0);
                        setOffsetY(0);
                      }}
                      className="rounded-md border border-[#3B161E] bg-[#140F11] px-2 py-1 text-[10px] text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#140F11] hover:bg-[#1E0F14] px-4 py-3 cursor-pointer transition-colors text-xs font-semibold text-[#FAF3E0]">
                {optimizing ? (
                  <Loader2 className="w-4 h-4 text-[#D4AF37] animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-[#D4AF37]" />
                )}
                <span>
                  {optimizing
                    ? 'Optimizando imagen para guardar sin demoras...'
                    : 'Subir foto desde galería o computadora'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  disabled={optimizing}
                />
              </label>
            </div>

            {/* Superimposed Title & Pen Name */}
            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5" />
                  <span>Título y Nombre de pluma</span>
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#C9BFAF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTextOverlay}
                    onChange={(e) => setShowTextOverlay(e.target.checked)}
                    className="accent-[#D4AF37]"
                  />
                  <span>Mostrar texto sobre la imagen</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#C9BFAF]">Título superpuesto</span>
                  <input
                    type="text"
                    value={coverTitle}
                    onChange={(e) => setCoverTitle(e.target.value)}
                    disabled={!showTextOverlay}
                    placeholder="Título de tu historia"
                    className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#C9BFAF]">Nombre de pluma</span>
                  <input
                    type="text"
                    value={penName}
                    onChange={(e) => setPenName(e.target.value)}
                    disabled={!showTextOverlay}
                    placeholder="Tu nombre de autor/a"
                    className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none disabled:opacity-50"
                  />
                </label>
              </div>

              {showTextOverlay && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] text-[#C9BFAF]">Ubicación del texto:</span>
                  {(
                    [
                      { id: 'top', label: 'Arriba' },
                      { id: 'center', label: 'Centro' },
                      { id: 'bottom', label: 'Abajo' },
                    ] as const
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setTextPosition(pos.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] border transition-colors ${
                        textPosition === pos.id
                          ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                          : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF]'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Framing & Darkening filter */}
            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-3">
              <span className="text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Encuadre y filtro de legibilidad</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <label className="space-y-1">
                  <div className="flex justify-between text-[#C9BFAF]">
                    <span>Zoom / Encuadre</span>
                    <span className="font-mono-tabular text-[#D4AF37]">{zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[#C9BFAF]">
                    <span>Oscurecimiento (contraste)</span>
                    <span className="font-mono-tabular text-[#D4AF37]">
                      {Math.round(darkenOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.03}
                    value={darkenOpacity}
                    onChange={(e) => setDarkenOpacity(Number(e.target.value))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[#C9BFAF]">
                    <span>Desplazamiento horizontal</span>
                    <span className="font-mono-tabular text-[#D4AF37]">{offsetX}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={2}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[#C9BFAF]">
                    <span>Desplazamiento vertical</span>
                    <span className="font-mono-tabular text-[#D4AF37]">{offsetY}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={2}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-[#D4AF37]"
                  />
                </label>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3.5 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={saving || optimizing}
                onClick={handleApplyCover}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{saving ? 'Guardando portada...' : 'Guardar portada'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
