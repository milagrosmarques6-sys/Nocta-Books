import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Heart,
  HelpCircle,
  MessageSquare,
  Mic,
  Music,
  Plus,
  Radio,
  Send,
  Sparkles,
  Trophy,
  Video,
  XCircle,
} from 'lucide-react';
import type { FanClubPost, LiveRoom, Novel } from '../types';
import {
  COMMENT_MODERATION_REMINDER,
  moderateCommentText,
} from '../utils/commentModeration';

type FanClubTab = 'teorias' | 'vivos' | 'encuestas' | 'trivias' | 'novedades';

interface BuiltInTriviaItem {
  id: string;
  bookTitle: string;
  question: string;
  options: Array<{ id: string; label: string; isCorrect: boolean }>;
  explanation: string;
}

const BUILTIN_TRIVIAS: BuiltInTriviaItem[] = [
  {
    id: 'builtin_tr_dracula',
    bookTitle: '«Drácula» — Bram Stoker',
    question:
      '¿Qué profesión ejercía Jonathan Harker cuando viajó al castillo del Conde Drácula en los Cárpatos?',
    options: [
      { id: 'a', label: 'Médico psiquiatra de Londres', isCorrect: false },
      { id: 'b', label: 'Pasante de abogado / procurador inmobiliario', isCorrect: true },
      { id: 'c', label: 'Capitán de barco mercante', isCorrect: false },
    ],
    explanation:
      'Jonathan Harker viajó a Transilvania como joven procurador para cerrar la compra de la finca Carfax en Londres.',
  },
  {
    id: 'builtin_tr_carmilla',
    bookTitle: '«Carmilla» — Joseph Sheridan Le Fanu',
    question:
      '¿Cómo se llama el anagrama oscuro que Carmilla también utilizaba en su pasado aristocrático?',
    options: [
      { id: 'a', label: 'Mircalla, condesa Karnstein', isCorrect: true },
      { id: 'b', label: 'Mina Murray de Styria', isCorrect: false },
      { id: 'c', label: 'Elizabeth Lavenza', isCorrect: false },
    ],
    explanation:
      'Mircalla, Millarca y Carmilla son anagramas del mismo linaje Karnstein en el clásico gótico de Le Fanu.',
  },
  {
    id: 'builtin_tr_cumbres',
    bookTitle: '«Cumbres Borrascosas» — Emily Brontë',
    question:
      '¿En qué región brumosa de Inglaterra transcurre la historia entre Heathcliff y Catherine?',
    options: [
      { id: 'a', label: 'Los páramos de Yorkshire', isCorrect: true },
      { id: 'b', label: 'La costa de Cornualles', isCorrect: false },
      { id: 'c', label: 'Las colinas de Sussex', isCorrect: false },
    ],
    explanation:
      'Las tormentas de los páramos de Yorkshire reflejan la intensidad salvaje de Cumbres Borrascosas y La Granja de los Tordos.',
  },
  {
    id: 'builtin_tr_principito',
    bookTitle: '«El Principito» — Antoine de Saint-Exupéry',
    question:
      '¿Qué significa "domesticar" según el zorro que conoce el principito en la Tierra?',
    options: [
      { id: 'a', label: 'Aprender astronomía para cuidar el asteroide', isCorrect: false },
      { id: 'b', label: 'Crear lazos afectivos que vuelven único al otro', isCorrect: true },
      { id: 'c', label: 'Proteger a las rosas de los volcanes', isCorrect: false },
    ],
    explanation:
      '"Solo se ve bien con el corazón; lo esencial es invisible a los ojos", recuerda el zorro al hablar de crear lazos.',
  },
  {
    id: 'builtin_tr_frankenstein',
    bookTitle: '«Frankenstein» — Mary Shelley',
    question:
      '¿A qué explorador le relata Víctor Frankenstein su trágica historia entre los hielos del Ártico?',
    options: [
      { id: 'a', label: 'Al capitán Robert Walton', isCorrect: true },
      { id: 'b', label: 'Al profesor Abraham Van Helsing', isCorrect: false },
      { id: 'c', label: 'Al señor Fitzwilliam Darcy', isCorrect: false },
    ],
    explanation:
      'La novela abre y cierra con las cartas del capitán Robert Walton a su hermana Margaret desde su expedición polar.',
  },
];

const TRIVIA_PROGRESS_STORAGE_KEY = 'noctabooks_fanclub_trivia_answers_v1';

