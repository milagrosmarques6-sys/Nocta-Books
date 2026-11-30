import type { CharacterAttributes } from '../types';

export type PhotorealisticBuild = 'slim' | 'athletic' | 'muscular' | 'curvy';

export interface PhotorealisticBasePortrait {
  id: string;
  label: string;
  url: string;
  gender: 'woman' | 'man' | 'nonBinary';
  builds: PhotorealisticBuild[];
  hairColor: 'black' | 'brown' | 'blonde' | 'red' | 'silver';
  hairStyles: Array<'straight' | 'wavy' | 'curls' | 'short' | 'updo' | 'braid'>;
  skinTone: 'fair' | 'olive' | 'tan' | 'deep';
  eyeColor: 'amber' | 'grey' | 'blue' | 'green' | 'violet' | 'black';
  beard: boolean;
  freckles: boolean;
  scar: boolean;
  styles: Array<'dark' | 'gala' | 'fantasy' | 'modern' | 'gothic'>;
  neutralGarment: boolean;
  /** Normalized focal calibration (percentages 0-100) for photorealistic overlays */
  cal: {
    eyeY: number;
    leftEyeX: number;
    rightEyeX: number;
    crownY: number;
    neckY: number;
    torsoTopY: number;
  };
}

export const PHOTOREALISTIC_BASE_BANK: PhotorealisticBasePortrait[] = [
  // --- Curated Gender x Build Studio Bases (Neutral Garments for True Velvet/Satin Color Tinting) ---
  {
    id: 'studio_woman_slim',
    label: 'Mujer · Delgada Editorial',
    url: '/src/assets/images/studio_woman_slim_1796014405408.jpg',
    gender: 'woman',
    builds: ['slim'],
    hairColor: 'black',
    hairStyles: ['wavy', 'straight'],
    skinTone: 'olive',
    eyeColor: 'black',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala', 'modern'],
    neutralGarment: true,
    cal: { eyeY: 20.5, leftEyeX: 46.5, rightEyeX: 54.0, crownY: 11.5, neckY: 32.0, torsoTopY: 36.5 },
  },
  {
    id: 'studio_woman_athletic',
    label: 'Mujer · Atlética Gótica',
    url: '/src/assets/images/studio_woman_athletic_1796014406068.jpg',
    gender: 'woman',
    builds: ['athletic', 'muscular'],
    hairColor: 'brown',
    hairStyles: ['updo', 'wavy'],
    skinTone: 'fair',
    eyeColor: 'blue',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['gothic', 'dark', 'modern'],
    neutralGarment: true,
    cal: { eyeY: 29.0, leftEyeX: 45.2, rightEyeX: 54.5, crownY: 14.5, neckY: 48.0, torsoTopY: 57.5 },
  },
  {
    id: 'studio_woman_curvy',
    label: 'Mujer · Curvy / Robusta',
    url: '/src/assets/images/studio_woman_curvy_1796014404760.jpg',
    gender: 'woman',
    builds: ['curvy'],
    hairColor: 'black',
    hairStyles: ['curls', 'wavy'],
    skinTone: 'tan',
    eyeColor: 'amber',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala'],
    neutralGarment: true,
    cal: { eyeY: 27.5, leftEyeX: 43.2, rightEyeX: 49.5, crownY: 18.0, neckY: 42.5, torsoTopY: 49.0 },
  },
  {
    id: 'studio_man_slim',
    label: 'Hombre · Delgado Oscuro',
    url: '/src/assets/images/studio_man_slim_1796014406499.jpg',
    gender: 'man',
    builds: ['slim'],
    hairColor: 'brown',
    hairStyles: ['wavy', 'short'],
    skinTone: 'fair',
    eyeColor: 'grey',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'modern', 'gothic'],
    neutralGarment: true,
    cal: { eyeY: 31.0, leftEyeX: 42.2, rightEyeX: 52.8, crownY: 17.0, neckY: 51.0, torsoTopY: 50.0 },
  },
  {
    id: 'studio_man_athletic',
    label: 'Hombre · Atlético / Musculoso',
    url: '/src/assets/images/studio_man_athletic_1796014406647.jpg',
    gender: 'man',
    builds: ['athletic', 'muscular'],
    hairColor: 'black',
    hairStyles: ['short'],
    skinTone: 'olive',
    eyeColor: 'black',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'modern'],
    neutralGarment: true,
    cal: { eyeY: 27.0, leftEyeX: 43.2, rightEyeX: 53.0, crownY: 13.0, neckY: 45.0, torsoTopY: 46.5 },
  },
  {
    id: 'studio_man_robust',
    label: 'Hombre · Robusto con Barba',
    url: '/src/assets/images/studio_man_robust_1796014407912.jpg',
    gender: 'man',
    builds: ['curvy', 'muscular'],
    hairColor: 'black',
    hairStyles: ['short'],
    skinTone: 'olive',
    eyeColor: 'amber',
    beard: true,
    freckles: false,
    scar: false,
    styles: ['gothic', 'dark', 'gala'],
    neutralGarment: true,
    cal: { eyeY: 23.0, leftEyeX: 44.5, rightEyeX: 53.5, crownY: 11.0, neckY: 39.0, torsoTopY: 42.0 },
  },
  // --- Specialized BookTok / Fantasy / Diverse Skin & Hair Editorial Portraits ---
  {
    id: 'editorial_olive_red',
    label: 'Mujer · Gala Carmesí',
    url: '/src/assets/images/portrait_olive_red_dress_1795770238033.jpg',
    gender: 'woman',
    builds: ['curvy', 'athletic'],
    hairColor: 'black',
    hairStyles: ['straight'],
    skinTone: 'olive',
    eyeColor: 'amber',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 44.5, rightEyeX: 54.0, crownY: 16.0, neckY: 47.0, torsoTopY: 54.0 },
  },
  {
    id: 'editorial_camila',
    label: 'Mujer · Romance Oscuro',
    url: '/src/assets/images/char_camila_delgado_1795758693849.jpg',
    gender: 'woman',
    builds: ['slim'],
    hairColor: 'brown',
    hairStyles: ['wavy', 'curls'],
    skinTone: 'fair',
    eyeColor: 'amber',
    beard: false,
    freckles: true,
    scar: false,
    styles: ['dark', 'gala'],
    neutralGarment: false,
    cal: { eyeY: 32.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 56.0 },
  },
  {
    id: 'editorial_blonde_woman',
    label: 'Mujer · Rubia Clásica',
    url: '/src/assets/images/portrait_blonde_woman_1795770222377.jpg',
    gender: 'woman',
    builds: ['slim', 'athletic'],
    hairColor: 'blonde',
    hairStyles: ['straight'],
    skinTone: 'olive',
    eyeColor: 'blue',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'modern', 'gala'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 56.0 },
  },
  {
    id: 'editorial_redhead',
    label: 'Mujer · Pelirroja Gótica',
    url: '/src/assets/images/portrait_redhead_woman_1795770224305.jpg',
    gender: 'woman',
    builds: ['slim'],
    hairColor: 'red',
    hairStyles: ['wavy', 'curls'],
    skinTone: 'fair',
    eyeColor: 'green',
    beard: false,
    freckles: true,
    scar: false,
    styles: ['gothic', 'dark'],
    neutralGarment: false,
    cal: { eyeY: 32.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 15.0, neckY: 48.0, torsoTopY: 56.0 },
  },
  {
    id: 'editorial_silver_fantasy',
    label: 'Fantasía · Cabello Plata',
    url: '/src/assets/images/portrait_silver_fantasy_1795770223390.jpg',
    gender: 'nonBinary',
    builds: ['slim', 'athletic'],
    hairColor: 'silver',
    hairStyles: ['wavy', 'straight'],
    skinTone: 'fair',
    eyeColor: 'violet',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['fantasy', 'gothic', 'dark'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 15.0, neckY: 47.0, torsoTopY: 55.0 },
  },
  {
    id: 'editorial_lyra',
    label: 'Mujer · Trenza Gótica',
    url: '/src/assets/images/char_lyra_sombra_1795758695715.jpg',
    gender: 'woman',
    builds: ['slim', 'athletic'],
    hairColor: 'black',
    hairStyles: ['braid'],
    skinTone: 'fair',
    eyeColor: 'grey',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['fantasy', 'gothic'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 47.0, torsoTopY: 56.0 },
  },
  {
    id: 'editorial_black_woman',
    label: 'Mujer · Morena Imperial',
    url: '/src/assets/images/portrait_black_woman_1795770238496.jpg',
    gender: 'woman',
    builds: ['athletic', 'curvy'],
    hairColor: 'black',
    hairStyles: ['wavy', 'curls'],
    skinTone: 'deep',
    eyeColor: 'amber',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 15.0, neckY: 47.0, torsoTopY: 55.0 },
  },
  {
    id: 'editorial_dante',
    label: 'Hombre · Dante Nocturno',
    url: '/src/assets/images/char_dante_alvarez_1795758693217.jpg',
    gender: 'man',
    builds: ['slim', 'athletic'],
    hairColor: 'black',
    hairStyles: ['short', 'wavy'],
    skinTone: 'olive',
    eyeColor: 'grey',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala', 'modern'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 55.0 },
  },
  {
    id: 'editorial_kael',
    label: 'Hombre · Fantasía Épica',
    url: '/src/assets/images/char_kael_valkor_1795758695103.jpg',
    gender: 'man',
    builds: ['muscular', 'athletic'],
    hairColor: 'black',
    hairStyles: ['wavy'],
    skinTone: 'tan',
    eyeColor: 'grey',
    beard: true,
    freckles: false,
    scar: true,
    styles: ['fantasy', 'gothic', 'dark'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 55.0 },
  },
  {
    id: 'editorial_blonde_man',
    label: 'Hombre · Rubio Aristócrata',
    url: '/src/assets/images/portrait_blonde_man_1795770237090.jpg',
    gender: 'man',
    builds: ['slim', 'athletic'],
    hairColor: 'blonde',
    hairStyles: ['wavy', 'short'],
    skinTone: 'fair',
    eyeColor: 'blue',
    beard: false,
    freckles: false,
    scar: false,
    styles: ['dark', 'modern', 'gala'],
    neutralGarment: true,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 55.0 },
  },
  {
    id: 'editorial_black_man',
    label: 'Hombre · Moreno con Barba',
    url: '/src/assets/images/portrait_black_man_1795770223823.jpg',
    gender: 'man',
    builds: ['athletic', 'muscular'],
    hairColor: 'black',
    hairStyles: ['short'],
    skinTone: 'deep',
    eyeColor: 'amber',
    beard: true,
    freckles: false,
    scar: false,
    styles: ['dark', 'gala', 'modern'],
    neutralGarment: false,
    cal: { eyeY: 31.0, leftEyeX: 45.0, rightEyeX: 54.5, crownY: 16.0, neckY: 48.0, torsoTopY: 55.0 },
  },
];

