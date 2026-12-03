import type { Chapter, ChapterReactionsMap, Novel, WritingProject } from '../types';
import { countProseWords } from './chapterPagination';

export interface ChapterMetricRow {
  id: string;
  number: number;
  title: string;
  wordCount: number;
  isPublished: boolean;
  views: number;
  directLikes: number;
  reactionsCount: number;
  likes: number;
  generalComments: number;
  paragraphComments: number;
  comments: number;
  highlightsCount: number;
  quotesSharedCount: number;
  citas: number;
  chapterIndex: number;
}

export interface NovelChapterStatsSummary {
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalCitas: number;
  topChapter: ChapterMetricRow | null;
  maxViews: number;
  maxEngagement: number;
  rows: ChapterMetricRow[];
}

export function sumChapterReactions(
  chapterId: string,
  chapterReactions: ChapterReactionsMap,
): number {
  const counts = chapterReactions[chapterId]?.counts;
  if (!counts) return 0;
  return Object.values(counts).reduce((acc, n) => acc + (Number(n) || 0), 0);
}

export function computeChapterMetricRow(
  chapter: Chapter,
  chapterIndex: number,
  chapterReactions: ChapterReactionsMap,
): ChapterMetricRow {
  const views = Math.max(0, Number(chapter.reads) || 0);
  const reactionsCount = sumChapterReactions(chapter.id, chapterReactions);
  const hasLikedArray = Array.isArray(chapter.likedByUserIds);
  const directLikes = hasLikedArray
    ? chapter.likedByUserIds!.length
    : Math.max(0, Number(chapter.likesCount) || 0);

  const likes = hasLikedArray
    ? directLikes + reactionsCount
    : Math.max(Number(chapter.likesCount) || 0, reactionsCount);

  const generalComments = chapter.comments.filter((c) => c.paragraphIndex < 0).length;
  const paragraphComments = chapter.comments.length - generalComments;
  const comments = chapter.comments.length;

  const highlightsCount = Math.max(0, Number(chapter.highlightsCount) || 0);
  const quotesSharedCount = Math.max(0, Number(chapter.quotesSharedCount) || 0);
  const citas = highlightsCount + quotesSharedCount;

  return {
    id: chapter.id,
    number: chapter.number || chapterIndex + 1,
    title: chapter.title,
    wordCount: chapter.wordCount || 0,
    isPublished: true,
    views,
    directLikes,
    reactionsCount,
    likes,
    generalComments,
    paragraphComments,
    comments,
    highlightsCount,
    quotesSharedCount,
    citas,
    chapterIndex,
  };
}

export function computeNovelStatsSummary(
  novel: Novel,
  chapterReactions: ChapterReactionsMap,
): NovelChapterStatsSummary {
  const rows = novel.chapters.map((ch, idx) =>
    computeChapterMetricRow(ch, idx, chapterReactions),
  );
  return summarizeRows(rows);
}

export function computeWritingProjectStatsSummary(
  project: WritingProject,
  matchedNovel: Novel | undefined,
  chapterReactions: ChapterReactionsMap,
): NovelChapterStatsSummary {
  const rows: ChapterMetricRow[] = [];
  const usedPublishedIds = new Set<string>();

  project.chapters.forEach((draftCh, idx) => {
    const wordCount = countProseWords(draftCh.content);
    const matchedPublished = matchedNovel?.chapters.find(
      (pub) =>
        pub.id === draftCh.id ||
        pub.title.trim().toLowerCase() === draftCh.title.trim().toLowerCase(),
    );

    if (matchedPublished) {
      usedPublishedIds.add(matchedPublished.id);
      const metric = computeChapterMetricRow(matchedPublished, idx, chapterReactions);
      rows.push({
        ...metric,
        number: draftCh.number || idx + 1,
        title: draftCh.title || matchedPublished.title,
        wordCount: wordCount || matchedPublished.wordCount,
        isPublished: true,
      });
    } else {
      rows.push({
        id: draftCh.id,
        number: draftCh.number || idx + 1,
        title: draftCh.title,
        wordCount,
        isPublished: Boolean(draftCh.isPublished),
        views: Math.max(0, Number(draftCh.reads) || 0),
        directLikes: Math.max(0, Number(draftCh.likesCount) || 0),
        reactionsCount: sumChapterReactions(draftCh.id, chapterReactions),
        likes:
          Math.max(0, Number(draftCh.likesCount) || 0) +
          sumChapterReactions(draftCh.id, chapterReactions),
        generalComments: 0,
        paragraphComments: Math.max(0, Number(draftCh.commentsCount) || 0),
        comments: Math.max(0, Number(draftCh.commentsCount) || 0),
        highlightsCount: Math.max(0, Number(draftCh.highlightsCount) || 0),
        quotesSharedCount: Math.max(0, Number(draftCh.quotesSharedCount) || 0),
        citas:
          Math.max(0, Number(draftCh.highlightsCount) || 0) +
          Math.max(0, Number(draftCh.quotesSharedCount) || 0),
        chapterIndex: idx,
      });
    }
  });

  if (matchedNovel) {
    matchedNovel.chapters.forEach((pub, idx) => {
      if (!usedPublishedIds.has(pub.id)) {
        rows.push(computeChapterMetricRow(pub, idx, chapterReactions));
      }
    });
  }

  return summarizeRows(rows);
}

function summarizeRows(rows: ChapterMetricRow[]): NovelChapterStatsSummary {
  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalCitas = 0;
  let maxViews = 0;
  let maxEngagement = 0;
  let topChapter: ChapterMetricRow | null = null;

  for (const row of rows) {
    totalViews += row.views;
    totalLikes += row.likes;
    totalComments += row.comments;
    totalCitas += row.citas;

    if (row.views > maxViews) {
      maxViews = row.views;
    }

    const engagement = row.views + row.likes * 2 + row.comments * 2 + row.citas * 2;
    if (engagement > maxEngagement) {
      maxEngagement = engagement;
    }

    if (
      row.views > 0 &&
      (!topChapter ||
        row.views > topChapter.views ||
        (row.views === topChapter.views && row.likes > topChapter.likes))
    ) {
      topChapter = row;
    }
  }

  return {
    totalViews,
    totalLikes,
    totalComments,
    totalCitas,
    topChapter,
    maxViews,
    maxEngagement,
    rows,
  };
}
