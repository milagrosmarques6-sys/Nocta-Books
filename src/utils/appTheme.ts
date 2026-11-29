export type AppThemeId = 'original' | 'crema' | 'borgona_suave' | 'claro';

export const APP_THEME_STORAGE_KEY = 'noctabooks_app_theme_v1';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  shortLabel: string;
  description: string;
  previewBg: string;
  previewSurface: string;
  previewAccent: string;
  previewText: string;
  suggestedReaderPaper: 'dark' | 'parchment' | 'burgundy' | 'ivory';
}

export const APP_THEME_OPTIONS: AppThemeOption[] = [
  {
    id: 'original',
    name: 'Noctabooks Original',
    shortLabel: 'Original',
    description: 'Paleta nocturna clásica en negro cálido, borgoña oscuro y dorado.',
    previewBg: '#0B090A',
    previewSurface: '#140F11',
    previewAccent: '#D4AF37',
    previewText: '#F5EFE6',
    suggestedReaderPaper: 'dark',
  },
  {
    id: 'crema',
    name: 'Cremita Suave',
    shortLabel: 'Cremita',
    description: 'Fondo crema cálido tipo papel suave, texto oscuro y descanso visual.',
    previewBg: '#F6EFE2',
    previewSurface: '#EDE2CE',
    previewAccent: '#7F5808',
    previewText: '#231915',
    suggestedReaderPaper: 'parchment',
  },
  {
    id: 'borgona_suave',
    name: 'Borgoña / Rojo Suave',
    shortLabel: 'Borgoña Suave',
    description: 'Tono vino rosado suavizado con alto contraste sin encandilar.',
    previewBg: '#34131B',
    previewSurface: '#441A24',
    previewAccent: '#F3CE68',
    previewText: '#FCF2F4',
    suggestedReaderPaper: 'burgundy',
  },
  {
    id: 'claro',
    name: 'Claro / Blanco',
    shortLabel: 'Claro',
    description: 'Fondo blanco cálido con texto oscuro nítido para máxima legibilidad.',
    previewBg: '#F7F6F3',
    previewSurface: '#FFFFFF',
    previewAccent: '#681828',
    previewText: '#171413',
    suggestedReaderPaper: 'ivory',
  },
];

export function normalizeAppTheme(raw?: string | null): AppThemeId {
  if (raw === 'crema' || raw === 'pergamino') return 'crema';
  if (raw === 'borgona_suave' || raw === 'burdeos') return 'borgona_suave';
  if (raw === 'claro') return 'claro';
  return 'original';
}

export function loadSavedAppTheme(): AppThemeId {
  if (typeof window === 'undefined') return 'original';
  try {
    const saved = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    return normalizeAppTheme(saved);
  } catch {
    return 'original';
  }
}

export function saveAppTheme(theme: AppThemeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function applyAppThemeToDocument(theme: AppThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-app-theme', theme);
}