export interface PhotorealisticLayerSpec {
  base: PhotorealisticBasePortrait;
  buildLabel: string;
  skinLabel: string;
  skinHex: string;
  skinWashColor: string;
  skinWashOpacity: number;
  baseCssFilter: string;
  hairLabel: string;
  hairHex: string;
  hairStyleKind: 'straight' | 'wavy' | 'curls' | 'short' | 'updo' | 'braid';
  hairTintOpacity: number;
  eyeLabel: string;
  eyeHex: string;
  eyeShadowOpacity: number;
  garmentLabel: string;
  garmentHex: string;
  garmentTexture: 'velvet' | 'satin' | 'leather' | 'linen';
  garmentTintStrength: number;
  atmosphereLabel: string;
  lightingMode: 'candlelight' | 'moonlight' | 'burgundy' | 'gothic' | 'modern';
  lightingGlowHex: string;
  traits: {
    scar: boolean;
    neckTattoo: boolean;
    freckles: boolean;
    glasses: boolean;
    darkCircles: boolean;
    beautyMark: boolean;
    beard: boolean;
  };
  framingScale: number;
  viewTransform: string;
}

function normalizeGender(genderRaw: string, extraText: string): 'woman' | 'man' | 'nonBinary' {
  const g = genderRaw.toLowerCase();
  if (/\bhombre\b|\bmale\b|\bman\b/.test(extraText)) return 'man';
  if (/\bmujer\b|\bfemale\b|\bwoman\b/.test(extraText)) return 'woman';
  if (g.includes('hombre')) return 'man';
  if (g.includes('binario')) return 'nonBinary';
  return 'woman';
}

