import { getLocalCoverFallback } from './fallbackImages';

export interface CoverComposeOptions {
  imageSrc: string;
  title: string;
  authorName: string;
  category?: string;
  zoom: number;
  offsetX: number; // -50 to 50 (%)
  offsetY: number; // -50 to 50 (%)
  darkenOpacity: number; // 0 to 0.85
  showTextOverlay: boolean;
  textPosition: 'top' | 'center' | 'bottom';
}

export function readAndOptimizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Archivo de imagen vacío.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const maxDim = 960;
        const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round((img.width || 600) * ratio));
        const targetH = Math.max(1, Math.round((img.height || 900) * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.86));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1).trimEnd();
        }
        lines.push(rest === trimmed ? trimmed : `${trimmed}...`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

export async function composeBookCoverDataUrl(opts: CoverComposeOptions): Promise<string> {
  const W = 480;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return opts.imageSrc;

  // Base editorial dark burgundy gradient
  const baseGrad = ctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, '#2B0C13');
  baseGrad.addColorStop(0.55, '#140A0D');
  baseGrad.addColorStop(1, '#0B090A');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  let loadedImg = await loadImageSafe(opts.imageSrc);
  let taintedTestPassed = true;

  if (loadedImg) {
    const imgW = loadedImg.naturalWidth || loadedImg.width || W;
    const imgH = loadedImg.naturalHeight || loadedImg.height || H;
    const baseScale = Math.max(W / imgW, H / imgH);
    const finalScale = baseScale * Math.max(1, Math.min(2.5, opts.zoom || 1));
    const drawW = imgW * finalScale;
    const drawH = imgH * finalScale;
    const maxShiftX = Math.max(0, (drawW - W) / 2);
    const maxShiftY = Math.max(0, (drawH - H) / 2);
    const dx = (W - drawW) / 2 + (opts.offsetX / 50) * maxShiftX;
    const dy = (H - drawH) / 2 + (opts.offsetY / 50) * maxShiftY;

    ctx.drawImage(loadedImg, dx, dy, drawW, drawH);

    // Verify canvas is not CORS-tainted; if external URL tainted it, re-draw with local fallback
    try {
      ctx.getImageData(0, 0, 1, 1);
    } catch {
      taintedTestPassed = false;
    }
  }

  if (!loadedImg || !taintedTestPassed) {
    const fallbackSrc = getLocalCoverFallback(opts.category);
    const fallbackImg = await loadImageSafe(fallbackSrc);
    if (fallbackImg) {
      const imgW = fallbackImg.naturalWidth || fallbackImg.width || W;
      const imgH = fallbackImg.naturalHeight || fallbackImg.height || H;
      const baseScale = Math.max(W / imgW, H / imgH);
      const finalScale = baseScale * Math.max(1, Math.min(2.5, opts.zoom || 1));
      const drawW = imgW * finalScale;
      const drawH = imgH * finalScale;
      const maxShiftX = Math.max(0, (drawW - W) / 2);
      const maxShiftY = Math.max(0, (drawH - H) / 2);
      const dx = (W - drawW) / 2 + (opts.offsetX / 50) * maxShiftX;
      const dy = (H - drawH) / 2 + (opts.offsetY / 50) * maxShiftY;
      ctx.drawImage(fallbackImg, dx, dy, drawW, drawH);
    }
  }

  // Subtle darkening filter & readability scrim
  const darkAlpha = Math.max(0, Math.min(0.85, opts.darkenOpacity));
  if (darkAlpha > 0) {
    ctx.fillStyle = `rgba(11, 9, 10, ${darkAlpha.toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Edge vignette + gradient for text legibility
  const vignette = ctx.createLinearGradient(0, 0, 0, H);
  if (opts.textPosition === 'top') {
    vignette.addColorStop(0, 'rgba(11, 9, 10, 0.72)');
    vignette.addColorStop(0.45, 'rgba(11, 9, 10, 0.16)');
    vignette.addColorStop(1, 'rgba(11, 9, 10, 0.55)');
  } else if (opts.textPosition === 'center') {
    vignette.addColorStop(0, 'rgba(11, 9, 10, 0.35)');
    vignette.addColorStop(0.5, 'rgba(11, 9, 10, 0.62)');
    vignette.addColorStop(1, 'rgba(11, 9, 10, 0.45)');
  } else {
    vignette.addColorStop(0, 'rgba(11, 9, 10, 0.25)');
    vignette.addColorStop(0.5, 'rgba(11, 9, 10, 0.18)');
    vignette.addColorStop(1, 'rgba(11, 9, 10, 0.84)');
  }
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  // Subtle golden inner editorial frame
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  if (opts.showTextOverlay) {
    const titleText = (opts.title || 'Sin título').trim();
    const authorText = (opts.authorName || 'Autor/a Noctabooks').trim();

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 2;

    const fontSize = titleText.length > 34 ? 32 : titleText.length > 20 ? 38 : 44;
    ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
    const lines = wrapCanvasLines(ctx, titleText, W - 76, 4);
    const lineHeight = fontSize * 1.12;
    const totalTitleHeight = lines.length * lineHeight;

    let titleStartY = H - 108 - totalTitleHeight;
    let authorY = H - 56;
    if (opts.textPosition === 'top') {
      titleStartY = 64 + fontSize * 0.85;
      authorY = titleStartY + totalTitleHeight + 24;
    } else if (opts.textPosition === 'center') {
      titleStartY = H / 2 - totalTitleHeight / 2 + fontSize * 0.4;
      authorY = titleStartY + totalTitleHeight + 28;
    }

    ctx.fillStyle = '#FAF3E0';
    lines.forEach((line, idx) => {
      ctx.fillText(line, W / 2, titleStartY + idx * lineHeight);
    });

    // Subtle gold divider rule above/below author
    const ruleY = authorY - 22;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 44, ruleY);
    ctx.lineTo(W / 2 + 44, ruleY);
    ctx.stroke();

    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#E8CF7B';
    ctx.fillText(authorText.toUpperCase(), W / 2, authorY);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  return canvas.toDataURL('image/jpeg', 0.84);
}
