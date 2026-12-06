import type {
  QuoteCardDesignConfig,
  QuoteCardFontFamily,
  QuoteCardFormat,
} from '../types';
import candleBookBg from '../assets/images/quote_bg_candle_book_1795913182033.jpg';
import nightLibraryBg from '../assets/images/quote_bg_night_library_1795913182953.jpg';
import moonlitForestBg from '../assets/images/quote_bg_moonlit_forest_1795913183312.jpg';
import burgundyVelvetBg from '../assets/images/quote_bg_burgundy_velvet_1795913183995.jpg';
import rainyWindowBg from '../assets/images/quote_bg_rainy_window_1795914075639.jpg';
import starryGoldBg from '../assets/images/quote_bg_starry_gold_1795914076474.jpg';

export interface AestheticQuoteBackground {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  patch: Partial<QuoteCardDesignConfig>;
}

export const AESTHETIC_QUOTE_BACKGROUNDS: AestheticQuoteBackground[] = [
  {
    id: 'aesthetic_candle_book',
    name: 'Libro Antiguo y Vela',
    subtitle: 'Luz cálida de velas y páginas clásicas',
    imageUrl: candleBookBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_candle_book',
      customImageUrl: candleBookBg,
      backgroundColor: '#160E09',
      textColor: '#FAF3E0',
      accentColor: '#E5C158',
      frameColor: '#D4AF37',
      frameStyle: 'editorial',
      fontFamily: 'lora',
      imagePosX: 50,
      imagePosY: 50,
      overlayOpacity: 0.48,
      imageContrast: 105,
    },
  },
  {
    id: 'aesthetic_night_library',
    name: 'Biblioteca Nocturna',
    subtitle: 'Silueta leyendo bajo lámpara cálida',
    imageUrl: nightLibraryBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_night_library',
      customImageUrl: nightLibraryBg,
      backgroundColor: '#170D10',
      textColor: '#FAF3E0',
      accentColor: '#D4AF37',
      frameColor: '#D4AF37',
      frameStyle: 'doble',
      fontFamily: 'cormorant',
      imagePosX: 50,
      imagePosY: 45,
      overlayOpacity: 0.46,
      imageContrast: 105,
    },
  },
  {
    id: 'aesthetic_moonlit_forest',
    name: 'Bosque bajo la Luna',
    subtitle: 'Noche estrellada con lector/a ilustrado/a',
    imageUrl: moonlitForestBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_moonlit_forest',
      customImageUrl: moonlitForestBg,
      backgroundColor: '#0E1722',
      textColor: '#F4F8FC',
      accentColor: '#C5DCF2',
      frameColor: '#A9C8E6',
      frameStyle: 'esquinas',
      fontFamily: 'lora',
      imagePosX: 50,
      imagePosY: 48,
      overlayOpacity: 0.46,
      imageContrast: 105,
    },
  },
  {
    id: 'aesthetic_burgundy_velvet',
    name: 'Terciopelo y Filigrana',
    subtitle: 'Cortinas borgoña, oro y lectura íntima',
    imageUrl: burgundyVelvetBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_burgundy_velvet',
      customImageUrl: burgundyVelvetBg,
      backgroundColor: '#2A0912',
      textColor: '#FAF3E0',
      accentColor: '#E8C55A',
      frameColor: '#D4AF37',
      frameStyle: 'ninguno',
      fontFamily: 'cormorant',
      imagePosX: 50,
      imagePosY: 50,
      overlayOpacity: 0.34,
      imageContrast: 105,
    },
  },
  {
    id: 'aesthetic_rainy_window',
    name: 'Ventana, Lluvia y Té',
    subtitle: 'Lluvia nocturna, libro abierto y taza cálida',
    imageUrl: rainyWindowBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_rainy_window',
      customImageUrl: rainyWindowBg,
      backgroundColor: '#121820',
      textColor: '#FAF3E0',
      accentColor: '#E5C158',
      frameColor: '#D4AF37',
      frameStyle: 'editorial',
      fontFamily: 'lora',
      imagePosX: 50,
      imagePosY: 55,
      overlayOpacity: 0.48,
      imageContrast: 106,
    },
  },
  {
    id: 'aesthetic_starry_gold',
    name: 'Cielo Estrellado Dorado',
    subtitle: 'Noche astronómica con filigrana y luna en oro',
    imageUrl: starryGoldBg,
    patch: {
      backgroundType: 'image',
      templateId: 'aesthetic_starry_gold',
      customImageUrl: starryGoldBg,
      backgroundColor: '#0B101D',
      textColor: '#FAF3E0',
      accentColor: '#E5C158',
      frameColor: '#D4AF37',
      frameStyle: 'ninguno',
      fontFamily: 'cormorant',
      imagePosX: 50,
      imagePosY: 50,
      overlayOpacity: 0.28,
      imageContrast: 105,
    },
  },
];