function normalizeBuild(buildRaw: string, extraText: string): {
  key: PhotorealisticBuild;
  label: string;
} {
  const combined = `${buildRaw} ${extraText}`.toLowerCase();
  if (/robust|curv|plus/.test(combined)) {
    return { key: 'curvy', label: 'Robusta / Curvy' };
  }
  if (/muscul/.test(combined)) {
    return { key: 'muscular', label: 'Musculosa' };
  }
  if (/atl[eé]t/.test(combined)) {
    return { key: 'athletic', label: 'Atlética' };
  }
  return { key: 'slim', label: 'Delgada' };
}

function normalizeSkin(skinRaw: string, extraText: string): {
  key: 'fair' | 'olive' | 'tan' | 'deep';
  label: string;
  hex: string;
  washColor: string;
  washOpacity: number;
  filterAdjust: string;
} {
  const s = `${skinRaw} ${extraText}`.toLowerCase();
  if (/morena profunda|piel oscura|negra|deep/.test(s)) {
    return {
      key: 'deep',
      label: 'Morena profunda',
      hex: '#78442D',
      washColor: '#4A2516',
      washOpacity: 0.28,
      filterAdjust: 'brightness(0.92) contrast(1.09) saturate(1.12)',
    };
  }
  if (/trigueñ|cálid|warm tan/.test(s)) {
    return {
      key: 'tan',
      label: 'Trigueña cálida',
      hex: '#C58962',
      washColor: '#B87648',
      washOpacity: 0.16,
      filterAdjust: 'brightness(0.98) contrast(1.04) saturate(1.10) sepia(0.10)',
    };
  }
  if (/porcelana|pálid|fr[ií]a|fair|pale/.test(s)) {
    return {
      key: 'fair',
      label: 'Porcelana fría',
      hex: '#FBE3D6',
      washColor: '#DCE8FA',
      washOpacity: 0.14,
      filterAdjust: 'brightness(1.06) contrast(1.05) saturate(0.88)',
    };
  }
  return {
    key: 'olive',
    label: 'Oliva clara',
    hex: '#E7BC9B',
    washColor: '#D6B08E',
    washOpacity: 0.08,
    filterAdjust: 'brightness(1.0) contrast(1.03) saturate(1.0)',
  };
}

