import type { ScheduledRelease } from '../types';

export const SCHEDULES_CACHE_KEY = 'noctabooks_schedules_cache_v1';

export function readCachedSchedulesFromStorage(): ScheduledRelease[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SCHEDULES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScheduledRelease =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as ScheduledRelease).id === 'string' &&
            typeof (item as ScheduledRelease).chapterTitle === 'string',
        ),
    );
  } catch {
    return [];
  }
}

export function saveSchedulesCacheToStorage(list: ScheduledRelease[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SCHEDULES_CACHE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Parses scheduled date strings into UTC epoch ms respecting local wall-clock time
 * for datetime-local outputs ("YYYY-MM-DD HH:mm" / "YYYY-MM-DDTHH:mm") and
 * Argentine/Spanish formatted strings ("DD/MM/YYYY HH:mm" / "DD/MM/YYYY a las HH:mm").
 */
export function parseScheduledTimestampMs(
  scheduledFor?: string,
  scheduledAtIso?: string,
): number | null {
  if (scheduledAtIso) {
    const parsedIso = Date.parse(scheduledAtIso);
    if (Number.isFinite(parsedIso)) return parsedIso;
  }

  const raw = (scheduledFor || '').trim();
  if (!raw) return null;

  // 1. Standard YYYY-MM-DD HH:mm[:ss] or YYYY-MM-DDTHH:mm[:ss] (local wall-clock time)
  const isoLocalMatch = raw.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/,
  );
  if (isoLocalMatch) {
    const year = Number(isoLocalMatch[1]);
    const month = Number(isoLocalMatch[2]) - 1;
    const day = Number(isoLocalMatch[3]);
    const hour = Number(isoLocalMatch[4]);
    const minute = Number(isoLocalMatch[5]);
    const second = isoLocalMatch[6] ? Number(isoLocalMatch[6]) : 0;
    const date = new Date(year, month, day, hour, minute, second, 0);
    if (Number.isFinite(date.getTime())) return date.getTime();
  }

  // 2. DD/MM/YYYY [a las] HH:mm
  const esMatch = raw.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:.*?)(\d{1,2}):(\d{1,2})$/,
  );
  if (esMatch) {
    const day = Number(esMatch[1]);
    const month = Number(esMatch[2]) - 1;
    const year = Number(esMatch[3]);
    const hour = Number(esMatch[4]);
    const minute = Number(esMatch[5]);
    const date = new Date(year, month, day, hour, minute, 0, 0);
    if (Number.isFinite(date.getTime())) return date.getTime();
  }

  // 3. Fallback Date.parse / new Date
  const fallback = new Date(raw).getTime();
  return Number.isFinite(fallback) ? fallback : null;
}

export function isScheduledReleaseDue(
  item: ScheduledRelease,
  nowMs: number = Date.now(),
): boolean {
  const normalizedStatus = String(item.status || '').trim().toLowerCase();
  if (normalizedStatus !== 'programado') return false;
  const targetMs = parseScheduledTimestampMs(item.scheduledFor, item.scheduledAtIso);
  if (targetMs === null) return false;
  return nowMs >= targetMs;
}

export function formatScheduledDateTimeEs(
  scheduledFor?: string,
  scheduledAtIso?: string,
): string {
  const ms = parseScheduledTimestampMs(scheduledFor, scheduledAtIso);
  if (ms !== null) {
    const d = new Date(ms);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} a las ${hh}:${min}`;
  }
  return (scheduledFor || '').trim() || 'Fecha por confirmar';
}

export function getDefaultScheduleInputValue(offsetMinutes = 60): string {
  const target = new Date(Date.now() + offsetMinutes * 60 * 1000);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  const hh = String(target.getHours()).padStart(2, '0');
  const min = String(target.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function mergeScheduleLists(
  remote: ScheduledRelease[],
  local: ScheduledRelease[],
): ScheduledRelease[] {
  const byId = new Map<string, ScheduledRelease>();

  for (const item of local) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }

  for (const item of remote) {
    if (!item || !item.id) continue;
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      continue;
    }
    const existingPublished =
      String(existing.status || '').trim().toLowerCase() === 'publicado';
    const incomingPublished =
      String(item.status || '').trim().toLowerCase() === 'publicado';
    const mergedStatus: ScheduledRelease['status'] =
      existingPublished || incomingPublished ? 'Publicado' : 'Programado';

    byId.set(item.id, {
      ...existing,
      ...item,
      status: mergedStatus,
      scheduledAtIso: item.scheduledAtIso || existing.scheduledAtIso,
      publishedAtIso: item.publishedAtIso || existing.publishedAtIso,
      novelId: item.novelId || existing.novelId,
      chapterId: item.chapterId || existing.chapterId,
      chapterContent: item.chapterContent || existing.chapterContent,
      category: item.category || existing.category,
      authorId: item.authorId || existing.authorId,
      authorName: item.authorName || existing.authorName,
      authorEmail: item.authorEmail || existing.authorEmail,
      coAuthorName: item.coAuthorName || existing.coAuthorName,
      coAuthorEmail: item.coAuthorEmail || existing.coAuthorEmail,
      soundtrack: item.soundtrack || existing.soundtrack,
      sceneDivider: item.sceneDivider || existing.sceneDivider,
      tropes: item.tropes && item.tropes.length > 0 ? item.tropes : existing.tropes,
      triggerWarnings:
        item.triggerWarnings && item.triggerWarnings.length > 0
          ? item.triggerWarnings
          : existing.triggerWarnings,
      coverUrl: item.coverUrl || existing.coverUrl,
      synopsis: item.synopsis || existing.synopsis,
    });
  }

  return Array.from(byId.values()).sort((a, b) => {
    const aMs = parseScheduledTimestampMs(a.scheduledFor, a.scheduledAtIso) ?? 0;
    const bMs = parseScheduledTimestampMs(b.scheduledFor, b.scheduledAtIso) ?? 0;
    return bMs - aMs;
  });
}
