import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  GitFork,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  SwitchCamera,
  Unlock,
  Upload,
  UserPlus,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterAttributes,
  CharacterProfile,
  CharacterRelation,
  Novel,
  RelationType,
  UserAccount,
} from '../types';
import {
  buildCompositePortraitDataUrl,
  CharacterCompositePortrait,
} from './CharacterCompositePortrait';
import {
  bakePhotorealisticPortraitDataUrl,
  rankPhotorealisticBases,
} from '../utils/photorealisticPortrait';
import {
  getLocalPortraitFallback,
  handleImgFallback,
  resolveSafePortraitUrl,
} from '../utils/fallbackImages';
import { loadSavedTreeState, saveTreeStateToStorage } from '../utils/treeStorage';

interface CharacterSaveResult {
  ok: boolean;
  error?: string;
}

interface CharacterStudioModalProps {
  novel: Novel;
  currentReadingChapter: number;
  onClose: () => void;
  onAddCharacter: (
    novelId: string,
    char: CharacterProfile,
    relation?: CharacterRelation,
  ) => Promise<CharacterSaveResult> | void;
  onAddRelation: (novelId: string, rel: CharacterRelation) => void;
  onUpdateCharacterPortraits: (
    novelId: string,
    characterId: string,
    frontalUrl?: string,
    profileUrl?: string,
  ) => Promise<CharacterSaveResult> | void;
  currentUser?: UserAccount | null;
  isAuthorOrCreator?: boolean;
}

const AI_PORTRAIT_GALLERY: Array<{ id: string; label: string; tag: string; url: string }> = [
  {
    id: 'ai_studio_w_slim',
    label: 'Delgada Editorial',
    tag: 'Mujer · Vestido tintable',
    url: '/src/assets/images/studio_woman_slim_1796014405408.jpg',
  },
  {
    id: 'ai_studio_w_ath',
    label: 'Atlética Gótica',
    tag: 'Mujer · Corsé y abrigo',
    url: '/src/assets/images/studio_woman_athletic_1796014406068.jpg',
  },
  {
    id: 'ai_studio_w_curvy',
    label: 'Curvy / Robusta',
    tag: 'Mujer · Satén romántico',
    url: '/src/assets/images/studio_woman_curvy_1796014404760.jpg',
  },
  {
    id: 'ai_studio_m_slim',
    label: 'Delgado Nocturno',
    tag: 'Hombre · Dark Academia',
    url: '/src/assets/images/studio_man_slim_1796014406499.jpg',
  },
  {
    id: 'ai_studio_m_ath',
    label: 'Atlético Cuero',
    tag: 'Hombre · Musculoso',
    url: '/src/assets/images/studio_man_athletic_1796014406647.jpg',
  },
  {
    id: 'ai_studio_m_rob',
    label: 'Robusto con Barba',
    tag: 'Hombre · Luz de vela',
    url: '/src/assets/images/studio_man_robust_1796014407912.jpg',
  },
  {
    id: 'ai_camila',
    label: 'Carmesí y Terciopelo',
    tag: 'Mujer · Dark Romance',
    url: '/src/assets/images/char_camila_delgado_1795758693849.jpg',
  },
  {
    id: 'ai_dante',
    label: 'Dante Nocturno',
    tag: 'Hombre · Ojos grises',
    url: '/src/assets/images/char_dante_alvarez_1795758693217.jpg',
  },
  {
    id: 'ai_lyra',
    label: 'Lyra del Farol',
    tag: 'Mujer · Gótico',
    url: '/src/assets/images/char_lyra_sombra_1795758695715.jpg',
  },
  {
    id: 'ai_kael',
    label: 'Kael Guerrero',
    tag: 'Hombre · Fantasía',
    url: '/src/assets/images/char_kael_valkor_1795758695103.jpg',
  },
  {
    id: 'ai_olive_red',
    label: 'Gala Escarlata',
    tag: 'Mujer · Pelo negro',
    url: '/src/assets/images/portrait_olive_red_dress_1795770238033.jpg',
  },
  {
    id: 'ai_blonde_w',
    label: 'Rubia Clásica',
    tag: 'Mujer · Ojos azules',
    url: '/src/assets/images/portrait_blonde_woman_1795770222377.jpg',
  },
  {
    id: 'ai_redhead_w',
    label: 'Pelirroja Gótica',
    tag: 'Mujer · Ojos verdes',
    url: '/src/assets/images/portrait_redhead_woman_1795770224305.jpg',
  },
  {
    id: 'ai_silver_w',
    label: 'Fantasía Plateada',
    tag: 'Fantasía · Élfica',
    url: '/src/assets/images/portrait_silver_fantasy_1795770223390.jpg',
  },
  {
    id: 'ai_black_w',
    label: 'Morena Imperial',
    tag: 'Mujer · Terciopelo',
    url: '/src/assets/images/portrait_black_woman_1795770238496.jpg',
  },
  {
    id: 'ai_blonde_m',
    label: 'Rubio Aristócrata',
    tag: 'Hombre · Ojos azules',
    url: '/src/assets/images/portrait_blonde_man_1795770237090.jpg',
  },
  {
    id: 'ai_black_m',
    label: 'Moreno con Barba',
    tag: 'Hombre · Ojos ámbar',
    url: '/src/assets/images/portrait_black_man_1795770223823.jpg',
  },
];

const RELATION_COLORS: Record<RelationType, string> = {
  Padres: '#93C5FD',
  Hermanos: '#6EE7B7',
  Pareja: '#D4AF37',
  Aliados: '#C084FC',
  Rivales: '#F87171',
};

const STEP_TABS = [
  '1. Género y complexión',
  '2. Edad y piel',
  '3. Rostro y expresión',
  '4. Cabello',
  '5. Ojos',
  '6. Rasgos especiales',
  '7. Vestimenta y ambiente',
];

const INITIAL_ATTRS: CharacterAttributes = {
  gender: 'Mujer',
  build: 'Delgada',
  ageGroup: '24-27 años',
  skinTone: 'Oliva clara',
  faceShape: 'Ovalada',
  expression: 'Serena y enigmática',
  hairStyle: 'Ondulado',
  hairLength: 'Largo',
  hairColor: 'Negro azabache',
  eyeShape: 'Almendrados',
  eyeColor: 'Ámbar dorado',
  specialTraits: [],
  wardrobe: 'Vestido rojo',
  atmosphere: 'Dark Romance',
};

const SKIN_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Porcelana fría', hex: '#FBE3D6' },
  { label: 'Oliva clara', hex: '#E7BC9B' },
  { label: 'Trigueña cálida', hex: '#C58962' },
  { label: 'Morena profunda', hex: '#78442D' },
];

const HAIR_COLOR_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Negro azabache', hex: '#16141A' },
  { label: 'Castaño oscuro', hex: '#4E2D1E' },
  { label: 'Rubio ceniza', hex: '#D8BD7C' },
  { label: 'Plata / Blanco', hex: '#E3E6EE' },
  { label: 'Cobrizo oscuro', hex: '#9C381E' },
];

const EYE_COLOR_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Ámbar dorado', hex: '#B87721' },
  { label: 'Gris tormenta', hex: '#5C6B78' },
  { label: 'Azul acero', hex: '#2B5C8F' },
  { label: 'Verde esmeralda', hex: '#1F7A53' },
  { label: 'Violeta plateado', hex: '#6D4C92' },
  { label: 'Negro profundo', hex: '#1A171C' },
];

const WARDROBE_PRESETS: string[] = [
  'Vestido rojo',
  'Vestido negro',
  'Traje negro',
  'Camisa blanca clásica',
  'Corsé borgoña',
  'Capa de fantasía',
  'Vestido de gala dorado',
  'Chaqueta de cuero',
];

const CLOTHING_COLOR_SWATCHES: Array<{ label: string; word: string; hex: string }> = [
  { label: 'Rojo', word: 'rojo', hex: '#9B111E' },
  { label: 'Carmesí', word: 'carmesí', hex: '#C1121F' },
  { label: 'Borgoña', word: 'borgoña', hex: '#6A1525' },
  { label: 'Negro', word: 'negro', hex: '#1B191C' },
  { label: 'Blanco', word: 'blanco', hex: '#F1ECE4' },
  { label: 'Azul', word: 'azul', hex: '#254E8A' },
  { label: 'Esmeralda', word: 'verde esmeralda', hex: '#1E563B' },
  { label: 'Dorado', word: 'dorado', hex: '#C59B27' },
  { label: 'Violeta', word: 'violeta', hex: '#5B2B72' },
];

