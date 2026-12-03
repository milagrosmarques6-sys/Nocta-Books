import type {
  CharacterAttributes,
  CharacterProfile,
  CharacterRelation,
  RelationType,
} from '../types';
import { getPhotorealisticBaseUrl } from './photorealisticPortrait';

export interface ChapterTextInput {
  id: string;
  number: number;
  title: string;
  content: string;
}

export interface TreeDetectionResult {
  characters: CharacterProfile[];
  relations: CharacterRelation[];
  addedCharactersCount: number;
  addedRelationsCount: number;
  detectedNames: string[];
}

interface KinshipSpec {
  type: RelationType;
  label: string;
  direction: 'subject_is_from' | 'object_is_from' | 'undirected';
  inferredSubjectGender?: 'Mujer' | 'Hombre';
  inferredObjectGender?: 'Mujer' | 'Hombre';
  inferredAgeHint?: number;
}

const KINSHIP_MAP: Record<string, KinshipSpec> = {
  padre: { type: 'Padres', label: 'Padre', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 46 },
  papa: { type: 'Padres', label: 'Padre', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 46 },
  papá: { type: 'Padres', label: 'Padre', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 46 },
  progenitor: { type: 'Padres', label: 'Padre', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 46 },
  madre: { type: 'Padres', label: 'Madre', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 44 },
  mama: { type: 'Padres', label: 'Madre', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 44 },
  mamá: { type: 'Padres', label: 'Madre', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 44 },
  progenitora: { type: 'Padres', label: 'Madre', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 44 },
  hijo: { type: 'Padres', label: 'Hijo', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 22 },
  hija: { type: 'Padres', label: 'Hija', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 22 },
  primogenito: { type: 'Padres', label: 'Primogénito', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 24 },
  primogénito: { type: 'Padres', label: 'Primogénito', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 24 },
  primogenita: { type: 'Padres', label: 'Primogénita', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 24 },
  primogénita: { type: 'Padres', label: 'Primogénita', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 24 },
  abuelo: { type: 'Padres', label: 'Abuelo', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 68 },
  abuela: { type: 'Padres', label: 'Abuela', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 66 },
  nieto: { type: 'Padres', label: 'Nieto', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 20 },
  nieta: { type: 'Padres', label: 'Nieta', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 20 },
  tio: { type: 'Padres', label: 'Tío', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 42 },
  tío: { type: 'Padres', label: 'Tío', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 42 },
  tia: { type: 'Padres', label: 'Tía', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 40 },
  tía: { type: 'Padres', label: 'Tía', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 40 },
  sobrino: { type: 'Padres', label: 'Sobrino', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 21 },
  sobrina: { type: 'Padres', label: 'Sobrina', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 21 },
  hermano: { type: 'Hermanos', label: 'Hermano', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  hermana: { type: 'Hermanos', label: 'Hermana', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  hermanastro: { type: 'Hermanos', label: 'Hermanastro', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  hermanastra: { type: 'Hermanos', label: 'Hermanastra', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  padrastro: { type: 'Padres', label: 'Padrastro', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 46 },
  madrastra: { type: 'Padres', label: 'Madrastra', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 44 },
  hijastro: { type: 'Padres', label: 'Hijastro', direction: 'object_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 21 },
  hijastra: { type: 'Padres', label: 'Hijastra', direction: 'object_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 21 },
  mellizo: { type: 'Hermanos', label: 'Mellizo', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  melliza: { type: 'Hermanos', label: 'Melliza', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  gemelo: { type: 'Hermanos', label: 'Gemelo', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  gemela: { type: 'Hermanos', label: 'Gemela', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  primo: { type: 'Hermanos', label: 'Primo', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  prima: { type: 'Hermanos', label: 'Prima', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  esposo: { type: 'Pareja', label: 'Esposo', direction: 'undirected', inferredSubjectGender: 'Hombre', inferredAgeHint: 29 },
  esposa: { type: 'Pareja', label: 'Esposa', direction: 'undirected', inferredSubjectGender: 'Mujer', inferredAgeHint: 28 },
  marido: { type: 'Pareja', label: 'Esposo', direction: 'undirected', inferredSubjectGender: 'Hombre', inferredAgeHint: 30 },
  prometido: { type: 'Pareja', label: 'Prometido', direction: 'undirected', inferredSubjectGender: 'Hombre', inferredAgeHint: 27 },
  prometida: { type: 'Pareja', label: 'Prometida', direction: 'undirected', inferredSubjectGender: 'Mujer', inferredAgeHint: 26 },
  pareja: { type: 'Pareja', label: 'Pareja', direction: 'undirected' },
  novio: { type: 'Pareja', label: 'Novio', direction: 'undirected', inferredSubjectGender: 'Hombre', inferredAgeHint: 25 },
  novia: { type: 'Pareja', label: 'Novia', direction: 'undirected', inferredSubjectGender: 'Mujer', inferredAgeHint: 24 },
  'amante secreto': { type: 'Pareja', label: 'Amante secreto', direction: 'undirected' },
  'amante secreta': { type: 'Pareja', label: 'Amante secreta', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  amante: { type: 'Pareja', label: 'Amante', direction: 'undirected' },
  rival: { type: 'Rivales', label: 'Rival', direction: 'undirected' },
  enemigo: { type: 'Rivales', label: 'Enemigo', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  enemiga: { type: 'Rivales', label: 'Enemiga', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  adversario: { type: 'Rivales', label: 'Adversario', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  adversaria: { type: 'Rivales', label: 'Adversaria', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  nemesis: { type: 'Rivales', label: 'Némesis', direction: 'undirected' },
  némesis: { type: 'Rivales', label: 'Némesis', direction: 'undirected' },
  'mejor amigo': { type: 'Aliados', label: 'Mejor amigo', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  'mejor amiga': { type: 'Aliados', label: 'Mejor amiga', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  aliado: { type: 'Aliados', label: 'Aliado', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  aliada: { type: 'Aliados', label: 'Aliada', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  amigo: { type: 'Aliados', label: 'Amigo/a', direction: 'undirected', inferredSubjectGender: 'Hombre' },
  amiga: { type: 'Aliados', label: 'Amiga', direction: 'undirected', inferredSubjectGender: 'Mujer' },
  confidente: { type: 'Aliados', label: 'Confidente', direction: 'undirected' },
  tutor: { type: 'Aliados', label: 'Tutor', direction: 'subject_is_from', inferredSubjectGender: 'Hombre', inferredAgeHint: 42 },
  tutora: { type: 'Aliados', label: 'Tutora', direction: 'subject_is_from', inferredSubjectGender: 'Mujer', inferredAgeHint: 40 },
  guardia: { type: 'Aliados', label: 'Guardia', direction: 'undirected' },
  guardaespaldas: { type: 'Aliados', label: 'Guardaespaldas', direction: 'undirected' },
};

const PLURAL_KINSHIP_MAP: Record<string, { type: RelationType; label: string }> = {
  hermanos: { type: 'Hermanos', label: 'Hermanos' },
  hermanas: { type: 'Hermanos', label: 'Hermanas' },
  hermanastros: { type: 'Hermanos', label: 'Hermanastros' },
  hermanastras: { type: 'Hermanos', label: 'Hermanastras' },
  mellizos: { type: 'Hermanos', label: 'Mellizos' },
  mellizas: { type: 'Hermanos', label: 'Mellizas' },
  gemelos: { type: 'Hermanos', label: 'Gemelos' },
  gemelas: { type: 'Hermanos', label: 'Gemelas' },
  primos: { type: 'Hermanos', label: 'Primos' },
  primas: { type: 'Hermanos', label: 'Primas' },
  pareja: { type: 'Pareja', label: 'Pareja' },
  esposos: { type: 'Pareja', label: 'Esposos' },
  prometidos: { type: 'Pareja', label: 'Prometidos' },
  novios: { type: 'Pareja', label: 'Novios' },
  rivales: { type: 'Rivales', label: 'Rivales' },
  enemigos: { type: 'Rivales', label: 'Enemigos' },
  'mejores amigos': { type: 'Aliados', label: 'Mejores amigos' },
  'mejores amigas': { type: 'Aliados', label: 'Mejores amigas' },
  aliados: { type: 'Aliados', label: 'Aliados' },
  amigos: { type: 'Aliados', label: 'Amigos' },
  amigas: { type: 'Aliados', label: 'Amigas' },
};

const SPANISH_STOP_WORDS = new Set(
  [
    'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'lo', 'al', 'del',
    'de', 'en', 'por', 'para', 'con', 'sin', 'sobre', 'bajo', 'entre', 'hacia',
    'hasta', 'desde', 'durante', 'mediante', 'tras', 'ante', 'contra', 'segun',
    'y', 'o', 'u', 'e', 'ni', 'pero', 'mas', 'sino', 'aunque', 'porque', 'pues',
    'como', 'cuando', 'mientras', 'donde', 'si', 'no', 'nunca', 'jamas',
    'siempre', 'todo', 'toda', 'todos', 'todas', 'nada', 'algo', 'alguien', 'nadie',
    'ninguno', 'ninguna', 'alguno', 'alguna', 'otro', 'otra', 'otros', 'otras',
    'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas', 'aquel', 'aquella',
    'aquellos', 'aquellas', 'esto', 'eso', 'aquello',
    'yo', 'tu', 'vos', 'usted', 'ustedes', 'ella', 'ellos', 'ellas',
    'nosotros', 'nosotras', 'vosotros', 'vosotras', 'mi', 'mis', 'su', 'sus', 'tus',
    'nuestro', 'nuestra', 'nuestros', 'nuestras',
    'que', 'quien', 'quienes', 'cual', 'cuales', 'cuanto', 'cuanta', 'cuantos', 'cuantas',
    'capitulo', 'pagina', 'parte', 'escena', 'prologo', 'epilogo', 'fin',
    'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
    'primero', 'primera', 'segundo', 'segunda', 'tercero', 'tercera', 'ultimo', 'ultima',
    'noctabooks', 'dios', 'senor', 'senora', 'senorita', 'don', 'dona',
    'doctor', 'doctora', 'capitan', 'rey', 'reina', 'principe', 'princesa',
    'entonces', 'despues', 'luego', 'ahora', 'antes', 'ayer', 'hoy', 'manana',
    'noche', 'dia', 'dias', 'tarde', 'madrugada', 'alba', 'tiempo', 'momento', 'instante',
    'aqui', 'alli', 'alla', 'cerca', 'lejos', 'dentro', 'fuera', 'arriba', 'abajo',
    'quizas', 'quiza', 'tal', 'vez', 'acaso', 'apenas', 'casi', 'solo', 'solamente',
    'incluso', 'tambien', 'ademas', 'embargo', 'todavia', 'aun', 'tampoco', 'ya',
    'bueno', 'buenos', 'buenas', 'hola', 'adios', 'gracias', 'perdon', 'disculpa',
    'claro', 'vale', 'bien', 'mal', 'muy', 'menos', 'tan', 'tanto', 'tanta',
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre',
    'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo',
    'cada', 'ambos', 'ambas', 'cualquier', 'cualquiera', 'mismo', 'misma', 'asi', 'ahi',
    'casa', 'ciudad', 'reino', 'palacio', 'bosque', 'castillo', 'puerta', 'ventana',
    'sangre', 'sombras', 'luz', 'luna', 'sol', 'fuego', 'mar', 'cielo', 'invierno', 'verano',
    'verdad', 'mentira', 'silencio', 'miedo', 'dolor', 'amor', 'odio', 'destino', 'alma',
    // Verbos frecuentes al iniciar oraciones o diálogos
    'hay', 'era', 'eran', 'fue', 'fueron', 'es', 'son', 'sea', 'sido',
    'esta', 'estan', 'estaba', 'estaban', 'estuvo', 'habia', 'habian', 'hubo',
    'tiene', 'tienen', 'tenia', 'tenian', 'tuvo', 'hizo', 'hace', 'hacen', 'hacia',
    'dijo', 'dice', 'dicen', 'decia', 'miro', 'mira', 'miraba', 'penso', 'piensa',
    'sintio', 'siente', 'sentia', 'volvio', 'vuelve', 'llego', 'llega', 'salio', 'sale',
    'entro', 'entra', 'abrio', 'abre', 'cerro', 'cierra', 'tomo', 'toma', 'dejo', 'deja',
    'empezo', 'siguio', 'sabia', 'sabe', 'queria', 'quiere', 'podia', 'puede', 'pudo',
    'debia', 'debe', 'parecia', 'parece', 'vino', 'viene', 'dio', 'vio', 'oyo', 'espera',
    'oye', 'ven', 'dime', 'vamos', 'basta', 'llevaba', 'lleva', 'necesito', 'necesita',
  ].map((w) =>
    w
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase(),
  ),
);

const FEMALE_EXACT_NAMES = new Set([
  'camila', 'elena', 'valeria', 'sofia', 'lucia', 'ana', 'maria', 'laura', 'paula', 'carmen',
  'clara', 'victoria', 'valentina', 'martina', 'isabela', 'isabella', 'julieta', 'natalia',
  'andrea', 'diana', 'eva', 'sara', 'ines', 'irene', 'celeste', 'bianca', 'aurora', 'lyra',
  'noemi', 'raquel', 'alba', 'olivia', 'mia', 'emma', 'carla', 'adriana', 'patricia', 'abril',
  'renata', 'antonella', 'delfina', 'alma', 'lourdes', 'magdalena', 'florencia', 'veronica',
]);

const MALE_EXACT_NAMES = new Set([
  'mateo', 'dante', 'lucas', 'julian', 'roberto', 'marcos', 'kael', 'carlos', 'juan', 'pedro',
  'luis', 'pablo', 'diego', 'gabriel', 'daniel', 'alejandro', 'nicolas', 'tomas', 'santiago',
  'sebastian', 'rafael', 'adrian', 'hugo', 'leo', 'felix', 'ivan', 'bruno', 'victor', 'sergio',
  'andres', 'fermin', 'elias', 'enzo', 'bautista', 'luca', 'noah', 'axel', 'alvaro', 'emilio',
  'esteban', 'agustin', 'facundo', 'franco', 'rodrigo', 'javier', 'hector', 'oscar', 'raúl', 'raul',
]);

export function normalizeCharNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function stripEditorialMarkers(text: string): string {
  return text
    .replace(/^[ \t]*===\s*PAGINA\s*===[ \t]*$/gim, '\n\n')
    .replace(/^[ \t]*(\*{3}|-{3}|\* \* \*)[ \t]*$/gim, '\n\n');
}

export function inferCharacterGender(
  name: string,
  hintedGender?: 'Mujer' | 'Hombre',
): 'Mujer' | 'Hombre' {
  if (hintedGender) return hintedGender;
  const firstToken = normalizeCharNameKey(name).split(' ')[0] || '';
  if (FEMALE_EXACT_NAMES.has(firstToken)) return 'Mujer';
  if (MALE_EXACT_NAMES.has(firstToken)) return 'Hombre';
  if (firstToken.endsWith('a') && !firstToken.endsWith('ía')) return 'Mujer';
  if (firstToken.endsWith('o') || firstToken.endsWith('n') || firstToken.endsWith('s')) {
    return 'Hombre';
  }
  return 'Mujer';
}

export function createDefaultAttributesForGender(
  gender: 'Mujer' | 'Hombre',
  candidateIdx = 0,
): CharacterAttributes {
  if (gender === 'Hombre') {
    return {
      gender: 'Hombre',
      build: candidateIdx % 2 === 0 ? 'Atlética y estilizada' : 'Esbelta',
      ageGroup: '24-27 años',
      skinTone: 'Oliva clara',
      faceShape: 'Mandíbula marcada y angulosa',
      expression: 'Intensa y severa',
      hairStyle: 'Despeinado elegante',
      hairLength: 'Corto',
      hairColor: 'Negro azabache',
      eyeShape: 'Almendrados',
      eyeColor: 'Gris tormenta',
      specialTraits: [],
      wardrobe: 'Traje negro',
      atmosphere: 'Dark Romance',
    };
  }
  return {
    gender: 'Mujer',
    build: 'Esbelta',
    ageGroup: '24-27 años',
    skinTone: 'Oliva clara',
    faceShape: 'Ovalada',
    expression: 'Serena y enigmática',
    hairStyle: 'Ondas sueltas',
    hairLength: 'Largo',
    hairColor: 'Castaño oscuro',
    eyeShape: 'Almendrados',
    eyeColor: 'Ámbar dorado',
    specialTraits: [],
    wardrobe: 'Vestido rojo',
    atmosphere: 'Dark Romance',
  };
}

function isValidCandidateName(raw: string): boolean {
  const clean = raw.trim();
  if (clean.length < 2 || clean.length > 34) return false;
  const words = clean.split(/\s+/);
  if (words.length > 2) return false;
  for (const w of words) {
    const key = normalizeCharNameKey(w);
    if (!key || key.length < 2) return false;
    if (SPANISH_STOP_WORDS.has(key)) return false;
  }
  return true;
}

function cleanDetectedName(raw: string): string {
  return raw
    .replace(/^[\s"'«»¿¡—–-]+|[\s"'«».,;:!?—–-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function autoArrangeTreePositions(
  characters: CharacterProfile[],
  relations: CharacterRelation[],
): CharacterProfile[] {
  if (characters.length === 0) return characters;

  // Asignar niveles jerárquicos simples según vínculos 'Padres'
  const tierMap = new Map<string, number>();
  characters.forEach((c) => tierMap.set(c.id, 1));

  for (let pass = 0; pass < 3; pass += 1) {
    for (const rel of relations) {
      if (rel.type !== 'Padres') continue;
      const fromTier = tierMap.get(rel.fromId) ?? 1;
      const toTier = tierMap.get(rel.toId) ?? 1;
      if (fromTier >= toTier) {
        tierMap.set(rel.fromId, Math.max(0, fromTier - 1));
        tierMap.set(rel.toId, Math.min(2, (tierMap.get(rel.fromId) ?? 0) + 1));
      }
    }
  }

  const hasHierarchy = Array.from(new Set(tierMap.values())).length > 1;
  if (!hasHierarchy) {
    // Disposición limpia en filas centradas dentro del SVG 800x450
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(characters.length))));
    const totalRows = Math.ceil(characters.length / cols);
    return characters.map((char, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const rowItems =
        row === totalRows - 1 ? characters.length - row * cols : cols;
      const spacingX = Math.min(200, Math.floor(640 / Math.max(1, rowItems)));
      const startX = 400 - ((rowItems - 1) * spacingX) / 2;
      const spacingY = totalRows <= 1 ? 0 : Math.min(165, Math.floor(290 / (totalRows - 1)));
      const startY = totalRows <= 1 ? 210 : 115;
      return {
        ...char,
        position: {
          x: Math.round(startX + col * spacingX),
          y: Math.round(startY + row * spacingY),
        },
      };
    });
  }

  const grouped: Record<number, CharacterProfile[]> = { 0: [], 1: [], 2: [] };
  characters.forEach((c) => {
    const t = Math.max(0, Math.min(2, tierMap.get(c.id) ?? 1));
    grouped[t].push(c);
  });

  const activeTiers = [0, 1, 2].filter((t) => grouped[t].length > 0);
  const yPositionsByTier: Record<number, number> = {};
  if (activeTiers.length === 2) {
    yPositionsByTier[activeTiers[0]] = 115;
    yPositionsByTier[activeTiers[1]] = 305;
  } else {
    yPositionsByTier[0] = 95;
    yPositionsByTier[1] = 220;
    yPositionsByTier[2] = 345;
  }

  const posMap = new Map<string, { x: number; y: number }>();
  for (const t of activeTiers) {
    const rowChars = grouped[t];
    const spacingX = Math.min(205, Math.floor(640 / Math.max(1, rowChars.length)));
    const startX = 400 - ((rowChars.length - 1) * spacingX) / 2;
    rowChars.forEach((c, i) => {
      posMap.set(c.id, {
        x: Math.round(startX + i * spacingX),
        y: yPositionsByTier[t],
      });
    });
  }

  return characters.map((c) => ({
    ...c,
    position: posMap.get(c.id) ?? c.position,
  }));
}

export function scanManuscriptForCharactersAndTree(params: {
  novelId: string;
  chapters: ChapterTextInput[];
  existingCharacters: CharacterProfile[];
  existingRelations: CharacterRelation[];
  glossaryCharacterTerms?: string[];
  ignoredNames?: string[];
  rearrangePositions?: boolean;
}): TreeDetectionResult {
  const {
    novelId,
    chapters,
    existingCharacters,
    existingRelations,
    glossaryCharacterTerms = [],
    ignoredNames = [],
    rearrangePositions = false,
  } = params;

  const ignoredSet = new Set(ignoredNames.map(normalizeCharNameKey));
  const charByKey = new Map<string, CharacterProfile>();
  const workingChars: CharacterProfile[] = existingCharacters.map((c) => {
    charByKey.set(normalizeCharNameKey(c.name), c);
    return { ...c };
  });

  const workingRelations: CharacterRelation[] = existingRelations.map((r) => ({ ...r }));
  let addedCharactersCount = 0;
  let addedRelationsCount = 0;
  const detectedNamesSet = new Set<string>();

  const glossaryNameMap = new Map<string, string>();
  glossaryCharacterTerms.forEach((term) => {
    const clean = cleanDetectedName(term);
    if (clean.length >= 2) {
      glossaryNameMap.set(normalizeCharNameKey(clean), clean);
    }
  });

  const relationExists = (fromId: string, toId: string, type: RelationType): boolean => {
    return workingRelations.some((r) => {
      if (r.type !== type) return false;
      if (type === 'Padres') {
        return (
          (r.fromId === fromId && r.toId === toId) ||
          (r.fromId === toId && r.toId === fromId)
        );
      }
      return (
        (r.fromId === fromId && r.toId === toId) ||
        (r.fromId === toId && r.toId === fromId)
      );
    });
  };

  const ensureCharacter = (
    rawName: string,
    opts?: {
      genderHint?: 'Mujer' | 'Hombre';
      roleHint?: string;
      ageHint?: number;
      chapterNumber?: number;
      contextSnippet?: string;
    },
  ): CharacterProfile | null => {
    const clean = cleanDetectedName(rawName);
    if (!isValidCandidateName(clean)) return null;
    const key = normalizeCharNameKey(clean);
    if (ignoredSet.has(key)) return null;

    // Si existe coincidencia exacta o primer nombre de un personaje ya cargado con apellido
    let existing = charByKey.get(key);
    if (!existing && !clean.includes(' ')) {
      for (const [existingKey, existingChar] of charByKey.entries()) {
        if (existingKey.startsWith(`${key} `)) {
          existing = existingChar;
          break;
        }
      }
    }
    if (existing) {
      detectedNamesSet.add(existing.name);
      return existing;
    }

    const gender = inferCharacterGender(clean, opts?.genderHint);
    const seedIdx = workingChars.length;
    const attrs = createDefaultAttributesForGender(gender, seedIdx);
    const portraitUrl = getPhotorealisticBaseUrl(attrs, clean, seedIdx);
    const newChar: CharacterProfile = {
      id: `char_auto_${Date.now()}_${seedIdx}_${Math.random().toString(36).slice(2, 5)}`,
      novelId,
      name: clean,
      role: opts?.roleHint || (seedIdx === 0 ? 'Protagonista' : 'Personaje de la trama'),
      age: opts?.ageHint ?? (gender === 'Hombre' ? 27 : 25),
      height: gender === 'Hombre' ? '1,80 m' : '1,68 m',
      personality:
        opts?.contextSnippet ||
        `Personaje detectado en el Capítulo ${opts?.chapterNumber ?? 1}.`,
      portraitUrl,
      profilePortraitUrl: portraitUrl,
      attributes: attrs,
      secrets: [],
      position: {
        x: 150 + (seedIdx % 4) * 165,
        y: 120 + Math.floor(seedIdx / 4) * 165,
      },
    };
    workingChars.push(newChar);
    charByKey.set(key, newChar);
    detectedNamesSet.add(newChar.name);
    addedCharactersCount += 1;
    return newChar;
  };

  const addDetectedRelation = (
    subjName: string,
    objName: string,
    spec: KinshipSpec,
    chapterNumber: number,
    sentenceSnippet: string,
  ) => {
    if (normalizeCharNameKey(subjName) === normalizeCharNameKey(objName)) return;
    const subjChar = ensureCharacter(subjName, {
      genderHint: spec.inferredSubjectGender,
      roleHint: spec.label,
      ageHint: spec.inferredAgeHint,
      chapterNumber,
      contextSnippet: sentenceSnippet,
    });
    const objChar = ensureCharacter(objName, {
      genderHint: spec.inferredObjectGender,
      chapterNumber,
      contextSnippet: sentenceSnippet,
    });
    if (!subjChar || !objChar || subjChar.id === objChar.id) return;

    const fromId = spec.direction === 'object_is_from' ? objChar.id : subjChar.id;
    const toId = spec.direction === 'object_is_from' ? subjChar.id : objChar.id;
    const displayLabel =
      spec.direction === 'object_is_from' ? `${spec.label} · Padre/Madre` : spec.label;

    if (!relationExists(fromId, toId, spec.type)) {
      workingRelations.push({
        id: `rel_auto_${Date.now()}_${workingRelations.length}_${Math.random().toString(36).slice(2, 5)}`,
        fromId,
        toId,
        type: spec.type,
        label: displayLabel,
      });
      addedRelationsCount += 1;
    }
  };

  // Lista ordenada de palabras clave de parentesco / vínculo (frases compuestas primero)
  const ciWord = (phrase: string) =>
    phrase
      .trim()
      .split(/\s+/)
      .map((w) => {
        const first = w[0] || '';
        const rest = w.slice(1);
        const fL = first.toLowerCase();
        const fU = first.toUpperCase();
        return fL !== fU ? `[${fU}${fL}]${rest}` : w;
      })
      .join('\\s+');
  const buildAltPattern = (keys: string[]) =>
    [...keys]
      .sort((a, b) => b.length - a.length)
      .map(ciWord)
      .join('|');
  const singularKeysPattern = buildAltPattern(Object.keys(KINSHIP_MAP));
  const pluralKeysPattern = buildAltPattern(Object.keys(PLURAL_KINSHIP_MAP));
  const normalizeRelKey = (raw: string) => raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const NAME_TOKEN = '([A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{1,20}(?:\\s+[A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{1,20})?)';

  const patternCopula = new RegExp(
    `${NAME_TOKEN}\\s*(?:,|—|\\(|\\b(?:[Ee]s|[Ee]ra|[Ff]ue|[Rr]esult[oó]\\s+ser)\\b)\\s*(?:(?:[Ee]l|[Ll]a|[Uu]n|[Uu]na)\\s+)?(?:(?:[Mm]ayor|[Mm]enor|[Úú]nico|[Úú]nica|[Vv]erdadero|[Vv]erdadera|[Aa]ntiguo|[Aa]ntigua)\\s+)?(${singularKeysPattern})(?:\\s+(?:mayor|menor|secreto|secreta))?\\s+(?:de|del)\\s+${NAME_TOKEN}`,
    'g',
  );

  const patternAndPossessive = new RegExp(
    `${NAME_TOKEN}\\s+(?:y|con)\\s+[Ss]u\\s+(?:(?:querido|querida|propio|propia|mayor|menor|[uú]nico|[uú]nica)\\s+)?(${singularKeysPattern})\\s+${NAME_TOKEN}`,
    'g',
  );

  const patternPluralPair = new RegExp(
    `${NAME_TOKEN}\\s+y\\s+${NAME_TOKEN}\\s+(?:son|eran|fueron|se\\s+volvieron)\\s+(?:como\\s+)?(${pluralKeysPattern})`,
    'g',
  );

  const patternPossessiveStandalone = new RegExp(
    `\\b(?:[Ss]u|[Mm]i|[Tt]u)\\s+(?:(?:querido|querida|propio|propia|mayor|menor|[uú]nico|[uú]nica|fiel|eterno|eterna)\\s+)?(${singularKeysPattern})\\s+${NAME_TOKEN}`,
    'g',
  );

  const patternDialogueOrAction = new RegExp(
    `(?:—\\s*(?:dijo|susurr[oó]|respondi[oó]|pregunt[oó]|grit[oó]|murmur[oó])|\\b(?:a|con|hacia|para|junto\\s+a|seg[uú]n))\\s+${NAME_TOKEN}\\b|\\b${NAME_TOKEN}\\s+(?:dijo|susurr[oó]|respondi[oó]|pregunt[oó]|grit[oó]|murmur[oó]|mir[oó]|sonri[oó]|camin[oó]|entr[oó]|sali[oó]|abraz[oó]|bes[oó]|tom[oó]|observ[oó]|pens[oó]|record[oó]|sab[ií]a|quer[ií]a|ten[ií]a|estaba)\\b`,
    'g',
  );

  // Primero registrar términos del glosario marcados como Personaje
  for (const [, cleanTerm] of glossaryNameMap) {
    ensureCharacter(cleanTerm, { roleHint: 'Personaje del Glosario', chapterNumber: 1 });
  }

  for (const ch of chapters) {
    const cleanText = stripEditorialMarkers(ch.content || '');
    if (!cleanText.trim()) continue;
    const paragraphs = cleanText.split(/\n+/).map((p) => p.trim()).filter(Boolean);

    for (const para of paragraphs) {
      const sentences = para.split(/(?<=[.!?])\s+/).filter(Boolean);
      let lastMentionedInPara: string | null = null;

      for (const sentence of sentences) {
        const snippet = sentence.length > 110 ? `${sentence.slice(0, 107)}...` : sentence;

        // 1. "Camila es hija de Roberto" / "Dante, hermano de Lucas" / "Valeria, prometida de Julián"
        patternCopula.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = patternCopula.exec(sentence)) !== null) {
          const [, rawSubj, rawRel, rawObj] = m;
          const spec = KINSHIP_MAP[normalizeRelKey(rawRel)];
          if (spec && isValidCandidateName(rawSubj) && isValidCandidateName(rawObj)) {
            addDetectedRelation(rawSubj, rawObj, spec, ch.number, snippet);
            lastMentionedInPara = cleanDetectedName(rawObj);
          }
        }

        // 2. "Camila y su hermano Mateo" / "Lucía y su mejor amiga Sofía"
        patternAndPossessive.lastIndex = 0;
        while ((m = patternAndPossessive.exec(sentence)) !== null) {
          const [, rawFirst, rawRel, rawSecond] = m;
          const spec = KINSHIP_MAP[normalizeRelKey(rawRel)];
          if (spec && isValidCandidateName(rawFirst) && isValidCandidateName(rawSecond)) {
            // Aquí rawSecond es el/la <RelWord> de rawFirst (ej. Mateo es hermano de Camila)
            addDetectedRelation(rawSecond, rawFirst, spec, ch.number, snippet);
            lastMentionedInPara = cleanDetectedName(rawSecond);
          }
        }

        // 3. "Lucas y Mateo son hermanos" / "Sofía y Elena son mejores amigas"
        patternPluralPair.lastIndex = 0;
        while ((m = patternPluralPair.exec(sentence)) !== null) {
          const [, rawA, rawB, rawPlural] = m;
          const pluralSpec = PLURAL_KINSHIP_MAP[normalizeRelKey(rawPlural)];
          if (pluralSpec && isValidCandidateName(rawA) && isValidCandidateName(rawB)) {
            addDetectedRelation(
              rawA,
              rawB,
              { type: pluralSpec.type, label: pluralSpec.label, direction: 'undirected' },
              ch.number,
              snippet,
            );
            lastMentionedInPara = cleanDetectedName(rawB);
          }
        }

        // 4. "su hermano Mateo" / "su padre Dante" usando el último personaje mencionado
        const sentenceNamesFound: string[] = [];
        const midNameMatches = sentence.matchAll(
          /(?:^|[—¿¡(\s,])([A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{1,20})/g,
        );
        for (const nm of midNameMatches) {
          const cand = nm[1];
          const isSentenceStart = (nm.index ?? 0) === 0;
          if (!isSentenceStart && isValidCandidateName(cand)) {
            sentenceNamesFound.push(cand);
          } else if (isSentenceStart && charByKey.has(normalizeCharNameKey(cand))) {
            sentenceNamesFound.push(cand);
          }
        }

        patternPossessiveStandalone.lastIndex = 0;
        while ((m = patternPossessiveStandalone.exec(sentence)) !== null) {
          const [, rawRel, rawTarget] = m;
          const spec = KINSHIP_MAP[normalizeRelKey(rawRel)];
          if (!spec || !isValidCandidateName(rawTarget)) continue;

          // Buscar antecedente más cercano en la misma oración (antes del "su ...") o en la oración previa del párrafo
          const matchIdx = m.index;
          const beforeText = sentence.slice(0, matchIdx);
          const beforeTokens = Array.from(
            beforeText.matchAll(/\b([A-ZÁÉÍÓÚÑ][a-záéíóúüñ]{1,20})\b/g),
          )
            .map((x) => x[1])
            .filter(
              (tok) =>
                isValidCandidateName(tok) &&
                normalizeCharNameKey(tok) !== normalizeCharNameKey(rawTarget),
            );
          const antecedent = beforeTokens[beforeTokens.length - 1] ?? lastMentionedInPara;
          if (
            antecedent &&
            normalizeCharNameKey(antecedent) !== normalizeCharNameKey(rawTarget)
          ) {
            addDetectedRelation(rawTarget, antecedent, spec, ch.number, snippet);
          } else {
            ensureCharacter(rawTarget, {
              genderHint: spec.inferredSubjectGender,
              roleHint: spec.label,
              ageHint: spec.inferredAgeHint,
              chapterNumber: ch.number,
              contextSnippet: snippet,
            });
          }
          lastMentionedInPara = cleanDetectedName(rawTarget);
        }

        // 5. Detectar personajes individuales en diálogos o acciones claras
        patternDialogueOrAction.lastIndex = 0;
        while ((m = patternDialogueOrAction.exec(sentence)) !== null) {
          const cand = m[1] || m[2];
          if (cand && isValidCandidateName(cand)) {
            const c = ensureCharacter(cand, {
              chapterNumber: ch.number,
              contextSnippet: snippet,
            });
            if (c) lastMentionedInPara = c.name;
          }
        }

        if (sentenceNamesFound.length > 0) {
          const lastName = sentenceNamesFound[sentenceNamesFound.length - 1];
          if (charByKey.has(normalizeCharNameKey(lastName))) {
            lastMentionedInPara = lastName;
          }
        }
      }
    }
  }

  const shouldArrange =
    rearrangePositions || (existingCharacters.length === 0 && workingChars.length > 0) || addedCharactersCount > 0;
  const positionedChars = shouldArrange
    ? autoArrangeTreePositions(workingChars, workingRelations)
    : workingChars;

  return {
    characters: positionedChars,
    relations: workingRelations,
    addedCharactersCount,
    addedRelationsCount,
    detectedNames: Array.from(detectedNamesSet),
  };
}
