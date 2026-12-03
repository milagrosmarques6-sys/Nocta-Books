import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface FaceCropModalProps {
  characterName: string;
  imageFile: File;
  onClose: () => void;
  onConfirmCrop: (croppedDataUrl: string) => void;
}

const VIEWFINDER_SIZE = 224;
const OUTPUT_SIZE = 150;

export const FaceCropModal: React.FC<FaceCropModalProps> = ({
  characterName,
  imageFile,
  onClose,
  onConfirmCrop,
}) => {
  const [imageSrc, setImageSrc] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.15);
  const [offsetX, setOffsetX] = useState(0); // px relative to center in viewfinder space
  const [offsetY, setOffsetY] = useState(0);
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onerror = () => {
      if (!cancelled) {
        setErrorMsg('No se pudo leer la foto seleccionada. Probá con otra imagen JPG, PNG o WebP.');
        setLoading(false);
      }
    };
    reader.onload = () => {
      if (cancelled) return;
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        setErrorMsg('El archivo seleccionado está vacío.');
        setLoading(false);
        return;
      }
      const img = new Image();
      img.onerror = () => {
        if (!cancelled) {
          setErrorMsg('Formato de imagen no compatible en este navegador.');
          setLoading(false);
        }
      };
      img.onload = () => {
        if (cancelled) return;
        imgRef.current = img;
        setNaturalSize({
          w: Math.max(1, img.naturalWidth || img.width || 1),
          h: Math.max(1, img.naturalHeight || img.height || 1),
        });
        setImageSrc(rawUrl);
        // Si la foto es vertical (típica de retrato), centrar un poco hacia arriba para encuadrar mejor la cara
        const ratio = (img.naturalHeight || img.height) / Math.max(1, img.naturalWidth || img.width);
        setOffsetX(0);
        setOffsetY(ratio > 1.15 ? 18 : 0);
        setZoom(1.15);
        setLoading(false);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(imageFile);

    return () => {
      cancelled = true;
    };
  }, [imageFile]);

  const baseCoverScale = naturalSize
    ? Math.max(VIEWFINDER_SIZE / naturalSize.w, VIEWFINDER_SIZE / naturalSize.h)
    : 1;
  const renderedWidth = naturalSize ? naturalSize.w * baseCoverScale * zoom : VIEWFINDER_SIZE;
  const renderedHeight = naturalSize ? naturalSize.h * baseCoverScale * zoom : VIEWFINDER_SIZE;
  const maxOffsetX = Math.max(0, (renderedWidth - VIEWFINDER_SIZE) / 2);
  const maxOffsetY = Math.max(0, (renderedHeight - VIEWFINDER_SIZE) / 2);

  const clampOffset = (val: number, maxVal: number) =>
    Math.max(-maxVal, Math.min(maxVal, val));

  const safeOffsetX = clampOffset(offsetX, maxOffsetX);
  const safeOffsetY = clampOffset(offsetY, maxOffsetY);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: safeOffsetX,
      origOffsetY: safeOffsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffsetX(clampOffset(dragStateRef.current.origOffsetX + dx, maxOffsetX));
    setOffsetY(clampOffset(dragStateRef.current.origOffsetY + dy, maxOffsetY));
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !naturalSize) return;
    setSaving(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onConfirmCrop(imageSrc);
        return;
      }

      ctx.fillStyle = '#0B090A';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      const scaleFactor = OUTPUT_SIZE / VIEWFINDER_SIZE;
      const drawW = renderedWidth * scaleFactor;
      const drawH = renderedHeight * scaleFactor;
      const drawX = (OUTPUT_SIZE - drawW) / 2 + safeOffsetX * scaleFactor;
      const drawY = (OUTPUT_SIZE - drawH) / 2 + safeOffsetY * scaleFactor;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.75);
      onConfirmCrop(optimizedDataUrl);
    } catch {
      onConfirmCrop(imageSrc);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
              Encuadre de rostro para el árbol
            </p>
            <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] truncate">
              {characterName || 'Personaje'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#C9BFAF] hover:text-[#F5EFE6]"
            aria-label="Cerrar recorte de foto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="h-[240px] flex flex-col items-center justify-center gap-2 text-xs text-[#C9BFAF]">
            <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37]" />
            <span>Optimizando imagen de tu galería...</span>
          </div>
        ) : errorMsg ? (
          <div className="rounded-xl border border-red-500/40 bg-red-950/35 p-4 text-xs text-red-200">
            {errorMsg}
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-2.5">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ width: VIEWFINDER_SIZE, height: VIEWFINDER_SIZE }}
                className="relative rounded-full overflow-hidden border-2 border-[#D4AF37] bg-[#0B090A] shadow-[0_0_28px_rgba(212,175,55,0.22)] cursor-grab active:cursor-grabbing touch-none select-none"
                title="Arrastrá la foto para centrar el rostro"
              >
                <img
                  src={imageSrc}
                  alt={`Vista previa de ${characterName}`}
                  draggable={false}
                  style={{
                    width: `${renderedWidth}px`,
                    height: `${renderedHeight}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: `translate(${(VIEWFINDER_SIZE - renderedWidth) / 2 + safeOffsetX}px, ${(VIEWFINDER_SIZE - renderedHeight) / 2 + safeOffsetY}px)`,
                  }}
                  className="pointer-events-none select-none"
                />
                {/* Guía sutil circular para encuadrar la cara */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-[#D4AF37]/35"
                />
              </div>

              <p className="inline-flex items-center gap-1.5 text-[11px] text-[#C9BFAF]">
                <Move className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Arrastrá la foto con el dedo o mouse para centrar la cara</span>
              </p>
            </div>

            <div className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#D4AF37] font-medium">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Zoom del rostro</span>
                </span>
                <span className="font-mono-tabular text-[#C9BFAF]">
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <ZoomOut className="w-3.5 h-3.5 text-[#9C8D80] shrink-0" />
                <input
                  type="range"
                  min={1}
                  max={2.8}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  aria-label="Zoom del rostro"
                  className="w-full accent-[#D4AF37] cursor-pointer"
                />
                <ZoomIn className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[10px] text-[#9C8D80] mb-1">
                    Mover horizontal
                  </label>
                  <input
                    type="range"
                    min={-Math.max(1, Math.round(maxOffsetX))}
                    max={Math.max(1, Math.round(maxOffsetX))}
                    step={1}
                    value={Math.round(safeOffsetX)}
                    disabled={maxOffsetX < 1}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-[#D4AF37] disabled:opacity-35"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#9C8D80] mb-1">
                    Mover vertical
                  </label>
                  <input
                    type="range"
                    min={-Math.max(1, Math.round(maxOffsetY))}
                    max={Math.max(1, Math.round(maxOffsetY))}
                    step={1}
                    value={Math.round(safeOffsetY)}
                    disabled={maxOffsetY < 1}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-[#D4AF37] disabled:opacity-35"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setZoom(1.15);
              setOffsetX(0);
              setOffsetY(0);
            }}
            disabled={loading || Boolean(errorMsg)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#C9BFAF] hover:border-[#D4AF37]/40 hover:text-[#F5EFE6] disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Centrar</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-4 py-2 text-xs font-medium text-[#C9BFAF] hover:text-[#F5EFE6]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={loading || saving || Boolean(errorMsg)}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-45"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Guardando...' : 'Usar esta foto'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