export const QUOTE_CARD_DIMENSIONS: Record<
  QuoteCardFormat,
  {
    label: string;
    shortLabel: string;
    width: number;
    height: number;
    exportScale: number;
    aspectClass: string;
  }
> = {
  '1:1': {
    label: 'Cuadrado (1:1)',
    shortLabel: '1:1',
    width: 540,
    height: 540,
    exportScale: 2,
    aspectClass: 'aspect-square',
  },
  '4:5': {
    label: 'Vertical (4:5)',
    shortLabel: '4:5',
    width: 540,
    height: 675,
    exportScale: 2,
    aspectClass: 'aspect-[4/5]',
  },
  '9:16': {
    label: 'Historia (9:16)',
    shortLabel: '9:16',
    width: 360,
    height: 640,
    exportScale: 3,
    aspectClass: 'aspect-[9/16]',
  },
  '16:9': {
    label: 'Horizontal (16:9)',
    shortLabel: '16:9',
    width: 640,
    height: 360,
    exportScale: 3,
    aspectClass: 'aspect-video',
  },
};

export interface AutoFittedQuoteTypography {
  fontSize: number;
  lineHeight: number;
  wasAutoAdjusted: boolean;
}

export function computeAutoFittedQuoteTypography(params: {
  quoteText: string;
  format: QuoteCardFormat;
  requestedFontSize: number;
  lineHeight: number;
  padding: number;
  frameStyle: QuoteCardDesignConfig['frameStyle'];
  showPromoLabel?: boolean;
  showChapter?: boolean;
}): AutoFittedQuoteTypography {
  const dims = QUOTE_CARD_DIMENSIONS[params.format] ?? QUOTE_CARD_DIMENSIONS['1:1'];
  const isHorizontal = params.format === '16:9';
  const safePad = Number.isFinite(params.padding) ? params.padding : 34;
  const padTop = isHorizontal ? Math.max(18, Math.round(safePad * 0.72)) : safePad;
  const padBottom = Math.max(28, isHorizontal ? Math.round(safePad * 0.72) : safePad);

  const shellPadY =
    params.frameStyle === 'ninguno'
      ? 4
      : params.frameStyle === 'doble'
        ? (isHorizontal ? 20 : 24)
        : isHorizontal
          ? 18
          : 22;
  const shellPadX =
    params.frameStyle === 'ninguno'
      ? 4
      : params.frameStyle === 'doble'
        ? (isHorizontal ? 24 : 26)
        : 24;

  const textWidth = Math.max(160, dims.width - safePad * 2 - shellPadX * 2 - 8);
  const headerReserve = 30 + (params.showPromoLabel ? 36 : 0);
  const quotePaddingY = isHorizontal ? 20 : 28;
  const footerReserve = params.showChapter ? 82 : 62;
  const breathingMargin = 18;
  const maxQuoteHeight = Math.max(
    90,
    dims.height - padTop - padBottom - shellPadY * 2 - headerReserve - quotePaddingY - footerReserve - breathingMargin,
  );

  const rawRequestedFs = Number.isFinite(params.requestedFontSize) ? params.requestedFontSize : 20;
  const requestedFs = Math.max(12, Math.min(34, Math.round(rawRequestedFs)));
  const requestedLh = Number.isFinite(params.lineHeight) ? params.lineHeight : 1.65;

  const trimmed = (params.quoteText || '').trim();
  if (!trimmed) {
    return {
      fontSize: requestedFs,
      lineHeight: requestedLh,
      wasAutoAdjusted: false,
    };
  }

  const lines = `«${trimmed}»`.replace(/\r\n?/g, '\n').split('\n');

  for (let fs = requestedFs; fs >= 12; fs--) {
    const charsPerLine = Math.max(12, Math.floor(textWidth / (fs * 0.54)));
    let visualLines = 0;
    for (const line of lines) {
      const len = line.trim().length;
      if (len === 0) {
        visualLines += 0.85;
      } else {
        visualLines += Math.max(1, Math.ceil(len / charsPerLine));
      }
    }
    const effectiveLh =
      visualLines > 8 ? Math.max(1.36, Math.min(requestedLh, 1.54)) : requestedLh;
    const estHeight = visualLines * fs * effectiveLh;
    if (estHeight <= maxQuoteHeight || fs === 12) {
      return {
        fontSize: fs,
        lineHeight: effectiveLh,
        wasAutoAdjusted: fs < requestedFs,
      };
    }
  }

  return {
    fontSize: 12,
    lineHeight: Math.max(1.36, Math.min(requestedLh, 1.54)),
    wasAutoAdjusted: requestedFs > 12,
  };
}

