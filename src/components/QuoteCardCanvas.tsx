import React from 'react';
import type { QuoteCardDesignConfig } from '../types';
import {
  computeAutoFittedQuoteTypography,
  DEFAULT_QUOTE_CARD_DESIGN,
  hexToRgba,
  QUOTE_CARD_DIMENSIONS,
  QUOTE_CARD_FONT_STACKS,
} from '../utils/quoteCardPresets';

interface QuoteCardCanvasProps {
  quoteText: string;
  novelTitle: string;
  chapterTitle: string;
  authorName: string;
  design?: Partial<QuoteCardDesignConfig> | null;
  bakedExportBgUrl?: string | null;
  innerRef?: React.RefObject<HTMLDivElement | null>;
}

export const QuoteCardCanvas: React.FC<QuoteCardCanvasProps> = ({
  quoteText,
  novelTitle,
  chapterTitle,
  authorName,
  design: rawDesign,
  bakedExportBgUrl,
  innerRef,
}) => {
  const design: QuoteCardDesignConfig = {
    ...DEFAULT_QUOTE_CARD_DESIGN,
    ...(rawDesign && typeof rawDesign === 'object' ? rawDesign : {}),
  };
  const safeQuoteText = typeof quoteText === 'string' ? quoteText : '';
  const safeNovelTitle = typeof novelTitle === 'string' && novelTitle.trim() ? novelTitle : 'Obra sin título';
  const safeChapterTitle = typeof chapterTitle === 'string' ? chapterTitle : '';
  const safeAuthorName = typeof authorName === 'string' && authorName.trim() ? authorName : 'Autor/a Noctabooks';

  const dims = QUOTE_CARD_DIMENSIONS[design.format] ?? QUOTE_CARD_DIMENSIONS['1:1'];
  const fontStack = QUOTE_CARD_FONT_STACKS[design.fontFamily]?.stack ?? 'Lora, Georgia, serif';

  const verticalJustify =
    design.verticalPosition === 'top'
      ? 'flex-start'
      : design.verticalPosition === 'bottom'
        ? 'flex-end'
        : 'center';

  const isHorizontal = design.format === '16:9';
  const safePadding = Number.isFinite(design.padding) ? design.padding : 34;
  const padTop = isHorizontal ? Math.max(18, Math.round(safePadding * 0.72)) : safePadding;
  const padBottom = Math.max(28, isHorizontal ? Math.round(safePadding * 0.72) : safePadding);
  const padX = safePadding;

  const frameBorderColor = hexToRgba(design.frameColor || '#D4AF37', 0.65);
  const frameSoftColor = hexToRgba(design.frameColor || '#D4AF37', 0.28);

  const autoFit = computeAutoFittedQuoteTypography({
    quoteText: safeQuoteText,
    format: design.format,
    requestedFontSize: design.fontSize,
    lineHeight: design.lineHeight ?? 1.65,
    padding: safePadding,
    frameStyle: design.frameStyle,
    showPromoLabel: design.showPromoLabel,
    showChapter: Boolean(design.showChapter && safeChapterTitle),
  });
  const effectiveFontSize = design.disableAutoFitFont
    ? Math.max(12, Math.min(34, Number.isFinite(design.fontSize) ? design.fontSize : 20))
    : autoFit.fontSize;
  const effectiveLineHeight = design.disableAutoFitFont
    ? Number.isFinite(design.lineHeight)
      ? design.lineHeight
      : 1.65
    : autoFit.lineHeight;

  const rootBgStyle: React.CSSProperties = {
    width: `${dims.width}px`,
    minHeight: `${dims.height}px`,
    height: 'auto',
    position: 'relative',
    overflow: 'visible',
    boxSizing: 'border-box',
    backgroundColor: design.backgroundColor || '#140F11',
    backgroundImage:
      design.backgroundType === 'gradient' || design.backgroundType === 'template'
        ? design.backgroundGradient
        : undefined,
    color: design.textColor || '#F5EFE6',
    fontFamily: fontStack,
    display: 'flex',
    flexDirection: 'column',
  };

  const hasImageBg = design.backgroundType === 'image' && Boolean(design.customImageUrl);

  return (
    <div ref={innerRef} className="quote-card-isolated" style={rootBgStyle}>
      {/* Custom uploaded background image */}
      {design.backgroundType === 'image' && design.customImageUrl && (
        bakedExportBgUrl ? (
          <img
            src={bakedExportBgUrl}
            alt=""
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        ) : (
          <img
            src={design.customImageUrl}
            alt=""
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${design.imagePosX ?? 50}% ${design.imagePosY ?? 50}%`,
              filter: `contrast(${design.imageContrast ?? 100}%)`,
              display: 'block',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          />
        )
      )}

      {/* Darkening & soft center vignette overlay for crisp quote contrast */}
      {hasImageBg && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: `rgba(0, 0, 0, ${design.overlayOpacity ?? 0.42})`,
            backgroundImage:
              'radial-gradient(circle at 50% 48%, rgba(8, 5, 7, 0.42) 0%, rgba(8, 5, 7, 0.14) 65%, rgba(8, 5, 7, 0.36) 100%)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      )}

      {/* Outer padding frame container */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          flex: '1 0 auto',
          width: '100%',
          padding: `${padTop}px ${padX}px ${padBottom}px ${padX}px`,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Inner decorative border shell */}
        <div
          style={{
            position: 'relative',
            flex: '1 0 auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxSizing: 'border-box',
            borderRadius: design.frameStyle === 'ninguno' ? '0px' : '14px',
            border:
              design.frameStyle === 'editorial' || design.frameStyle === 'doble'
                ? `1.5px solid ${frameBorderColor}`
                : design.frameStyle === 'resplandor'
                  ? `2px solid ${frameBorderColor}`
                  : 'none',
            boxShadow:
              design.frameStyle === 'resplandor'
                ? `inset 0 0 28px ${hexToRgba(design.frameColor || '#D4AF37', 0.24)}`
                : undefined,
            padding:
              design.frameStyle === 'ninguno'
                ? '4px'
                : design.frameStyle === 'doble'
                  ? '6px'
                  : isHorizontal
                    ? '18px 24px 20px 24px'
                    : '22px 24px 22px 24px',
          }}
        >
          {/* Corner ornaments for 'esquinas' frame */}
          {design.frameStyle === 'esquinas' && (
            <>
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '26px',
                  height: '26px',
                  borderTop: `2.5px solid ${design.frameColor}`,
                  borderLeft: `2.5px solid ${design.frameColor}`,
                  pointerEvents: 'none',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  width: '26px',
                  height: '26px',
                  borderTop: `2.5px solid ${design.frameColor}`,
                  borderRight: `2.5px solid ${design.frameColor}`,
                  pointerEvents: 'none',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  width: '26px',
                  height: '26px',
                  borderBottom: `2.5px solid ${design.frameColor}`,
                  borderLeft: `2.5px solid ${design.frameColor}`,
                  pointerEvents: 'none',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: '26px',
                  height: '26px',
                  borderBottom: `2.5px solid ${design.frameColor}`,
                  borderRight: `2.5px solid ${design.frameColor}`,
                  pointerEvents: 'none',
                }}
              />
            </>
          )}

          {/* Nested inner container (carries inner border for 'doble' without overlapping text) */}
          <div
            style={{
              flex: '1 0 auto',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxSizing: 'border-box',
              border:
                design.frameStyle === 'doble'
                  ? `1px solid ${frameSoftColor}`
                  : undefined,
              borderRadius: design.frameStyle === 'doble' ? '10px' : undefined,
              padding:
                design.frameStyle === 'doble'
                  ? isHorizontal
                    ? '14px 18px 18px 18px'
                    : '18px 20px 20px 20px'
                  : '0px',
            }}
          >
            {/* Header Brand Line */}
            <div
              style={{
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                paddingBottom: '6px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <span
                  style={{
                    fontSize: '10px',
                    letterSpacing: '0.24em',
                    textTransform: 'uppercase',
                    color: design.accentColor || '#D4AF37',
                    fontWeight: 700,
                  }}
                >
                  NOCTABOOKS
                </span>
                <span
                  style={{
                    color: design.accentColor || '#D4AF37',
                    fontSize: '14px',
                    lineHeight: 1,
                  }}
                >
                  ☾
                </span>
              </div>

              {design.showPromoLabel && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: '9999px',
                      border: `1px solid ${hexToRgba(design.accentColor || '#D4AF37', 0.6)}`,
                      backgroundColor: hexToRgba(design.accentColor || '#D4AF37', 0.14),
                      color: design.accentColor || '#D4AF37',
                      fontSize: isHorizontal ? '9px' : '9.5px',
                      fontWeight: 700,
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      lineHeight: 1.25,
                      textAlign: 'center',
                    }}
                  >
                    {(design.promoLabelText || 'ADELANTO DEL CAPÍTULO').trim() ||
                      'ADELANTO DEL CAPÍTULO'}
                  </span>
                </div>
              )}
            </div>

            {/* Quote Text Body */}
            <div
              style={{
                flex: '1 0 auto',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: verticalJustify,
                padding: isHorizontal ? '10px 0' : '14px 0',
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontFamily: fontStack,
                  fontSize: `${effectiveFontSize}px`,
                  lineHeight: effectiveLineHeight,
                  letterSpacing: `${design.letterSpacing ?? 0}em`,
                  textAlign: design.textAlign || 'center',
                  color: design.textColor || '#F5EFE6',
                  fontStyle:
                    design.fontFamily === 'lora' ||
                    design.fontFamily === 'cormorant' ||
                    design.fontFamily === 'georgia'
                      ? 'italic'
                      : 'normal',
                  wordBreak: 'break-word',
                  overflowWrap: 'break-word',
                  whiteSpace: 'pre-wrap',
                  textShadow: hasImageBg ? '0 2px 14px rgba(0, 0, 0, 0.85)' : undefined,
                }}
              >
                «{safeQuoteText.trim() || 'Tu fragmento elegido aparecerá aquí'}»
              </p>
            </div>

            {/* Attribution Footer (Author & Novel always preserved) */}
            <div
              style={{
                flexShrink: 0,
                borderTop: `1px solid ${hexToRgba(design.accentColor || '#D4AF37', 0.34)}`,
                paddingTop: isHorizontal ? '12px' : '14px',
                paddingBottom: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                fontFamily: '"Plus Jakarta Sans", sans-serif',
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: isHorizontal ? '13px' : '14px',
                    fontWeight: 700,
                    color: design.textColor || '#F5EFE6',
                    lineHeight: '1.35',
                    overflowWrap: 'break-word',
                    wordBreak: 'break-word',
                    whiteSpace: 'normal',
                  }}
                >
                  {safeNovelTitle}
                </div>
                {design.showChapter && safeChapterTitle && (
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      color: design.accentColor || '#D4AF37',
                      marginTop: '3px',
                      lineHeight: '1.35',
                      overflowWrap: 'break-word',
                      wordBreak: 'break-word',
                      whiteSpace: 'normal',
                    }}
                  >
                    {safeChapterTitle}
                  </div>
                )}
                <div
                  style={{
                    fontSize: '11px',
                    color: design.textColor || '#F5EFE6',
                    opacity: 0.86,
                    marginTop: '3px',
                    lineHeight: '1.35',
                    overflowWrap: 'break-word',
                    wordBreak: 'break-word',
                    whiteSpace: 'normal',
                  }}
                >
                  Por {safeAuthorName}
                </div>
              </div>

              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '9999px',
                  border: `1px solid ${design.accentColor || '#D4AF37'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: design.accentColor || '#D4AF37',
                  fontSize: '13px',
                  flexShrink: 0,
                }}
              >
                ✦
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
