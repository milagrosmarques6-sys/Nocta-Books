import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Download,
  Eye,
  Feather,
  Flag,
  GitFork,
  Heart,
  Library,
  Lock,
  MessageSquareQuote,
  Moon,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AwardCategory,
  BookReview,
  FounderAuthor,
  Novel,
  NovelCategory,
  ReadingBookmark,
  ReadingList,
  ReadingStreakState,
} from '../types';
import {
  getLocalCoverFallback,
  handleImgFallback,
  resolveSafeCoverUrl,
} from '../utils/fallbackImages';

const CATEGORIES: NovelCategory[] = [
  'Todas',
  'Fantasía',
  'Dark Romance',
  'Thriller',
  'Romance',
  'Misterio',
  'Paranormal',
  'Terror',
  '+18',
  'Poesía',
];

interface ExploreViewProps {
  novels: Novel[];
  founders: FounderAuthor[];
  awards: AwardCategory[];
  reviews: BookReview[];
  readingStreak: ReadingStreakState;
  bookmarks: Record<string, ReadingBookmark>;
  readingLists: ReadingList[];
  downloadedNovelIds: string[];
  isAuthenticated: boolean;
  canAccessCreatorPanel?: boolean;
  onOpenCreatorPanel?: () => void;
  onRequireAuth: () => void;
  onOpenReader: (novelId: string, chapterIndex?: number) => void;
  onOpenReviews: (novel: Novel) => void;
  onOpenSharedList: (list: ReadingList) => void;
  onToggleLikeReadingList: (listId: string) => void;
  onOpenCharacterStudio: (novelId: string) => void;
  onDownloadOffline: (novel: Novel) => void;
  onToggleFollowFounder: (founderId: string) => void;
  onVoteAward: (categoryId: string, nomineeId: string) => void;
  onReportProfile: (authorId: string, authorName: string) => void;
  onReportNovel: (novelId: string, novelTitle: string) => void;
  onApplyFounder: (pitch: string, sampleTitle: string) => void;
  onGoToWrite?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getNovelCategories(novel: Novel): Array<Exclude<NovelCategory, 'Todas'>> {
  const list: Array<Exclude<NovelCategory, 'Todas'>> = [
    novel.category,
    ...(novel.secondaryCategories ?? []),
  ];
  if (novel.isAdult && !list.includes('+18')) {
    list.push('+18');
  }
  return Array.from(new Set(list));
}

function novelMatchesCategory(novel: Novel, category: NovelCategory): boolean {
  if (category === 'Todas') return true;
  if (category === '+18') {
    return Boolean(
      novel.isAdult ||
        novel.category === '+18' ||
        novel.secondaryCategories?.includes('+18'),
    );
  }
  return (
    novel.category === category ||
    Boolean(novel.secondaryCategories?.includes(category))
  );
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  novels,
  founders,
  awards,
  reviews,
  readingStreak,
  bookmarks,
  readingLists,
  downloadedNovelIds,
  isAuthenticated,
  canAccessCreatorPanel = false,
  onOpenCreatorPanel,
  onRequireAuth,
  onOpenReader,
  onOpenReviews,
  onOpenSharedList,
  onToggleLikeReadingList,
  onOpenCharacterStudio,
  onDownloadOffline,
  onToggleFollowFounder,
  onVoteAward,
  onReportProfile,
  onReportNovel,
  onApplyFounder,
  onGoToWrite,
  searchQuery,
  onSearchChange,
}) => {
  const [internalSearch, setInternalSearch] = useState('');
  const search = searchQuery !== undefined ? searchQuery : internalSearch;
  const setSearch = (nextValue: string) => {
    if (onSearchChange) {
      onSearchChange(nextValue);
    } else {
      setInternalSearch(nextValue);
    }
  };
  const [selectedCategory, setSelectedCategory] = useState<NovelCategory>('Todas');
  const [awardPeriod, setAwardPeriod] = useState<'mensual' | 'anual'>('mensual');
  const [awardGenre, setAwardGenre] = useState<Exclude<NovelCategory, 'Todas'>>('Dark Romance');
  const [showFounderModal, setShowFounderModal] = useState(false);
  const [founderSample, setFounderSample] = useState('');
  const [founderPitch, setFounderPitch] = useState('');
  const [founderSubmitted, setFounderSubmitted] = useState(false);
  const [copiedListId, setCopiedListId] = useState<string | null>(null);
  const [guestPreviewNovel, setGuestPreviewNovel] = useState<Novel | null>(null);

  // Clean visual organization toggles (secondary sections collapsed by default)
  const [catalogScope, setCatalogScope] = useState<'all' | 'originals' | 'classics'>('all');
  const [showAllClassics, setShowAllClassics] = useState(false);
  const [expandedSecondary, setExpandedSecondary] = useState<
    'none' | 'founders' | 'awards' | 'lists'
  >('none');
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);

  const visibleNovels = useMemo(
    () => novels.filter((n) => !n.copyrightHidden),
    [novels],
  );

  // Cita sorpresa a ciegas
  const blindQuotePool = useMemo(() => {
    const items: Array<{ novel: Novel; quote: string }> = [];
    for (const n of visibleNovels) {
      for (const ch of n.chapters) {
        for (const p of ch.paragraphs) {
          const clean = p.trim();
          if (clean.length >= 90 && clean !== '***' && clean !== '---') {
            items.push({ novel: n, quote: clean });
          }
        }
      }
    }
    return items;
  }, [visibleNovels]);

  const [blindIdx, setBlindIdx] = useState(() =>
    blindQuotePool.length > 0 ? Math.floor(Math.random() * blindQuotePool.length) : 0,
  );
  const [blindRevealed, setBlindRevealed] = useState(false);

  const activeBlindQuote =
    blindQuotePool.length > 0 ? blindQuotePool[blindIdx % blindQuotePool.length] : null;

  const handleNextBlindQuote = () => {
    if (blindQuotePool.length <= 1) return;
    setBlindRevealed(false);
    setBlindIdx((prev) => {
      let next = Math.floor(Math.random() * blindQuotePool.length);
      if (next === prev % blindQuotePool.length) {
        next = (prev + 1) % blindQuotePool.length;
      }
      return next;
    });
  };

  const handleSelectNovelToRead = (novel: Novel, chapterIdx?: number) => {
    if (!isAuthenticated) {
      setGuestPreviewNovel(novel);
      return;
    }
    onOpenReader(novel.id, chapterIdx ?? 0);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<NovelCategory, number> = {
      Todas: visibleNovels.length,
      Romance: 0,
      'Dark Romance': 0,
      Fantasía: 0,
      Thriller: 0,
      Misterio: 0,
      Paranormal: 0,
      Terror: 0,
      '+18': 0,
      Poesía: 0,
    };
    for (const n of visibleNovels) {
      for (const cat of CATEGORIES) {
        if (cat === 'Todas') continue;
        if (novelMatchesCategory(n, cat)) {
          counts[cat] += 1;
        }
      }
    }
    return counts;
  }, [visibleNovels]);

  const filteredNovels = useMemo(() => {
    const q = normalizeSearchText(search);
    const list = visibleNovels.filter((n) => {
      const matchesCat = novelMatchesCategory(n, selectedCategory);
      const matchesSearch =
        !q ||
        normalizeSearchText(n.title).includes(q) ||
        normalizeSearchText(n.authorName).includes(q) ||
        (n.coAuthorName ? normalizeSearchText(n.coAuthorName).includes(q) : false) ||
        (n.tropes ?? []).some((t) => normalizeSearchText(t).includes(q)) ||
        getNovelCategories(n).some((c) => normalizeSearchText(c).includes(q));
      return matchesCat && matchesSearch;
    });
    return [...list].sort((a, b) => {
      const aPublic = Boolean(a.isPublicDomain);
      const bPublic = Boolean(b.isPublicDomain);
      if (aPublic !== bPublic) return aPublic ? 1 : -1;
      const featuredDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      if (featuredDiff !== 0) return featuredDiff;
      const founderDiff = Number(Boolean(b.authorIsFounder)) - Number(Boolean(a.authorIsFounder));
      if (founderDiff !== 0) return founderDiff;
      return (b.publishedAt || '').localeCompare(a.publishedAt || '');
    });
  }, [visibleNovels, selectedCategory, search]);

  const originalNovels = useMemo(
    () => filteredNovels.filter((n) => !n.isPublicDomain),
    [filteredNovels],
  );
  const publicDomainNovels = useMemo(
    () => filteredNovels.filter((n) => Boolean(n.isPublicDomain)),
    [filteredNovels],
  );

  // Featured Spotlight (top featured novel)
  const featuredSpotlight = useMemo(() => {
    const originals = visibleNovels.filter((n) => !n.isPublicDomain);
    return (
      originals.find((n) => n.isFeatured) ||
      originals[0] ||
      visibleNovels.find((n) => n.isFeatured) ||
      visibleNovels[0] ||
      null
    );
  }, [visibleNovels]);

  const hasActiveFilter = selectedCategory !== 'Todas' || search.trim().length > 0;
  const publicLists = useMemo(
    () => readingLists.filter((l) => l.isPublic),
    [readingLists],
  );

  const visibleAwards = useMemo(() => {
    return awards.filter((a) => a.period === awardPeriod && a.genre === awardGenre);
  }, [awards, awardPeriod, awardGenre]);

  const handleFounderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!founderSample.trim() || !founderPitch.trim()) return;
    onApplyFounder(founderPitch.trim(), founderSample.trim());
    setFounderSubmitted(true);
    setTimeout(() => {
      setShowFounderModal(false);
      setFounderSubmitted(false);
      setFounderSample('');
      setFounderPitch('');
    }, 1400);
  };

  const renderNovelCard = (novel: Novel, isClassic: boolean) => {
    const isOffline = downloadedNovelIds.includes(novel.id);
    const novelReviews = reviews.filter((r) => r.novelId === novel.id);
    const topVibes = Array.from(new Set(novelReviews.flatMap((r) => r.vibes))).slice(0, 3);
    const savedMark = bookmarks[novel.id];
    const displayCategories = getNovelCategories(novel).filter((c) => c !== '+18');
    const mergedTropes = Array.from(new Set([...(novel.tropes ?? []), ...topVibes])).slice(0, 3);
    const menuOpen = openCardMenuId === novel.id;

    return (
      <article
        key={novel.id}
        className={`rounded-2xl border bg-[#140F11] overflow-hidden flex flex-col sm:flex-row transition-colors ${
          isClassic
            ? 'border-[#3B161E] hover:border-[#D4AF37]/40'
            : 'border-[#D4AF37]/35 hover:border-[#D4AF37]/70'
        }`}
      >
        <div className="sm:w-44 shrink-0 bg-[#1B0D12] relative aspect-[3/4] sm:aspect-auto">
          <img
            src={resolveSafeCoverUrl(
              novel.coverUrl,
              novel.title,
              novel.authorName,
              novel.category,
            )}
            alt={`Portada de ${novel.title}`}
            referrerPolicy="no-referrer"
            onError={(e) =>
              handleImgFallback(e, getLocalCoverFallback(novel.category))
            }
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 min-w-0">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#D4AF37] mb-1">
              {novel.isFeatured && (
                <>
                  <span className="font-semibold">Destacada</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{displayCategories.join(' · ')}</span>
              {novel.isAdult && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>+18</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{novel.chapters.length} cap.</span>
            </div>

            <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] leading-tight">
              {novel.title}
            </h3>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-[#C9BFAF]">
              <span>
                {novel.authorName}
                {novel.coAuthorName ? ` & ${novel.coAuthorName}` : ''}
              </span>
              {novel.authorIsFounder && (
                <span className="inline-flex items-center gap-1 text-[#D4AF37]">
                  <Crown className="w-3 h-3" />
                  <span>Fundador/a</span>
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#D4AF37]">
                ★ {novel.rating.toFixed(1).replace('.', ',')}
              </span>
            </div>

            {isClassic && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[#E3D8CA]/85">
                <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>Dominio Público · Sin Copyright</span>
              </p>
            )}

            {mergedTropes.length > 0 && (
              <p className="mt-2 text-[11px] text-[#D4AF37]/90 truncate">
                {mergedTropes.join(' · ')}
              </p>
            )}

            {novel.triggerWarnings && novel.triggerWarnings.length > 0 && (
              <p className="mt-1 text-[11px] text-amber-300/90 truncate">
                <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />
                {novel.triggerWarnings.join(' · ')}
              </p>
            )}

            <p className="mt-2 text-xs leading-relaxed text-[#A89A8E] line-clamp-2 sm:line-clamp-3">
              {novel.synopsis}
            </p>
          </div>

          <div className="pt-2.5 border-t border-[#251116] space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectNovelToRead(novel, savedMark?.chapterIndex ?? 0)}
                className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {!isAuthenticated
                    ? 'Ver sinopsis'
                    : savedMark
                      ? `Continuar (Cap. ${savedMark.chapterIndex + 1})`
                      : 'Leer obra'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCharacterStudio(novel.id)}
                className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#5C1624] px-3 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <GitFork className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Personajes</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenReviews(novel)}
                className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs font-medium text-[#F5EFE6] hover:border-[#D4AF37]/50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <MessageSquareQuote className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Reseñas ({novelReviews.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setOpenCardMenuId(menuOpen ? null : novel.id)}
                aria-expanded={menuOpen}
                aria-label="Más opciones de la obra"
                className={`p-2 rounded-lg border transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center ml-auto ${
                  menuOpen || isOffline
                    ? 'border-[#D4AF37]/50 bg-[#1B1014] text-[#D4AF37]'
                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                }`}
                title="Guardar offline o denunciar"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            {menuOpen && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <button
                  type="button"
                  onClick={() => onDownloadOffline(novel)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap min-h-[36px] ${
                    isOffline
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {isOffline ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                  )}
                  <span>{isOffline ? 'Guardado offline' : 'Guardar para leer sin internet'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onReportNovel(novel.id, novel.title)}
                  className="flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 text-xs font-medium text-[#9C8D80] hover:text-red-400 hover:border-red-500/40 transition-colors whitespace-nowrap min-h-[36px]"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Denunciar obra</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Franja compacta de racha nocturna + acceso rápido creador/a */}
      <div className="rounded-xl border border-[#3B161E] bg-[#140F11] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#E3D8CA]">
          <Moon className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>
            <strong className="text-[#D4AF37] font-mono-tabular">
              {readingStreak.consecutiveNights} noches
            </strong>{' '}
            seguidas leyendo
          </span>
          <span className="hidden sm:inline text-[#8D7D72]" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-[#C9BFAF]">
            {readingStreak.unlockedBadges[0] || 'Lector/a Nocturno/a'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {onGoToWrite && (
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                onGoToWrite();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 whitespace-nowrap min-h-[36px]"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>Escribir historia</span>
            </button>
          )}
          {canAccessCreatorPanel && onOpenCreatorPanel && (
            <button
              type="button"
              onClick={onOpenCreatorPanel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/70 bg-[#5C1624] px-3 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#701B2D] whitespace-nowrap min-h-[36px]"
            >
              <Crown className="w-3.5 h-3.5 fill-[#D4AF37]/25" />
              <span>Panel Creador/a</span>
            </button>
          )}
        </div>
      </div>

      {/* Buscador y Categorías Principales */}
      <section aria-labelledby="catalog-heading" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 id="catalog-heading" className="font-display text-3xl font-semibold text-[#F5EFE6]">
              Explorar Novelas
            </h2>
            <p className="text-xs text-[#C9BFAF] mt-0.5 font-mono-tabular">
              {filteredNovels.length === visibleNovels.length
                ? `${visibleNovels.length} ${visibleNovels.length === 1 ? 'obra disponible' : 'obras disponibles'}`
                : `${filteredNovels.length} de ${visibleNovels.length} obras · ${selectedCategory}`}
            </p>
          </div>

          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título, autor/a o trope..."
              aria-label="Buscar novelas por título o autor"
              className="w-full rounded-xl border border-[#3B161E] bg-[#140F11] pl-10 pr-10 py-2.5 text-sm text-[#F5EFE6] placeholder-[#7B6D64] focus:border-[#D4AF37] focus:outline-none min-h-[44px]"
            />
            {search.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#9C8D80] hover:text-[#F5EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Categorías limpias en una sola fila deslizable */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const count = categoryCounts[cat] ?? 0;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  active
                    ? 'bg-[#D4AF37] text-[#0B090A] font-semibold'
                    : 'border border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]/50 hover:text-[#F5EFE6]'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    active ? 'text-[#0B090A]/75' : 'text-[#8D7D72]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Todas');
                setSearch('');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#5C1624] px-3 py-2 text-xs font-medium text-[#F5EFE6] whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <X className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Limpiar</span>
            </button>
          )}
        </div>

        {/* Primer plano atractivo: Obra Destacada + Descubrimiento a Ciegas (solo cuando no hay filtro activo) */}
        {!hasActiveFilter && (featuredSpotlight || activeBlindQuote) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pt-1">
            {featuredSpotlight && (
              <div className="lg:col-span-7 rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#1C0B10] via-[#140F11] to-[#0B090A] p-5 flex flex-col sm:flex-row gap-5">
                <div className="sm:w-36 shrink-0 aspect-[3/4] sm:aspect-auto rounded-xl overflow-hidden border border-[#3B161E] bg-[#1B0D12]">
                  <img
                    src={resolveSafeCoverUrl(
                      featuredSpotlight.coverUrl,
                      featuredSpotlight.title,
                      featuredSpotlight.authorName,
                      featuredSpotlight.category,
                    )}
                    alt={`Portada destacada de ${featuredSpotlight.title}`}
                    referrerPolicy="no-referrer"
                    onError={(e) =>
                      handleImgFallback(
                        e,
                        getLocalCoverFallback(featuredSpotlight.category),
                      )
                    }
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                      Obra Destacada · {featuredSpotlight.category}
                    </p>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6] mt-1 leading-tight">
                      {featuredSpotlight.title}
                    </h3>
                    <p className="text-xs text-[#C9BFAF] mt-1">
                      {featuredSpotlight.authorName}
                      {featuredSpotlight.coAuthorName ? ` & ${featuredSpotlight.coAuthorName}` : ''}
                      {' · '}
                      <span className="font-mono-tabular text-[#D4AF37]">
                        ★ {featuredSpotlight.rating.toFixed(1).replace('.', ',')}
                      </span>
                    </p>
                    <p className="text-xs leading-relaxed text-[#A89A8E] mt-2.5 line-clamp-3">
                      {featuredSpotlight.synopsis}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectNovelToRead(
                          featuredSpotlight,
                          bookmarks[featuredSpotlight.id]?.chapterIndex ?? 0,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px] whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{isAuthenticated ? 'Leer destacada' : 'Ver sinopsis'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCharacterStudio(featuredSpotlight.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#5C1624] px-3 py-2 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px] whitespace-nowrap"
                    >
                      <GitFork className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Árbol</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeBlindQuote && (
              <section
                aria-labelledby="blind-quote-heading"
                className="lg:col-span-5 rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      id="blind-quote-heading"
                      className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold"
                    >
                      Descubrimiento a Ciegas
                    </p>
                    <button
                      type="button"
                      onClick={handleNextBlindQuote}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] font-medium text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37] whitespace-nowrap"
                    >
                      <Shuffle className="w-3 h-3 text-[#D4AF37]" />
                      <span>Otra cita</span>
                    </button>
                  </div>

                  <blockquote className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 font-editorial italic text-sm leading-relaxed text-[#F5EFE6] line-clamp-4">
                    «{activeBlindQuote.quote}»
                  </blockquote>
                </div>

                {!blindRevealed ? (
                  <button
                    type="button"
                    onClick={() => setBlindRevealed(true)}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#5C1624] border border-[#D4AF37]/50 px-4 py-2.5 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px]"
                  >
                    <Eye className="w-4 h-4 text-[#D4AF37]" />
                    <span>Descubrir historia sin spoiler</span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B090A] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-semibold text-[#F5EFE6] truncate">
                        {activeBlindQuote.novel.title}
                      </p>
                      <p className="text-[11px] text-[#C9BFAF] truncate">
                        {activeBlindQuote.novel.authorName} · {activeBlindQuote.novel.category}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectNovelToRead(activeBlindQuote.novel, 0)}
                      className="rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] shrink-0 whitespace-nowrap"
                    >
                      {isAuthenticated ? 'Leer' : 'Sinopsis'}
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* Catálogo principal */}
        {visibleNovels.length === 0 ? (
          <div className="rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#1C0B10] via-[#140F11] to-[#0B090A] p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#D4AF37] mx-auto" />
            <p className="font-mono-tabular text-xs uppercase tracking-widest text-[#D4AF37]">
              0 novelas en catálogo
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
              Inaugurá el catálogo oficial de Noctabooks
            </h3>
            <p className="text-xs leading-relaxed text-[#C9BFAF] max-w-xl mx-auto">
              Invitamos a los primeros Escritores y Escritoras Fundadores a publicar su historia y abrir las páginas de nuestra comunidad literaria nocturna.
            </p>
            {onGoToWrite && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      onRequireAuth();
                      return;
                    }
                    onGoToWrite();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  <Feather className="w-4 h-4" />
                  <span>Publicar mi historia</span>
                </button>
              </div>
            )}
          </div>
        ) : filteredNovels.length === 0 ? (
          <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-10 text-center space-y-3">
            <p className="text-sm text-[#C9BFAF]">
              No encontramos novelas en <strong className="text-[#F5EFE6]">{selectedCategory}</strong>
              {search.trim() ? ` que coincidan con "${search.trim()}"` : ''}.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Todas');
                setSearch('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-4 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px]"
            >
              <span>Ver todas las categorías</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Selector limpio de catálogo si hay originales y clásicos */}
            {originalNovels.length > 0 && publicDomainNovels.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="inline-flex items-center rounded-xl border border-[#3B161E] bg-[#140F11] p-1">
                  {[
                    { id: 'all', label: `Todo (${filteredNovels.length})` },
                    { id: 'originals', label: `Originales (${originalNovels.length})` },
                    { id: 'classics', label: `Clásicos (${publicDomainNovels.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCatalogScope(tab.id as 'all' | 'originals' | 'classics')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        catalogScope === tab.id
                          ? 'bg-[#5C1624] text-[#D4AF37] font-semibold'
                          : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Historias Originales */}
            {(catalogScope === 'all' || catalogScope === 'originals') && originalNovels.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                    <Crown className="w-4 h-4 fill-[#D4AF37]/25" />
                    <span>Historias Originales · Comunidad y Fundadores</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {originalNovels.map((novel) => renderNovelCard(novel, false))}
                </div>
              </div>
            )}

            {/* Clásicos de Dominio Público (compactos o desplegables cuando hay originales) */}
            {(catalogScope === 'all' || catalogScope === 'classics') &&
              publicDomainNovels.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Clásicos de Dominio Público (Sin Copyright)</span>
                    </div>

                    {!hasActiveFilter &&
                      catalogScope === 'all' &&
                      originalNovels.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAllClassics((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-1.5 text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/50 whitespace-nowrap"
                        >
                          <span>
                            {showAllClassics
                              ? 'Ocultar clásicos'
                              : `Ver todos (${publicDomainNovels.length})`}
                          </span>
                          {showAllClassics ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {(hasActiveFilter ||
                    catalogScope === 'classics' ||
                    originalNovels.length === 0 ||
                    showAllClassics
                      ? publicDomainNovels
                      : publicDomainNovels.slice(0, 2)
                    ).map((novel) => renderNovelCard(novel, true))}
                  </div>
                </div>
              )}
          </div>
        )}
      </section>

      {/* Bloques Secundarios Agrupados (Desplegables para evitar scroll eterno) */}
      <section aria-label="Comunidad, Premios y Fundadores" className="space-y-4 pt-2 border-t border-[#251116]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#D4AF37]">
              Comunidad & Reconocimientos
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
              Descubrí más de Noctabooks
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                onRequireAuth();
                return;
              }
              setShowFounderModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-[#5C1624] px-3.5 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#721C2E] transition-colors whitespace-nowrap min-h-[40px]"
          >
            <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Postularme como Autor/a Fundador/a</span>
          </button>
        </div>

        {/* Botones desplegables para secciones secundarias */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            aria-expanded={expandedSecondary === 'founders'}
            onClick={() =>
              setExpandedSecondary((prev) => (prev === 'founders' ? 'none' : 'founders'))
            }
            className={`rounded-xl border px-4 py-3.5 text-left transition-colors flex items-center justify-between gap-3 min-h-[56px] ${
              expandedSecondary === 'founders'
                ? 'border-[#D4AF37] bg-[#5C1624]/50 text-[#F5EFE6]'
                : 'border-[#3B161E] bg-[#140F11] text-[#E3D8CA] hover:border-[#D4AF37]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Crown className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">Escritores/as Fundadores</p>
                <p className="text-[11px] text-[#9C8D80] font-mono-tabular">
                  {founders.length} sello(s) editorial(es)
                </p>
              </div>
            </div>
            {expandedSecondary === 'founders' ? (
              <ChevronUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#9C8D80] shrink-0" />
            )}
          </button>

          <button
            type="button"
            aria-expanded={expandedSecondary === 'awards'}
            onClick={() =>
              setExpandedSecondary((prev) => (prev === 'awards' ? 'none' : 'awards'))
            }
            className={`rounded-xl border px-4 py-3.5 text-left transition-colors flex items-center justify-between gap-3 min-h-[56px] ${
              expandedSecondary === 'awards'
                ? 'border-[#D4AF37] bg-[#5C1624]/50 text-[#F5EFE6]'
                : 'border-[#3B161E] bg-[#140F11] text-[#E3D8CA] hover:border-[#D4AF37]/50'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Award className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">Premios Noctabooks</p>
                <p className="text-[11px] text-[#9C8D80]">Mensuales y Anuales</p>
              </div>
            </div>
            {expandedSecondary === 'awards' ? (
              <ChevronUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#9C8D80] shrink-0" />
            )}
          </button>

          {publicLists.length > 0 && (
            <button
              type="button"
              aria-expanded={expandedSecondary === 'lists'}
              onClick={() =>
                setExpandedSecondary((prev) => (prev === 'lists' ? 'none' : 'lists'))
              }
              className={`rounded-xl border px-4 py-3.5 text-left transition-colors flex items-center justify-between gap-3 min-h-[56px] ${
                expandedSecondary === 'lists'
                  ? 'border-[#D4AF37] bg-[#5C1624]/50 text-[#F5EFE6]'
                  : 'border-[#3B161E] bg-[#140F11] text-[#E3D8CA] hover:border-[#D4AF37]/50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Library className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">Listas de la Comunidad</p>
                  <p className="text-[11px] text-[#9C8D80] font-mono-tabular">
                    {publicLists.length} estantería(s)
                  </p>
                </div>
              </div>
              {expandedSecondary === 'lists' ? (
                <ChevronUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#9C8D80] shrink-0" />
              )}
            </button>
          )}
        </div>

        {/* Panel Desplegable: Escritores y Escritoras Fundadores */}
        {expandedSecondary === 'founders' && (
          <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  Escritores y Escritoras Fundadores
                </h3>
                <p className="text-xs text-[#C9BFAF]">
                  Autores y autoras con sello editorial dorado en Noctabooks.
                </p>
              </div>
            </div>

            {founders.length === 0 ? (
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#0B090A] p-6 text-center space-y-2.5">
                <Crown className="w-6 h-6 text-[#D4AF37] mx-auto" />
                <p className="font-display text-xl font-semibold text-[#F5EFE6]">
                  Espacio reservado para nuestros primeros Escritores y Escritoras Fundadores
                </p>
                <p className="text-xs text-[#C9BFAF] max-w-lg mx-auto">
                  Postulate para recibir la insignia dorada y estrenar tu historia en Noctabooks.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {founders.map((author) => (
                  <article
                    key={author.id}
                    className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 flex flex-col justify-between gap-3 hover:border-[#D4AF37]/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="font-display text-xl font-semibold text-[#F5EFE6] truncate">
                              {author.name}
                            </h4>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF37]">
                              <Crown className="w-3 h-3 fill-[#D4AF37]/30" />
                              Fundador/a
                            </span>
                          </div>
                          <p className="text-xs text-[#C9BFAF] mt-0.5">{author.specialty}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReportProfile(author.id, author.name)}
                          className="p-1.5 text-[#8D7D72] hover:text-red-400 transition-colors shrink-0"
                          title="Denunciar perfil"
                          aria-label={`Denunciar a ${author.name}`}
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs leading-relaxed text-[#A89A8E] line-clamp-3">
                        {author.bio}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#251116] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#C9BFAF] font-mono-tabular">
                        {author.followers.toLocaleString('es-ES')} seg. · {author.novelsCount} obras
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFollowFounder(author.id)}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                          author.isFollowing
                            ? 'border border-[#D4AF37]/50 bg-[#140F11] text-[#D4AF37]'
                            : 'bg-[#D4AF37] text-[#0B090A] hover:bg-[#E0BE4C]'
                        }`}
                      >
                        {author.isFollowing ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Siguiendo</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Seguir</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Panel Desplegable: Premios Noctabooks Mensuales y Anuales */}
        {expandedSecondary === 'awards' && (
          <div className="rounded-2xl border border-[#5C1624] bg-[#140F11] p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Award className="w-5 h-5 text-[#D4AF37]" />
                  <p className="text-xs tracking-widest uppercase text-[#D4AF37]">
                    {awardPeriod === 'mensual'
                      ? 'Edición Mensual · Renovable cada mes'
                      : 'Edición Anual 2026'}
                  </p>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  Premios Noctabooks
                </h3>
              </div>

              <div className="inline-flex rounded-xl border border-[#3B161E] bg-[#0B090A] p-1">
                <button
                  type="button"
                  onClick={() => setAwardPeriod('mensual')}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    awardPeriod === 'mensual'
                      ? 'bg-[#D4AF37] text-[#0B090A]'
                      : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                  }`}
                >
                  Mensuales
                </button>
                <button
                  type="button"
                  onClick={() => setAwardPeriod('anual')}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    awardPeriod === 'anual'
                      ? 'bg-[#D4AF37] text-[#0B090A]'
                      : 'text-[#C9BFAF] hover:text-[#F5EFE6]'
                  }`}
                >
                  Anuales
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#5C1624] bg-[#0B090A]/80 p-3.5 space-y-1">
                <p className="text-xs font-semibold text-[#D4AF37]">Premios Mensuales (por género)</p>
                <p className="text-xs leading-relaxed text-[#E3D8CA]">
                  Sello <strong className="text-[#D4AF37]">«Ganadora del Mes»</strong>, lugar destacado en Inicio, <strong className="text-[#F5EFE6]">1 mes de Noctabooks Plus gratis</strong> y <strong className="text-[#D4AF37]">3 días de promoción en redes oficiales</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B090A]/80 p-3.5 space-y-1">
                <p className="text-xs font-semibold text-[#D4AF37]">Premios Anuales (Diciembre)</p>
                <p className="text-xs leading-relaxed text-[#E3D8CA]">
                  Insignia permanente <strong className="text-[#D4AF37]">«Premio Anual Noctabooks»</strong>, <strong className="text-[#F5EFE6]">1 año de Noctabooks Plus gratis</strong>, Salón de la Fama y un <strong className="text-[#F5EFE6]">Vivo exclusivo</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {(CATEGORIES.filter((c) => c !== 'Todas') as Array<Exclude<NovelCategory, 'Todas'>>).map(
                (genre) => {
                  const active = awardGenre === genre;
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => setAwardGenre(genre)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                        active
                          ? 'bg-[#5C1624] border border-[#D4AF37] text-[#F5EFE6]'
                          : 'border border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/40'
                      }`}
                    >
                      {genre}
                    </button>
                  );
                },
              )}
            </div>

            {visibleAwards.length === 0 ? (
              <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-6 text-center space-y-2">
                <Award className="w-6 h-6 text-[#D4AF37] mx-auto" />
                <p className="text-xs text-[#D4AF37] font-mono-tabular">
                  0 votos · 0 obras nominadas en {awardGenre} ({awardPeriod})
                </p>
                <p className="text-xs text-[#C9BFAF] max-w-lg mx-auto">
                  Cuando los primeros escritores y escritoras publiquen sus historias en Noctabooks, se abrirán aquí las votaciones oficiales de {awardGenre}.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleAwards.map((cat) => {
                  const totalVotes = cat.nominees.reduce((acc, n) => acc + n.votes, 0);
                  return (
                    <div key={cat.id} className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                          {cat.title}
                        </h4>
                        <span className="text-[11px] uppercase tracking-wider text-[#D4AF37]">
                          {cat.awardType === 'novela' ? 'Obra' : 'Autor/a'}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {cat.nominees.map((nom) => {
                          const isVoted = cat.votedNomineeId === nom.id;
                          const pct = totalVotes > 0 ? Math.round((nom.votes / totalVotes) * 100) : 0;
                          return (
                            <button
                              key={nom.id}
                              type="button"
                              onClick={() => onVoteAward(cat.id, nom.id)}
                              className={`w-full text-left rounded-xl border p-3 transition-colors relative overflow-hidden ${
                                isVoted
                                  ? 'border-[#D4AF37] bg-[#5C1624]/35'
                                  : 'border-[#251116] bg-[#140F11] hover:border-[#D4AF37]/40'
                              }`}
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-[#5C1624]/35 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#F5EFE6] truncate">
                                    {nom.novelTitle}
                                  </p>
                                  <p className="text-xs text-[#C9BFAF] truncate">{nom.authorName}</p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
                                    {pct}%
                                  </span>
                                  <p className="font-mono-tabular text-[11px] text-[#9C8D80]">
                                    {nom.votes.toLocaleString('es-ES')} votos
                                  </p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Panel Desplegable: Estanterías Públicas de la Comunidad */}
        {expandedSecondary === 'lists' && publicLists.length > 0 && (
          <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Listas de lectura de la comunidad
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Estanterías temáticas compartibles en TikTok e Instagram.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {publicLists.map((list) => {
                const listNovels = visibleNovels.filter((n) => list.novelIds.includes(n.id));
                const shareUrl = `${window.location.origin}/?lista=${encodeURIComponent(list.shareSlug)}`;
                return (
                  <article
                    key={list.id}
                    className="rounded-xl border border-[#2B141A] bg-[#0B090A] p-4 flex flex-col justify-between gap-3 hover:border-[#D4AF37]/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#D4AF37] mb-1">
                        <span className="inline-flex items-center gap-1">
                          <Library className="w-3.5 h-3.5" />
                          <span>Por {list.curatorName}</span>
                        </span>
                        <span className="font-mono-tabular text-[#C9BFAF]">
                          {listNovels.length} obras
                        </span>
                      </div>
                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        {list.title}
                      </h4>
                      <p className="text-xs text-[#A89A8E] mt-1 line-clamp-2 leading-relaxed">
                        {list.description}
                      </p>
                      {listNovels.length > 0 && (
                        <div className="flex items-center gap-2 mt-2.5">
                          {listNovels.slice(0, 3).map((n) => (
                            <img
                              key={n.id}
                              src={resolveSafeCoverUrl(n.coverUrl, n.title, n.authorName, n.category)}
                              alt={n.title}
                              referrerPolicy="no-referrer"
                              onError={(e) =>
                                handleImgFallback(e, getLocalCoverFallback(n.category))
                              }
                              className="w-8 h-11 rounded object-cover border border-[#3B161E]"
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#251116] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenSharedList(list)}
                          className="rounded-lg bg-[#5C1624] border border-[#D4AF37]/40 px-2.5 py-1.5 text-xs font-medium text-[#F5EFE6] hover:bg-[#701B2D]"
                        >
                          Ver lista
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(shareUrl);
                            } catch {
                              // ignore clipboard fallback
                            }
                            setCopiedListId(list.id);
                            setTimeout(() => setCopiedListId(null), 1800);
                          }}
                          className="flex items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                        >
                          {copiedListId === list.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedListId === list.id ? 'Copiado' : 'Link'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleLikeReadingList(list.id)}
                        className={`flex items-center gap-1 text-xs ${
                          list.likedByMe ? 'text-[#D4AF37]' : 'text-[#9C8D80] hover:text-[#D4AF37]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${list.likedByMe ? 'fill-[#D4AF37]' : ''}`} />
                        <span className="font-mono-tabular">{list.likesCount}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Modal Postularme como Autor/a Fundador/a */}
      {showFounderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/30 bg-[#140F11] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Sparkles className="w-5 h-5" />
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  Postulación a Escritor/a Fundador/a
                </h3>
              </div>
              <button
                onClick={() => setShowFounderModal(false)}
                className="p-2 text-[#C9BFAF] hover:text-[#F5EFE6]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {founderSubmitted ? (
              <div className="py-8 text-center">
                <p className="font-display text-2xl text-[#D4AF37] mb-2">
                  Postulación recibida
                </p>
                <p className="text-xs text-[#C9BFAF]">
                  El consejo editorial evaluará tu manuscrito y recibirás aviso en tu centro de notificaciones.
                </p>
              </div>
            ) : (
              <form onSubmit={handleFounderSubmit} className="space-y-4">
                <p className="text-xs leading-relaxed text-[#C9BFAF]">
                  Los Escritores y Escritoras Fundadores reciben la insignia dorada junto a su nombre, visibilidad destacada en Inicio y salas prioritarias en Vivo.
                </p>
                <div>
                  <label className="block text-xs text-[#C9BFAF] mb-1.5">
                    Título de tu obra principal
                  </label>
                  <input
                    type="text"
                    value={founderSample}
                    onChange={(e) => setFounderSample(e.target.value)}
                    placeholder="Ej. Sombras de Cristal"
                    className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C9BFAF] mb-1.5">
                    Propuesta literaria y compromiso con la comunidad
                  </label>
                  <textarea
                    rows={4}
                    value={founderPitch}
                    onChange={(e) => setFounderPitch(e.target.value)}
                    placeholder="Contanos sobre tu voz narrativa, ritmo de publicación y géneros..."
                    className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] p-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    required
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowFounderModal(false)}
                    className="rounded-lg border border-[#3B161E] px-4 py-2 text-xs text-[#C9BFAF]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                  >
                    Enviar postulación
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Vista Previa para Visitantes sin Cuenta (Solo Portada y Sinopsis) */}
      {guestPreviewNovel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/45 bg-[#140F11] overflow-hidden shadow-2xl my-auto">
            <div className="flex flex-col sm:flex-row">
              <div className="sm:w-44 aspect-[3/4] sm:aspect-auto shrink-0 bg-[#1B0D12]">
                <img
                  src={resolveSafeCoverUrl(
                    guestPreviewNovel.coverUrl,
                    guestPreviewNovel.title,
                    guestPreviewNovel.authorName,
                    guestPreviewNovel.category,
                  )}
                  alt={`Portada de ${guestPreviewNovel.title}`}
                  referrerPolicy="no-referrer"
                  onError={(e) =>
                    handleImgFallback(
                      e,
                      getLocalCoverFallback(guestPreviewNovel.category),
                    )
                  }
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
                        {getNovelCategories(guestPreviewNovel).join(' · ')}
                      </span>
                      {guestPreviewNovel.isPublicDomain && (
                        <span className="rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-medium text-[#E8CF7B]">
                          Dominio Público · Sin Copyright
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setGuestPreviewNovel(null)}
                      className="p-1 text-[#C9BFAF] hover:text-[#F5EFE6]"
                      aria-label="Cerrar vista previa"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6] mt-1">
                    {guestPreviewNovel.title}
                  </h3>
                  <p className="text-xs text-[#C9BFAF] mt-1">
                    {guestPreviewNovel.authorName}
                    {guestPreviewNovel.coAuthorName ? ` & ${guestPreviewNovel.coAuthorName}` : ''}
                    {guestPreviewNovel.isPublicDomain
                      ? ' · Publicada oficialmente por Noctabooks'
                      : ''}
                  </p>
                  <p className="text-xs leading-relaxed text-[#E3D8CA] mt-4">
                    {guestPreviewNovel.synopsis}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#251116] space-y-2.5">
                  <p className="text-[11px] text-[#A89A8E] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                    <span>
                      {guestPreviewNovel.isPublicDomain
                        ? 'Obra clásica de Dominio Público (Sin Copyright). Iniciá sesión (+18) para leer, subrayar y escuchar el audiolibro.'
                        : 'Para abrir capítulos completos y proteger los derechos de autor, verificá ser +18 con tu cuenta.'}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestPreviewNovel(null);
                      onRequireAuth();
                    }}
                    className="w-full rounded-xl bg-[#D4AF37] px-4 py-3 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                  >
                    Iniciá sesión o creá tu cuenta gratis para leer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
