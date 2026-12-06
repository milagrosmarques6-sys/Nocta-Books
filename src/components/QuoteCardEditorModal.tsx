import React, { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  MessageCircle,
  Palette,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type {
  QuoteCardAlign,
  QuoteCardDesignConfig,
  QuoteCardFontFamily,
  QuoteCardFormat,
  QuoteCardFrameStyle,
  QuoteCardVerticalPosition,
  SavedQuoteCard,
} from '../types';
import {
  AESTHETIC_QUOTE_BACKGROUNDS,
  bakeCoverImageForExport,
  compressImageFileToDataUrl,
  computeAutoFittedQuoteTypography,
  DEFAULT_QUOTE_CARD_DESIGN,
  GENRE_TEMPLATES,
  isLightHexColor,
  QUICK_PALETTE_COLORS,
  QUOTE_CARD_DIMENSIONS,
  QUOTE_CARD_FONT_STACKS,
  QUOTE_GRADIENT_PRESETS,
} from '../utils/quoteCardPresets';
import { QuoteCardCanvas } from './QuoteCardCanvas';

export interface QuoteCardDraftInput {
  id?: string;
  novelId?: string;
  chapterId?: string;
  quoteText: string;
  novelTitle: string;
  chapterTitle: string;
  authorName: string;
  design?: QuoteCardDesignConfig;
  createdAt?: string;
}

interface QuoteCardEditorModalProps {
  initialDraft: QuoteCardDraftInput;
  autoSaveToLibraryOnExport?: boolean;
  onClose: () => void;
  onSaveCard: (card: SavedQuoteCard) => void;
  onCardSharedOrSaved?: () => void;
}

interface EditorSnapshot {
  quoteText: string;
  design: QuoteCardDesignConfig;
}

const FORMAT_OPTIONS: QuoteCardFormat[] = ['1:1', '4:5', '9:16', '16:9'];
const PROMO_LABEL_PRESETS = [
  'ADELANTO DEL CAPÍTULO',
  'PRÓXIMAMENTE EN NOCTABOOKS',
] as const;
const FRAME_OPTIONS: Array<{ id: QuoteCardFrameStyle; label: string }> = [
  { id: 'editorial', label: 'Dorado Fino' },
  { id: 'doble', label: 'Marco Doble' },
  { id: 'esquinas', label: 'Esquinas' },
  { id: 'resplandor', label: 'Resplandor' },
  { id: 'ninguno', label: 'Sin marco' },
];

const TEXT_COLOR_SWATCHES = [
  { label: 'Crema', hex: '#F5EFE6' },
  { label: 'Blanco', hex: '#FFFFFF' },
  { label: 'Dorado', hex: '#D4AF37' },
  { label: 'Rosa pálido', hex: '#F4C2C2' },
  { label: 'Celeste', hex: '#89CFF0' },
  { label: 'Menta', hex: '#9FE2BF' },
  { label: 'Negro tinta', hex: '#14100E' },
  { label: 'Borgoña', hex: '#5C1624' },
];

export const QuoteCardEditorModal: React.FC<QuoteCardEditorModalProps> = ({
  initialDraft,
  autoSaveToLibraryOnExport = false,
  onClose,
  onSaveCard,
  onCardSharedOrSaved,
}) => {
  const countedMetricRef = useRef(false);
  const sessionCardIdRef = useRef(
    initialDraft.id || `qcard_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const createdAtRef = useRef(initialDraft.createdAt || new Date().toISOString());
  const notifyMetricOnce = () => {
    if (countedMetricRef.current) return;
    countedMetricRef.current = true;
    onCardSharedOrSaved?.();
  };
  const [quoteText, setQuoteText] = useState(initialDraft.quoteText);
  const [novelTitle, setNovelTitle] = useState(initialDraft.novelTitle);
  const [authorName, setAuthorName] = useState(initialDraft.authorName);
  const [design, setDesign] = useState<QuoteCardDesignConfig>(
    initialDraft.design
      ? { ...DEFAULT_QUOTE_CARD_DESIGN, ...initialDraft.design }
      : { ...DEFAULT_QUOTE_CARD_DESIGN },
  );
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<'texto' | 'aesthetic' | 'fondo' | 'plantillas' | 'imagen'>(
    autoSaveToLibraryOnExport ? 'plantillas' : 'aesthetic',
  );
  const [bakedExportBgUrl, setBakedExportBgUrl] = useState<string | null>(null);
  const [exportingKind, setExportingKind] = useState<'png' | 'jpg' | 'share' | 'whatsapp' | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const previewContainerRef = useRef<HTMLDivElement>(null);
  const previewCardMeasureRef = useRef<HTMLDivElement>(null);
  const exportStageRef = useRef<HTMLDivElement>(null);
  const lastExportSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const [previewScale, setPreviewScale] = useState(0.55);

  const dims = QUOTE_CARD_DIMENSIONS[design.format];
  const [measuredCardHeight, setMeasuredCardHeight] = useState(dims.height);
  const effectivePreviewHeight = Math.max(dims.height, measuredCardHeight);

  const rawFittedTypography = computeAutoFittedQuoteTypography({
    quoteText,
    format: design.format,
    requestedFontSize: design.fontSize,
    lineHeight: design.lineHeight,
    padding: design.padding,
    frameStyle: design.frameStyle,
    showPromoLabel: design.showPromoLabel,
    showChapter: Boolean(design.showChapter && initialDraft.chapterTitle),
  });
  const autoFitTypography = design.disableAutoFitFont
    ? {
        fontSize: Math.max(12, Math.min(34, Number.isFinite(design.fontSize) ? design.fontSize : 20)),
        lineHeight: design.lineHeight,
        wasAutoAdjusted: false,
      }
    : rawFittedTypography;

  // Measure real card height so preview and export never clip the footer on long multi-line quotes
  useEffect(() => {
    const el = previewCardMeasureRef.current;
    if (!el) {
      setMeasuredCardHeight(dims.height);
      return;
    }
    const measure = () => {
      const nextH = Math.max(dims.height, Math.ceil(el.scrollHeight || el.offsetHeight || dims.height));
      setMeasuredCardHeight((prev) => (prev === nextH ? prev : nextH));
    };
    measure();
    const raf = window.requestAnimationFrame(measure);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [dims.height, dims.width, quoteText, novelTitle, authorName, design]);

  // Dynamically scale live preview to fit available preview viewport cleanly
  useEffect(() => {
    const updateScale = () => {
      const isMobile = window.innerWidth < 1024;
      const containerW = previewContainerRef.current?.clientWidth ?? 340;
      const maxH = isMobile
        ? Math.min(200, Math.max(150, window.innerHeight * 0.25))
        : Math.min(440, window.innerHeight * 0.48);
      const horizontalReserve = isMobile ? 96 : 112;
      const maxW = Math.max(170, containerW - horizontalReserve);
      const scaleW = maxW / dims.width;
      const scaleH = maxH / effectivePreviewHeight;
      setPreviewScale(Math.min(1, Math.max(0.1, Math.min(scaleW, scaleH))));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [dims.width, effectivePreviewHeight]);

  const pushHistorySnapshot = () => {
    setHistory((prev) => [...prev.slice(-24), { quoteText, design: { ...design } }]);
  };

  const updateDesign = (patch: Partial<QuoteCardDesignConfig>, recordHistory = true) => {
    if (recordHistory) {
      pushHistorySnapshot();
    }
    setSavedConfirmed(false);
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const handleCycleBackground = (direction: -1 | 1) => {
    const total = AESTHETIC_QUOTE_BACKGROUNDS.length;
    if (total === 0) return;
    const currentIdx = AESTHETIC_QUOTE_BACKGROUNDS.findIndex(
      (bg) => bg.id === design.templateId || bg.imageUrl === design.customImageUrl,
    );
    const nextIdx =
      currentIdx === -1
        ? direction === 1
          ? 0
          : total - 1
        : (currentIdx + direction + total) % total;
    const nextBg = AESTHETIC_QUOTE_BACKGROUNDS[nextIdx];
    updateDesign(nextBg.patch);
    setFeedbackMsg(`Fondo: ${nextBg.name}`);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setQuoteText(last.quoteText);
    setDesign(last.design);
    setSavedConfirmed(false);
    setFeedbackMsg('Cambio deshecho.');
  };

  const handleResetDesign = () => {
    pushHistorySnapshot();
    setQuoteText(initialDraft.quoteText);
    setNovelTitle(initialDraft.novelTitle);
    setAuthorName(initialDraft.authorName);
    setDesign({
      ...DEFAULT_QUOTE_CARD_DESIGN,
      format: design.format,
      showPromoLabel: initialDraft.design?.showPromoLabel ?? false,
      promoLabelText: initialDraft.design?.promoLabelText ?? 'ADELANTO DEL CAPÍTULO',
    });
    setSavedConfirmed(false);
    setFeedbackMsg('Diseño restablecido al estilo editorial Noctabooks.');
  };

  const handleUploadDeviceImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedbackMsg(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900);
      updateDesign({
        backgroundType: 'image',
        customImageUrl: dataUrl,
        overlayOpacity: design.overlayOpacity < 0.15 ? 0.42 : design.overlayOpacity,
        textColor: '#F5EFE6',
        accentColor: '#D4AF37',
        frameColor: '#D4AF37',
      });
      setActiveTab('imagen');
      setFeedbackMsg('Imagen cargada. Ajustá posición, oscurecimiento y contraste.');
    } catch (err: unknown) {
      setFeedbackMsg(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      e.target.value = '';
    }
  };

  const renderFallbackQuoteCanvas = async (): Promise<HTMLCanvasElement> => {
    const scale = dims.exportScale || 2;
    const pad = Number.isFinite(design.padding) ? design.padding : 34;
    const innerPad = pad + 22;
    const maxTextW = dims.width - innerPad * 2;

    const fontStack = QUOTE_CARD_FONT_STACKS[design.fontFamily]?.stack ?? 'Lora, Georgia, serif';
    const fitted = design.disableAutoFitFont
      ? {
          fontSize: Math.max(12, Math.min(34, Number.isFinite(design.fontSize) ? design.fontSize : 20)),
          lineHeight: design.lineHeight ?? 1.65,
        }
      : computeAutoFittedQuoteTypography({
          quoteText,
          format: design.format,
          requestedFontSize: design.fontSize,
          lineHeight: design.lineHeight ?? 1.65,
          padding: pad,
          frameStyle: design.frameStyle,
          showPromoLabel: design.showPromoLabel,
          showChapter: Boolean(design.showChapter && initialDraft.chapterTitle),
        });
    const fontSize = fitted.fontSize;
    const lh = fontSize * fitted.lineHeight;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (mCtx) {
      mCtx.font = `italic ${fontSize}px ${fontStack}`;
    }

    const rawParagraphs = `«${(quoteText.trim() || initialDraft.quoteText).trim()}»`
      .replace(/\r\n?/g, '\n')
      .split('\n');
    const lines: string[] = [];
    for (const rawLine of rawParagraphs) {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine) {
        lines.push('');
        continue;
      }
      const words = trimmedLine.split(/[ \t]+/);
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        const measuredW = mCtx ? mCtx.measureText(test).width : test.length * fontSize * 0.54;
        if (measuredW > maxTextW && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
    }

    const topBound = innerPad + (design.showPromoLabel ? 52 : 36);
    const totalTextH = lines.length * lh;
    const footerBlockH = design.showChapter && initialDraft.chapterTitle ? 66 : 48;
    const cardHeight = Math.max(
      dims.height,
      Math.ceil(topBound + totalTextH + footerBlockH + Math.max(28, pad) + 28),
    );
    lastExportSizeRef.current = { w: dims.width, h: cardHeight };

    const canvas = document.createElement('canvas');
    canvas.width = dims.width * scale;
    canvas.height = cardHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.scale(scale, scale);

    // Background fill / gradient
    ctx.fillStyle = design.backgroundColor || '#140F11';
    ctx.fillRect(0, 0, dims.width, cardHeight);

    if (
      (design.backgroundType === 'gradient' || design.backgroundType === 'template') &&
      design.backgroundGradient
    ) {
      const hexMatches = design.backgroundGradient.match(/#[0-9a-fA-F]{3,8}/g);
      if (hexMatches && hexMatches.length >= 2) {
        const grad = ctx.createLinearGradient(0, 0, dims.width, cardHeight);
        grad.addColorStop(0, hexMatches[0]);
        grad.addColorStop(0.55, hexMatches[1]);
        grad.addColorStop(1, hexMatches[hexMatches.length - 1]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, dims.width, cardHeight);
      }
    } else if (design.backgroundType === 'image' && (bakedExportBgUrl || design.customImageUrl)) {
      try {
        const imgSrc = bakedExportBgUrl || design.customImageUrl || '';
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('bg load error'));
          el.src = imgSrc;
        });
        ctx.drawImage(img, 0, 0, dims.width, cardHeight);
      } catch {
        // Keep base background color if custom image fails to draw
      }
      if ((design.overlayOpacity ?? 0) > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${design.overlayOpacity ?? 0.45})`;
        ctx.fillRect(0, 0, dims.width, cardHeight);
      }
    }

    const bottomPad = Math.max(28, pad);
    if (design.frameStyle !== 'ninguno') {
      ctx.strokeStyle = design.frameColor || '#D4AF37';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad, pad, dims.width - pad * 2, cardHeight - pad - bottomPad);
    }

    ctx.fillStyle = design.accentColor || '#D4AF37';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NOCTABOOKS', innerPad, innerPad + 10);
    ctx.textAlign = 'right';
    ctx.fillText('☾', dims.width - innerPad, innerPad + 10);

    if (design.showPromoLabel) {
      const badgeLabel = (
        design.promoLabelText || 'ADELANTO DEL CAPÍTULO'
      ).toUpperCase();
      ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = design.accentColor || '#D4AF37';
      ctx.fillText(badgeLabel, dims.width / 2, innerPad + 28);
    }

    ctx.fillStyle = design.textColor || '#F5EFE6';
    ctx.font = `italic ${fontSize}px ${fontStack}`;
    const bottomBound = cardHeight - bottomPad - footerBlockH - 18;
    const startY =
      design.verticalPosition === 'top'
        ? topBound + fontSize
        : design.verticalPosition === 'bottom'
          ? Math.max(topBound + fontSize, bottomBound - totalTextH + fontSize)
          : Math.max(topBound + fontSize, (topBound + bottomBound - totalTextH) / 2 + fontSize);

    ctx.textAlign = design.textAlign || 'center';
    const anchorX =
      design.textAlign === 'left'
        ? innerPad
        : design.textAlign === 'right'
          ? dims.width - innerPad
          : dims.width / 2;

    lines.forEach((line, idx) => {
      const y = startY + idx * lh;
      if (y <= bottomBound + 4 && line) {
        ctx.fillText(line, anchorX, y);
      }
    });

    // Attribution footer with safe bottom clearance
    const footerY = cardHeight - bottomPad - (design.showChapter && initialDraft.chapterTitle ? 46 : 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = design.textColor || '#F5EFE6';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(novelTitle.trim() || initialDraft.novelTitle, innerPad, footerY);
    if (design.showChapter && initialDraft.chapterTitle) {
      ctx.fillStyle = design.accentColor || '#D4AF37';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(initialDraft.chapterTitle, innerPad, footerY + 16);
    }
    ctx.fillStyle = design.textColor || '#F5EFE6';
    ctx.font = '400 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Por ${authorName.trim() || initialDraft.authorName}`,
      innerPad,
      footerY + (design.showChapter && initialDraft.chapterTitle ? 32 : 17),
    );

    return canvas;
  };

  const renderExportCanvas = async (): Promise<HTMLCanvasElement | null> => {
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch {
      // ignore font wait errors
    }

    const stageElBefore = exportStageRef.current;
    const measuredExportH = stageElBefore
      ? Math.max(
          dims.height,
          Math.ceil(stageElBefore.scrollHeight || stageElBefore.offsetHeight || dims.height),
        )
      : dims.height;

    if (design.backgroundType === 'image' && design.customImageUrl) {
      const baked = await bakeCoverImageForExport(
        design.customImageUrl,
        dims.width,
        measuredExportH,
        design.imagePosX,
        design.imagePosY,
        design.imageContrast,
      );
      setBakedExportBgUrl(baked);
      await new Promise((r) => setTimeout(r, 90));
    } else {
      setBakedExportBgUrl(null);
      await new Promise((r) => setTimeout(r, 40));
    }

    const stageEl = exportStageRef.current;
    if (!stageEl) return renderFallbackQuoteCanvas();

    const exportW = dims.width;
    const exportH = Math.max(
      dims.height,
      Math.ceil(stageEl.scrollHeight || stageEl.offsetHeight || dims.height),
    );
    lastExportSizeRef.current = { w: exportW, h: exportH };

    try {
      const canvas = await html2canvas(stageEl, {
        scale: dims.exportScale,
        width: exportW,
        height: exportH,
        windowWidth: exportW,
        windowHeight: exportH,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: design.backgroundColor || '#0B090A',
        useCORS: true,
        logging: false,
        onclone: (clonedDoc) => {
          // Strip Tailwind v4 stylesheets using oklch/oklab color functions that html2canvas 1.4 cannot parse;
          // QuoteCardCanvas uses 100% inline styles so export remains pixel-identical.
          const styleEls = Array.from(clonedDoc.querySelectorAll('style, link[rel="stylesheet"]'));
          for (const el of styleEls) {
            if (el.tagName === 'STYLE') {
              const txt = el.textContent || '';
              if (txt.includes('oklch') || txt.includes('oklab') || txt.includes('color-mix')) {
                el.remove();
              }
            } else if (el.tagName === 'LINK') {
              const href = el.getAttribute('href') || '';
              if (!href.includes('fonts.googleapis.com')) {
                el.remove();
              }
            }
          }
        },
      });
      return canvas;
    } catch {
      return renderFallbackQuoteCanvas();
    } finally {
      setBakedExportBgUrl(null);
    }
  };

  const safeSlug = (str: string) =>
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32) || 'cita';

  const triggerCanvasDownload = (canvas: HTMLCanvasElement, ext: 'png' | 'jpg') => {
    const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(mime, ext === 'jpg' ? 0.94 : 1);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `noctabooks-${safeSlug(novelTitle || initialDraft.novelTitle)}-${design.format.replace(':', 'x')}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const buildShareCaption = () => {
    const promoPrefix =
      design.showPromoLabel && design.promoLabelText?.trim()
        ? `${design.promoLabelText.trim()} · `
        : '';
    return `${promoPrefix}“${(quoteText.trim() || initialDraft.quoteText).trim()}”\n— ${novelTitle.trim() || initialDraft.novelTitle} (${authorName.trim() || initialDraft.authorName}) · Noctabooks`;
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(buildShareCaption())}`;

  const saveCardSnapshot = (showMessage = true) => {
    const now = new Date().toISOString();
    const card: SavedQuoteCard = {
      id: sessionCardIdRef.current,
      novelId: initialDraft.novelId,
      chapterId: initialDraft.chapterId,
      quoteText: quoteText.trim() || initialDraft.quoteText,
      novelTitle: novelTitle.trim() || initialDraft.novelTitle,
      chapterTitle: initialDraft.chapterTitle,
      authorName: authorName.trim() || initialDraft.authorName,
      design: { ...design },
      createdAt: createdAtRef.current,
      updatedAt: now,
    };
    onSaveCard(card);
    notifyMetricOnce();
    setSavedConfirmed(true);
    if (showMessage) {
      setFeedbackMsg('Tarjeta guardada en «Mis Tarjetas» dentro de Mi Biblioteca.');
    }
  };

  const handleDownload = async (ext: 'png' | 'jpg') => {
    setExportingKind(ext);
    setFeedbackMsg(null);
    try {
      const canvas = await renderExportCanvas();
      if (!canvas) throw new Error('No se pudo preparar el lienzo de exportación.');
      triggerCanvasDownload(canvas, ext);
      if (autoSaveToLibraryOnExport) {
        saveCardSnapshot(false);
      } else {
        notifyMetricOnce();
      }
      const outW = (lastExportSizeRef.current.w || dims.width) * dims.exportScale;
      const outH = (lastExportSizeRef.current.h || dims.height) * dims.exportScale;
      setFeedbackMsg(
        `Foto descargada en ${ext.toUpperCase()} (${outW}×${outH}px)${autoSaveToLibraryOnExport ? ' y guardada en «Tarjetas» de Mi Biblioteca.' : '.'}`,
      );
    } catch {
      setFeedbackMsg('No se pudo generar la imagen. Intentá nuevamente.');
    } finally {
      setExportingKind(null);
    }
  };

  const handleNativeShare = async (mode: 'share' | 'whatsapp' = 'share') => {
    setExportingKind(mode);
    setFeedbackMsg(null);
    try {
      const canvas = await renderExportCanvas();
      if (!canvas) throw new Error('No se pudo preparar la imagen.');
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) throw new Error('No se pudo generar el archivo PNG.');
      const file = new File(
        [blob],
        `noctabooks-${safeSlug(novelTitle || initialDraft.novelTitle)}-${design.format.replace(':', 'x')}.png`,
        { type: 'image/png' },
      );

      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
        share?: (data: ShareData) => Promise<void>;
      };

      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: `${novelTitle.trim() || initialDraft.novelTitle} — ${authorName.trim() || initialDraft.authorName}`,
          text: buildShareCaption(),
        });
        if (autoSaveToLibraryOnExport) {
          saveCardSnapshot(false);
        } else {
          notifyMetricOnce();
        }
        setFeedbackMsg(
          autoSaveToLibraryOnExport
            ? 'Tarjeta lista para TikTok, Reels o WhatsApp y guardada en «Tarjetas» de Mi Biblioteca.'
            : 'Tarjeta lista y compartida desde tu dispositivo.',
        );
      } else {
        triggerCanvasDownload(canvas, 'png');
        if (autoSaveToLibraryOnExport) {
          saveCardSnapshot(false);
        } else {
          notifyMetricOnce();
        }
        setFeedbackMsg(
          mode === 'whatsapp'
            ? 'Tarjeta descargada en PNG. Subila a tu Estado de WhatsApp o Historia, o tocá "Abrir WhatsApp" para enviar la cita.'
            : 'Tarjeta descargada en PNG lista para subir a TikTok, Reels, Historias o WhatsApp.',
        );
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setFeedbackMsg(null);
      } else {
        try {
          const fallbackCanvas = await renderFallbackQuoteCanvas();
          triggerCanvasDownload(fallbackCanvas, 'png');
          if (autoSaveToLibraryOnExport) {
            saveCardSnapshot(false);
          } else {
            notifyMetricOnce();
          }
          setFeedbackMsg(
            'Tarjeta descargada en PNG para compartir en WhatsApp, TikTok, Reels u otras apps.',
          );
        } catch {
          setFeedbackMsg(
            'No se pudo abrir el menú de compartir. Usá Descargar Foto (PNG) o JPG.',
          );
        }
      }
    } finally {
      setExportingKind(null);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(buildShareCaption());
      notifyMetricOnce();
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
      setFeedbackMsg('Cita con atribución copiada al portapapeles.');
    } catch {
      setFeedbackMsg('No se pudo copiar automáticamente.');
    }
  };

  const handleSaveToLibrary = () => {
    saveCardSnapshot(true);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Editor Visual de Citas y Fragmentos"
    >
      <div className="w-full max-w-6xl rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] text-[#F5EFE6] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header Toolbar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#3B161E] bg-[#0B090A]">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold truncate">
              Editor Visual de Citas · 100 % en tu navegador
            </p>
            <h3 className="font-display text-xl sm:text-3xl font-semibold text-[#F5EFE6] truncate">
              Crear Tarjeta / Cita
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 sm:px-3 py-2 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37] disabled:opacity-40 min-h-[38px]"
            >
              <Undo2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Deshacer</span>
            </button>

            <button
              type="button"
              onClick={handleResetDesign}
              className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 sm:px-3 py-2 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37] min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="hidden sm:inline">Restablecer diseño</span>
              <span className="sm:hidden">Restablecer</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:text-[#F5EFE6] min-h-[38px] min-w-[38px] flex items-center justify-center"
              aria-label="Cerrar editor de citas"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden flex flex-col lg:grid lg:grid-cols-12">
          {/* Left: Sticky Live Preview (on mobile) & Format/Export Bar */}
          <div className="contents lg:col-span-6 lg:h-full lg:overflow-y-auto lg:border-r lg:border-[#3B161E] lg:bg-[#0B090A] lg:p-6 lg:flex lg:flex-col lg:justify-between lg:gap-4">
            {/* Sticky top preview container on mobile/tablet so design changes update live without scrolling up */}
            <div className="order-1 lg:order-none sticky top-0 z-20 bg-[#0B090A]/98 backdrop-blur-md border-b border-[#3B161E] px-3 py-2.5 flex flex-col gap-2 lg:static lg:bg-transparent lg:backdrop-blur-none lg:border-b-0 lg:p-0 lg:flex-1 lg:gap-4 shadow-[0_8px_24px_rgba(0,0,0,0.45)] lg:shadow-none">
              {/* Format Switcher */}
              <div className="shrink-0 space-y-1.5 lg:space-y-2">
                <div className="hidden lg:flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-[#C9BFAF]">
                    Formato de salida
                  </span>
                  <span className="text-[11px] font-medium text-[#D4AF37]">{dims.label}</span>
                </div>
                <div className="flex items-center gap-1 lg:gap-1.5 rounded-xl border border-[#3B161E] bg-[#140F11] p-1 lg:p-1.5 overflow-x-auto no-scrollbar">
                  {FORMAT_OPTIONS.map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => updateDesign({ format: fmt })}
                      className={`rounded-lg px-2.5 lg:px-3 py-1 lg:py-1.5 text-[10px] lg:text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 min-h-[30px] lg:min-h-[36px] ${
                        design.format === fmt
                          ? 'bg-[#5C1624] text-[#D4AF37] border border-[#D4AF37]/50'
                          : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {fmt === '9:16'
                        ? 'Historia (9:16)'
                        : fmt === '4:5'
                          ? 'Post (4:5)'
                          : QUOTE_CARD_DIMENSIONS[fmt].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scaled Live Preview Box with Quick < and > Background Arrows */}
              <div
                ref={previewContainerRef}
                className="relative min-h-[172px] sm:min-h-[205px] lg:flex-1 lg:min-h-[260px] flex items-center justify-center rounded-2xl border border-[#2B141A] bg-[#080607] px-11 py-2.5 lg:px-12 lg:py-3 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleCycleBackground(-1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 lg:w-9 lg:h-9 rounded-full border border-[#D4AF37]/55 bg-[#140F11]/90 text-[#F5EFE6] hover:border-[#D4AF37] hover:text-[#D4AF37] active:scale-95 transition-all flex items-center justify-center shadow-lg"
                  title="Fondo anterior"
                  aria-label="Cambiar al fondo anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div
                  style={{
                    width: `${Math.round(dims.width * previewScale)}px`,
                    height: `${Math.round(effectivePreviewHeight * previewScale)}px`,
                    position: 'relative',
                    borderRadius: '10px',
                    boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
                  }}
                >
                  <div
                    ref={previewCardMeasureRef}
                    style={{
                      width: `${dims.width}px`,
                      minHeight: `${dims.height}px`,
                      height: 'auto',
                      transform: `scale(${previewScale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <QuoteCardCanvas
                      quoteText={quoteText}
                      novelTitle={novelTitle}
                      chapterTitle={initialDraft.chapterTitle}
                      authorName={authorName}
                      design={design}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCycleBackground(1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 lg:w-9 lg:h-9 rounded-full border border-[#D4AF37]/55 bg-[#140F11]/90 text-[#F5EFE6] hover:border-[#D4AF37] hover:text-[#D4AF37] active:scale-95 transition-all flex items-center justify-center shadow-lg"
                  title="Siguiente fondo"
                  aria-label="Cambiar al siguiente fondo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Preserved Authorship Banner + Quick Font Size Bar + Export Actions */}
            <div className="order-3 lg:order-none p-4 pt-3 pb-5 border-t border-[#3B161E] bg-[#0B090A] lg:p-0 lg:border-t-0 lg:bg-transparent space-y-3">
              <div className="rounded-xl border border-[#3B161E] bg-[#140F11] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#C9BFAF]">
                  Letra en tarjeta:{' '}
                  <strong className="font-mono-tabular text-[#D4AF37]">
                    {autoFitTypography.fontSize}px
                  </strong>
                  {autoFitTypography.wasAutoAdjusted && (
                    <span className="ml-1 text-[10px] text-[#9C8D80]">(auto-acomodada)</span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateDesign({
                        fontSize: Math.max(12, autoFitTypography.fontSize - 1),
                        disableAutoFitFont: true,
                      })
                    }
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] font-semibold text-[#F5EFE6] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    title="Achicar texto"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateDesign({
                        fontSize: Math.min(32, autoFitTypography.fontSize + 1),
                        disableAutoFitFont: true,
                      })
                    }
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] font-semibold text-[#F5EFE6] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    title="Agrandar texto"
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fitted = computeAutoFittedQuoteTypography({
                        quoteText,
                        format: design.format,
                        requestedFontSize: 22,
                        lineHeight: 1.65,
                        padding: design.padding,
                        frameStyle: design.frameStyle,
                        showPromoLabel: design.showPromoLabel,
                        showChapter: Boolean(design.showChapter && initialDraft.chapterTitle),
                      });
                      updateDesign({
                        fontSize: fitted.fontSize,
                        lineHeight: fitted.lineHeight,
                        disableAutoFitFont: false,
                      });
                      setFeedbackMsg(`Texto acomodado automáticamente a ${fitted.fontSize}px.`);
                    }}
                    className="rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-1 text-[11px] font-semibold text-[#FAF3E0] hover:bg-[#701B2D]"
                    title="Ajustar tamaño de letra automáticamente para dejar aire al pie"
                  >
                    Auto-acomodar
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#3B161E] bg-[#140F11] px-3.5 py-2 text-[11px] text-[#C9BFAF] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Autoría preservada: <strong className="text-[#D4AF37]">{authorName || initialDraft.authorName}</strong> · {novelTitle || initialDraft.novelTitle}
                </span>
                <span className="text-[#9C8D80]">El texto original no se modifica</span>
              </div>

              {feedbackMsg && (
                <p className="text-xs text-[#D4AF37] text-center font-medium">{feedbackMsg}</p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={exportingKind !== null}
                  onClick={() => handleDownload('png')}
                  className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-3 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-50 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>{exportingKind === 'png' ? 'Exportando...' : 'Descargar Foto (PNG)'}</span>
                </button>

                <button
                  type="button"
                  disabled={exportingKind !== null}
                  onClick={() => handleDownload('jpg')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-50 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{exportingKind === 'jpg' ? 'Exportando...' : 'JPG'}</span>
                </button>

                <button
                  type="button"
                  disabled={exportingKind !== null}
                  onClick={() => handleNativeShare('share')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-[#140F11] px-3 py-2.5 text-xs font-semibold text-[#E3D8CA] hover:border-[#D4AF37] disabled:opacity-50 min-h-[40px]"
                  title="Compartir imagen en TikTok, Reels, Historias de Instagram, WhatsApp u otras apps"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{exportingKind === 'share' ? 'Preparando...' : 'Compartir Apps'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToLibrary}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors min-h-[40px] ${
                    savedConfirmed
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                      : 'border-[#D4AF37]/60 bg-[#0B090A] text-[#D4AF37] hover:bg-[#5C1624] hover:text-[#F5EFE6]'
                  }`}
                >
                  {savedConfirmed ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  )}
                  <span>{savedConfirmed ? 'Guardada' : 'Mis Tarjetas'}</span>
                </button>
              </div>

              {/* Accesos directos para Historias y Estados de WhatsApp */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={exportingKind !== null}
                  onClick={() => handleNativeShare('whatsapp')}
                  className="flex-1 min-w-[165px] flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/45 disabled:opacity-50 min-h-[40px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>
                    {exportingKind === 'whatsapp'
                      ? 'Preparando...'
                      : 'Estado WhatsApp / Historia'}
                  </span>
                </button>

                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37] hover:text-[#D4AF37] min-h-[40px]"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Abrir WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs font-medium text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37] min-h-[40px]"
                  title="Copiar cita con atribución de obra y autoría"
                >
                  {copiedCaption ? (
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                  )}
                  <span>{copiedCaption ? 'Copiada' : 'Copiar texto'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Visual Controls Panel */}
          <div className="order-2 lg:order-none shrink-0 lg:col-span-6 lg:h-full lg:overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">
            {/* Control Category Tabs (horizontal scroll safe, zero overlap) */}
            <div className="shrink-0 flex items-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#0B090A] p-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'aesthetic', label: 'Aesthetic', icon: Sparkles },
                { id: 'texto', label: 'Texto', icon: Type },
                { id: 'fondo', label: 'Colores', icon: Palette },
                { id: 'plantillas', label: 'Géneros', icon: Sparkles },
                { id: 'imagen', label: 'Imagen', icon: ImagePlus },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                      active
                        ? 'bg-[#5C1624] text-[#D4AF37] border border-[#D4AF37]/40'
                        : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Etiqueta promocional superior opcional (adelantos / lanzamientos) */}
            <div className="shrink-0 rounded-xl border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(design.showPromoLabel)}
                    onChange={(e) =>
                      updateDesign({
                        showPromoLabel: e.target.checked,
                        promoLabelText: design.promoLabelText || 'ADELANTO DEL CAPÍTULO',
                      })
                    }
                    className="h-3.5 w-3.5 accent-[#D4AF37]"
                  />
                  <span className="font-medium text-[#D4AF37]">
                    Etiqueta superior de adelanto
                  </span>
                </label>
                {design.showPromoLabel && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PROMO_LABEL_PRESETS.map((preset) => {
                      const active =
                        (design.promoLabelText || 'ADELANTO DEL CAPÍTULO') === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            updateDesign({ showPromoLabel: true, promoLabelText: preset })
                          }
                          className={`rounded-md border px-2 py-1 text-[10px] font-semibold tracking-wider transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                              : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* TAB 0: Fondos Aesthetic Ilustrados (100% internos y offline) */}
            {activeTab === 'aesthetic' && (
              <div className="space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#D4AF37]">
                      Fondos Aesthetic e Ilustraciones ({AESTHETIC_QUOTE_BACKGROUNDS.length})
                    </p>
                    <p className="text-[11px] text-[#C9BFAF]">
                      Galería interna lista para descargar y compartir en Historias, Estados de WhatsApp y redes.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AESTHETIC_QUOTE_BACKGROUNDS.map((bg) => {
                    const active =
                      design.backgroundType === 'image' &&
                      (design.templateId === bg.id || design.customImageUrl === bg.imageUrl);
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => {
                          updateDesign(bg.patch);
                          setFeedbackMsg(`Fondo aesthetic «${bg.name}» aplicado con alto contraste.`);
                        }}
                        className={`group rounded-xl border p-2 text-left transition-all flex items-center gap-3 ${
                          active
                            ? 'border-[#D4AF37] bg-[#5C1624]/55 ring-1 ring-[#D4AF37]'
                            : 'border-[#3B161E] bg-[#0B090A] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        <div className="relative w-16 h-20 rounded-lg overflow-hidden shrink-0 border border-[#D4AF37]/30 bg-[#140F11]">
                          <img
                            src={bg.imageUrl}
                            alt={bg.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-semibold text-[#F5EFE6] text-xs leading-snug">
                            {bg.name}
                          </p>
                          <p className="text-[11px] text-[#A89A8E] leading-relaxed">
                            {bg.subtitle}
                          </p>
                          {active && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF37]">
                              <Check className="w-3 h-3" />
                              Seleccionado
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {design.backgroundType === 'image' && design.customImageUrl && (
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
                      <span>Contraste y oscurecimiento sobre el fondo</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        {Math.round(design.overlayOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.15"
                      max="0.80"
                      step="0.05"
                      value={design.overlayOpacity}
                      onChange={(e) =>
                        updateDesign({ overlayOpacity: Number(e.target.value) }, false)
                      }
                      onMouseDown={pushHistorySnapshot}
                      onTouchStart={pushHistorySnapshot}
                      className="w-full accent-[#D4AF37]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 1: Texto y diseño */}
            {activeTab === 'texto' && (
              <div className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[#C9BFAF] font-medium">
                      Texto de la cita en tarjeta
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#C9BFAF] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={design.showChapter}
                        onChange={(e) => updateDesign({ showChapter: e.target.checked })}
                        className="accent-[#D4AF37]"
                      />
                      <span>Mostrar capítulo</span>
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    value={quoteText}
                    onChange={(e) => {
                      setSavedConfirmed(false);
                      setQuoteText(e.target.value);
                    }}
                    onFocus={() => pushHistorySnapshot()}
                    className="w-full rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 text-xs leading-relaxed text-[#F5EFE6] whitespace-pre-wrap focus:border-[#D4AF37] focus:outline-none"
                    placeholder="Fragmento seleccionado..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#C9BFAF] font-medium mb-1">
                      Título de la novela
                    </label>
                    <input
                      type="text"
                      value={novelTitle}
                      onChange={(e) => {
                        setSavedConfirmed(false);
                        setNovelTitle(e.target.value);
                      }}
                      className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#C9BFAF] font-medium mb-1">
                      Nombre de pluma / Autor/a
                    </label>
                    <input
                      type="text"
                      value={authorName}
                      onChange={(e) => {
                        setSavedConfirmed(false);
                        setAuthorName(e.target.value);
                      }}
                      className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Editorial Font */}
                <div>
                  <p className="text-[#C9BFAF] font-medium mb-1.5">Tipografía editorial</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {(Object.keys(QUOTE_CARD_FONT_STACKS) as QuoteCardFontFamily[]).map((fk) => (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => updateDesign({ fontFamily: fk })}
                        style={{ fontFamily: QUOTE_CARD_FONT_STACKS[fk].stack }}
                        className={`rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                          design.fontFamily === fk
                            ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6]'
                            : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        {QUOTE_CARD_FONT_STACKS[fk].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alignment + Vertical Position */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[#C9BFAF] font-medium mb-1.5">Alineación</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'left', label: 'Izq.', icon: AlignLeft },
                          { id: 'center', label: 'Centro', icon: AlignCenter },
                          { id: 'right', label: 'Der.', icon: AlignRight },
                        ] as Array<{ id: QuoteCardAlign; label: string; icon: typeof AlignLeft }>
                      ).map((al) => {
                        const Icon = al.icon;
                        return (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() => updateDesign({ textAlign: al.id })}
                            className={`flex items-center justify-center gap-1 rounded-lg border py-2 ${
                              design.textAlign === al.id
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{al.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[#C9BFAF] font-medium mb-1.5">Posición del texto</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'top', label: 'Arriba' },
                          { id: 'center', label: 'Centro' },
                          { id: 'bottom', label: 'Abajo' },
                        ] as Array<{ id: QuoteCardVerticalPosition; label: string }>
                      ).map((vp) => (
                        <button
                          key={vp.id}
                          type="button"
                          onClick={() => updateDesign({ verticalPosition: vp.id })}
                          className={`rounded-lg border py-2 ${
                            design.verticalPosition === vp.id
                              ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                              : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                          }`}
                        >
                          {vp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sliders: Font Size, Line Height, Letter Spacing, Margins */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                      <span>Tamaño de letra</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        {autoFitTypography.wasAutoAdjusted
                          ? `${autoFitTypography.fontSize}px (auto · máx ${design.fontSize}px)`
                          : `${design.fontSize}px`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="12"
                      max="32"
                      step="1"
                      value={design.fontSize}
                      onChange={(e) =>
                        updateDesign(
                          { fontSize: Number(e.target.value), disableAutoFitFont: true },
                          false,
                        )
                      }
                      onMouseDown={pushHistorySnapshot}
                      onTouchStart={pushHistorySnapshot}
                      className="w-full accent-[#D4AF37]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                      <span>Interlineado</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        {design.lineHeight.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1.2"
                      max="2.2"
                      step="0.05"
                      value={design.lineHeight}
                      onChange={(e) =>
                        updateDesign({ lineHeight: Number(e.target.value) }, false)
                      }
                      onMouseDown={pushHistorySnapshot}
                      onTouchStart={pushHistorySnapshot}
                      className="w-full accent-[#D4AF37]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                      <span>Espaciado entre letras</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        {design.letterSpacing.toFixed(2)}em
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-0.02"
                      max="0.12"
                      step="0.01"
                      value={design.letterSpacing}
                      onChange={(e) =>
                        updateDesign({ letterSpacing: Number(e.target.value) }, false)
                      }
                      onMouseDown={pushHistorySnapshot}
                      onTouchStart={pushHistorySnapshot}
                      className="w-full accent-[#D4AF37]"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                      <span>Márgenes</span>
                      <span className="font-mono-tabular text-[#D4AF37]">{design.padding}px</span>
                    </div>
                    <input
                      type="range"
                      min="16"
                      max="56"
                      step="2"
                      value={design.padding}
                      onChange={(e) =>
                        updateDesign({ padding: Number(e.target.value) }, false)
                      }
                      onMouseDown={pushHistorySnapshot}
                      onTouchStart={pushHistorySnapshot}
                      className="w-full accent-[#D4AF37]"
                    />
                  </label>
                </div>

                {/* Gold Frames & Text Color */}
                <div>
                  <p className="text-[#C9BFAF] font-medium mb-1.5">Bordes y marcos dorados</p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {FRAME_OPTIONS.map((fr) => (
                      <button
                        key={fr.id}
                        type="button"
                        onClick={() => updateDesign({ frameStyle: fr.id })}
                        className={`rounded-lg border px-2 py-2 text-[11px] transition-colors ${
                          design.frameStyle === fr.id
                            ? 'border-[#D4AF37] bg-[#5C1624] text-[#D4AF37]'
                            : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                        }`}
                      >
                        {fr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <p className="text-[#C9BFAF] font-medium mb-1.5">Color de letra</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {TEXT_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => updateDesign({ textColor: sw.hex })}
                          title={sw.label}
                          className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                            design.textColor.toLowerCase() === sw.hex.toLowerCase()
                              ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/40'
                              : 'border-[#3B161E]'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                      <label
                        title="Selector libre de color de letra"
                        className="flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2 py-1 text-[11px] text-[#C9BFAF] cursor-pointer"
                      >
                        <input
                          type="color"
                          value={design.textColor}
                          onChange={(e) => updateDesign({ textColor: e.target.value }, false)}
                          className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                        />
                        <span>Libre</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <p className="text-[#C9BFAF] font-medium mb-1.5">Color de marco y acentos</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {['#D4AF37', '#F4C2C2', '#89CFF0', '#9FE2BF', '#5C1624', '#FFFFFF'].map(
                        (hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() =>
                              updateDesign({ frameColor: hex, accentColor: hex })
                            }
                            className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                              design.frameColor.toLowerCase() === hex.toLowerCase()
                                ? 'border-white ring-2 ring-[#D4AF37]/50'
                                : 'border-[#3B161E]'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ),
                      )}
                      <label className="flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2 py-1 text-[11px] text-[#C9BFAF] cursor-pointer">
                        <input
                          type="color"
                          value={design.frameColor}
                          onChange={(e) =>
                            updateDesign(
                              { frameColor: e.target.value, accentColor: e.target.value },
                              false,
                            )
                          }
                          className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                        />
                        <span>Libre</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Paleta rápida & Degradados */}
            {activeTab === 'fondo' && (
              <div className="space-y-5 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[#C9BFAF] font-medium">Paleta rápida de fondos</p>
                    <label className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1 text-[11px] text-[#D4AF37] cursor-pointer">
                      <input
                        type="color"
                        value={design.backgroundColor}
                        onChange={(e) => {
                          const hex = e.target.value;
                          const light = isLightHexColor(hex);
                          updateDesign(
                            {
                              backgroundType: 'solid',
                              backgroundColor: hex,
                              textColor: light ? '#1B1411' : '#F5EFE6',
                              accentColor: light ? '#5C1624' : '#D4AF37',
                              frameColor: light ? '#5C1624' : '#D4AF37',
                            },
                            false,
                          );
                        }}
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                      <span>Color libre</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {QUICK_PALETTE_COLORS.map((col) => {
                      const active =
                        design.backgroundType === 'solid' &&
                        design.backgroundColor.toLowerCase() === col.hex.toLowerCase();
                      return (
                        <button
                          key={col.name}
                          type="button"
                          onClick={() =>
                            updateDesign({
                              backgroundType: 'solid',
                              backgroundColor: col.hex,
                              textColor: col.isLight ? '#1B1411' : '#F5EFE6',
                              accentColor: col.isLight ? '#5C1624' : '#D4AF37',
                              frameColor: col.isLight ? '#5C1624' : '#D4AF37',
                            })
                          }
                          className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                            active
                              ? 'border-[#D4AF37] bg-[#5C1624]/60'
                              : 'border-[#3B161E] bg-[#0B090A] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="truncate text-[11px] text-[#E3D8CA]">{col.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[#C9BFAF] font-medium mb-2">Degradados editoriales</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {QUOTE_GRADIENT_PRESETS.map((grad) => {
                      const active =
                        design.backgroundType === 'gradient' &&
                        design.backgroundGradient === grad.gradient;
                      return (
                        <button
                          key={grad.id}
                          type="button"
                          onClick={() =>
                            updateDesign({
                              backgroundType: 'gradient',
                              backgroundGradient: grad.gradient,
                              backgroundColor: grad.baseColor,
                              textColor: grad.textColor,
                              accentColor: grad.accentColor,
                              frameColor: grad.accentColor,
                            })
                          }
                          className={`rounded-xl border p-2 text-left transition-all ${
                            active
                              ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                              : 'border-[#3B161E] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <div
                            className="h-12 w-full rounded-lg mb-1.5 border border-white/10"
                            style={{ backgroundImage: grad.gradient }}
                          />
                          <p className="text-[11px] font-medium text-[#F5EFE6] truncate">
                            {grad.name}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: 10 Plantillas Temáticas por Género */}
            {activeTab === 'plantillas' && (
              <div className="space-y-3 text-xs">
                <p className="text-[#C9BFAF]">
                  Elegí una de las 10 plantillas temáticas por género literario para aplicar colores, marco y tipografía al instante:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {GENRE_TEMPLATES.map((tpl) => {
                    const active =
                      design.backgroundType === 'template' && design.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => updateDesign(tpl.patch)}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[#D4AF37] bg-[#5C1624]/45 ring-1 ring-[#D4AF37]/50'
                            : 'border-[#3B161E] bg-[#0B090A] hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <div
                          className="w-12 h-12 rounded-lg shrink-0 flex items-center justify-center border"
                          style={{
                            backgroundImage: tpl.patch.backgroundGradient,
                            backgroundColor: tpl.patch.backgroundColor,
                            borderColor: tpl.patch.frameColor,
                            color: tpl.patch.textColor,
                          }}
                        >
                          <span className="text-sm font-display font-semibold">Aa</span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#F5EFE6] text-xs">{tpl.genre}</p>
                          <p className="text-[11px] text-[#A89A8E] truncate">{tpl.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: Imagen propia desde el dispositivo */}
            {activeTab === 'imagen' && (
              <div className="space-y-4 text-xs">
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4AF37]/55 bg-[#0B090A] p-6 text-center cursor-pointer hover:bg-[#190D11] transition-colors">
                  <ImagePlus className="w-7 h-7 text-[#D4AF37] mb-2" />
                  <span className="text-sm font-medium text-[#F5EFE6]">
                    {design.customImageUrl
                      ? 'Cambiar imagen de fondo'
                      : 'Subir imagen propia desde tu dispositivo'}
                  </span>
                  <span className="text-[11px] text-[#A89A8E] mt-1">
                    JPG, PNG o WebP. Se procesa 100 % en tu navegador sin subir costos ni usar IA.
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadDeviceImage}
                    className="hidden"
                  />
                </label>

                {design.customImageUrl && (
                  <div className="space-y-3.5 rounded-xl border border-[#3B161E] bg-[#0B090A] p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#D4AF37]">
                        Ajustes de imagen de fondo
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDesign({
                            backgroundType: 'gradient',
                            customImageUrl: undefined,
                          })
                        }
                        className="flex items-center gap-1 text-[11px] text-red-300 hover:text-red-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quitar imagen</span>
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                        <span>Posición horizontal</span>
                        <span className="font-mono-tabular text-[#D4AF37]">
                          {design.imagePosX}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={design.imagePosX}
                        onChange={(e) =>
                          updateDesign(
                            {
                              backgroundType: 'image',
                              imagePosX: Number(e.target.value),
                            },
                            false,
                          )
                        }
                        onMouseDown={pushHistorySnapshot}
                        onTouchStart={pushHistorySnapshot}
                        className="w-full accent-[#D4AF37]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                        <span>Posición vertical</span>
                        <span className="font-mono-tabular text-[#D4AF37]">
                          {design.imagePosY}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={design.imagePosY}
                        onChange={(e) =>
                          updateDesign(
                            {
                              backgroundType: 'image',
                              imagePosY: Number(e.target.value),
                            },
                            false,
                          )
                        }
                        onMouseDown={pushHistorySnapshot}
                        onTouchStart={pushHistorySnapshot}
                        className="w-full accent-[#D4AF37]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                        <span>Oscurecimiento (legibilidad)</span>
                        <span className="font-mono-tabular text-[#D4AF37]">
                          {Math.round(design.overlayOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="0.9"
                        step="0.05"
                        value={design.overlayOpacity}
                        onChange={(e) =>
                          updateDesign(
                            {
                              backgroundType: 'image',
                              overlayOpacity: Number(e.target.value),
                            },
                            false,
                          )
                        }
                        onMouseDown={pushHistorySnapshot}
                        onTouchStart={pushHistorySnapshot}
                        className="w-full accent-[#D4AF37]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-[#C9BFAF]">
                        <span>Contraste</span>
                        <span className="font-mono-tabular text-[#D4AF37]">
                          {design.imageContrast}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="60"
                        max="160"
                        step="5"
                        value={design.imageContrast}
                        onChange={(e) =>
                          updateDesign(
                            {
                              backgroundType: 'image',
                              imageContrast: Number(e.target.value),
                            },
                            false,
                          )
                        }
                        onMouseDown={pushHistorySnapshot}
                        onTouchStart={pushHistorySnapshot}
                        className="w-full accent-[#D4AF37]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Offscreen 1:1 full-dimension export stage so html2canvas renders crisp images without viewport scale distortion */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          pointerEvents: 'none',
          opacity: 1,
        }}
      >
        <QuoteCardCanvas
          innerRef={exportStageRef}
          quoteText={quoteText}
          novelTitle={novelTitle}
          chapterTitle={initialDraft.chapterTitle}
          authorName={authorName}
          design={design}
          bakedExportBgUrl={bakedExportBgUrl}
        />
      </div>
    </div>
  );
};