function normalizeHairColor(hairColorRaw: string, extraText: string): {
  key: 'black' | 'brown' | 'blonde' | 'red' | 'silver';
  label: string;
  hex: string;
} {
  const hc = `${hairColorRaw} ${extraText}`.toLowerCase();
  if (/plata|blanco|silver|white hair/.test(hc)) {
    return { key: 'silver', label: 'Plata / Blanco', hex: '#E3E6EE' };
  }
  if (/rubi|blonde?/.test(hc)) {
    return { key: 'blonde', label: 'Rubio ceniza', hex: '#D8BD7C' };
  }
  if (/cobrizo|pelirroj|redhead|auburn/.test(hc)) {
    return { key: 'red', label: 'Cobrizo oscuro', hex: '#9C381E' };
  }
  if (/casta[ñn]o|brown|brunette/.test(hc)) {
    return { key: 'brown', label: 'Castaño oscuro', hex: '#4E2D1E' };
  }
  return { key: 'black', label: 'Negro azabache', hex: '#16141A' };
}

function normalizeHairStyle(
  hairStyleRaw: string,
  hairLengthRaw: string,
  extraText: string,
): 'straight' | 'wavy' | 'curls' | 'short' | 'updo' | 'braid' {
  const hs = `${hairStyleRaw} ${hairLengthRaw} ${extraText}`.toLowerCase();
  if (/trenza|braid/.test(hs)) return 'braid';
  if (/recogido|updo/.test(hs)) return 'updo';
  if (/rulo|rizo|curl/.test(hs)) return 'curls';
  if (/corto|short/.test(hs) && !/lacio largo/.test(hs)) return 'short';
  if (/lacio|straight/.test(hs)) return 'straight';
  return 'wavy';
}

function normalizeEyeColor(eyeColorRaw: string, extraText: string): {
  key: 'amber' | 'grey' | 'blue' | 'green' | 'violet' | 'black';
  label: string;
  hex: string;
} {
  const ec = `${eyeColorRaw} ${extraText}`.toLowerCase();
  if (/azul|blue/.test(ec)) return { key: 'blue', label: 'Azul acero', hex: '#3B78B8' };
  if (/verde|esmeralda|green/.test(ec)) return { key: 'green', label: 'Verde esmeralda', hex: '#289468' };
  if (/gris|tormenta|grey|gray/.test(ec)) return { key: 'grey', label: 'Gris tormenta', hex: '#7A8D9E' };
  if (/violeta|lila|purple/.test(ec)) return { key: 'violet', label: 'Violeta plateado', hex: '#865EB8' };
  if (/negro|black eyes/.test(ec)) return { key: 'black', label: 'Negro profundo', hex: '#1B1820' };
  return { key: 'amber', label: 'Ámbar dorado', hex: '#D48C2A' };
}

