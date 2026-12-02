import React from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Eye,
  Heart,
  Lock,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { NovelChapterStatsSummary } from '../utils/chapterStats';

interface ChapterStatsPanelProps {
  novelTitle: string;
  authorName?: string;
  category?: string;
  summary: NovelChapterStatsSummary;
  isPublishedNovel: boolean;
  onOpenReaderChapter?: (chapterIndex: number) => void;
}

export const ChapterStatsPanel: React.FC<ChapterStatsPanelProps> = ({
  novelTitle,
  authorName,
  category,
  summary,
  isPublishedNovel,
  onOpenReaderChapter,
}) => {
  const {
    totalViews,
    totalLikes,
    totalComments,
    totalCitas,
    topChapter,
    maxViews,
    maxEngagement,
    rows,
  } = summary;

  return (
    <div className="space-y-5">
      {/* Encabezado privado del panel */}
      <div className="rounded-2xl border border-[#5C1624] bg-gradient-to-br from-[#1C0B10] via-[#140F11] to-[#0B090A] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#D4AF37] font-semibold">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Estadísticas Reales por Capítulo</span>
              <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/40 bg-[#5C1624]/60 px-1.5 py-0.5 text-[10px] text-[#FAF3E0] ml-1">
                <Lock className="w-2.5 h-2.5 text-[#D4AF37]" />
                Privado para el/la autor/a
              </span>
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6] truncate">
              {novelTitle}
            </h3>
            <p className="text-xs text-[#C9BFAF]">
              {authorName ? `${authorName}` : 'Tu obra'}
              {category ? ` · ${category}` : ''} ·{' '}
              {isPublishedNovel
                ? 'Métricas reales acumuladas desde el Lector en tiempo real'
                : 'Aún en borrador privado (las obras nuevas arrancan en 0)'}
            </p>
          </div>

          {topChapter ? (
            <div className="rounded-xl border border-[#D4AF37]/70 bg-[#5C1624]/65 px-3.5 py-2.5 flex items-center gap-2.5 shadow-[0_0_16px_rgba(212,175,55,0.16)] max-w-xs">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37] text-[#0B090A] shrink-0">
                <Award className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-[#D4AF37]">
                  Capítulo más leído
                </p>
                <p className="text-xs font-semibold text-[#FAF3E0] truncate">
                  Cap. {topChapter.number} · {topChapter.title}
                </p>
                <p className="text-[11px] font-mono-tabular text-[#E8CF7B]">
                  {topChapter.views.toLocaleString('es-ES')}{' '}
                  {topChapter.views === 1 ? 'vista real' : 'vistas reales'}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#C9BFAF]">
              <Award className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span>Capítulo más leído: sin lecturas registradas aún (0)</span>
            </div>
          )}
        </div>

        {/* Resumen General de la Obra */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
              <span>Vistas totales</span>
              <span aria-hidden="true">👁️</span>
            </div>
            <p className="font-mono-tabular text-2xl font-bold text-[#F5EFE6]">
              {totalViews.toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] text-[#9C8D80] flex items-center gap-1">
              <Eye className="w-3 h-3 text-[#D4AF37]" />
              <span>Lectores únicos por capítulo</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
              <span>Likes / Reacciones</span>
              <span aria-hidden="true">❤️</span>
            </div>
            <p className="font-mono-tabular text-2xl font-bold text-[#F5EFE6]">
              {totalLikes.toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] text-[#9C8D80] flex items-center gap-1">
              <Heart className="w-3 h-3 text-[#D4AF37]" />
              <span>Me gusta + 5 reacciones</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
              <span>Comentarios reales</span>
              <span aria-hidden="true">💬</span>
            </div>
            <p className="font-mono-tabular text-2xl font-bold text-[#F5EFE6]">
              {totalComments.toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] text-[#9C8D80] flex items-center gap-1">
              <MessageSquare className="w-3 h-3 text-[#D4AF37]" />
              <span>Generales y por párrafo</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#3B161E] bg-[#0B090A] p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#C9BFAF]">
              <span>Citas compartidas</span>
              <span aria-hidden="true">✨</span>
            </div>
            <p className="font-mono-tabular text-2xl font-bold text-[#F5EFE6]">
              {totalCitas.toLocaleString('es-ES')}
            </p>
            <p className="text-[10px] text-[#9C8D80] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              <span>Subrayados y tarjetas</span>
            </p>
          </div>
        </div>
      </div>

      {/* Desglose capítulo por capítulo */}
      <div className="rounded-2xl border border-[#3B161E] bg-[#140F11] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#251116] pb-3">
          <div>
            <h4 className="font-display text-xl font-semibold text-[#F5EFE6]">
              Desglose capítulo por capítulo ({rows.length})
            </h4>
            <p className="text-[11px] text-[#9C8D80]">
              Las barras doradas reflejan la actividad real de tus lectores en cada capítulo sin datos de relleno.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#C9BFAF]">
            <span>👁️ Vistas</span>
            <span>❤️ Likes / Reacciones</span>
            <span>💬 Comentarios</span>
            <span>✨ Citas compartidas</span>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-[#251116] bg-[#0B090A] p-6 text-center text-xs text-[#C9BFAF]">
            Todavía no hay capítulos creados en esta obra.
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const isTopChapter = Boolean(topChapter && topChapter.id === row.id);
              const rowEngagement =
                row.views + row.likes * 2 + row.comments * 2 + row.citas * 2;
              const viewsBarPct =
                maxViews > 0 ? Math.round((row.views / maxViews) * 100) : 0;
              const engagementBarPct =
                maxEngagement > 0
                  ? Math.round((rowEngagement / maxEngagement) * 100)
                  : 0;
              const barPct = viewsBarPct > 0 ? viewsBarPct : engagementBarPct;

              return (
                <article
                  key={row.id}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    isTopChapter
                      ? 'border-[#D4AF37]/65 bg-[#190C11]'
                      : 'border-[#2B141A] bg-[#0B090A]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                          Capítulo {row.number}
                        </span>
                        {!row.isPublished && (
                          <span className="rounded border border-[#3B161E] bg-[#140F11] px-2 py-0.5 text-[10px] text-[#9C8D80]">
                            Borrador privado
                          </span>
                        )}
                        {isTopChapter && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#D4AF37] bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold text-[#0B090A]">
                            <Award className="w-3 h-3" />
                            <span>Capítulo más leído</span>
                          </span>
                        )}
                      </div>
                      <h5 className="font-display text-xl font-semibold text-[#F5EFE6] truncate">
                        {row.title}
                      </h5>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono-tabular text-[#9C8D80]">
                        {row.wordCount.toLocaleString('es-ES')} pal.
                      </span>
                      {onOpenReaderChapter && row.isPublished && (
                        <button
                          type="button"
                          onClick={() => onOpenReaderChapter(row.chapterIndex)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#3B161E] bg-[#140F11] px-2.5 py-1 text-[11px] text-[#D4AF37] hover:border-[#D4AF37]"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Abrir</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Barra de progreso dorada */}
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-[#241015] border border-[#3B161E] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8E2438] via-[#D4AF37] to-[#F3D778] transition-all duration-300"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>

                  {/* 4 Métricas reales con íconos */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-[#C9BFAF] flex items-center gap-1.5">
                        <span aria-hidden="true">👁️</span>
                        <span>Vistas</span>
                      </span>
                      <span className="font-mono-tabular font-bold text-[#FAF3E0]">
                        {row.views.toLocaleString('es-ES')}
                      </span>
                    </div>

                    <div
                      className="rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 flex items-center justify-between gap-2"
                      title={`${row.directLikes} Me gusta + ${row.reactionsCount} reacciones rápidas`}
                    >
                      <span className="text-[#C9BFAF] flex items-center gap-1.5">
                        <span aria-hidden="true">❤️</span>
                        <span>Likes</span>
                      </span>
                      <span className="font-mono-tabular font-bold text-[#FAF3E0]">
                        {row.likes.toLocaleString('es-ES')}
                      </span>
                    </div>

                    <div
                      className="rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 flex items-center justify-between gap-2"
                      title={`${row.generalComments} generales + ${row.paragraphComments} por párrafo`}
                    >
                      <span className="text-[#C9BFAF] flex items-center gap-1.5">
                        <span aria-hidden="true">💬</span>
                        <span>Comentarios</span>
                      </span>
                      <span className="font-mono-tabular font-bold text-[#FAF3E0]">
                        {row.comments.toLocaleString('es-ES')}
                      </span>
                    </div>

                    <div
                      className="rounded-lg border border-[#251116] bg-[#140F11] px-3 py-2 flex items-center justify-between gap-2"
                      title={`${row.highlightsCount} subrayados + ${row.quotesSharedCount} tarjetas visuales`}
                    >
                      <span className="text-[#C9BFAF] flex items-center gap-1.5">
                        <span aria-hidden="true">✨</span>
                        <span>Citas</span>
                      </span>
                      <span className="font-mono-tabular font-bold text-[#FAF3E0]">
                        {row.citas.toLocaleString('es-ES')}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