export const QUOTE_CARD_FONT_STACKS: Record<
  QuoteCardFontFamily,
  { label: string; stack: string }
> = {
  lora: { label: 'Lora Editorial', stack: 'Lora, Georgia, serif' },
  cormorant: {
    label: 'Cormorant Gala',
    stack: '"Cormorant Garamond", Georgia, serif',
  },
  georgia: { label: 'Clásica Serif', stack: 'Georgia, "Times New Roman", serif' },
  sans: {
    label: 'Moderna Sans',
    stack: '"Plus Jakarta Sans", system-ui, sans-serif',
  },
  mono: {
    label: 'Máquina Editorial',
    stack: '"JetBrains Mono", monospace',
  },
};

export const QUICK_PALETTE_COLORS: Array<{
  name: string;
  hex: string;
  isLight: boolean;
}> = [
  { name: 'Borgoña', hex: '#5C1624', isLight: false },
  { name: 'Dorado', hex: '#D4AF37', isLight: true },
  { name: 'Azul marino', hex: '#0F1E3A', isLight: false },
  { name: 'Verde menta', hex: '#9FE2BF', isLight: true },
  { name: 'Celeste', hex: '#89CFF0', isLight: true },
  { name: 'Rosa pastel', hex: '#F4C2C2', isLight: true },
  { name: 'Blanco', hex: '#FFFFFF', isLight: true },
  { name: 'Negro', hex: '#0B090A', isLight: false },
  { name: 'Beige', hex: '#E6D5B8', isLight: true },
  { name: 'Crema', hex: '#FAF3E0', isLight: true },
  { name: 'Gris carbón', hex: '#3F3F46', isLight: false },
  { name: 'Gris niebla', hex: '#A1A1AA', isLight: true },
];

export const QUOTE_GRADIENT_PRESETS: Array<{
  id: string;
  name: string;
  gradient: string;
  baseColor: string;
  textColor: string;
  accentColor: string;
}> = [
  {
    id: 'burgundy_night',
    name: 'Borgoña Nocturno',
    gradient: 'linear-gradient(155deg, #5C1624 0%, #240A11 55%, #0B090A 100%)',
    baseColor: '#240A11',
    textColor: '#F5EFE6',
    accentColor: '#D4AF37',
  },
  {
    id: 'gold_velvet',
    name: 'Oro Imperial',
    gradient: 'linear-gradient(145deg, #3D2B0D 0%, #1C1308 55%, #0B090A 100%)',
    baseColor: '#1C1308',
    textColor: '#FAF3E0',
    accentColor: '#E8C55A',
  },
  {
    id: 'navy_moon',
    name: 'Medianoche Marina',
    gradient: 'linear-gradient(160deg, #0F1E3A 0%, #0A1124 60%, #050811 100%)',
    baseColor: '#0A1124',
    textColor: '#F5EFE6',
    accentColor: '#89CFF0',
  },
  {
    id: 'mint_mist',
    name: 'Brisa Menta & Crema',
    gradient: 'linear-gradient(145deg, #FAF3E0 0%, #D9F2E4 55%, #9FE2BF 100%)',
    baseColor: '#D9F2E4',
    textColor: '#14261E',
    accentColor: '#1B5E43',
  },
  {
    id: 'rose_aurora',
    name: 'Aurora Rosa Pastel',
    gradient: 'linear-gradient(145deg, #FAF3E0 0%, #F7D9DC 55%, #F4C2C2 100%)',
    baseColor: '#F7D9DC',
    textColor: '#2F1119',
    accentColor: '#5C1624',
  },
  {
    id: 'sky_silver',
    name: 'Celeste Estelar',
    gradient: 'linear-gradient(155deg, #E8F6FD 0%, #B8E1F8 55%, #89CFF0 100%)',
    baseColor: '#B8E1F8',
    textColor: '#0F1E3A',
    accentColor: '#1D4E89',
  },
  {
    id: 'parchment_warm',
    name: 'Pergamino Beige',
    gradient: 'linear-gradient(160deg, #FAF3E0 0%, #E6D5B8 60%, #D4BC96 100%)',
    baseColor: '#E6D5B8',
    textColor: '#231812',
    accentColor: '#5C1624',
  },
  {
    id: 'slate_noir',
    name: 'Gris Pizarra',
    gradient: 'linear-gradient(160deg, #3F3F46 0%, #27272A 55%, #121215 100%)',
    baseColor: '#27272A',
    textColor: '#F4F4F5',
    accentColor: '#D4AF37',
  },
];