function resolveGarmentColorAndTexture(wardrobeRaw: string, extraText: string): {
  hex: string;
  texture: 'velvet' | 'satin' | 'leather' | 'linen';
  tintStrength: number;
  label: string;
} {
  const w = `${wardrobeRaw} ${extraText}`.toLowerCase();
  let hex = '#8B0000';
  let tintStrength = 0.85;

  if (/\bcarmes[ií]\b/.test(w)) hex = '#B11226';
  else if (/\bborgo[ñn]a\b|\bvino\b/.test(w)) hex = '#5C1120';
  else if (/\brojo\b|\broja\b|\bred\b|\bescarlata\b/.test(w)) hex = '#8B0000';
  else if (/\besmeralda\b|\bverde\b/.test(w)) hex = '#174D36';
  else if (/\bazul\b|\bmarino\b|\bblue\b/.test(w)) hex = '#1E3F73';
  else if (/\bdorado\b|\bdorada\b|\bgold\b|\boro\b/.test(w)) hex = '#B58B22';
  else if (/\bvioleta\b|\bmorado\b|\bp[uú]rpura\b/.test(w)) hex = '#4B2261';
  else if (/\brosa\b|\brosado\b/.test(w)) hex = '#9E4662';
  else if (/\bblanco\b|\bmarfil\b|\bwhite\b/.test(w)) {
    hex = '#EDE8E0';
    tintStrength = 0.55;
  } else if (/\bnegro\b|\bnegra\b|\bblack\b|\bobsidiana\b/.test(w)) {
    hex = '#181619';
    tintStrength = 0.9;
  } else if (/\bgris\b|\bplata\b/.test(w)) {
    hex = '#494E57';
    tintStrength = 0.7;
  } else if (/\bcuero\b|\bleather\b/.test(w)) {
    hex = '#221C1B';
  } else {
    hex = '#6E1423';
  }

  let texture: 'velvet' | 'satin' | 'leather' | 'linen' = 'satin';
  if (/terciopelo|cors[eé]|capa|g[oó]tic/.test(w)) texture = 'velvet';
  else if (/cuero|chaqueta/.test(w)) texture = 'leather';
  else if (/camisa|traje|lino/.test(w)) texture = 'linen';

  return {
    hex,
    texture,
    tintStrength,
    label: wardrobeRaw.trim() || 'Prenda editorial',
  };
}

function resolveLighting(atmosphereRaw: string, extraText: string): {
  mode: 'candlelight' | 'moonlight' | 'burgundy' | 'gothic' | 'modern';
  label: string;
  glowHex: string;
} {
  const a = `${atmosphereRaw} ${extraText}`.toLowerCase();
  if (/gala|vela/.test(a)) return { mode: 'candlelight', label: 'Luz de vela', glowHex: '#FFB347' };
  if (/fantas|luna/.test(a)) return { mode: 'moonlight', label: 'Luz de luna', glowHex: '#9DB8FF' };
  if (/g[oó]tic/.test(a)) return { mode: 'gothic', label: 'Gótico plateado', glowHex: '#B8C0CC' };
  if (/modern/.test(a)) return { mode: 'modern', label: 'Estudio nítido', glowHex: '#F5EFE6' };
  return { mode: 'burgundy', label: 'Sombra borgoña', glowHex: '#7A1C2F' };
}