async function readPortraitFileAsDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer la imagen.'));
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const targetSize = 150;
      const srcW = img.naturalWidth || targetSize;
      const srcH = img.naturalHeight || targetSize;
      const side = Math.min(srcW, srcH);
      const sx = Math.max(0, (srcW - side) / 2);
      const sy = Math.max(0, (srcH - side) / 4);

      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#0B090A';
      ctx.fillRect(0, 0, targetSize, targetSize);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
      try {
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function captureVideoFrameAsDataUrl(videoEl: HTMLVideoElement): string | null {
  const vw = videoEl.videoWidth || 150;
  const vh = videoEl.videoHeight || 150;
  if (vw <= 0 || vh <= 0) return null;
  const targetSize = 150;
  const side = Math.min(vw, vh);
  const sx = Math.max(0, (vw - side) / 2);
  const sy = Math.max(0, (vh - side) / 4);
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0B090A';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(videoEl, sx, sy, side, side, 0, 0, targetSize, targetSize);
  try {
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch {
    return null;
  }
}

export const CharacterStudioModal: React.FC<CharacterStudioModalProps> = ({
  novel,
  currentReadingChapter,
  onClose,
  onAddCharacter,
  onAddRelation,
  onUpdateCharacterPortraits,
  currentUser,
  isAuthorOrCreator,
}) => {
  const esAutorDeEstaObra = Boolean(
    isAuthorOrCreator !== undefined
      ? isAuthorOrCreator
      : currentUser &&
          currentUser.id !== 'guest' &&
          (currentUser.id === novel.authorId ||
            (Boolean(novel.authorEmail) &&
              Boolean(currentUser.email) &&
              currentUser.email.trim().toLowerCase() === novel.authorEmail!.trim().toLowerCase()) ||
            (Boolean(novel.coAuthorEmail) &&
              Boolean(currentUser.email) &&
              currentUser.email.trim().toLowerCase() === novel.coAuthorEmail!.trim().toLowerCase()) ||
            currentUser.isCreator === true),
  );
  const isAuthor = esAutorDeEstaObra;

  const [treeCharacters, setTreeCharacters] = useState<CharacterProfile[]>(() => {
    const saved = loadSavedTreeState(novel.id);
    return saved ? saved.characters : novel.characters ?? [];
  });
  const [treeRelations, setTreeRelations] = useState<CharacterRelation[]>(() => {
    const saved = loadSavedTreeState(novel.id);
    return saved ? saved.relations : novel.relations ?? [];
  });

  const displayCharacters = useMemo(() => {
    if (isAuthor) return treeCharacters;
    return treeCharacters.filter((c) => !c.isSecret || c.secretUnlocked);
  }, [treeCharacters, isAuthor]);

  const displayRelations = useMemo(() => {
    if (isAuthor) return treeRelations;
    return treeRelations.filter((r) => !r.isSecret || r.secretUnlocked);
  }, [treeRelations, isAuthor]);

  const handleToggleRelationSecret = (relId: string) => {
    if (!isAuthor) return;
    const nextRels = treeRelations.map((r) => {
      if (r.id === relId) {
        const nextSecret = !r.isSecret;
        return {
          ...r,
          isSecret: nextSecret,
          secretUnlocked: nextSecret ? false : undefined,
        };
      }
      return r;
    });
    setTreeRelations(nextRels);
    saveTreeStateToStorage(novel.id, {
      characters: treeCharacters,
      relations: nextRels,
    });
  };

  const handleToggleCharacterSecret = (charId: string) => {
    if (!isAuthor) return;
    const nextChars = treeCharacters.map((c) => {
      if (c.id === charId) {
        const nextSecret = !c.isSecret;
        return {
          ...c,
          isSecret: nextSecret,
          secretUnlocked: nextSecret ? false : undefined,
        };
      }
      return c;
    });
    setTreeCharacters(nextChars);
    saveTreeStateToStorage(novel.id, {
      characters: nextChars,
      relations: treeRelations,
    });
  };

  const handleDeleteRelation = (relId: string) => {
    if (!isAuthor) return;
    const nextRels = treeRelations.filter((r) => r.id !== relId);
    setTreeRelations(nextRels);
    saveTreeStateToStorage(novel.id, {
      characters: treeCharacters,
      relations: nextRels,
    });
  };

  const [studioTab, setStudioTab] = useState<'tree' | 'creator'>('tree');
  const [selectedCharId, setSelectedCharId] = useState<string>(displayCharacters[0]?.id ?? '');
  const [portraitView, setPortraitView] = useState<'frontal' | 'perfil'>('frontal');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [revealedSpoilerIds, setRevealedSpoilerIds] = useState<string[]>([]);

  // Interactive Tree Dragging & Layout saving state (Author-only)
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingCharId, setDraggingCharId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [layoutSavedMsg, setLayoutSavedMsg] = useState<string | null>(null);

  const getSvgPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const svgPoint = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.round(svgPoint.x),
      y: Math.round(svgPoint.y),
    };
  };

  const handleNodePointerDown = (charId: string, e: React.PointerEvent) => {
    if (!isAuthor) return;
    const char = treeCharacters.find((c) => c.id === charId);
    if (!char) return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (pt) {
      setDragOffset({
        x: pt.x - char.position.x,
        y: pt.y - char.position.y,
      });
    }
    setDraggingCharId(charId);
    setSelectedCharId(charId);
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isAuthor || !draggingCharId) return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    const targetX = Math.max(55, Math.min(745, pt.x - dragOffset.x));
    const targetY = Math.max(55, Math.min(395, pt.y - dragOffset.y));
    setTreeCharacters((prev) =>
      prev.map((c) =>
        c.id === draggingCharId ? { ...c, position: { x: targetX, y: targetY } } : c,
      ),
    );
  };

  const handleNodePointerUp = (e: React.PointerEvent) => {
    if (!isAuthor || !draggingCharId) return;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDraggingCharId(null);
    saveTreeStateToStorage(novel.id, {
      characters: treeCharacters,
      relations: treeRelations,
    });
    setLayoutSavedMsg('✓ Posiciones y fotos guardadas');
    setTimeout(() => setLayoutSavedMsg(null), 3000);
  };

  const handleSaveTreeLayout = () => {
    saveTreeStateToStorage(novel.id, {
      characters: treeCharacters,
      relations: treeRelations,
    });
    setLayoutSavedMsg('✓ Posiciones y fotos guardadas');
    setTimeout(() => setLayoutSavedMsg(null), 3000);
  };

  // Existing character photo edit controls & Profile Image Selector
  const treeFileInputRef = useRef<HTMLInputElement | null>(null);
  const treeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const [treeUrlInput, setTreeUrlInput] = useState('');
  const [treeTraitsInput, setTreeTraitsInput] = useState('');
  const [treeCandidateIdx, setTreeCandidateIdx] = useState(0);
  const [treeSelectorTab, setTreeSelectorTab] = useState<'ia' | 'camara' | 'archivo'>('ia');
  const [stagedPortraits, setStagedPortraits] = useState<{
    charId: string;
    frontal?: string;
    perfil?: string;
  } | null>(null);
  const [savingPortraitFirestore, setSavingPortraitFirestore] = useState(false);
  const [portraitSaveMsg, setPortraitSaveMsg] = useState<string | null>(null);

  // Camera live viewfinder state (works on mobile & desktop with native capture fallback)
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [cameraTarget, setCameraTarget] = useState<'tree' | 'creator' | null>(null);
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraOpening, setCameraOpening] = useState(false);

  // Relation builder in tree
  const [relFrom, setRelFrom] = useState(displayCharacters[0]?.id ?? '');
  const [relTo, setRelTo] = useState(displayCharacters[1]?.id ?? '');
  const [relType, setRelType] = useState<RelationType>('Aliados');
  const [relLabel, setRelLabel] = useState('');
  const [relIsSecret, setRelIsSecret] = useState(false);

  // 7-step Creator state + Smart Trait Search + Custom Upload/Camera/AI
  const creatorFileInputRef = useRef<HTMLInputElement | null>(null);
  const creatorCameraInputRef = useRef<HTMLInputElement | null>(null);
  const [creatorSelectorTab, setCreatorSelectorTab] = useState<'ia' | 'camara' | 'archivo'>('ia');
  const [savingNewChar, setSavingNewChar] = useState(false);
  const [creatorStep, setCreatorStep] = useState(0);
  const [charName, setCharName] = useState('');
  const [charRole, setCharRole] = useState('Protagonista');
  const [charAge, setCharAge] = useState(26);
  const [charHeight, setCharHeight] = useState('1,72 m');
  const [charPersonality, setCharPersonality] = useState('');
  const [charSecretTitle, setCharSecretTitle] = useState('');
  const [charSecretDesc, setCharSecretDesc] = useState('');
  const [charSecretChapter, setCharSecretChapter] = useState(3);
  const [attrs, setAttrs] = useState<CharacterAttributes>(INITIAL_ATTRS);
  const [customTraitsQuery, setCustomTraitsQuery] = useState('');
  const [creatorUrlInput, setCreatorUrlInput] = useState('');
  const [framing, setFraming] = useState<'medio_cuerpo' | 'cuerpo_entero'>('medio_cuerpo');
  const [genView, setGenView] = useState<'frontal' | 'perfil'>('frontal');
  const [generatedFrontal, setGeneratedFrontal] = useState<string | null>(null);
  const [generatedPerfil, setGeneratedPerfil] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'composite' | 'ai'>('composite');
  const [generatingImg, setGeneratingImg] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [candidateIndex, setCandidateIndex] = useState(0);

  const currentAttrsSignature = JSON.stringify({
    attrs,
    traits: [...attrs.specialTraits].sort(),
    framing,
    customTraitsQuery,
  });

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setCameraTarget(null);
  };

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((track) => track.stop());
        cameraStreamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraTarget || !cameraVideoRef.current || !cameraStreamRef.current) return;
    cameraVideoRef.current.srcObject = cameraStreamRef.current;
    cameraVideoRef.current.play().catch(() => {});
  }, [cameraTarget]);

  useEffect(() => {
    setPreviewMode('composite');
    setCandidateIndex(0);
  }, [currentAttrsSignature]);

  useEffect(() => {
    setTreeCandidateIdx(0);
    setTreeTraitsInput('');
    setTreeUrlInput('');
    setStagedPortraits(null);
    setPortraitSaveMsg(null);
    setGenError(null);
    stopCameraStream();
  }, [selectedCharId]);

  useEffect(() => {
    stopCameraStream();
  }, [studioTab]);

  const selectedChar = displayCharacters.find((c) => c.id === selectedCharId) ?? displayCharacters[0];

  const STRICT_GENDER_EN: Record<string, string> = {
    Mujer: 'woman, female',
    Hombre: 'man, male',
    'No binario': 'non-binary person, androgynous',
  };

  const STRICT_BUILD_EN: Record<string, string> = {
    Esbelta: 'slim slender body build',
    'Atlética y estilizada': 'athletic toned body build',
    Musculosa: 'muscular strong body build',
    'Curvilínea / Robusta': 'curvy, plus-size body build',
  };

  const STRICT_AGE_EN: Record<string, string> = {
    '19-23 años': '21 years old young adult',
    '24-27 años': '25 years old adult',
    '28-32 años': '30 years old adult',
    '28-35 años': '31 years old adult',
    '36-50 años': '42 years old adult',
  };

  const STRICT_SKIN_EN: Record<string, string> = {
    'Porcelana fría': 'fair porcelain skin',
    'Oliva clara': 'light olive skin',
    'Trigueña cálida': 'warm tan skin',
    'Trigueño pálido': 'pale warm olive skin',
    'Morena profunda': 'deep dark brown skin',
    'Clara cálida con pecas suaves': 'fair warm skin with soft freckles',
  };

  const STRICT_FACE_EN: Record<string, string> = {
    Ovalada: 'oval face shape',
    'Ovalada delicada': 'delicate oval face shape',
    'Angulosa y marcada': 'sharp angular defined face shape',
    'Angulosa y delicada': 'delicate angular face shape',
    'Mandíbula marcada y angulosa': 'defined angular jawline face',
    Corazón: 'heart-shaped face',
    'Cuadrada firme': 'firm square jawline face',
  };

  const STRICT_EXPRESSION_EN: Record<string, string> = {
    'Serena y enigmática': 'calm enigmatic expression',
    'Mirada enigmática y segura': 'calm confident enigmatic expression',
    'Intensa y severa': 'intense serious expression',
    'Seria, intensa y contenida': 'serious intense restrained expression',
    'Sonrisa sutil': 'subtle gentle smile',
    Melancólica: 'melancholic thoughtful expression',
    'Mirada desafiante y cálida': 'confident warm gaze',
  };

  const STRICT_HAIR_STYLE_EN: Record<string, string> = {
    'Ondas sueltas': 'loose wavy hair',
    'Ondas largas sueltas': 'loose wavy hair',
    'Ondas sueltas naturales': 'natural loose wavy hair',
    'Lacio pulcro': 'straight hair',
    'Trenza lateral': 'side braided hair',
    'Recogido clásico': 'classic updo hairstyle',
    'Despeinado elegante': 'elegantly tousled hair',
  };

  const STRICT_HAIR_LENGTH_EN: Record<string, string> = {
    Corto: 'short',
    'Corto con volumen': 'short voluminous',
    Medio: 'medium-length',
    Largo: 'long',
    'Largo sobre los hombros': 'long shoulder-length',
    'Muy largo': 'very long',
  };

  const STRICT_HAIR_COLOR_EN: Record<string, string> = {
    'Negro azabache': 'jet black',
    'Negro espresso': 'espresso black',
    'Castaño oscuro': 'dark brown',
    'Rubio ceniza': 'ash blonde',
    'Plata / Blanco': 'silver white',
    'Cobrizo oscuro': 'dark auburn copper',
  };

  const STRICT_EYE_SHAPE_EN: Record<string, string> = {
    Almendrados: 'almond-shaped',
    'Almendrados profundos': 'deep almond-shaped',
    'Almendrados expresivos': 'expressive almond-shaped',
    'Rasgados felinos': 'cat-like slanted',
    'Rasgados profundos': 'deep slanted',
    'Grandes profundos': 'large deep-set',
    Hundidos: 'deep-set',
  };

  const STRICT_EYE_COLOR_EN: Record<string, string> = {
    'Ámbar dorado': 'golden amber eyes',
    'Gris tormenta': 'storm grey eyes',
    'Azul acero': 'steel blue eyes',
    'Verde esmeralda': 'emerald green eyes',
    'Violeta plateado': 'silver-violet eyes',
    'Negro profundo': 'deep black eyes',
  };

  const STRICT_SPECIAL_TRAIT_EN: Record<string, string> = {
    'Cicatriz en ceja o mejilla': 'subtle scar on eyebrow or cheek',
    'Tatuajes sutiles en cuello': 'subtle neck tattoo',
    'Pecas sutiles': 'light freckles',
    'Gafas de montura fina': 'thin-rimmed eyeglasses',
    'Ojeras marcadas': 'prominent dark under-eye circles',
    'Ojeras sutiles': 'soft under-eye shadows',
    'Lunar bajo el ojo': 'small beauty mark under eye',
    'Barba cuidada': 'neat trimmed beard',
    'Barba espesa': 'full dark beard',
    'Anillo de sello dorado': 'gold signet ring',
    'Pendientes de oro antiguo': 'vintage gold earrings',
  };

  const STRICT_ATMOSPHERE_EN: Record<string, string> = {
    'Dark Romance': 'romantic moody studio lighting',
    Moderno: 'modern contemporary studio lighting',
    'Fantasía épica': 'epic fantasy dramatic lighting',
    Gala: 'warm golden evening gala lighting',
    Gótico: 'gothic atmospheric lighting',
  };

  const translateWardrobeToEn = (raw: string): string => {
    const cleaned = raw.replace(/[#/?&%]+/g, ' ').trim();
    if (!cleaned) return 'wearing a casual outfit';

    const garmentTranslations: Array<[RegExp, string]> = [
      [/\bvestido\b/gi, 'dress'],
      [/\bfalda\b/gi, 'skirt'],
      [/\bblusa\b/gi, 'blouse'],
      [/\bcamisa\b/gi, 'shirt'],
      [/\bcamiseta\b|\bremera\b/gi, 't-shirt'],
      [/\bpantal[oó]n(?:es)?\b/gi, 'trousers'],
      [/\btraje\b/gi, 'suit'],
      [/\babrigo\b|\btapado\b/gi, 'coat'],
      [/\bchaqueta\b|\bcampera\b/gi, 'jacket'],
      [/\bcors[eé]\b/gi, 'corset'],
      [/\bcapa\b/gi, 'cloak'],
      [/\bsu[eé]ter\b|\bbuzo\b/gi, 'sweater'],
      [/\bt[uú]nica\b/gi, 'tunic'],
    ];

    const adjectiveTranslations: Array<[RegExp, string]> = [
      [/\brojo\b|\broja\b/gi, 'red'],
      [/\bcarmes[ií]\b/gi, 'crimson'],
      [/\bborgo[ñn]a\b/gi, 'burgundy'],
      [/\bnegro\b|\bnegra\b/gi, 'black'],
      [/\bblanco\b|\bblanca\b/gi, 'white'],
      [/\bmarfil\b/gi, 'ivory'],
      [/\bazul\b/gi, 'blue'],
      [/\bverde\b/gi, 'green'],
      [/\bamarillo\b|\bamarilla\b/gi, 'yellow'],
      [/\brosa\b|\brosado\b|\brosada\b/gi, 'pink'],
      [/\bmorado\b|\bmorada\b|\bp[uú]rpura\b|\bvioleta\b/gi, 'purple'],
      [/\bnaranja\b/gi, 'orange'],
      [/\bgris\b/gi, 'grey'],
      [/\bmarr[oó]n\b|\bcaf[eé]\b/gi, 'brown'],
      [/\bdorado\b|\bdorada\b/gi, 'gold'],
      [/\bplateado\b|\bplateada\b/gi, 'silver'],
      [/\boscuro\b|\boscura\b/gi, 'dark'],
      [/\bclaro\b|\bclara\b/gi, 'light'],
      [/\bterciopelo\b/gi, 'velvet'],
      [/\bseda\b/gi, 'silk'],
      [/\bcuero\b/gi, 'leather'],
      [/\bencaje\b/gi, 'lace'],
      [/\balgod[oó]n\b/gi, 'cotton'],
      [/\blana\b/gi, 'wool'],
      [/\bmezclilla\b|\bjean\b/gi, 'denim'],
      [/\belegante\b/gi, 'elegant'],
      [/\bcl[aá]sico\b|\bcl[aá]sica\b/gi, 'classic'],
      [/\bestructurado\b|\bestructurada\b/gi, 'tailored'],
      [/\blargo\b|\blarga\b/gi, 'long'],
      [/\bcorto\b|\bcorta\b/gi, 'short'],
      [/\bescotado\b|\bescotada\b/gi, 'v-neck'],
      [/\bde corte cl[aá]sico\b/gi, 'classic cut'],
      [/\bde\b|\bcon\b|\bsobre\b|\by\b/gi, ' '],
    ];

    let text = cleaned;
    const foundGarments: string[] = [];
    const foundModifiers: string[] = [];

    for (const [pattern, enWord] of garmentTranslations) {
      if (pattern.test(text)) {
        foundGarments.push(enWord);
        text = text.replace(pattern, ' ');
      }
    }

    for (const [pattern, enWord] of adjectiveTranslations) {
      if (pattern.test(text)) {
        if (enWord.trim()) foundModifiers.push(enWord.trim());
        text = text.replace(pattern, ' ');
      }
    }

    const leftover = text.replace(/\s+/g, ' ').trim();
    const parts = [...foundModifiers, ...foundGarments, leftover].filter(Boolean);
    const phrase = parts.join(' ').replace(/\s+/g, ' ').trim() || 'casual outfit';
    const singularArticle = foundGarments.includes('trousers') ? '' : 'a ';
    return `wearing ${singularArticle}${phrase}`.replace(/\s+/g, ' ').trim();
  };

  const buildSpanishTraitsSummary = (
    targetAttrs: CharacterAttributes,
    targetView: 'frontal' | 'perfil',
    targetFraming: 'medio_cuerpo' | 'cuerpo_entero',
    extraQuery = '',
  ): string => {
    const traitsText =
      targetAttrs.specialTraits.length > 0
        ? targetAttrs.specialTraits.join(', ')
        : 'sin rasgos especiales';
    const wardrobeText = targetAttrs.wardrobe.trim() || 'vestimenta casual';
    const viewText = targetView === 'perfil' ? 'Perfil lateral' : 'Frontal';
    const framingText = targetFraming === 'cuerpo_entero' ? 'Cuerpo entero' : 'Medio cuerpo';

    return [
      targetAttrs.gender,
      `complexión ${targetAttrs.build}`,
      targetAttrs.ageGroup,
      `piel ${targetAttrs.skinTone}`,
      `rostro ${targetAttrs.faceShape}`,
      `expresión ${targetAttrs.expression}`,
      `cabello ${targetAttrs.hairStyle} (${targetAttrs.hairLength}, ${targetAttrs.hairColor})`,
      `ojos ${targetAttrs.eyeShape} (${targetAttrs.eyeColor})`,
      `rasgos: ${traitsText}`,
      `vestimenta: ${wardrobeText}`,
      `ambiente ${targetAttrs.atmosphere}`,
      extraQuery.trim() ? `búsqueda extra: ${extraQuery.trim()}` : '',
      `${viewText} · ${framingText}`,
    ]
      .filter(Boolean)
      .join(', ');
  };

  const stageTreePortrait = (charId: string, view: 'frontal' | 'perfil', imageUrl: string) => {
    setPortraitSaveMsg(null);
    setGenError(null);
    setStagedPortraits((prev) => {
      const base = prev && prev.charId === charId ? prev : { charId };
      return {
        ...base,
        frontal: view === 'frontal' ? imageUrl : base.frontal,
        perfil: view === 'perfil' ? imageUrl : base.perfil,
      };
    });
  };

  const handleSaveStagedPortraitsToFirestore = async () => {
    if (!isAuthor) return;
    if (!selectedChar || !stagedPortraits || stagedPortraits.charId !== selectedChar.id) return;
    if (!stagedPortraits.frontal && !stagedPortraits.perfil) return;
    setSavingPortraitFirestore(true);
    setGenError(null);
    setPortraitSaveMsg(null);
    try {
      const nextChars = treeCharacters.map((c) =>
        c.id === selectedChar.id
          ? {
              ...c,
              portraitUrl: stagedPortraits.frontal ?? c.portraitUrl,
              profilePortraitUrl: stagedPortraits.perfil ?? c.profilePortraitUrl,
            }
          : c,
      );
      setTreeCharacters(nextChars);
      saveTreeStateToStorage(novel.id, {
        characters: nextChars,
        relations: treeRelations,
      });
      const result = await onUpdateCharacterPortraits(
        novel.id,
        selectedChar.id,
        stagedPortraits.frontal,
        stagedPortraits.perfil,
      );
      setStagedPortraits(null);
      if (result && result.ok === false) {
        setPortraitSaveMsg('Foto guardada en el dispositivo ✓');
      } else {
        setPortraitSaveMsg('Imagen de perfil guardada permanentemente ✓');
      }
    } finally {
      setSavingPortraitFirestore(false);
    }
  };

  const openCameraCapture = async (
    target: 'tree' | 'creator',
    facing: 'user' | 'environment' = cameraFacingMode,
  ) => {
    setGenError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      if (target === 'tree') treeCameraInputRef.current?.click();
      else creatorCameraInputRef.current?.click();
      return;
    }

    stopCameraStream();
    setCameraOpening(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraFacingMode(facing);
      setCameraTarget(target);
    } catch {
      // Fallback to native device camera file input when live camera permission is denied/unavailable
      if (target === 'tree') treeCameraInputRef.current?.click();
      else creatorCameraInputRef.current?.click();
    } finally {
      setCameraOpening(false);
    }
  };

  const handleCaptureCameraPhoto = () => {
    if (!cameraVideoRef.current || !cameraTarget) return;
    const dataUrl = captureVideoFrameAsDataUrl(cameraVideoRef.current);
    if (!dataUrl) {
      setGenError('No se pudo capturar la foto desde la cámara. Probá nuevamente.');
      return;
    }
    const target = cameraTarget;
    stopCameraStream();
    if (target === 'tree' && selectedChar) {
      stageTreePortrait(selectedChar.id, portraitView, dataUrl);
    } else if (target === 'creator') {
      if (genView === 'frontal') {
        setGeneratedFrontal(dataUrl);
      } else {
        setGeneratedPerfil(dataUrl);
      }
      setPreviewMode('ai');
    }
  };

  const handleApplyInternalPhotorealisticPortrait = async (
    targetView: 'frontal' | 'perfil',
    existingChar?: CharacterProfile,
    advanceBase = false,
  ) => {
    if (generatingImg) return;
    setGeneratingImg(true);
    setGenError(null);
    const targetAttrs = existingChar ? existingChar.attributes : attrs;
    const extraTraits = existingChar ? treeTraitsInput : customTraitsQuery;

    try {
      const ranked = rankPhotorealisticBases(targetAttrs, extraTraits);
      const currentIdx = existingChar ? treeCandidateIdx : candidateIndex;
      const nextIdx = advanceBase
        ? (currentIdx + 1) % Math.max(1, ranked.length)
        : currentIdx % Math.max(1, ranked.length);
      const bakedUrl = await bakePhotorealisticPortraitDataUrl(
        targetAttrs,
        targetView,
        framing,
        extraTraits,
        nextIdx,
      );

      if (existingChar) {
        setTreeCandidateIdx(nextIdx);
        stageTreePortrait(existingChar.id, targetView, bakedUrl);
      } else {
        setCandidateIndex(nextIdx);
        setPreviewMode('composite');
      }
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleCreatorFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setGenError('Seleccioná un archivo de imagen válido (JPG, PNG o WEBP).');
      return;
    }
    setGenError(null);
    try {
      const dataUrl = await readPortraitFileAsDataUrl(file);
      if (genView === 'frontal') {
        setGeneratedFrontal(dataUrl);
      } else {
        setGeneratedPerfil(dataUrl);
      }
      setPreviewMode('ai');
    } catch {
      setGenError('No se pudo cargar la imagen seleccionada.');
    }
  };

  const handleApplyCreatorImageUrl = () => {
    const clean = creatorUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\/|^data:image\/|^\/src\/assets\//i.test(clean)) {
      setGenError('Pegá un enlace válido que empiece con https://.');
      return;
    }
    setGenError(null);
    if (genView === 'frontal') {
      setGeneratedFrontal(clean);
    } else {
      setGeneratedPerfil(clean);
    }
    setPreviewMode('ai');
    setCreatorUrlInput('');
  };

  const handleTreeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedChar) return;
    if (!file.type.startsWith('image/')) {
      setGenError('Seleccioná un archivo de imagen válido (JPG, PNG o WEBP).');
      return;
    }
    setGenError(null);
    try {
      const dataUrl = await readPortraitFileAsDataUrl(file);
      stageTreePortrait(selectedChar.id, portraitView, dataUrl);
    } catch {
      setGenError('No se pudo cargar la imagen desde tu dispositivo.');
    }
  };

  const handleApplyTreeImageUrl = () => {
    if (!selectedChar) return;
    const clean = treeUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\/|^data:image\/|^\/src\/assets\//i.test(clean)) {
      setGenError('Pegá un enlace válido que empiece con https://.');
      return;
    }
    setGenError(null);
    stageTreePortrait(selectedChar.id, portraitView, clean);
    setTreeUrlInput('');
  };

  const handleSaveNewCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthor || savingNewChar) return;
    if (!charName.trim()) {
      setGenError('Asignale un nombre al personaje antes de guardarlo.');
      return;
    }
    setSavingNewChar(true);
    setGenError(null);
    try {
      const idx = displayCharacters.length;
      const useCustomMedia = previewMode === 'ai' && (generatedFrontal || generatedPerfil);
      const [bakedFrontal, bakedPerfil] = await Promise.all([
        bakePhotorealisticPortraitDataUrl(
          attrs,
          'frontal',
          framing,
          customTraitsQuery,
          candidateIndex,
        ),
        bakePhotorealisticPortraitDataUrl(
          attrs,
          'perfil',
          framing,
          customTraitsQuery,
          candidateIndex,
        ),
      ]);
      const defaultFrontal =
        bakedFrontal ||
        buildCompositePortraitDataUrl(attrs, 'frontal', framing, customTraitsQuery, candidateIndex);
      const defaultPerfil =
        bakedPerfil ||
        buildCompositePortraitDataUrl(attrs, 'perfil', framing, customTraitsQuery, candidateIndex);

      const newChar: CharacterProfile = {
        id: `char_${Date.now()}`,
        novelId: novel.id,
        name: charName.trim(),
        role: charRole.trim() || 'Protagonista',
        age: charAge,
        height: charHeight,
        personality: charPersonality.trim() || 'Carácter complejo forjado en las sombras de la historia.',
        portraitUrl: useCustomMedia
          ? generatedFrontal || generatedPerfil || defaultFrontal
          : defaultFrontal,
        profilePortraitUrl: useCustomMedia
          ? generatedPerfil || generatedFrontal || defaultPerfil
          : defaultPerfil,
        attributes: attrs,
        secrets: charSecretTitle.trim()
          ? [
              {
                id: `sec_${Date.now()}`,
                unlockChapter: charSecretChapter,
                title: charSecretTitle.trim(),
                description: charSecretDesc.trim() || 'Secreto clave de la trama.',
              },
            ]
          : [],
        position: {
          x: 160 + (idx % 3) * 230,
          y: 120 + Math.floor(idx / 3) * 190,
        },
      };
      const defaultRel: CharacterRelation | undefined = displayCharacters[0]
        ? {
            id: `rel_${Date.now()}`,
            fromId: displayCharacters[0].id,
            toId: newChar.id,
            type: 'Aliados',
            label: 'Vínculo en la trama',
          }
        : undefined;

      const nextChars = [...treeCharacters, newChar];
      const nextRels = defaultRel ? [...treeRelations, defaultRel] : treeRelations;
      setTreeCharacters(nextChars);
      setTreeRelations(nextRels);
      saveTreeStateToStorage(novel.id, {
        characters: nextChars,
        relations: nextRels,
      });

      await onAddCharacter(novel.id, newChar, defaultRel);
      setSelectedCharId(newChar.id);
      setStudioTab('tree');
      setPortraitSaveMsg('Personaje e imagen guardados permanentemente ✓');
      setCharName('');
      setCharPersonality('');
      setCharSecretTitle('');
      setCharSecretDesc('');
      setGeneratedFrontal(null);
      setGeneratedPerfil(null);
    } finally {
      setSavingNewChar(false);
    }
  };

  const toggleTrait = (trait: string) => {
    setAttrs((prev) => ({
      ...prev,
      specialTraits: prev.specialTraits.includes(trait)
        ? prev.specialTraits.filter((t) => t !== trait)
        : [...prev.specialTraits, trait],
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-6xl rounded-2xl border border-[#D4AF37]/30 bg-[#0B090A] shadow-2xl flex flex-col max-h-[94vh] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#3B161E] bg-[#140F11]">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#D4AF37]">
              Estudio Interno Noctabooks · 100 % Gratis e Ilimitado · {novel.title}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
              Personajes y Árbol Genealógico
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {isAuthor ? (
              <div className="flex rounded-xl border border-[#3B161E] bg-[#0B090A] p-1">
                <button
                  onClick={() => setStudioTab('tree')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    studioTab === 'tree' ? 'bg-[#5C1624] text-[#F5EFE6]' : 'text-[#C9BFAF]'
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Árbol Genealógico</span>
                </button>
                <button
                  onClick={() => setStudioTab('creator')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    studioTab === 'creator' ? 'bg-[#5C1624] text-[#F5EFE6]' : 'text-[#C9BFAF]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Creador 7 Pasos</span>
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 text-xs font-semibold text-[#D4AF37]">
                <GitFork className="w-3.5 h-3.5" />
                <span>Árbol Genealógico · Modo Lectura</span>
              </span>
            )}

            <button
              onClick={onClose}
              className="p-2 text-[#C9BFAF] hover:text-[#F5EFE6]"
              aria-label="Cerrar estudio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {studioTab === 'tree' || !isAuthor ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Interactive Family Tree Map */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    {(Object.keys(RELATION_COLORS) as RelationType[]).map((type) => (
                      <span key={type} className="inline-flex items-center gap-1.5 text-[#C9BFAF]">
                        <span
                          className="w-3 h-0.5 inline-block"
                          style={{ backgroundColor: RELATION_COLORS[type] }}
                        />
                        {type}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {isAuthor && (
                      <>
                        <button
                          type="button"
                          onClick={handleSaveTreeLayout}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#140F11] px-2.5 py-1 text-xs text-[#D4AF37] hover:bg-[#5C1624] transition-colors"
                          title="Guardar las posiciones exactas de las tarjetas en el lienzo"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Guardar acomodo</span>
                        </button>
                        {layoutSavedMsg && (
                          <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-lg animate-fade-in">
                            {layoutSavedMsg}
                          </span>
                        )}
                      </>
                    )}
                    <span className="text-xs text-[#D4AF37] font-mono-tabular">
                      Progreso actual: Cap. {currentReadingChapter}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] relative overflow-x-auto select-none">
                  {isAuthor && (
                    <div className="absolute top-2.5 right-3 z-10 pointer-events-none">
                      <span className="text-[10px] text-[#D4AF37]/80 bg-[#0B090A]/85 px-2 py-0.5 rounded border border-[#3B161E]">
                        Arrastrá los personajes para acomodarlos
                      </span>
                    </div>
                  )}
                  <svg
                    ref={svgRef}
                    viewBox="0 0 800 450"
                    className="w-full min-w-[600px] h-[400px] touch-none"
                    onPointerMove={isAuthor ? handleSvgPointerMove : undefined}
                  >
                    <defs>
                      <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#5C1624" stopOpacity="0.6" />
                        <stop offset="100%" stopColor="#0B090A" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    {/* Relationship Lines */}
                    {displayRelations.map((rel, idx) => {
                      const from = displayCharacters.find((c) => c.id === rel.fromId);
                      const to = displayCharacters.find((c) => c.id === rel.toId);
                      if (!from || !to) return null;
                      const mx = (from.position.x + to.position.x) / 2;
                      const curveLift = idx % 2 === 0 ? -24 : 20;
                      const my = (from.position.y + to.position.y) / 2 + curveLift;
                      const color = RELATION_COLORS[rel.type];
                      const badgeText = (rel.label || rel.type).slice(0, 20);
                      const isSecretLocked = isAuthor && Boolean(rel.isSecret && !rel.secretUnlocked);
                      const badgeW = Math.max(72, badgeText.length * 6.5 + (isSecretLocked ? 32 : 16));
                      return (
                        <g key={rel.id}>
                          <path
                            d={`M ${from.position.x} ${from.position.y} Q ${mx} ${my} ${to.position.x} ${to.position.y}`}
                            fill="none"
                            stroke={isSecretLocked ? '#D97706' : color}
                            strokeWidth="2"
                            strokeDasharray={rel.type === 'Rivales' || isSecretLocked ? '5 4' : undefined}
                            opacity={isSecretLocked ? '0.65' : '0.78'}
                          />
                          <rect
                            x={mx - badgeW / 2}
                            y={my - 10}
                            width={badgeW}
                            height="18"
                            rx="4"
                            fill="#0B090A"
                            stroke={isSecretLocked ? '#D97706' : color}
                            strokeOpacity={isSecretLocked ? '0.9' : '0.5'}
                          />
                          <text
                            x={mx}
                            y={my + 3}
                            textAnchor="middle"
                            fill={isSecretLocked ? '#FBBF24' : color}
                            fontSize="10"
                            fontWeight="600"
                          >
                            {isSecretLocked ? `🔒 ${badgeText}` : badgeText}
                          </text>
                        </g>
                      );
                    })}

                    {/* Character Nodes */}
                    {displayCharacters.map((char) => {
                      const isSel = selectedChar?.id === char.id;
                      const isCharSecret = isAuthor && Boolean(char.isSecret && !char.secretUnlocked);
                      return (
                        <g
                          key={char.id}
                          onPointerDown={isAuthor ? (e) => handleNodePointerDown(char.id, e) : undefined}
                          onPointerUp={isAuthor ? handleNodePointerUp : undefined}
                          onClick={() => {
                            setSelectedCharId(char.id);
                            setZoomLevel(1);
                          }}
                          className={isAuthor ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
                        >
                          <circle
                            cx={char.position.x}
                            cy={char.position.y}
                            r="52"
                            fill="url(#nodeGlow)"
                          />
                          <clipPath id={`clip-${char.id}`}>
                            <circle cx={char.position.x} cy={char.position.y} r="34" />
                          </clipPath>
                          <circle
                            cx={char.position.x}
                            cy={char.position.y}
                            r="37"
                            fill="#0B090A"
                            stroke={isSel ? '#D4AF37' : isCharSecret ? '#D97706' : '#5C1624'}
                            strokeWidth={isSel ? '3' : '2'}
                          />
                          <image
                            href={resolveSafePortraitUrl(char.portraitUrl, char.attributes, 'frontal')}
                            x={char.position.x - 34}
                            y={char.position.y - 34}
                            width="68"
                            height="68"
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#clip-${char.id})`}
                          />
                          {isAuthor && isCharSecret && (
                            <g transform={`translate(${char.position.x + 18}, ${char.position.y - 32})`}>
                              <circle cx="8" cy="8" r="9" fill="#0B090A" stroke="#D4AF37" strokeWidth="1.5" />
                              <text x="8" y="11" textAnchor="middle" fontSize="9">🔒</text>
                            </g>
                          )}
                          <rect
                            x={char.position.x - 68}
                            y={char.position.y + 42}
                            width="136"
                            height="22"
                            rx="6"
                            fill="#0B090A"
                            stroke={isSel ? '#D4AF37' : '#3B161E'}
                          />
                          <text
                            x={char.position.x}
                            y={char.position.y + 57}
                            textAnchor="middle"
                            fill="#F5EFE6"
                            fontSize="11"
                            fontWeight="600"
                          >
                            {char.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Add Relationship Connector & Relaciones creadas list (SOLO Autora / Creadora) */}
                {isAuthor && treeCharacters.length >= 2 && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#3B161E] bg-[#140F11] p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#D4AF37] uppercase tracking-wider">
                          Conectar relación en el árbol
                        </p>
                        <span className="text-[11px] text-[#9C8D80]">
                          Solo la autora puede crear y desbloquear vínculos
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#C9BFAF] mb-1">Personaje 1</label>
                          <select
                            value={relFrom}
                            onChange={(e) => setRelFrom(e.target.value)}
                            className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                          >
                            {treeCharacters.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#C9BFAF] mb-1">Tipo de vínculo</label>
                          <select
                            value={relType}
                            onChange={(e) => setRelType(e.target.value as RelationType)}
                            className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                          >
                            {(Object.keys(RELATION_COLORS) as RelationType[]).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#C9BFAF] mb-1">Personaje 2</label>
                          <select
                            value={relTo}
                            onChange={(e) => setRelTo(e.target.value)}
                            className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6]"
                          >
                            {treeCharacters.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="block text-[10px] text-[#C9BFAF] mb-1">Parentesco / Etiqueta personalizada</label>
                          <input
                            type="text"
                            value={relLabel}
                            onChange={(e) => setRelLabel(e.target.value)}
                            placeholder="Ej. Hermano/a, Madre, Hija, Rival, Esposo"
                            className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6] placeholder-[#6E625B]"
                          />
                        </div>
                        <div className="flex flex-col justify-end">
                          <label className="flex items-center gap-2 cursor-pointer rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-2 text-xs text-[#F5EFE6] hover:border-[#D4AF37]/50">
                            <input
                              type="checkbox"
                              checked={relIsSecret}
                              onChange={(e) => setRelIsSecret(e.target.checked)}
                              className="accent-[#D4AF37] w-3.5 h-3.5"
                            />
                            <span className="flex items-center gap-1 text-[11px] text-[#FAF3E0]">
                              <Lock className="w-3.5 h-3.5 text-amber-400" />
                              <span>🔒 Vínculo secreto (Ocultar a lectores)</span>
                            </span>
                          </label>
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (!relFrom || !relTo || relFrom === relTo) return;
                            const newRel: CharacterRelation = {
                              id: `rel_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                              fromId: relFrom,
                              toId: relTo,
                              type: relType,
                              label: relLabel.trim() || relType,
                              isSecret: relIsSecret,
                              secretUnlocked: false,
                            };
                            const nextRels = [...treeRelations, newRel];
                            setTreeRelations(nextRels);
                            saveTreeStateToStorage(novel.id, {
                              characters: treeCharacters,
                              relations: nextRels,
                            });
                            onAddRelation(novel.id, newRel);
                            setRelLabel('');
                            setRelIsSecret(false);
                            setLayoutSavedMsg('✓ Vínculo creado y guardado');
                            setTimeout(() => setLayoutSavedMsg(null), 3000);
                          }}
                          className="rounded-lg bg-[#5C1624] border border-[#D4AF37]/60 px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] transition-colors"
                        >
                          Conectar relación
                        </button>
                      </div>
                    </div>

                    {/* Lista de Relaciones Creadas (Control de privacidad y borrado) */}
                    {treeRelations.length > 0 && (
                      <div className="rounded-xl border border-[#3B161E] bg-[#140F11] p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-[#D4AF37] uppercase tracking-wider">
                            Relaciones creadas ({treeRelations.length})
                          </p>
                          <span className="text-[11px] text-[#9C8D80]">
                            Control de privacidad y candados anti-spoiler
                          </span>
                        </div>

                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {treeRelations.map((rel) => {
                            const from = treeCharacters.find((c) => c.id === rel.fromId);
                            const to = treeCharacters.find((c) => c.id === rel.toId);
                            if (!from || !to) return null;
                            const isLockedSecret = Boolean(rel.isSecret && !rel.secretUnlocked);

                            return (
                              <div
                                key={rel.id}
                                className="rounded-lg border border-[#3B161E] bg-[#0B090A] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[#F5EFE6] font-medium truncate">
                                    <strong>{from.name}</strong> ↔ <strong>{to.name}</strong>:{' '}
                                    <span className="text-[#D4AF37]">{rel.label || rel.type}</span>
                                  </span>
                                  {isLockedSecret ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-amber-950/70 border border-amber-500/40 px-2 py-0.5 text-[10px] text-amber-300 font-semibold shrink-0">
                                      <Lock className="w-3 h-3" />
                                      <span>Oculto para lectores</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 text-[10px] text-emerald-300 font-semibold shrink-0">
                                      <Unlock className="w-3 h-3" />
                                      <span>Público</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRelationSecret(rel.id)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                      isLockedSecret
                                        ? 'border border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0] hover:bg-[#701B2D]'
                                        : 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:text-[#F5EFE6]'
                                    }`}
                                    title="Alternar si este vínculo está oculto o visible para las lectoras"
                                  >
                                    {isLockedSecret ? (
                                      <>
                                        <Lock className="w-3 h-3 text-[#D4AF37]" />
                                        <span>🔒 Bloqueado (Secreto)</span>
                                      </>
                                    ) : (
                                      <>
                                        <Unlock className="w-3 h-3 text-emerald-400" />
                                        <span>🔓 Desbloqueado (Público)</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRelation(rel.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-[#2D0D14] p-1.5 text-xs text-red-300 hover:bg-[#4D1422] transition-colors"
                                    title="Eliminar este vínculo de la novela"
                                    aria-label="Eliminar relación"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Character Sheet with Zoomable Realistic Portrait & Spoiler-Locked Secrets */}
              <div className="lg:col-span-5">
                {selectedChar ? (
                  <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#D4AF37]">{selectedChar.role}</p>
                        <h3 className="font-display text-3xl font-semibold text-[#F5EFE6]">
                          {selectedChar.name}
                        </h3>
                        <p className="text-xs text-[#C9BFAF] font-mono-tabular mt-0.5">
                          {selectedChar.age} años · Estatura {selectedChar.height}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                          className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-[#D4AF37]"
                          title="Alejar retrato"
                          aria-label="Alejar retrato"
                        >
                          <ZoomOut className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                          className="p-2 rounded-lg border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-[#D4AF37]"
                          title="Acercar retrato"
                          aria-label="Acercar retrato"
                        >
                          <ZoomIn className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Control de Privacidad / Secreto del Personaje (Solo Autora) */}
                    {isAuthor && (
                      <div className="flex items-center gap-2 flex-wrap pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleToggleCharacterSecret(selectedChar.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            selectedChar.isSecret && !selectedChar.secretUnlocked
                              ? 'border border-[#D4AF37] bg-[#5C1624] text-[#FAF3E0] hover:bg-[#701B2D]'
                              : 'border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:text-[#F5EFE6]'
                          }`}
                          title="Alternar si este personaje está oculto o visible para lectores"
                        >
                          {selectedChar.isSecret && !selectedChar.secretUnlocked ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>🔒 Oculto para lectores</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                              <span>🔓 Visible para lectores</span>
                            </>
                          )}
                        </button>
                        {selectedChar.isSecret && !selectedChar.secretUnlocked && (
                          <button
                            type="button"
                            onClick={() => handleToggleCharacterSecret(selectedChar.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>🔓 Revelar ahora</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Interactive Zoom Portrait Frame (shows staged preview if pending save) */}
                    {(() => {
                      const activeStaged =
                        stagedPortraits && stagedPortraits.charId === selectedChar.id
                          ? stagedPortraits
                          : null;
                      const activeRawUrl =
                        portraitView === 'perfil'
                          ? activeStaged?.perfil ?? selectedChar.profilePortraitUrl
                          : activeStaged?.frontal ?? selectedChar.portraitUrl;
                      const hasPendingChanges = Boolean(
                        activeStaged && (activeStaged.frontal || activeStaged.perfil),
                      );

                      const resolvedTreeUrl = resolveSafePortraitUrl(
                        activeRawUrl,
                        selectedChar.attributes,
                        portraitView,
                      );

                      return (
                        <>
                          <div className="relative aspect-[3/4] max-h-80 w-full rounded-xl overflow-hidden border border-[#D4AF37]/45 bg-[#0B090A]">
                            <img
                              src={resolvedTreeUrl}
                              alt={selectedChar.name}
                              referrerPolicy="no-referrer"
                              onError={(e) =>
                                handleImgFallback(
                                  e,
                                  getLocalPortraitFallback(selectedChar.attributes.gender),
                                )
                              }
                              className="w-full h-full object-cover object-top transition-transform duration-200"
                              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center top' }}
                            />
                            {hasPendingChanges && (
                              <span className="absolute top-2.5 left-2.5 rounded-lg border border-[#D4AF37]/60 bg-[#0B090A]/90 px-2.5 py-1 text-[10px] font-semibold text-[#D4AF37]">
                                Vista previa · Sin guardar en Firestore
                              </span>
                            )}
                            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex gap-1 bg-[#0B090A]/85 backdrop-blur-sm p-1 rounded-lg border border-[#3B161E]">
                                <button
                                  type="button"
                                  onClick={() => setPortraitView('frontal')}
                                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                                    portraitView === 'frontal'
                                      ? 'bg-[#D4AF37] text-[#0B090A]'
                                      : 'text-[#C9BFAF]'
                                  }`}
                                >
                                  Frontal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPortraitView('perfil')}
                                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                                    portraitView === 'perfil'
                                      ? 'bg-[#D4AF37] text-[#0B090A]'
                                      : 'text-[#C9BFAF]'
                                  }`}
                                >
                                  Perfil
                                </button>
                              </div>

                              {isAuthor && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={generatingImg}
                                    onClick={() =>
                                      handleApplyInternalPhotorealisticPortrait(
                                        portraitView,
                                        selectedChar,
                                        true,
                                      )
                                    }
                                    className="flex items-center gap-1.5 rounded-lg bg-[#5C1624] border border-[#D4AF37]/60 px-2.5 py-1.5 text-[11px] font-medium text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-60"
                                    title="Generar retrato fotorrealista editorial 100 % interno según los rasgos del personaje"
                                  >
                                    {generatingImg ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                                    ) : (
                                      <Wand2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    )}
                                    <span>Estudio Real</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Selector de Imagen de Perfil (Galería Editorial · Cámara · Archivo/URL) + Guardado en Firestore (Solo Autora) */}
                          {isAuthor && (
                            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                                Selector de imagen ({portraitView === 'frontal' ? 'Frontal' : 'Perfil'})
                              </p>
                              <div className="flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] p-0.5">
                                <button
                                  type="button"
                                  onClick={() => setTreeSelectorTab('ia')}
                                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                                    treeSelectorTab === 'ia'
                                      ? 'bg-[#5C1624] text-[#D4AF37]'
                                      : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>Galería</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTreeSelectorTab('camara')}
                                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                                    treeSelectorTab === 'camara'
                                      ? 'bg-[#5C1624] text-[#D4AF37]'
                                      : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                                  }`}
                                >
                                  <Camera className="w-3 h-3" />
                                  <span>Cámara</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTreeSelectorTab('archivo')}
                                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                                    treeSelectorTab === 'archivo'
                                      ? 'bg-[#5C1624] text-[#D4AF37]'
                                      : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                                  }`}
                                >
                                  <Upload className="w-3 h-3" />
                                  <span>Archivo</span>
                                </button>
                              </div>
                            </div>

                            {treeSelectorTab === 'ia' && (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                                  {AI_PORTRAIT_GALLERY.map((preset) => {
                                    const selected = activeRawUrl === preset.url;
                                    return (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() =>
                                          stageTreePortrait(selectedChar.id, portraitView, preset.url)
                                        }
                                        className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
                                          selected
                                            ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                                            : 'border-[#3B161E] hover:border-[#D4AF37]/60'
                                        }`}
                                        title={`${preset.label} · ${preset.tag}`}
                                      >
                                        <img
                                          src={preset.url}
                                          alt={preset.label}
                                          className="w-full aspect-square object-cover object-top"
                                        />
                                        <span className="block truncate bg-[#140F11]/95 px-1 py-0.5 text-[9px] text-[#E3D8CA]">
                                          {preset.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex gap-1.5">
                                  <div className="relative flex-1">
                                    <Search className="w-3.5 h-3.5 text-[#9C8D80] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <input
                                      type="text"
                                      value={treeTraitsInput}
                                      onChange={(e) => setTreeTraitsInput(e.target.value)}
                                      placeholder="Rasgos internos (ej. pelo negro, barba, gótico)"
                                      className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] pl-8 pr-2.5 py-1.5 text-xs text-[#F5EFE6] placeholder-[#6E625B]"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={generatingImg}
                                    onClick={() =>
                                      handleApplyInternalPhotorealisticPortrait(
                                        portraitView,
                                        selectedChar,
                                        false,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-1.5 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-50"
                                  >
                                    <Wand2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    <span>Aplicar rasgos</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {treeSelectorTab === 'camara' && (
                              <div className="space-y-2.5">
                                <input
                                  ref={treeCameraInputRef}
                                  type="file"
                                  accept="image/*"
                                  capture="user"
                                  onChange={handleTreeFileUpload}
                                  className="hidden"
                                />

                                {cameraTarget === 'tree' ? (
                                  <div className="space-y-2">
                                    <div className="relative aspect-[3/4] max-h-56 w-full overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-black">
                                      <video
                                        ref={cameraVideoRef}
                                        autoPlay
                                        playsInline
                                        muted
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={handleCaptureCameraPhoto}
                                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                                      >
                                        <Camera className="w-3.5 h-3.5" />
                                        <span>Capturar foto</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openCameraCapture(
                                            'tree',
                                            cameraFacingMode === 'user' ? 'environment' : 'user',
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-xs text-[#E3D8CA] hover:border-[#D4AF37]"
                                        title="Alternar cámara frontal o trasera"
                                      >
                                        <SwitchCamera className="w-3.5 h-3.5 text-[#D4AF37]" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={stopCameraStream}
                                        className="rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-xs text-[#C9BFAF] hover:text-white"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      disabled={cameraOpening}
                                      onClick={() => openCameraCapture('tree')}
                                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] disabled:opacity-60"
                                    >
                                      <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                                      <span>
                                        {cameraOpening ? 'Abriendo cámara...' : 'Tomar foto en vivo'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => treeCameraInputRef.current?.click()}
                                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs font-medium text-[#E3D8CA] hover:border-[#D4AF37]"
                                    >
                                      <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                                      <span>Cámara del celular</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            {treeSelectorTab === 'archivo' && (
                              <div className="space-y-2">
                                <input
                                  ref={treeFileInputRef}
                                  type="file"
                                  accept="image/*"
                                  onChange={handleTreeFileUpload}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => treeFileInputRef.current?.click()}
                                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D]"
                                >
                                  <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                                  <span>Elegir imagen desde dispositivo (JPG / PNG / WEBP)</span>
                                </button>
                                <div className="flex gap-1.5">
                                  <div className="relative flex-1">
                                    <Link2 className="w-3.5 h-3.5 text-[#9C8D80] absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <input
                                      type="url"
                                      value={treeUrlInput}
                                      onChange={(e) => setTreeUrlInput(e.target.value)}
                                      placeholder="Pegar enlace de imagen (https://...)"
                                      className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] pl-8 pr-2.5 py-1.5 text-xs text-[#F5EFE6] placeholder-[#6E625B]"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleApplyTreeImageUrl}
                                    className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                                  >
                                    Aplicar
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Explicit Save to Firestore Controls */}
                            {hasPendingChanges && (
                              <div className="flex items-center gap-2 pt-2 border-t border-[#251116]">
                                <button
                                  type="button"
                                  disabled={savingPortraitFirestore}
                                  onClick={handleSaveStagedPortraitsToFirestore}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-60"
                                >
                                  {savingPortraitFirestore ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Save className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {savingPortraitFirestore
                                      ? 'Guardando en Firestore...'
                                      : 'Guardar selección en Firestore'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={savingPortraitFirestore}
                                  onClick={() => setStagedPortraits(null)}
                                  className="rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-xs text-[#C9BFAF] hover:text-white"
                                >
                                  Descartar
                                </button>
                              </div>
                            )}

                            {portraitSaveMsg && (
                              <p className="text-xs font-medium text-emerald-300 bg-emerald-950/35 border border-emerald-500/35 rounded-lg px-2.5 py-2">
                                {portraitSaveMsg}
                              </p>
                            )}
                          </div>
                        )}
                        </>
                      );
                    })()}

                    {genError && (
                      <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg p-2.5">
                        {genError}
                      </p>
                    )}

                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#D4AF37] mb-1">
                        Personalidad
                      </p>
                      <p className="text-xs leading-relaxed text-[#E3D8CA]">
                        {selectedChar.personality}
                      </p>
                    </div>

                    {/* Spoiler-Protected Secrets */}
                    {isAuthor ? (
                      <div className="space-y-2.5 pt-2 border-t border-[#251116]">
                        <p className="text-xs uppercase tracking-wider text-[#D4AF37]">
                          Secretos de la trama (sin spoilers)
                        </p>
                        {selectedChar.secrets.length === 0 ? (
                          <p className="text-xs text-[#9C8D80]">Sin secretos ocultos registrados.</p>
                        ) : (
                          selectedChar.secrets.map((sec) => {
                            const unlocked =
                              currentReadingChapter >= sec.unlockChapter ||
                              revealedSpoilerIds.includes(sec.id);
                            return (
                              <div
                                key={sec.id}
                                className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5"
                              >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-xs font-semibold text-[#F5EFE6] flex items-center gap-1.5">
                                    {unlocked ? (
                                      <Unlock className="w-3.5 h-3.5 text-[#D4AF37]" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5 text-[#9C8D80]" />
                                    )}
                                    {unlocked ? sec.title : `Bloqueado hasta el Capítulo ${sec.unlockChapter}`}
                                  </span>
                                  {!unlocked && (
                                    <button
                                      onClick={() =>
                                        setRevealedSpoilerIds((prev) => [...prev, sec.id])
                                      }
                                      className="flex items-center gap-1 text-[11px] text-[#D4AF37] hover:underline"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>Ver igual</span>
                                    </button>
                                  )}
                                </div>
                                {unlocked ? (
                                  <p className="text-xs leading-relaxed text-[#C9BFAF]">
                                    {sec.description}
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-[#7B6D64]">
                                    Se desbloquea automáticamente al avanzar al capítulo {sec.unlockChapter}.
                                  </p>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    ) : (
                      selectedChar.secrets.some((sec) => currentReadingChapter >= sec.unlockChapter) && (
                        <div className="space-y-2.5 pt-2 border-t border-[#251116]">
                          <p className="text-xs uppercase tracking-wider text-[#D4AF37]">
                            Detalles revelados en la lectura
                          </p>
                          {selectedChar.secrets
                            .filter((sec) => currentReadingChapter >= sec.unlockChapter)
                            .map((sec) => (
                              <div
                                key={sec.id}
                                className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5"
                              >
                                <p className="text-xs font-semibold text-[#F5EFE6] mb-1">
                                  {sec.title}
                                </p>
                                <p className="text-xs leading-relaxed text-[#C9BFAF]">
                                  {sec.description}
                                </p>
                              </div>
                            ))}
                        </div>
                      )
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            /* 7-Step Internal Character Studio (Zero External URLs or Photo Uploads) */
            <form onSubmit={handleSaveNewCharacter} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#C9BFAF] mb-1">Nombre del personaje</label>
                    <input
                      type="text"
                      value={charName}
                      onChange={(e) => setCharName(e.target.value)}
                      placeholder="Ej. Valeria Thorne"
                      className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-sm text-[#F5EFE6]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFAF] mb-1">Rol</label>
                    <input
                      type="text"
                      value={charRole}
                      onChange={(e) => setCharRole(e.target.value)}
                      className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-sm text-[#F5EFE6]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-[#C9BFAF] mb-1">Edad</label>
                      <input
                        type="number"
                        min={18}
                        max={900}
                        value={charAge}
                        onChange={(e) => setCharAge(Number(e.target.value))}
                        className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-sm text-[#F5EFE6] font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#C9BFAF] mb-1">Estatura</label>
                      <input
                        type="text"
                        value={charHeight}
                        onChange={(e) => setCharHeight(e.target.value)}
                        className="w-full rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-sm text-[#F5EFE6]"
                      />
                    </div>
                  </div>
                </div>

                {/* 7 Visual Step Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {STEP_TABS.map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setCreatorStep(idx)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        creatorStep === idx
                          ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                          : 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 space-y-4">
                  {creatorStep === 0 && (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Género</p>
                        <div className="grid grid-cols-3 gap-2">
                          {['Mujer', 'Hombre', 'No binario'].map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, gender: g })}
                              className={`rounded-lg py-2 text-xs border transition-colors ${
                                attrs.gender === g
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Complexión y silueta</p>
                        <div className="grid grid-cols-2 gap-2">
                          {['Delgada', 'Atlética', 'Musculosa', 'Robusta / Curvy'].map((b) => {
                            const isSelected =
                              attrs.build === b ||
                              (b === 'Delgada' && attrs.build === 'Esbelta') ||
                              (b === 'Atlética' && attrs.build === 'Atlética y estilizada') ||
                              (b === 'Robusta / Curvy' && attrs.build === 'Curvilínea / Robusta');
                            return (
                              <button
                                key={b}
                                type="button"
                                onClick={() => setAttrs({ ...attrs, build: b })}
                                className={`rounded-lg py-2 px-2 text-xs border transition-colors ${
                                  isSelected
                                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                                }`}
                              >
                                {b}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {creatorStep === 1 && (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Edad aparente</p>
                        <div className="grid grid-cols-2 gap-2">
                          {['19-23 años', '24-27 años', '28-35 años', '36-50 años'].map((ag) => (
                            <button
                              key={ag}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, ageGroup: ag })}
                              className={`rounded-lg py-2 text-xs border transition-colors ${
                                attrs.ageGroup === ag
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {ag}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Tono de piel</p>
                        <div className="grid grid-cols-2 gap-2">
                          {SKIN_SWATCHES.map((sk) => (
                            <button
                              key={sk.label}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, skinTone: sk.label })}
                              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs border transition-colors ${
                                attrs.skinTone === sk.label
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                                style={{ backgroundColor: sk.hex }}
                              />
                              <span className="truncate">{sk.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {creatorStep === 2 && (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Forma de rostro</p>
                        <div className="grid grid-cols-2 gap-2">
                          {['Ovalada', 'Angulosa y marcada', 'Corazón', 'Cuadrada firme'].map((fs) => (
                            <button
                              key={fs}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, faceShape: fs })}
                              className={`rounded-lg py-2 text-xs border transition-colors ${
                                attrs.faceShape === fs
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {fs}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Expresión</p>
                        <div className="grid grid-cols-2 gap-2">
                          {['Serena y enigmática', 'Intensa y severa', 'Sonrisa sutil', 'Melancólica'].map((ex) => (
                            <button
                              key={ex}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, expression: ex })}
                              className={`rounded-lg py-2 text-xs border transition-colors ${
                                attrs.expression === ex
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {ex}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {creatorStep === 3 && (
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Peinado</p>
                        {[
                          'Lacio largo',
                          'Ondulado',
                          'Rulos',
                          'Corto',
                          'Recogido',
                          'Trenza lateral',
                        ].map((hs) => {
                          const isSelected =
                            attrs.hairStyle === hs ||
                            (hs === 'Lacio largo' && attrs.hairStyle === 'Lacio pulcro') ||
                            (hs === 'Ondulado' && attrs.hairStyle === 'Ondas sueltas') ||
                            (hs === 'Recogido' && attrs.hairStyle === 'Recogido clásico');
                          return (
                            <button
                              key={hs}
                              type="button"
                              onClick={() =>
                                setAttrs({
                                  ...attrs,
                                  hairStyle: hs,
                                  hairLength:
                                    hs === 'Corto'
                                      ? 'Corto'
                                      : hs === 'Lacio largo' && attrs.hairLength === 'Corto'
                                        ? 'Largo'
                                        : attrs.hairLength,
                                })
                              }
                              className={`w-full mb-1.5 rounded-lg py-1.5 px-2 text-xs border transition-colors ${
                                isSelected
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {hs}
                            </button>
                          );
                        })}
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Largo</p>
                        {['Corto', 'Medio', 'Largo', 'Muy largo'].map((hl) => (
                          <button
                            key={hl}
                            type="button"
                            onClick={() => setAttrs({ ...attrs, hairLength: hl })}
                            className={`w-full mb-1.5 rounded-lg py-1.5 px-2 text-xs border transition-colors ${
                              attrs.hairLength === hl
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                            }`}
                          >
                            {hl}
                          </button>
                        ))}
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Color</p>
                        {HAIR_COLOR_SWATCHES.map((hc) => (
                          <button
                            key={hc.label}
                            type="button"
                            onClick={() => setAttrs({ ...attrs, hairColor: hc.label })}
                            className={`w-full mb-1.5 flex items-center gap-2 rounded-lg py-1.5 px-2.5 text-xs border transition-colors ${
                              attrs.hairColor === hc.label
                                ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: hc.hex }}
                            />
                            <span className="truncate">{hc.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {creatorStep === 4 && (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Forma de ojos</p>
                        <div className="grid grid-cols-2 gap-2">
                          {['Almendrados', 'Rasgados felinos', 'Grandes profundos', 'Hundidos'].map((es) => (
                            <button
                              key={es}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, eyeShape: es })}
                              className={`rounded-lg py-2 text-xs border transition-colors ${
                                attrs.eyeShape === es
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {es}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Color de ojos</p>
                        <div className="grid grid-cols-2 gap-2">
                          {EYE_COLOR_SWATCHES.map((ec) => (
                            <button
                              key={ec.label}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, eyeColor: ec.label })}
                              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs border transition-colors ${
                                attrs.eyeColor === ec.label
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                                style={{ backgroundColor: ec.hex }}
                              />
                              <span className="truncate">{ec.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {creatorStep === 5 && (
                    <div>
                      <p className="text-xs text-[#D4AF37] mb-2">
                        Rasgos especiales y vello facial (podés combinar varios)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[
                          'Cicatriz en ceja o mejilla',
                          'Tatuajes sutiles en cuello',
                          'Pecas sutiles',
                          'Gafas de montura fina',
                          'Ojeras marcadas',
                          'Lunar bajo el ojo',
                          'Barba cuidada',
                          'Barba espesa',
                        ].map((tr) => {
                          const active = attrs.specialTraits.includes(tr);
                          return (
                            <button
                              key={tr}
                              type="button"
                              onClick={() => toggleTrait(tr)}
                              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs border transition-colors ${
                                active
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              <span>{tr}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {creatorStep === 6 && (
                    <div className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-[#D4AF37] mb-2">Ambiente estético</p>
                          <div className="grid grid-cols-2 gap-2">
                            {['Dark Romance', 'Gala', 'Fantasía épica', 'Moderno', 'Gótico'].map((amb) => (
                              <button
                                key={amb}
                                type="button"
                                onClick={() => setAttrs({ ...attrs, atmosphere: amb })}
                                className={`rounded-lg py-2 text-xs border transition-colors ${
                                  attrs.atmosphere === amb
                                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                                }`}
                              >
                                {amb}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs text-[#D4AF37] mb-2">Prenda personalizada</p>
                          <input
                            type="text"
                            value={attrs.wardrobe}
                            onChange={(e) => setAttrs({ ...attrs, wardrobe: e.target.value })}
                            placeholder="Ej. Vestido rojo, Traje negro, Capa azul..."
                            className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                          />
                          <p className="text-xs text-[#D4AF37] mt-3 mb-1.5">Encuadre del retrato</p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setFraming('medio_cuerpo')}
                              className={`rounded-lg py-1.5 text-xs border transition-colors ${
                                framing === 'medio_cuerpo'
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                              }`}
                            >
                              Medio cuerpo
                            </button>
                            <button
                              type="button"
                              onClick={() => setFraming('cuerpo_entero')}
                              className={`rounded-lg py-1.5 text-xs border transition-colors ${
                                framing === 'cuerpo_entero'
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF]'
                              }`}
                            >
                              Cuerpo entero
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Prendas rápidas (actualizan estilo y color al instante)</p>
                        <div className="flex flex-wrap gap-1.5">
                          {WARDROBE_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAttrs({ ...attrs, wardrobe: preset })}
                              className={`rounded-lg px-2.5 py-1.5 text-[11px] border transition-colors ${
                                attrs.wardrobe.toLowerCase() === preset.toLowerCase()
                                  ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-[#D4AF37] mb-2">Color de ropa directo</p>
                        <div className="flex flex-wrap gap-1.5">
                          {CLOTHING_COLOR_SWATCHES.map((sw) => {
                            const activeColor = attrs.wardrobe.toLowerCase().includes(sw.word);
                            return (
                              <button
                                key={sw.label}
                                type="button"
                                onClick={() => {
                                  const baseGarment =
                                    /\b(vestido|traje|camisa|cors[eé]|capa|chaqueta|abrigo|su[eé]ter|blusa)\b/i.exec(
                                      attrs.wardrobe,
                                    )?.[1] || (attrs.gender === 'Mujer' ? 'Vestido' : 'Camisa');
                                  const normalized = `${baseGarment.charAt(0).toUpperCase()}${baseGarment.slice(1).toLowerCase()} ${sw.word}`;
                                  setAttrs({ ...attrs, wardrobe: normalized });
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] border transition-colors ${
                                  activeColor
                                    ? 'border-[#D4AF37] bg-[#5C1624] text-[#F5EFE6] font-semibold'
                                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                                }`}
                              >
                                <span
                                  className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                <span>{sw.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Buscador Inteligente de Rasgos + Personalidad y Secreto */}
                <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 space-y-3">
                  <div>
                    <label className="block text-xs text-[#D4AF37] mb-1 font-medium">
                      Buscador inteligente por rasgos (opcional)
                    </label>
                    <input
                      type="text"
                      value={customTraitsQuery}
                      onChange={(e) => setCustomTraitsQuery(e.target.value)}
                      placeholder="Ej. pelo negro, piel oliva, barba, ojos claros, vestido rojo, estilo gótico/fantasía..."
                      className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] placeholder-[#7B6D64] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C9BFAF] mb-1">Personalidad</label>
                    <input
                      type="text"
                      value={charPersonality}
                      onChange={(e) => setCharPersonality(e.target.value)}
                      placeholder="Ej. Reservada, estratégica, leal solo a su familia..."
                      className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={charSecretTitle}
                      onChange={(e) => setCharSecretTitle(e.target.value)}
                      placeholder="Título del secreto (opcional)"
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                    />
                    <input
                      type="text"
                      value={charSecretDesc}
                      onChange={(e) => setCharSecretDesc(e.target.value)}
                      placeholder="Revelación secreta..."
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={charSecretChapter}
                      onChange={(e) => setCharSecretChapter(Number(e.target.value))}
                      title="Capítulo en que se desbloquea"
                      className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6] font-mono-tabular"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Instant Live Trait-Matched Portrait + Search/Regenerate + Upload/URL */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                      Vista Fotorrealista
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <div className="flex rounded-lg border border-[#3B161E] bg-[#0B090A] p-0.5">
                        <button
                          type="button"
                          onClick={() => setGenView('frontal')}
                          className={`px-2.5 py-1 rounded text-[11px] ${
                            genView === 'frontal' ? 'bg-[#D4AF37] text-[#0B090A] font-semibold' : 'text-[#C9BFAF]'
                          }`}
                        >
                          Frontal
                        </button>
                        <button
                          type="button"
                          onClick={() => setGenView('perfil')}
                          className={`px-2.5 py-1 rounded text-[11px] ${
                            genView === 'perfil' ? 'bg-[#D4AF37] text-[#0B090A] font-semibold' : 'text-[#C9BFAF]'
                          }`}
                        >
                          Perfil
                        </button>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const activeAiUrl = genView === 'frontal' ? generatedFrontal : generatedPerfil;
                    const showAiImage = Boolean(activeAiUrl && previewMode === 'ai');
                    const rankedBases = rankPhotorealisticBases(attrs, customTraitsQuery);
                    const currentBase =
                      rankedBases[Math.abs(candidateIndex) % Math.max(1, rankedBases.length)];

                    return (
                      <div className="space-y-2.5">
                        <div className="relative aspect-[3/4] max-h-96 w-full rounded-xl border border-[#D4AF37]/45 bg-[#0B090A] overflow-hidden flex items-center justify-center">
                          {showAiImage && activeAiUrl ? (
                            <img
                              src={resolveSafePortraitUrl(activeAiUrl, attrs, genView)}
                              alt="Retrato fotográfico editorial del personaje"
                              referrerPolicy="no-referrer"
                              onError={(e) =>
                                handleImgFallback(
                                  e,
                                  getLocalPortraitFallback(attrs.gender),
                                )
                              }
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <CharacterCompositePortrait
                              attrs={attrs}
                              view={genView}
                              framing={framing}
                              customQuery={customTraitsQuery}
                              candidateIndex={candidateIndex}
                            />
                          )}

                          {generatingImg && (
                            <div className="absolute inset-0 bg-[#0B090A]/70 backdrop-blur-xs flex flex-col items-center justify-center gap-2 p-4 text-center">
                              <Loader2 className="w-7 h-7 animate-spin text-[#D4AF37]" />
                              <p className="text-xs font-medium text-[#F5EFE6]">
                                Aplicando estudio fotorrealista interno...
                              </p>
                            </div>
                          )}

                          {activeAiUrl && (
                            <div className="absolute top-2.5 right-2.5 flex rounded-lg border border-[#3B161E] bg-[#0B090A]/90 p-0.5 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setPreviewMode('composite')}
                                className={`rounded px-2 py-1 ${
                                  !showAiImage
                                    ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                                    : 'text-[#C9BFAF]'
                                }`}
                              >
                                Estudio Realista
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewMode('ai')}
                                className={`rounded px-2 py-1 ${
                                  showAiImage
                                    ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                                    : 'text-[#C9BFAF]'
                                }`}
                              >
                                Foto elegida
                              </button>
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] text-[#C9BFAF] leading-relaxed">
                          Estudio Fotorrealista 100 % interno ({currentBase?.label ?? 'Editorial'}) en tu navegador: ajusta piel, cabello, ojos, vestimenta e iluminación al instante sin servidores externos.
                        </p>
                      </div>
                    );
                  })()}

                  {genError && (
                    <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
                      {genError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setCandidateIndex((c) => c + 1);
                      setPreviewMode('composite');
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#5C1624] border border-[#D4AF37]/60 py-2.5 px-3 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D]"
                  >
                    <RefreshCw className="w-4 h-4 text-[#D4AF37]" />
                    <span>Cambiar fotografía base ({attrs.gender} · {attrs.build})</span>
                  </button>

                  {/* Selector unificado: Galería Editorial · Cámara · Archivo / URL */}
                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold text-[#D4AF37]">
                        Imagen de perfil ({genView === 'frontal' ? 'Frontal' : 'Perfil'})
                      </span>
                      <div className="flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] p-0.5">
                        <button
                          type="button"
                          onClick={() => setCreatorSelectorTab('ia')}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium ${
                            creatorSelectorTab === 'ia'
                              ? 'bg-[#5C1624] text-[#D4AF37]'
                              : 'text-[#C9BFAF]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Galería</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatorSelectorTab('camara')}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium ${
                            creatorSelectorTab === 'camara'
                              ? 'bg-[#5C1624] text-[#D4AF37]'
                              : 'text-[#C9BFAF]'
                          }`}
                        >
                          <Camera className="w-3 h-3" />
                          <span>Cámara</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatorSelectorTab('archivo')}
                          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium ${
                            creatorSelectorTab === 'archivo'
                              ? 'bg-[#5C1624] text-[#D4AF37]'
                              : 'text-[#C9BFAF]'
                          }`}
                        >
                          <Upload className="w-3 h-3" />
                          <span>Archivo</span>
                        </button>
                      </div>
                    </div>

                    {creatorSelectorTab === 'ia' && (
                      <div className="grid grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                        {AI_PORTRAIT_GALLERY.map((preset) => {
                          const currentUrl =
                            genView === 'frontal' ? generatedFrontal : generatedPerfil;
                          const selected = currentUrl === preset.url;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                if (genView === 'frontal') setGeneratedFrontal(preset.url);
                                else setGeneratedPerfil(preset.url);
                                setPreviewMode('ai');
                              }}
                              className={`rounded-lg overflow-hidden border text-left transition-all ${
                                selected
                                  ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]'
                                  : 'border-[#3B161E] hover:border-[#D4AF37]/60'
                              }`}
                              title={`${preset.label} · ${preset.tag}`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="w-full aspect-square object-cover object-top"
                              />
                              <span className="block truncate bg-[#140F11] px-1 py-0.5 text-[9px] text-[#E3D8CA]">
                                {preset.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {creatorSelectorTab === 'camara' && (
                      <div className="space-y-2">
                        <input
                          ref={creatorCameraInputRef}
                          type="file"
                          accept="image/*"
                          capture="user"
                          onChange={handleCreatorFileUpload}
                          className="hidden"
                        />
                        {cameraTarget === 'creator' ? (
                          <div className="space-y-2">
                            <div className="relative aspect-[3/4] max-h-52 w-full overflow-hidden rounded-xl border border-[#D4AF37]/50 bg-black">
                              <video
                                ref={cameraVideoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleCaptureCameraPhoto}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Capturar foto</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openCameraCapture(
                                    'creator',
                                    cameraFacingMode === 'user' ? 'environment' : 'user',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-xs text-[#E3D8CA]"
                                title="Alternar cámara"
                              >
                                <SwitchCamera className="w-3.5 h-3.5 text-[#D4AF37]" />
                              </button>
                              <button
                                type="button"
                                onClick={stopCameraStream}
                                className="rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-xs text-[#C9BFAF]"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={cameraOpening}
                              onClick={() => openCameraCapture('creator')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-2 text-[11px] font-semibold text-[#F5EFE6] hover:bg-[#701B2D]"
                            >
                              <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{cameraOpening ? 'Abriendo...' : 'Tomar foto en vivo'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => creatorCameraInputRef.current?.click()}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-2 text-[11px] font-medium text-[#E3D8CA] hover:border-[#D4AF37]"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>Cámara del celular</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {creatorSelectorTab === 'archivo' && (
                      <div className="space-y-2">
                        <input
                          ref={creatorFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleCreatorFileUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => creatorFileInputRef.current?.click()}
                          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-2.5 py-2 text-[11px] font-medium text-[#F5EFE6] hover:bg-[#701B2D]"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Subir desde PC o Celular</span>
                        </button>
                        <div className="flex gap-1.5">
                          <input
                            type="url"
                            value={creatorUrlInput}
                            onChange={(e) => setCreatorUrlInput(e.target.value)}
                            placeholder="O pegá un enlace de foto (https://...)"
                            className="flex-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1.5 text-xs text-[#F5EFE6] placeholder-[#6E625B]"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCreatorImageUrl}
                            className="rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/50 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B090A]"
                          >
                            Usar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingNewChar}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] disabled:opacity-60"
                  >
                    {savingNewChar ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>
                      {savingNewChar
                        ? 'Guardando en Firestore...'
                        : 'Guardar Personaje en Firestore'}
                    </span>
                  </button>

                  <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-[#D4AF37]">
                      Rasgos seleccionados para el retrato:
                    </p>
                    <p className="text-xs leading-relaxed text-[#E3D8CA]">
                      {buildSpanishTraitsSummary(attrs, genView, framing, customTraitsQuery)}
                    </p>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