export interface GenreTemplatePreset {
  id: string;
  genre: string;
  subtitle: string;
  patch: Partial<QuoteCardDesignConfig>;
}

export const GENRE_TEMPLATES: GenreTemplatePreset[] = [
  {
    id: 'tpl_dark_romance',
    genre: 'Dark Romance',
    subtitle: 'Obsidiana, sangre borgoña y oro intenso',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_dark_romance',
      backgroundColor: '#160509',
      backgroundGradient: 'linear-gradient(155deg, #5C1624 0%, #1F070D 52%, #070506 100%)',
      textColor: '#FAF3E0',
      accentColor: '#D4AF37',
      frameColor: '#D4AF37',
      frameStyle: 'doble',
      fontFamily: 'cormorant',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_romance',
    genre: 'Romance',
    subtitle: 'Vino aterciopelado y oro rosa',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_romance',
      backgroundColor: '#3D0E1A',
      backgroundGradient: 'linear-gradient(155deg, #5C1624 0%, #340C17 55%, #16060B 100%)',
      textColor: '#FAF3E0',
      accentColor: '#F4C2C2',
      frameColor: '#D4AF37',
      frameStyle: 'doble',
      fontFamily: 'cormorant',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_fantasia',
    genre: 'Fantasía',
    subtitle: 'Azul astral y filigrana dorada',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_fantasia',
      backgroundColor: '#0F1E3A',
      backgroundGradient: 'linear-gradient(155deg, #1E1338 0%, #0F1E3A 55%, #070B16 100%)',
      textColor: '#F5EFE6',
      accentColor: '#D4AF37',
      frameColor: '#D4AF37',
      frameStyle: 'esquinas',
      fontFamily: 'cormorant',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_scifi',
    genre: 'Ciencia ficción',
    subtitle: 'Obsidiana espacial y neón celeste',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_scifi',
      backgroundColor: '#071222',
      backgroundGradient: 'linear-gradient(155deg, #0F2740 0%, #091322 55%, #04070E 100%)',
      textColor: '#EBF8FF',
      accentColor: '#89CFF0',
      frameColor: '#89CFF0',
      frameStyle: 'editorial',
      fontFamily: 'sans',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_misterio',
    genre: 'Misterio',
    subtitle: 'Niebla gris pizarra y crema',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_misterio',
      backgroundColor: '#1F1F24',
      backgroundGradient: 'linear-gradient(160deg, #3F3F46 0%, #1E1E22 55%, #0E0E11 100%)',
      textColor: '#F4F4F5',
      accentColor: '#E6D5B8',
      frameColor: '#E6D5B8',
      frameStyle: 'editorial',
      fontFamily: 'lora',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_terror',
    genre: 'Terror',
    subtitle: 'Abismo negro y resplandor carmesí',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_terror',
      backgroundColor: '#0B0406',
      backgroundGradient: 'radial-gradient(circle at 50% 25%, #3B0914 0%, #120508 55%, #050404 100%)',
      textColor: '#F5EFE6',
      accentColor: '#D4AF37',
      frameColor: '#8E1D33',
      frameStyle: 'resplandor',
      fontFamily: 'lora',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_drama',
    genre: 'Drama',
    subtitle: 'Borgoña clásico y serif limpia',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_drama',
      backgroundColor: '#240B12',
      backgroundGradient: 'linear-gradient(160deg, #4B1320 0%, #240B12 60%, #12070A 100%)',
      textColor: '#FAF3E0',
      accentColor: '#D4AF37',
      frameColor: '#D4AF37',
      frameStyle: 'editorial',
      fontFamily: 'georgia',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_aventura',
    genre: 'Aventura',
    subtitle: 'Bosque profundo y menta dorada',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_aventura',
      backgroundColor: '#0B241C',
      backgroundGradient: 'linear-gradient(155deg, #143D30 0%, #0B241C 58%, #06120E 100%)',
      textColor: '#F0FDF4',
      accentColor: '#9FE2BF',
      frameColor: '#D4AF37',
      frameStyle: 'esquinas',
      fontFamily: 'lora',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_historica',
    genre: 'Época histórica',
    subtitle: 'Pergamino beige e imprenta antigua',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_historica',
      backgroundColor: '#E6D5B8',
      backgroundGradient: 'linear-gradient(155deg, #FAF3E0 0%, #E6D5B8 58%, #D5C09C 100%)',
      textColor: '#231712',
      accentColor: '#5C1624',
      frameColor: '#8A6B2F',
      frameStyle: 'doble',
      fontFamily: 'georgia',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_thriller',
    genre: 'Thriller',
    subtitle: 'Negro intenso de alto impacto',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_thriller',
      backgroundColor: '#0B090A',
      backgroundGradient: 'linear-gradient(160deg, #1E1115 0%, #0B090A 65%, #050405 100%)',
      textColor: '#FFFFFF',
      accentColor: '#D4AF37',
      frameColor: '#5C1624',
      frameStyle: 'resplandor',
      fontFamily: 'sans',
      overlayOpacity: 0,
    },
  },
  {
    id: 'tpl_juvenil',
    genre: 'Juvenil',
    subtitle: 'Crepúsculo celeste y rosa pastel',
    patch: {
      backgroundType: 'template',
      templateId: 'tpl_juvenil',
      backgroundColor: '#29254A',
      backgroundGradient: 'linear-gradient(145deg, #4B244A 0%, #263864 55%, #16223F 100%)',
      textColor: '#FFFFFF',
      accentColor: '#F4C2C2',
      frameColor: '#89CFF0',
      frameStyle: 'editorial',
      fontFamily: 'sans',
      overlayOpacity: 0,
    },
  },
];