export function rankPhotorealisticBases(
  attrs: CharacterAttributes,
  customQuery = '',
): PhotorealisticBasePortrait[] {
  const extra = `${customQuery} ${attrs.wardrobe || ''} ${(attrs.specialTraits || []).join(' ')}`.toLowerCase();
  const targetGender = normalizeGender(attrs.gender || '', extra);
  const targetBuild = normalizeBuild(attrs.build || '', extra);
  const targetSkin = normalizeSkin(attrs.skinTone || '', extra);
  const targetHairColor = normalizeHairColor(attrs.hairColor || '', extra);
  const targetHairStyle = normalizeHairStyle(attrs.hairStyle || '', attrs.hairLength || '', extra);
  const targetEye = normalizeEyeColor(attrs.eyeColor || '', extra);
  const wantsBeard =
    /barba|beard/.test(extra) ||
    attrs.specialTraits.some((t) => t.toLowerCase().includes('barba'));
  const wantsFreckles =
    /pecas|freckles/.test(`${attrs.skinTone} ${extra}`.toLowerCase());
  const wantsScar = /cicatriz|scar/.test(extra);
  const targetLighting = resolveLighting(attrs.atmosphere || '', extra);
  const styleKey =
    targetLighting.mode === 'candlelight'
      ? 'gala'
      : targetLighting.mode === 'moonlight'
        ? 'fantasy'
        : targetLighting.mode === 'gothic'
          ? 'gothic'
          : targetLighting.mode === 'modern'
            ? 'modern'
            : 'dark';
  const wantsCustomGarmentColor = Boolean((attrs.wardrobe || '').trim());

  const scored = PHOTOREALISTIC_BASE_BANK.map((entry) => {
    let score = 0;

    // 1. Gender strict alignment
    if (targetGender === 'nonBinary') {
      if (entry.gender === 'nonBinary') score += 160;
      else if (entry.styles.includes('gothic') || entry.styles.includes('fantasy')) score += 60;
    } else if (entry.gender === targetGender) {
      score += 180;
    } else {
      score -= 320;
    }

    // 2. Build alignment (Delgada, Atlética, Musculosa, Robusta / Curvy)
    if (entry.builds.includes(targetBuild.key)) {
      score += 110;
    } else if (
      (targetBuild.key === 'muscular' && entry.builds.includes('athletic')) ||
      (targetBuild.key === 'athletic' && entry.builds.includes('muscular'))
    ) {
      score += 45;
    } else {
      score -= 35;
    }

    // 3. Neutral tintable studio bases get strong bonus when garment color is customized
    if (wantsCustomGarmentColor && entry.neutralGarment) {
      score += 55;
    }

    // 4. Skin tone
    if (entry.skinTone === targetSkin.key) score += 65;
    else if (targetSkin.key === 'deep' && entry.skinTone !== 'deep') score -= 45;

    // 5. Hair color & style
    if (entry.hairColor === targetHairColor.key) score += 45;
    if (entry.hairStyles.includes(targetHairStyle)) score += 30;

    // 6. Eye color, beard, freckles, scar, style
    if (entry.eyeColor === targetEye.key) score += 25;
    if (wantsBeard && entry.beard) score += 60;
    if (!wantsBeard && entry.beard) score -= 25;
    if (wantsFreckles && entry.freckles) score += 30;
    if (wantsScar && entry.scar) score += 35;
    if (entry.styles.includes(styleKey)) score += 25;

    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matchingGender = scored.filter((s) => s.score > 0);
  const pool = matchingGender.length > 0 ? matchingGender : scored;
  return pool.map((s) => s.entry);
}

export function resolvePhotorealisticLayers(
  attrs: CharacterAttributes,
  view: 'frontal' | 'perfil' = 'frontal',
  framing: 'medio_cuerpo' | 'cuerpo_entero' = 'medio_cuerpo',
  customQuery = '',
  candidateIndex = 0,
): PhotorealisticLayerSpec {
  const ranked = rankPhotorealisticBases(attrs, customQuery);
  const safeIndex = ranked.length > 0 ? Math.abs(candidateIndex) % ranked.length : 0;
  const base = ranked[safeIndex] ?? PHOTOREALISTIC_BASE_BANK[0];

  const extra = `${customQuery} ${attrs.wardrobe || ''} ${(attrs.specialTraits || []).join(' ')}`.toLowerCase();
  const build = normalizeBuild(attrs.build || '', extra);
  const skin = normalizeSkin(attrs.skinTone || '', extra);
  const hairColor = normalizeHairColor(attrs.hairColor || '', extra);
  const hairStyleKind = normalizeHairStyle(attrs.hairStyle || '', attrs.hairLength || '', extra);
  const eye = normalizeEyeColor(attrs.eyeColor || '', extra);
  const garment = resolveGarmentColorAndTexture(attrs.wardrobe || '', extra);
  const lighting = resolveLighting(attrs.atmosphere || '', extra);

  const traitsJoined = attrs.specialTraits.join(' ').toLowerCase();
  const traits = {
    scar: /cicatriz|scar/.test(`${traitsJoined} ${extra}`),
    neckTattoo: /tatuaje|tattoo/.test(`${traitsJoined} ${extra}`),
    freckles: /pecas|freckles/.test(`${traitsJoined} ${attrs.skinTone} ${extra}`),
    glasses: /gafas|lentes|anteojos|glasses/.test(`${traitsJoined} ${extra}`),
    darkCircles: /ojeras/.test(`${traitsJoined} ${extra}`),
    beautyMark: /lunar/.test(`${traitsJoined} ${extra}`),
    beard: /barba|beard/.test(`${traitsJoined} ${extra}`),
  };

  // Hair tint opacity adapts so changing to blonde/silver/copper/black shows visibly over base hair
  const hairTintOpacity =
    hairColor.key === base.hairColor
      ? 0.22
      : hairColor.key === 'silver' || hairColor.key === 'blonde'
        ? 0.62
        : 0.56;

  // Expression subtle contrast/shadow modulation
  const expr = (attrs.expression || '').toLowerCase();
  let exprFilter = '';
  let eyeShadowOpacity = 0.22;
  if (/intensa|severa|contenida/.test(expr)) {
    exprFilter = ' contrast(1.07)';
    eyeShadowOpacity = 0.42;
  } else if (/melanc/.test(expr)) {
    exprFilter = ' saturate(0.92)';
    eyeShadowOpacity = 0.34;
  } else if (/sonrisa|cálida/.test(expr)) {
    exprFilter = ' brightness(1.03)';
    eyeShadowOpacity = 0.14;
  }

  const framingScale = framing === 'cuerpo_entero' ? 1.0 : 1.13;
  const viewTransform =
    view === 'perfil'
      ? `scaleX(-1) scale(${framingScale * 1.04})`
      : `scale(${framingScale})`;

  return {
    base,
    buildLabel: build.label,
    skinLabel: skin.label,
    skinHex: skin.hex,
    skinWashColor: skin.washColor,
    skinWashOpacity: skin.washOpacity,
    baseCssFilter: `${skin.filterAdjust}${exprFilter}`,
    hairLabel: hairColor.label,
    hairHex: hairColor.hex,
    hairStyleKind,
    hairTintOpacity,
    eyeLabel: eye.label,
    eyeHex: eye.hex,
    eyeShadowOpacity,
    garmentLabel: garment.label,
    garmentHex: garment.hex,
    garmentTexture: garment.texture,
    garmentTintStrength: garment.tintStrength,
    atmosphereLabel: lighting.label,
    lightingMode: lighting.mode,
    lightingGlowHex: lighting.glowHex,
    traits,
    framingScale,
    viewTransform,
  };
}

export function getPhotorealisticBaseUrl(
  attrs: CharacterAttributes,
  customQuery = '',
  candidateIndex = 0,
): string {
  const ranked = rankPhotorealisticBases(attrs, customQuery);
  if (ranked.length === 0) return PHOTOREALISTIC_BASE_BANK[0].url;
  return ranked[Math.abs(candidateIndex) % ranked.length].url;
}

/**
 * Bakes the live photorealistic portrait + real-time color/fabric/hair/iris/lighting/trait layers
 * onto an offscreen canvas and returns a compact JPEG Data URL for Firestore & Family Tree SVG nodes.
 */
export async function bakePhotorealisticPortraitDataUrl(
  attrs: CharacterAttributes,
  view: 'frontal' | 'perfil' = 'frontal',
  framing: 'medio_cuerpo' | 'cuerpo_entero' = 'medio_cuerpo',
  customQuery = '',
  candidateIndex = 0,
): Promise<string> {
  const spec = resolvePhotorealisticLayers(attrs, view, framing, customQuery, candidateIndex);
  if (typeof document === 'undefined') return spec.base.url;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const W = 480;
        const H = 640;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(spec.base.url);
          return;
        }

        // Cover-top crop calculation
        const srcW = img.naturalWidth || W;
        const srcH = img.naturalHeight || H;
        const targetRatio = W / H;
        const srcRatio = srcW / srcH;
        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;

        if (srcRatio > targetRatio) {
          sw = srcH * targetRatio;
          sx = (srcW - sw) / 2;
        } else {
          sh = srcW / targetRatio;
          sy = 0; // object-top anchor
        }

        // Framing zoom
        if (spec.framingScale > 1.01) {
          const z = spec.framingScale;
          const zoomedW = sw / z;
          const zoomedH = sh / z;
          sx += (sw - zoomedW) / 2;
          sw = zoomedW;
          sh = zoomedH;
        }

        ctx.save();
        ctx.filter = spec.baseCssFilter;
        if (view === 'perfil') {
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        ctx.restore();

        const mirrorX = (pct: number) => ((view === 'perfil' ? 100 - pct : pct) / 100) * W;
        const posY = (pct: number) => (pct / 100) * H;

        // 1. Garment fabric & exact color layer (lower torso)
        const torsoY = posY(spec.base.cal.torsoTopY);
        const garmentGrad = ctx.createRadialGradient(
          W * 0.5,
          torsoY + (H - torsoY) * 0.45,
          W * 0.04,
          W * 0.5,
          torsoY + (H - torsoY) * 0.5,
          W * 0.52,
        );
        garmentGrad.addColorStop(0, spec.garmentHex);
        garmentGrad.addColorStop(0.75, spec.garmentHex);
        garmentGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, torsoY, W, H - torsoY);
        ctx.clip();
        ctx.globalCompositeOperation = 'color';
        ctx.globalAlpha = Math.min(0.95, spec.garmentTintStrength);
        ctx.fillStyle = garmentGrad;
        ctx.fillRect(0, torsoY, W, H - torsoY);

        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = spec.garmentTexture === 'velvet' ? 0.44 : 0.28;
        ctx.fillStyle = garmentGrad;
        ctx.fillRect(0, torsoY, W, H - torsoY);
        ctx.restore();

        // 2. Skin tone wash
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.globalAlpha = spec.skinWashOpacity;
        const faceY = posY(spec.base.cal.eyeY + 5);
        const skinGrad = ctx.createRadialGradient(W * 0.5, faceY, 10, W * 0.5, faceY, W * 0.34);
        skinGrad.addColorStop(0, spec.skinWashColor);
        skinGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = skinGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // 3. Hair color sheen over crown & temples
        ctx.save();
        const crownY = posY(spec.base.cal.crownY);
        const hairGrad = ctx.createRadialGradient(
          W * 0.5,
          crownY + H * 0.08,
          12,
          W * 0.5,
          crownY + H * 0.12,
          W * 0.36,
        );
        hairGrad.addColorStop(0, spec.hairHex);
        hairGrad.addColorStop(0.65, spec.hairHex);
        hairGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'soft-light';
        ctx.globalAlpha = spec.hairTintOpacity;
        ctx.fillStyle = hairGrad;
        ctx.fillRect(0, 0, W, H * 0.55);
        ctx.restore();

        // 4. Iris tint & specular catchlight
        const eyeY = posY(spec.base.cal.eyeY);
        const eyesX = [mirrorX(spec.base.cal.leftEyeX), mirrorX(spec.base.cal.rightEyeX)];
        for (const ex of eyesX) {
          ctx.save();
          ctx.globalCompositeOperation = 'color';
          ctx.globalAlpha = 0.65;
          const irisGrad = ctx.createRadialGradient(ex, eyeY, 1, ex, eyeY, 9);
          irisGrad.addColorStop(0, spec.eyeHex);
          irisGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = irisGrad;
          ctx.beginPath();
          ctx.arc(ex, eyeY, 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ex - 2, eyeY - 2, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 5. Special Traits
        if (spec.traits.scar) {
          const sxPos = eyesX[1];
          ctx.save();
          ctx.strokeStyle = 'rgba(130, 42, 46, 0.55)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sxPos - 8, eyeY - 16);
          ctx.lineTo(sxPos + 10, eyeY + 26);
          ctx.stroke();
          ctx.restore();
        }

        if (spec.traits.neckTattoo) {
          const ny = posY(spec.base.cal.neckY);
          const nx = mirrorX(51);
          ctx.save();
          ctx.globalCompositeOperation = 'multiply';
          ctx.strokeStyle = 'rgba(20, 26, 30, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(nx - 12, ny);
          ctx.quadraticCurveTo(nx, ny - 8, nx + 14, ny + 2);
          ctx.moveTo(nx - 6, ny + 8);
          ctx.quadraticCurveTo(nx + 4, ny + 14, nx + 12, ny + 8);
          ctx.stroke();
          ctx.restore();
        }

        if (spec.traits.glasses) {
          ctx.save();
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(eyesX[0], eyeY, 18, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(eyesX[1], eyeY, 18, 13, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(eyesX[0] + 18, eyeY);
          ctx.lineTo(eyesX[1] - 18, eyeY);
          ctx.stroke();
          ctx.restore();
        }

        // 6. Atmospheric cinematic lighting
        ctx.save();
        ctx.globalCompositeOperation = 'soft-light';
        ctx.globalAlpha = spec.lightingMode === 'modern' ? 0.14 : 0.34;
        const lightGrad = ctx.createRadialGradient(
          W * (spec.lightingMode === 'candlelight' ? 0.2 : 0.78),
          H * 0.24,
          10,
          W * 0.5,
          H * 0.45,
          W * 0.88,
        );
        lightGrad.addColorStop(0, spec.lightingGlowHex);
        lightGrad.addColorStop(1, 'rgba(11,9,10,0.85)');
        ctx.fillStyle = lightGrad;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(spec.base.url);
      }
    };

    img.onerror = () => resolve(spec.base.url);
    img.src = spec.base.url;
  });
}
