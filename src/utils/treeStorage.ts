import type { CharacterProfile, CharacterRelation } from '../types';

export interface StoredTreeState {
  characters: CharacterProfile[];
  relations: CharacterRelation[];
  ignoredNames: string[];
  updatedAt: string;
}

export function getTreeStorageKey(novelId: string): string {
  const safeId = (novelId || 'default').trim() || 'default';
  return `arbol_${safeId}`;
}

export function loadSavedTreeState(novelId: string): StoredTreeState | null {
  if (typeof window === 'undefined' || !novelId) return null;
  try {
    const raw = window.localStorage.getItem(getTreeStorageKey(novelId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTreeState> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.characters) || !Array.isArray(parsed.relations)) {
      return null;
    }
    return {
      characters: parsed.characters,
      relations: parsed.relations,
      ignoredNames: Array.isArray(parsed.ignoredNames)
        ? parsed.ignoredNames.filter((n): n is string => typeof n === 'string')
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveTreeStateToStorage(
  novelId: string,
  state: {
    characters: CharacterProfile[];
    relations: CharacterRelation[];
    ignoredNames?: string[];
  },
): void {
  if (typeof window === 'undefined' || !novelId) return;
  try {
    const existing = loadSavedTreeState(novelId);
    const payload: StoredTreeState = {
      characters: state.characters,
      relations: state.relations,
      ignoredNames: state.ignoredNames ?? existing?.ignoredNames ?? [],
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getTreeStorageKey(novelId), JSON.stringify(payload));
  } catch {
    // Ignorar error de cuota de almacenamiento
  }
}
