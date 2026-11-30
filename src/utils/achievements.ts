import type { ReadingStreakState } from '../types';

export type AchievementCategory = 'racha' | 'tiempo';

export type AchievementMetric = 'consecutiveNights' | 'midnightMinutes' | 'totalReadingMinutes';

export type AchievementIconKey =
  | 'moon'
  | 'owl'
  | 'shield'
  | 'flame'
  | 'clock'
  | 'book'
  | 'compass'
  | 'crown';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  categoryLabel: string;
  metric: AchievementMetric;
  target: number;
  unitLabel: string;
  icon: AchievementIconKey;
}

export interface EvaluatedAchievement extends AchievementDefinition {
  current: number;
  progressPercent: number;
  unlocked: boolean;
  remaining: number;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'lector_nocturno',
    title: 'Lector/a Nocturno/a',
    description: 'Completá tu primera noche de lectura activa dentro del Lector.',
    category: 'racha',
    categoryLabel: 'Racha Nocturna',
    metric: 'consecutiveNights',
    target: 1,
    unitLabel: 'noche',
    icon: 'moon',
  },
  {
    id: 'buho_medianoche',
    title: 'Búho de Medianoche',
    description: 'Acumulá 60 minutos leyendo entre la medianoche y las 05:00.',
    category: 'racha',
    categoryLabel: 'Racha Nocturna',
    metric: 'midnightMinutes',
    target: 60,
    unitLabel: 'min de madrugada',
    icon: 'owl',
  },
  {
    id: 'centinela_nocturno',
    title: 'Centinela Nocturno/a',
    description: 'Mantené una racha de 7 noches seguidas leyendo en Noctabooks.',
    category: 'racha',
    categoryLabel: 'Racha Nocturna',
    metric: 'consecutiveNights',
    target: 7,
    unitLabel: 'noches',
    icon: 'shield',
  },
  {
    id: 'llama_obsidiana',
    title: 'Llama de Obsidiana',
    description: 'Alcanzá 14 noches consecutivas sin interrumpir tu racha nocturna.',
    category: 'racha',
    categoryLabel: 'Racha Nocturna',
    metric: 'consecutiveNights',
    target: 14,
    unitLabel: 'noches',
    icon: 'flame',
  },
  {
    id: 'primera_vigilia',
    title: 'Primera Vigilia',
    description: 'Sumá 30 minutos de tiempo real de lectura en capítulos.',
    category: 'tiempo',
    categoryLabel: 'Tiempo de Lectura',
    metric: 'totalReadingMinutes',
    target: 30,
    unitLabel: 'min',
    icon: 'clock',
  },
  {
    id: 'devorador_capitulos',
    title: 'Devorador/a de Capítulos',
    description: 'Alcanzá 3 horas (180 min) totales de lectura en la plataforma.',
    category: 'tiempo',
    categoryLabel: 'Tiempo de Lectura',
    metric: 'totalReadingMinutes',
    target: 180,
    unitLabel: 'min',
    icon: 'book',
  },
  {
    id: 'cazador_libros',
    title: 'Cazador/a de Libros',
    description: 'Superá las 10 horas (600 min) sumergido/a entre novelas e historias.',
    category: 'tiempo',
    categoryLabel: 'Tiempo de Lectura',
    metric: 'totalReadingMinutes',
    target: 600,
    unitLabel: 'min',
    icon: 'compass',
  },
  {
    id: 'leyenda_noctabooks',
    title: 'Leyenda de Noctabooks',
    description: 'Completá 25 horas (1.500 min) de tiempo acumulado de lectura.',
    category: 'tiempo',
    categoryLabel: 'Tiempo de Lectura',
    metric: 'totalReadingMinutes',
    target: 1500,
    unitLabel: 'min',
    icon: 'crown',
  },
];

export function evaluateAchievements(streak: ReadingStreakState): EvaluatedAchievement[] {
  const consecutiveNights = Number.isFinite(streak?.consecutiveNights)
    ? Math.max(0, streak.consecutiveNights)
    : 0;
  const midnightMinutes = Number.isFinite(streak?.midnightMinutes)
    ? Math.max(0, streak.midnightMinutes)
    : 0;
  const totalReadingMinutes = Number.isFinite(streak?.totalReadingMinutes)
    ? Math.max(0, streak.totalReadingMinutes)
    : 0;
  const unlockedSet = new Set(Array.isArray(streak?.unlockedBadges) ? streak.unlockedBadges : []);

  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const rawValue =
      def.metric === 'consecutiveNights'
        ? consecutiveNights
        : def.metric === 'midnightMinutes'
          ? midnightMinutes
          : totalReadingMinutes;

    const current = Math.max(0, Math.floor(rawValue));
    const unlocked = current >= def.target || unlockedSet.has(def.title);
    const progressPercent = unlocked
      ? 100
      : Math.min(99, Math.round((current / Math.max(1, def.target)) * 100));
    const remaining = unlocked ? 0 : Math.max(0, def.target - current);

    return {
      ...def,
      current,
      progressPercent,
      unlocked,
      remaining,
    };
  });
}

export function collectUnlockedAchievementTitles(streak: ReadingStreakState): string[] {
  const existing = Array.isArray(streak?.unlockedBadges) ? streak.unlockedBadges : [];
  const badgeSet = new Set(existing);
  const evaluated = evaluateAchievements(streak);
  for (const item of evaluated) {
    if (item.unlocked) {
      badgeSet.add(item.title);
    }
  }
  return Array.from(badgeSet);
}