function loadSavedTriviaAnswers(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TRIVIA_PROGRESS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

interface FanClubViewProps {
  posts: FanClubPost[];
  novels: Novel[];
  liveRooms: LiveRoom[];
  userName: string;
  onAddPost: (post: FanClubPost) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onToggleLikePost: (postId: string) => void;
  onReplyPost: (postId: string, text: string) => void;
  onToggleProposalReminder: (postId: string) => void;
  onProposeLive: (proposal: {
    title: string;
    bookTitle?: string;
    topic: string;
    mode: 'Video' | 'Audio';
    scheduledDate: string;
  }) => void;
  onOpenLive: () => void;
  onOpenReader: (novelId: string, chapterIndex?: number) => void;
  onReportComment?: (postId: string, authorName: string, excerpt: string) => void;
  onAccountSuspended?: (law: string, reason: string) => void;
}

export const FanClubView: React.FC<FanClubViewProps> = ({
  posts,
  novels,
  liveRooms,
  userName,
  onAddPost,
  onVotePoll,
  onToggleLikePost,
  onReplyPost,
  onToggleProposalReminder,
  onProposeLive,
  onOpenLive,
  onOpenReader,
  onReportComment,
  onAccountSuspended,
}) => {
  const [activeTab, setActiveTab] = useState<FanClubTab>('teorias');
  const [modError, setModError] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Teorías tab state
  const [theoryBookFilter, setTheoryBookFilter] = useState<string>('Todas');
  const [showTheoryForm, setShowTheoryForm] = useState(false);
  const [theoryBook, setTheoryBook] = useState('');
  const [theoryChapter, setTheoryChapter] = useState('');
  const [theoryTitle, setTheoryTitle] = useState('');
  const [theoryBody, setTheoryBody] = useState('');
  const [theoryIsSpoiler, setTheoryIsSpoiler] = useState(false);

  // Organización de Vivos tab state
  const [showLivePropForm, setShowLivePropForm] = useState(false);
  const [livePropTitle, setLivePropTitle] = useState('');
  const [livePropBook, setLivePropBook] = useState('');
  const [livePropTopic, setLivePropTopic] = useState('');
  const [livePropMode, setLivePropMode] = useState<'Video' | 'Audio'>('Audio');
  const [livePropDate, setLivePropDate] = useState('Este sábado · 21:30 hs');

  // Encuestas y Debates tab state
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollKind, setPollKind] = useState<'encuesta' | 'debate'>('encuesta');
  const [pollBook, setPollBook] = useState('');
  const [pollTitle, setPollTitle] = useState('');
  const [pollBody, setPollBody] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  // Trivias tab state
  const [triviaAnswers, setTriviaAnswers] = useState<Record<string, string>>(loadSavedTriviaAnswers);
  const [showTriviaForm, setShowTriviaForm] = useState(false);
  const [trivBook, setTrivBook] = useState('');
  const [trivQuestion, setTrivQuestion] = useState('');
  const [trivOptA, setTrivOptA] = useState('');
  const [trivOptB, setTrivOptB] = useState('');
  const [trivOptC, setTrivOptC] = useState('');
  const [trivCorrectIdx, setTrivCorrectIdx] = useState<'a' | 'b' | 'c'>('a');
  const [trivExplanation, setTrivExplanation] = useState('');

  // Novedades tab state
  const [showNewsForm, setShowNewsForm] = useState(false);
  const [newsKind, setNewsKind] = useState<'novedad' | 'adelanto'>('novedad');
  const [newsBook, setNewsBook] = useState('');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsPlaylist, setNewsPlaylist] = useState('');

  const theoryPosts = useMemo(
    () =>
      posts
        .filter((p) => p.type === 'teoria')
        .filter(
          (p) =>
            theoryBookFilter === 'Todas' ||
            (p.bookTitle || '').toLowerCase() === theoryBookFilter.toLowerCase(),
        ),
    [posts, theoryBookFilter],
  );

  const liveProposalPosts = useMemo(
    () => posts.filter((p) => p.type === 'vivo_propuesta'),
    [posts],
  );

  const activeOrScheduledRooms = useMemo(
    () => liveRooms.filter((r) => r.status !== 'Finalizada'),
    [liveRooms],
  );

  const pollAndDebatePosts = useMemo(
    () => posts.filter((p) => p.type === 'encuesta' || p.type === 'debate'),
    [posts],
  );

  const communityTriviaPosts = useMemo(
    () => posts.filter((p) => p.type === 'trivia'),
    [posts],
  );

  const newsPosts = useMemo(
    () => posts.filter((p) => p.type === 'novedad' || p.type === 'adelanto'),
    [posts],
  );

  const bookTitlesList = useMemo(() => {
    const set = new Set<string>();
    novels.forEach((n) => set.add(n.title));
    posts.forEach((p) => {
      if (p.bookTitle) set.add(p.bookTitle);
    });
    return Array.from(set);
  }, [novels, posts]);

  const solvedTriviaCount = useMemo(() => {
    let count = 0;
    for (const item of BUILTIN_TRIVIAS) {
      const selectedId = triviaAnswers[item.id];
      if (selectedId && item.options.some((o) => o.id === selectedId && o.isCorrect)) {
        count += 1;
      }
    }
    for (const post of communityTriviaPosts) {
      const selectedId = triviaAnswers[post.id];
      if (selectedId && post.triviaOptions?.some((o) => o.id === selectedId && o.isCorrect)) {
        count += 1;
      }
    }
    return count;
  }, [triviaAnswers, communityTriviaPosts]);

  const userParticipationsCount = useMemo(
    () => posts.filter((p) => p.authorName === userName).length + Object.keys(triviaAnswers).length,
    [posts, userName, triviaAnswers],
  );

  const userClubBadge = useMemo(() => {
    if (solvedTriviaCount >= 4 && userParticipationsCount >= 6) return 'Oráculo de Noctabooks';
    if (solvedTriviaCount >= 2 || userParticipationsCount >= 3) return 'Detective del Fandom';
    return 'Miembro del Club';
  }, [solvedTriviaCount, userParticipationsCount]);

  const handleTriviaChoice = (triviaId: string, optionId: string) => {
    if (triviaAnswers[triviaId]) return;
    const next = { ...triviaAnswers, [triviaId]: optionId };
    setTriviaAnswers(next);
    try {
      window.localStorage.setItem(TRIVIA_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const checkModeration = (text: string): boolean => {
    setModError(null);
    const check = moderateCommentText(text);
    if (!check.allowed) {
      setModError(check.reason);
      if (check.severity === 'zero_tolerance' && onAccountSuspended) {
        onAccountSuspended(check.violatedLaw, check.reason);
      }
      return false;
    }
    return true;
  };

  const handleSubmitReply = (postId: string) => {
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    if (!checkModeration(text)) return;
    onReplyPost(postId, text);
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedReplies((prev) => ({ ...prev, [postId]: true }));
  };

  const findNovelByTitle = (title?: string) => {
    if (!title) return undefined;
    const clean = title.trim().toLowerCase();
    return novels.find((n) => n.title.toLowerCase() === clean);
  };

  const renderPostFooter = (post: FanClubPost, likeLabel = 'Me gusta') => {
    const liked = post.likedByNames?.includes(userName) ?? false;
    const likesCount = post.likesCount ?? post.likedByNames?.length ?? 0;
    const repliesList = post.replies ?? [];
    const totalReplies = Math.max(post.repliesCount || 0, repliesList.length);
    const isExpanded = Boolean(expandedReplies[post.id]);

    return (
      <div className="space-y-3 pt-3 border-t border-[#251116]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9C8D80]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#F5EFE6]">{post.authorName}</span>
            <span>·</span>
            <span>{post.createdAt}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLikePost(post.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                liked
                  ? 'border-[#D4AF37] bg-[#5C1624]/60 text-[#D4AF37]'
                  : 'border-[#3B161E] bg-[#140F11] text-[#C9BFAF] hover:border-[#D4AF37]'
              }`}
            >
              <Heart className={`w-3 h-3 ${liked ? 'fill-[#D4AF37] text-[#D4AF37]' : ''}`} />
              <span>{likeLabel}</span>
              {likesCount > 0 && <span className="font-mono-tabular">({likesCount})</span>}
            </button>

            <button
              type="button"
              onClick={() =>
                setExpandedReplies((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1 text-[11px] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#F5EFE6]"
            >
              <MessageSquare className="w-3 h-3 text-[#D4AF37]" />
              <span>Responder ({totalReplies})</span>
            </button>

            {onReportComment && (
              <button
                type="button"
                onClick={() =>
                  onReportComment(post.id, post.authorName, `${post.title}: ${post.body}`)
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] px-2 py-1 text-[10px] text-[#C9BFAF] hover:border-[#D4AF37] hover:text-[#D4AF37]"
                title="Denunciar comentario"
              >
                <Flag className="w-2.5 h-2.5" />
                <span>Denunciar</span>
              </button>
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="rounded-xl border border-[#251116] bg-[#0B090A]/80 p-3 space-y-2.5">
            {repliesList.length === 0 ? (
              <p className="text-[11px] text-[#9C8D80]">
                Todavía no hay respuestas. Sumate con tu opinión respetuosa.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {repliesList.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-lg border border-[#3B161E]/70 bg-[#140F11] px-3 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-semibold text-[#D4AF37]">{rep.authorName}</span>
                      <span className="text-[#9C8D80]">{rep.createdAt}</span>
                    </div>
                    <p className="text-xs text-[#F5EFE6] leading-relaxed">{rep.text}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={replyDrafts[post.id] || ''}
                onChange={(e) =>
                  setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmitReply(post.id);
                  }
                }}
                placeholder="Escribí una respuesta..."
                className="flex-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSubmitReply(post.id)}
                className="rounded-lg bg-[#D4AF37] px-3 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] inline-flex items-center gap-1 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <datalist id="noctabooks-fanclub-books">
        {bookTitlesList.map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>

      {/* Header & Participation Summary */}
      <header className="rounded-2xl border border-[#5C1624] bg-gradient-to-br from-[#1B0C11] via-[#140F11] to-[#0B090A] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs tracking-widest uppercase text-[#D4AF37] font-semibold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Comunidad Literaria · Participación Activa</span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Club de Fans Noctabooks
            </h2>
            <p className="text-xs sm:text-sm text-[#C9BFAF] max-w-2xl leading-relaxed">
              Un punto de encuentro exclusivo para lectores, lectoras y autores: compartí teorías de capítulos con aviso de spoilers, organizá próximos vivos, votá en encuestas del fandom y resolvé trivias literarias.
            </p>
          </div>

          <div className="rounded-xl border border-[#D4AF37]/40 bg-[#0B090A]/80 px-4 py-3 space-y-1 shrink-0">
            <p className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-semibold inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>Tu insignia del Club</span>
            </p>
            <p className="text-sm font-semibold text-[#F5EFE6]">{userClubBadge}</p>
            <p className="text-[11px] text-[#C9BFAF] font-mono-tabular">
              {solvedTriviaCount} trivias acertadas · {posts.length} aportes totales
            </p>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Secciones del Club de Fans"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {(
            [
              { id: 'teorias', label: 'Teorías del libro', icon: BookOpen, count: theoryPosts.length },
              {
                id: 'vivos',
                label: 'Organización de vivos',
                icon: CalendarClock,
                count: liveProposalPosts.length + activeOrScheduledRooms.length,
              },
              {
                id: 'encuestas',
                label: 'Encuestas y debates',
                icon: BarChart3,
                count: pollAndDebatePosts.length,
              },
              {
                id: 'trivias',
                label: 'Retos y trivias',
                icon: Trophy,
                count: BUILTIN_TRIVIAS.length + communityTriviaPosts.length,
              },
              {
                id: 'novedades',
                label: 'Muro de novedades',
                icon: Sparkles,
                count: newsPosts.length,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveTab(tab.id);
                  setModError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                  selected
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0B090A]'
                    : 'border-[#3B161E] bg-[#0B090A] text-[#C9BFAF] hover:border-[#D4AF37]/60 hover:text-[#F5EFE6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                <span
                  className={`font-mono-tabular text-[10px] rounded px-1.5 py-0.5 ${
                    selected ? 'bg-[#0B090A]/15 text-[#0B090A]' : 'bg-[#140F11] text-[#D4AF37]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <p className="rounded-xl border border-[#3B161E] bg-[#140F11] px-4 py-2.5 text-[11px] leading-relaxed text-[#C9BFAF]">
        {COMMENT_MODERATION_REMINDER}
      </p>

      {modError && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200">
          {modError}
        </div>
      )}

      {/* TAB 1: TEORÍAS DEL LIBRO */}
      {activeTab === 'teorias' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="fanclub-theory-filter" className="text-xs text-[#C9BFAF]">
                Filtrar por libro:
              </label>
              <select
                id="fanclub-theory-filter"
                value={theoryBookFilter}
                onChange={(e) => setTheoryBookFilter(e.target.value)}
                className="rounded-lg border border-[#3B161E] bg-[#140F11] px-3 py-2 text-xs text-[#F5EFE6] max-w-[240px]"
              >
                <option value="Todas">Todas las obras</option>
                {bookTitlesList.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowTheoryForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Publicar teoría</span>
            </button>
          </div>

          {showTheoryForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!theoryTitle.trim() || !theoryBody.trim()) return;
                if (
                  !checkModeration(
                    `${theoryTitle.trim()} ${theoryBody.trim()} ${theoryBook.trim()}`,
                  )
                ) {
                  return;
                }
                const nowMs = Date.now();
                onAddPost({
                  id: `fc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
                  type: 'teoria',
                  authorName: userName,
                  bookTitle: theoryBook.trim() || undefined,
                  chapterLabel: theoryChapter.trim() || undefined,
                  title: theoryTitle.trim(),
                  body: theoryBody.trim(),
                  isSpoiler: theoryIsSpoiler,
                  createdAt: 'Ahora mismo',
                  createdAtMs: nowMs,
                  repliesCount: 0,
                  replies: [],
                  likesCount: 0,
                  likedByNames: [],
                });
                setTheoryTitle('');
                setTheoryBody('');
                setTheoryChapter('');
                setTheoryIsSpoiler(false);
                setShowTheoryForm(false);
              }}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  list="noctabooks-fanclub-books"
                  value={theoryBook}
                  onChange={(e) => setTheoryBook(e.target.value)}
                  placeholder="Libro (ej. Carmilla, Drácula...)"
                  className="sm:col-span-2 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
                <input
                  type="text"
                  value={theoryChapter}
                  onChange={(e) => setTheoryChapter(e.target.value)}
                  placeholder="Capítulo (ej. Cap. 5)"
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={theoryTitle}
                onChange={(e) => setTheoryTitle(e.target.value)}
                placeholder="Título de tu teoría o sospecha..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                required
              />
              <textarea
                rows={3}
                value={theoryBody}
                onChange={(e) => setTheoryBody(e.target.value)}
                placeholder="Contá qué pista descubriste o cómo creés que continuará la trama..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#C9BFAF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={theoryIsSpoiler}
                    onChange={(e) => setTheoryIsSpoiler(e.target.checked)}
                    className="accent-[#D4AF37]"
                  />
                  <span>Contiene spoilers (ocultar texto hasta tocar)</span>
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  Publicar teoría
                </button>
              </div>
            </form>
          )}

          {theoryPosts.length === 0 ? (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-8 text-center space-y-3">
              <BookOpen className="w-7 h-7 text-[#D4AF37] mx-auto" />
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Aún no hay teorías publicadas aquí
              </h3>
              <p className="text-xs text-[#C9BFAF] max-w-md mx-auto">
                ¿Sospechás de algún personaje oculto o de un giro en el próximo capítulo? Inaugurá el primer hilo de teorías del Club de Fans.
              </p>
              <button
                type="button"
                onClick={() => setShowTheoryForm(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A]"
              >
                <Plus className="w-4 h-4" />
                <span>Escribir la primera teoría</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {theoryPosts.map((post) => {
                const isRevealed = !post.isSpoiler || Boolean(revealedSpoilers[post.id]);
                const matchingNovel = findNovelByTitle(post.bookTitle);
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-semibold text-[#D4AF37]">Teoría</span>
                          {post.bookTitle && (
                            <span className="rounded bg-[#5C1624]/50 border border-[#5C1624] px-2 py-0.5 text-[#F5EFE6]">
                              {post.bookTitle}
                            </span>
                          )}
                          {post.chapterLabel && (
                            <span className="rounded bg-[#0B090A] border border-[#3B161E] px-2 py-0.5 text-[#C9BFAF]">
                              {post.chapterLabel}
                            </span>
                          )}
                        </div>
                        {post.isSpoiler && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                            Aviso Spoiler
                          </span>
                        )}
                      </div>

                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        {post.title}
                      </h4>

                      {isRevealed ? (
                        <div className="space-y-2">
                          <p className="text-xs leading-relaxed text-[#C9BFAF] whitespace-pre-line">
                            {post.body}
                          </p>
                          {post.isSpoiler && (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSpoilers((prev) => ({ ...prev, [post.id]: false }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-[#9C8D80] hover:text-[#D4AF37]"
                            >
                              <EyeOff className="w-3 h-3" />
                              <span>Volver a ocultar spoiler</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedSpoilers((prev) => ({ ...prev, [post.id]: true }))
                          }
                          className="w-full rounded-xl border border-dashed border-[#D4AF37]/45 bg-[#0B090A] p-4 text-center space-y-1 hover:border-[#D4AF37] transition-colors"
                        >
                          <Eye className="w-4 h-4 text-[#D4AF37] mx-auto" />
                          <p className="text-xs font-semibold text-[#F5EFE6]">
                            Esta teoría contiene spoilers
                          </p>
                          <p className="text-[11px] text-[#C9BFAF]">
                            Tocá aquí para revelar el contenido
                          </p>
                        </button>
                      )}

                      {matchingNovel && (
                        <button
                          type="button"
                          onClick={() => onOpenReader(matchingNovel.id, 0)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D4AF37] hover:underline"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Abrir libro en el lector</span>
                        </button>
                      )}
                    </div>

                    {renderPostFooter(post, 'Buena teoría')}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ORGANIZACIÓN DE VIVOS */}
      {activeTab === 'vivos' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Agenda y propuestas para Salas En Vivo
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Coordiná lecturas en voz alta, dejá preguntas anticipadas y votá qué vivos querés ver pronto.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenLive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#5C1624] px-3.5 py-2 text-xs font-semibold text-[#F5EFE6] hover:bg-[#701B2D] min-h-[40px]"
              >
                <Radio className="w-4 h-4 text-[#D4AF37]" />
                <span>Ir a Salas En Vivo</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLivePropForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>Proponer un Vivo</span>
              </button>
            </div>
          </div>

          {showLivePropForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!livePropTitle.trim()) return;
                const topic =
                  livePropTopic.trim() ||
                  `Propuesta abierta para conversar sobre ${livePropBook.trim() || 'lecturas del club'}.`;
                if (
                  !checkModeration(
                    `${livePropTitle.trim()} ${livePropBook.trim()} ${topic}`,
                  )
                ) {
                  return;
                }
                onProposeLive({
                  title: livePropTitle.trim(),
                  bookTitle: livePropBook.trim() || undefined,
                  topic,
                  mode: livePropMode,
                  scheduledDate: livePropDate.trim() || 'A confirmar',
                });
                setLivePropTitle('');
                setLivePropBook('');
                setLivePropTopic('');
                setShowLivePropForm(false);
              }}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={livePropTitle}
                  onChange={(e) => setLivePropTitle(e.target.value)}
                  placeholder="Título o temática del vivo propuesto..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  list="noctabooks-fanclub-books"
                  value={livePropBook}
                  onChange={(e) => setLivePropBook(e.target.value)}
                  placeholder="Libro sobre el que trataría (opcional)..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={livePropTopic}
                  onChange={(e) => setLivePropTopic(e.target.value)}
                  placeholder="Dinámica sugerida (ej. Lectura + Q&A)..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
                <input
                  type="text"
                  value={livePropDate}
                  onChange={(e) => setLivePropDate(e.target.value)}
                  placeholder="Día/horario ideal..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={livePropMode}
                    onChange={(e) => setLivePropMode(e.target.value as 'Video' | 'Audio')}
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                  >
                    <option value="Audio">Audio</option>
                    <option value="Video">Video</option>
                  </select>
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                  >
                    Publicar
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Active or Scheduled Rooms from LiveView */}
          {activeOrScheduledRooms.length > 0 && (
            <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#140F11] p-4 space-y-3">
              <p className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold">
                Salas activas y programadas en En Vivo
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeOrScheduledRooms.map((room) => (
                  <div
                    key={room.id}
                    className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#D4AF37] font-semibold">
                        {room.status} · {room.mode}
                        {room.scheduledTime ? ` · ${room.scheduledTime}` : ''}
                      </p>
                      <p className="text-sm font-semibold text-[#F5EFE6] truncate">
                        {room.title}
                      </p>
                      <p className="text-[11px] text-[#C9BFAF]">
                        Por {room.hostName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenLive}
                      className="rounded-lg bg-[#D4AF37] px-3 py-1.5 text-xs font-semibold text-[#0B090A] shrink-0"
                    >
                      Ir al vivo
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {liveProposalPosts.length === 0 ? (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-8 text-center space-y-3">
              <CalendarClock className="w-7 h-7 text-[#D4AF37] mx-auto" />
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Coordiná el próximo encuentro en vivo
              </h4>
              <p className="text-xs text-[#C9BFAF] max-w-md mx-auto">
                Proponé un horario para leer capítulos en voz alta, organizar una ronda de preguntas o debatir un final. Quedará visible tanto aquí como en En Vivo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {liveProposalPosts.map((post) => {
                const reminded = post.remindedByNames?.includes(userName) ?? false;
                const interestedCount = post.remindedByNames?.length ?? 0;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37]">
                          {post.liveFormat === 'Audio' ? (
                            <Mic className="w-3.5 h-3.5" />
                          ) : (
                            <Video className="w-3.5 h-3.5" />
                          )}
                          <span>Propuesta · {post.liveFormat || 'Video'}</span>
                        </span>
                        <span className="text-[#C9BFAF]">
                          {post.scheduledDate || 'Por coordinar'}
                        </span>
                      </div>

                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        {post.title}
                      </h4>
                      {post.bookTitle && (
                        <p className="text-xs text-[#D4AF37] font-medium">
                          Libro: {post.bookTitle}
                        </p>
                      )}
                      <p className="text-xs leading-relaxed text-[#C9BFAF]">{post.body}</p>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onToggleProposalReminder(post.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            reminded
                              ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                              : 'border-[#3B161E] bg-[#0B090A] text-[#F5EFE6] hover:border-[#D4AF37]'
                          }`}
                        >
                          {reminded ? (
                            <BellRing className="w-3.5 h-3.5" />
                          ) : (
                            <Bell className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {reminded ? 'Recordatorio activado' : 'Avisarme / Me sumo'}
                          </span>
                          <span className="font-mono-tabular text-[11px]">
                            ({interestedCount})
                          </span>
                        </button>
                      </div>
                    </div>

                    {renderPostFooter(post, 'Apoyar idea')}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: ENCUESTAS Y DEBATES */}
      {activeTab === 'encuestas' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Encuestas y Debates Rápidos
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Votá personajes favoritos, parejas literarias, próximas lecturas conjuntas o abrí un debate rápido.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPollForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Crear encuesta o debate</span>
            </button>
          </div>

          {showPollForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!pollTitle.trim() || !pollBody.trim()) return;
                const opts = [pollOpt1.trim(), pollOpt2.trim(), pollOpt3.trim()].filter(Boolean);
                if (pollKind === 'encuesta' && opts.length < 2) {
                  setModError('Agregá al menos 2 opciones para publicar la encuesta.');
                  return;
                }
                if (
                  !checkModeration(
                    `${pollTitle.trim()} ${pollBody.trim()} ${opts.join(' ')}`,
                  )
                ) {
                  return;
                }
                const nowMs = Date.now();
                onAddPost({
                  id: `fc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
                  type: pollKind,
                  authorName: userName,
                  bookTitle: pollBook.trim() || undefined,
                  title: pollTitle.trim(),
                  body: pollBody.trim(),
                  createdAt: 'Ahora mismo',
                  createdAtMs: nowMs,
                  repliesCount: 0,
                  replies: [],
                  likesCount: 0,
                  likedByNames: [],
                  pollOptions:
                    pollKind === 'encuesta'
                      ? opts.map((label, idx) => ({
                          id: `opt_${nowMs}_${idx}`,
                          label,
                          votes: 0,
                        }))
                      : undefined,
                });
                setPollTitle('');
                setPollBody('');
                setPollBook('');
                setPollOpt1('');
                setPollOpt2('');
                setPollOpt3('');
                setShowPollForm(false);
              }}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={pollKind}
                  onChange={(e) => setPollKind(e.target.value as 'encuesta' | 'debate')}
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                >
                  <option value="encuesta">Encuesta rápida (con votación)</option>
                  <option value="debate">Debate abierto</option>
                </select>
                <input
                  type="text"
                  list="noctabooks-fanclub-books"
                  value={pollBook}
                  onChange={(e) => setPollBook(e.target.value)}
                  placeholder="Libro relacionado (opcional)..."
                  className="sm:col-span-2 rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                />
              </div>
              <input
                type="text"
                value={pollTitle}
                onChange={(e) => setPollTitle(e.target.value)}
                placeholder={
                  pollKind === 'encuesta'
                    ? 'Pregunta de la encuesta (ej. ¿Qué obra leemos juntos/as este mes?)'
                    : 'Tema del debate (ej. ¿Heathcliff fue víctima o villano?)'
                }
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                required
              />
              <input
                type="text"
                value={pollBody}
                onChange={(e) => setPollBody(e.target.value)}
                placeholder="Contexto breve para la comunidad..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                required
              />
              {pollKind === 'encuesta' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={pollOpt1}
                    onChange={(e) => setPollOpt1(e.target.value)}
                    placeholder="Opción 1..."
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  />
                  <input
                    type="text"
                    value={pollOpt2}
                    onChange={(e) => setPollOpt2(e.target.value)}
                    placeholder="Opción 2..."
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  />
                  <input
                    type="text"
                    value={pollOpt3}
                    onChange={(e) => setPollOpt3(e.target.value)}
                    placeholder="Opción 3 (opcional)..."
                    className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  />
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  Publicar en el Club
                </button>
              </div>
            </form>
          )}

          {pollAndDebatePosts.length === 0 ? (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-8 text-center space-y-2">
              <BarChart3 className="w-7 h-7 text-[#D4AF37] mx-auto" />
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Abrí la primera encuesta o debate
              </h4>
              <p className="text-xs text-[#C9BFAF] max-w-md mx-auto">
                Preguntale al fandom cuál es su personaje favorito, qué libro leer en grupo o qué giro esperan.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pollAndDebatePosts.map((post) => {
                const totalVotes =
                  post.pollOptions?.reduce((sum, opt) => sum + opt.votes, 0) ?? 0;
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold uppercase tracking-wider text-[#D4AF37]">
                          {post.type === 'encuesta' ? 'Encuesta del Club' : 'Debate'}
                        </span>
                        {post.bookTitle && (
                          <span className="rounded bg-[#5C1624]/50 px-2 py-0.5 text-[#F5EFE6]">
                            {post.bookTitle}
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        {post.title}
                      </h4>
                      <p className="text-xs leading-relaxed text-[#C9BFAF]">{post.body}</p>

                      {post.pollOptions && post.pollOptions.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {post.pollOptions.map((opt) => {
                            const pct =
                              totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                            const voted = post.votedOptionId === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onVotePoll(post.id, opt.id)}
                                className={`relative w-full text-left rounded-lg border px-3 py-2 text-xs overflow-hidden transition-colors ${
                                  voted
                                    ? 'border-[#D4AF37] bg-[#5C1624]/45'
                                    : 'border-[#3B161E] bg-[#0B090A] hover:border-[#D4AF37]/60'
                                }`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 bg-[#D4AF37]/15 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex items-center justify-between gap-2">
                                  <span className="font-medium text-[#F5EFE6]">
                                    {opt.label}
                                  </span>
                                  <span className="font-mono-tabular text-[#D4AF37] font-semibold">
                                    {pct}% ({opt.votes})
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                          <p className="text-[10px] text-[#9C8D80] font-mono-tabular">
                            {totalVotes} voto(s) registrados
                          </p>
                        </div>
                      )}
                    </div>

                    {renderPostFooter(post, 'Me interesa')}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: RETOS Y TRIVIAS */}
      {activeTab === 'trivias' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Retos de Lectura y Trivias del Fandom
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Poné a prueba tu memoria sobre las obras del catálogo o creá una trivia nueva para la comunidad.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTriviaForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Crear trivia</span>
            </button>
          </div>

          {/* Participation Progress Bar */}
          <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#140F11] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl border border-[#D4AF37]/40 bg-[#5C1624] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#F5EFE6]">
                  Tu progreso en Trivias Noctabooks
                </p>
                <p className="text-[11px] text-[#C9BFAF]">
                  Acertaste <strong className="text-[#D4AF37]">{solvedTriviaCount}</strong> desafío(s) · Insignia actual: <strong className="text-[#F5EFE6]">{userClubBadge}</strong>
                </p>
              </div>
            </div>
            <span className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-1.5 text-xs font-mono-tabular text-[#D4AF37]">
              {Object.keys(triviaAnswers).length} respondida(s)
            </span>
          </div>

          {showTriviaForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !trivQuestion.trim() ||
                  !trivOptA.trim() ||
                  !trivOptB.trim() ||
                  !trivOptC.trim()
                ) {
                  setModError('Completá la pregunta y las 3 opciones de respuesta.');
                  return;
                }
                if (
                  !checkModeration(
                    `${trivBook.trim()} ${trivQuestion.trim()} ${trivOptA.trim()} ${trivOptB.trim()} ${trivOptC.trim()} ${trivExplanation.trim()}`,
                  )
                ) {
                  return;
                }
                const nowMs = Date.now();
                onAddPost({
                  id: `fc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
                  type: 'trivia',
                  authorName: userName,
                  bookTitle: trivBook.trim() || undefined,
                  title: trivQuestion.trim(),
                  body: trivExplanation.trim() || 'Trivia creada por la comunidad del Club.',
                  triviaExplanation: trivExplanation.trim() || undefined,
                  triviaOptions: [
                    { id: 'a', label: trivOptA.trim(), isCorrect: trivCorrectIdx === 'a' },
                    { id: 'b', label: trivOptB.trim(), isCorrect: trivCorrectIdx === 'b' },
                    { id: 'c', label: trivOptC.trim(), isCorrect: trivCorrectIdx === 'c' },
                  ],
                  createdAt: 'Ahora mismo',
                  createdAtMs: nowMs,
                  repliesCount: 0,
                  replies: [],
                  likesCount: 0,
                  likedByNames: [],
                });
                setTrivBook('');
                setTrivQuestion('');
                setTrivOptA('');
                setTrivOptB('');
                setTrivOptC('');
                setTrivExplanation('');
                setShowTriviaForm(false);
              }}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  list="noctabooks-fanclub-books"
                  value={trivBook}
                  onChange={(e) => setTrivBook(e.target.value)}
                  placeholder="Libro de la trivia (ej. Carmilla)..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                />
                <select
                  value={trivCorrectIdx}
                  onChange={(e) => setTrivCorrectIdx(e.target.value as 'a' | 'b' | 'c')}
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                >
                  <option value="a">La opción correcta es la A</option>
                  <option value="b">La opción correcta es la B</option>
                  <option value="c">La opción correcta es la C</option>
                </select>
              </div>
              <input
                type="text"
                value={trivQuestion}
                onChange={(e) => setTrivQuestion(e.target.value)}
                placeholder="Pregunta o cita incompleta para adivinar..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={trivOptA}
                  onChange={(e) => setTrivOptA(e.target.value)}
                  placeholder="Opción A..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  required
                />
                <input
                  type="text"
                  value={trivOptB}
                  onChange={(e) => setTrivOptB(e.target.value)}
                  placeholder="Opción B..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  required
                />
                <input
                  type="text"
                  value={trivOptC}
                  onChange={(e) => setTrivOptC(e.target.value)}
                  placeholder="Opción C..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2 text-xs text-[#F5EFE6]"
                  required
                />
              </div>
              <input
                type="text"
                value={trivExplanation}
                onChange={(e) => setTrivExplanation(e.target.value)}
                placeholder="Dato curioso o explicación tras responder (opcional)..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  Publicar trivia
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Community Trivia Posts */}
            {communityTriviaPosts.map((post) => {
              const selected = triviaAnswers[post.id];
              const options = post.triviaOptions ?? [];
              const selectedCorrect = options.some(
                (o) => o.id === selected && o.isCorrect,
              );
              return (
                <article
                  key={post.id}
                  className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37]">
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Trivia del Club</span>
                      </span>
                      {post.bookTitle && (
                        <span className="rounded bg-[#5C1624]/50 px-2 py-0.5 text-[#F5EFE6]">
                          {post.bookTitle}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-lg font-semibold text-[#F5EFE6]">
                      {post.title}
                    </h4>

                    <div className="space-y-2">
                      {options.map((opt) => {
                        const chosen = selected === opt.id;
                        const showState = Boolean(selected);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(selected)}
                            onClick={() => handleTriviaChoice(post.id, opt.id)}
                            className={`w-full text-left rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                              showState && opt.isCorrect
                                ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-100'
                                : showState && chosen && !opt.isCorrect
                                  ? 'border-red-500/70 bg-red-950/40 text-red-100'
                                  : 'border-[#3B161E] bg-[#0B090A] text-[#F5EFE6] hover:border-[#D4AF37]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {showState && opt.isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                            {showState && chosen && !opt.isCorrect && (
                              <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selected && (
                      <p
                        className={`rounded-lg px-3 py-2 text-[11px] leading-relaxed ${
                          selectedCorrect
                            ? 'bg-emerald-950/40 text-emerald-200'
                            : 'bg-[#0B090A] text-[#C9BFAF]'
                        }`}
                      >
                        {selectedCorrect ? '¡Exacto! ' : 'Casi... '}
                        {post.triviaExplanation || post.body}
                      </p>
                    )}
                  </div>

                  {renderPostFooter(post, 'Buena trivia')}
                </article>
              );
            })}

            {/* Built-in Curated Catalog Trivias */}
            {BUILTIN_TRIVIAS.map((item) => {
              const selected = triviaAnswers[item.id];
              const selectedCorrect = item.options.some(
                (o) => o.id === selected && o.isCorrect,
              );
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#D4AF37]">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>Desafío Noctabooks</span>
                    </span>
                    <span className="rounded bg-[#5C1624]/50 px-2 py-0.5 text-[#F5EFE6]">
                      {item.bookTitle}
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-semibold text-[#F5EFE6]">
                    {item.question}
                  </h4>
                  <div className="space-y-2">
                    {item.options.map((opt) => {
                      const chosen = selected === opt.id;
                      const showState = Boolean(selected);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(selected)}
                          onClick={() => handleTriviaChoice(item.id, opt.id)}
                          className={`w-full text-left rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                            showState && opt.isCorrect
                              ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-100'
                              : showState && chosen && !opt.isCorrect
                                ? 'border-red-500/70 bg-red-950/40 text-red-100'
                                : 'border-[#3B161E] bg-[#0B090A] text-[#F5EFE6] hover:border-[#D4AF37]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {showState && opt.isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                          {showState && chosen && !opt.isCorrect && (
                            <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {selected && (
                    <p
                      className={`rounded-lg px-3 py-2 text-[11px] leading-relaxed ${
                        selectedCorrect
                          ? 'bg-emerald-950/40 text-emerald-200'
                          : 'bg-[#0B090A] text-[#C9BFAF]'
                      }`}
                    >
                      {selectedCorrect ? '¡Respuesta correcta! ' : 'Dato del libro: '}
                      {item.explanation}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: MURO DE NOVEDADES */}
      {activeTab === 'novedades' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Muro de Novedades, Adelantos y Playlists
              </h3>
              <p className="text-xs text-[#C9BFAF]">
                Anuncios de nuevos capítulos, adelantos sin spoilers y bandas sonoras sugeridas por autores y lectoras.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewsForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C] min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>Publicar novedad o adelanto</span>
            </button>
          </div>

          {showNewsForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newsTitle.trim() || !newsBody.trim()) return;
                if (
                  !checkModeration(
                    `${newsTitle.trim()} ${newsBody.trim()} ${newsBook.trim()} ${newsPlaylist.trim()}`,
                  )
                ) {
                  return;
                }
                const nowMs = Date.now();
                onAddPost({
                  id: `fc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
                  type: newsKind,
                  authorName: userName,
                  bookTitle: newsBook.trim() || undefined,
                  playlistLabel: newsPlaylist.trim() || undefined,
                  title: newsTitle.trim(),
                  body: newsBody.trim(),
                  createdAt: 'Ahora mismo',
                  createdAtMs: nowMs,
                  repliesCount: 0,
                  replies: [],
                  likesCount: 0,
                  likedByNames: [],
                });
                setNewsTitle('');
                setNewsBody('');
                setNewsBook('');
                setNewsPlaylist('');
                setShowNewsForm(false);
              }}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#140F11] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newsKind}
                  onChange={(e) => setNewsKind(e.target.value as 'novedad' | 'adelanto')}
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                >
                  <option value="novedad">Novedad / Aviso de autor/a</option>
                  <option value="adelanto">Adelanto sin spoilers</option>
                </select>
                <input
                  type="text"
                  list="noctabooks-fanclub-books"
                  value={newsBook}
                  onChange={(e) => setNewsBook(e.target.value)}
                  placeholder="Obra asociada (opcional)..."
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                />
                <input
                  type="text"
                  value={newsPlaylist}
                  onChange={(e) => setNewsPlaylist(e.target.value)}
                  placeholder="Playlist / estética (ej. Piano oscuro y lluvia)"
                  className="rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                />
              </div>
              <input
                type="text"
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="Titular de la novedad o adelanto..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                required
              />
              <textarea
                rows={3}
                value={newsBody}
                onChange={(e) => setNewsBody(e.target.value)}
                placeholder="Compartí una frase adelanto sin spoilers, fecha de estreno o estética del capítulo..."
                className="w-full rounded-lg border border-[#3B161E] bg-[#0B090A] px-3 py-2.5 text-xs text-[#F5EFE6]"
                required
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B090A] hover:bg-[#E0BE4C]"
                >
                  Publicar en el muro
                </button>
              </div>
            </form>
          )}

          {newsPosts.length === 0 ? (
            <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-8 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-[#D4AF37] mx-auto" />
              <h4 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Muro listo para novedades y adelantos
              </h4>
              <p className="text-xs text-[#C9BFAF] max-w-md mx-auto">
                Cuando autores o lectoras compartan adelantos sin spoilers, playlists o avisos del Club, aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {newsPosts.map((post) => {
                const matchingNovel = findNovelByTitle(post.bookTitle);
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold uppercase tracking-wider text-[#D4AF37]">
                          {post.type === 'adelanto' ? 'Adelanto Sin Spoilers' : 'Novedad del Club'}
                        </span>
                        {post.bookTitle && (
                          <span className="rounded bg-[#5C1624]/50 px-2 py-0.5 text-[#F5EFE6]">
                            {post.bookTitle}
                          </span>
                        )}
                      </div>

                      <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        {post.title}
                      </h4>
                      <p className="text-xs leading-relaxed text-[#C9BFAF] whitespace-pre-line">
                        {post.body}
                      </p>

                      {post.playlistLabel && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B161E] bg-[#0B090A] px-2.5 py-1.5 text-[11px] text-[#D4AF37]">
                          <Music className="w-3.5 h-3.5 shrink-0" />
                          <span>Estética / Playlist: {post.playlistLabel}</span>
                        </div>
                      )}

                      {matchingNovel && (
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenReader(matchingNovel.id, 0)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D4AF37] hover:underline"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Leer obra ahora</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {renderPostFooter(post, 'Me encanta')}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