export const DEFAULT_QUOTE_CARD_DESIGN: QuoteCardDesignConfig = {
  format: '1:1',
  fontFamily: 'lora',
  fontSize: 20,
  textAlign: 'center',
  lineHeight: 1.68,
  letterSpacing: 0.01,
  padding: 34,
  verticalPosition: 'center',
  frameStyle: 'editorial',
  frameColor: '#D4AF37',
  textColor: '#F5EFE6',
  accentColor: '#D4AF37',
  backgroundType: 'gradient',
  backgroundColor: '#190A0F',
  backgroundGradient: 'linear-gradient(155deg, #5C1624 0%, #240A11 55%, #0B090A 100%)',
  imagePosX: 50,
  imagePosY: 50,
  overlayOpacity: 0.45,
  imageContrast: 100,
  showChapter: true,
  showPromoLabel: false,
  promoLabelText: 'ADELANTO DEL CAPÍTULO',
};

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return `rgba(212, 175, 55, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) {
    return `rgba(212, 175, 55, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

/**
 * Compresses an uploaded image file cleanly into a data URL (<= 900px) so it fits Firestore
 * and renders rapidly in live previews and html2canvas exports.
 */
export function compressImageFileToDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Renders a pre-cropped, contrast-adjusted background data URL matching object-cover + object-position
 * so html2canvas exports exact image cropping and contrast consistently on all devices.
 */
export function bakeCoverImageForExport(
  imageSrc: string,
  targetWidth: number,
  targetHeight: number,
  posXPercent: number,
  posYPercent: number,
  contrastPercent: number,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageSrc);
        return;
      }

      const imgRatio = img.width / img.height;
      const targetRatio = targetWidth / targetHeight;
      let drawW = targetWidth;
      let drawH = targetHeight;
      if (imgRatio > targetRatio) {
        drawH = targetHeight;
        drawW = targetHeight * imgRatio;
      } else {
        drawW = targetWidth;
        drawH = targetWidth / imgRatio;
      }

      const offsetX = -((drawW - targetWidth) * (posXPercent / 100));
      const offsetY = -((drawH - targetHeight) * (posYPercent / 100));

      ctx.filter = `contrast(${contrastPercent}%)`;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => resolve(imageSrc);
    img.src = imageSrc;
  });
}
